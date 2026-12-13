import {test, expect} from 'bun:test';
import {
  REFERENCE, labEnabled, currentProfile, validateProfile, importProfile,
  exportProfile, compareProfiles
} from '../src/lab.js';
import {soundField} from '../src/audio.js';
import {createGame, step} from '../src/sim.js';

test('Lab is opt-in, immutable and preserves the First Flight reference', () => {
  expect(labEnabled).toBe(false);
  expect(currentProfile()).toBe(REFERENCE);
  expect(REFERENCE).toEqual({
    pitchRamp: 10, yawRamp: 10, rollRamp: 10, pitchRate: 2, yawRate: 1.8, rollRate: 3.4,
    level: false, min: 65, max: 330, boost: 620, acceleration: 175, braking: 235,
    ignition: 440, fov: 62, chase: 30, damping: 0, glow: true, speedFx: 1, speedAudio: 1
  });
  const input = {...REFERENCE, max: 300, yawRamp: 17.5, glow: false};
  const text = exportProfile(input);
  const copy = importProfile(text);
  expect(copy).toEqual(input);
  expect(Object.isFrozen(copy)).toBe(true);
  expect(exportProfile(Object.fromEntries(Object.entries(copy).reverse()))).toBe(text);
  input.max = 320;
  expect(copy.max).toBe(300);
  expect(currentProfile()).toBe(REFERENCE);
});

test('Lab refuses corrupt or unbounded tuning without changing the selection', () => {
  for (const bad of [null, [], 5, {}, {min:65}, { ...REFERENCE, active:true },
    ...[
      {pitchRamp: 0}, {pitchRate: '2'}, {rollRate: NaN}, {yawRate: Infinity}, {level: 1},
      {glow: null}, {max: 0}, {max: 331}, {min: 60}, {boost: 621}, {fov: 96},
      {damping: -.01}, {braking: 52}, {ignition: 0}, {acceleration: 400}, {speedAudio: 10}
    ].map(changes => ({...REFERENCE, ...changes}))]) {
    expect(() => validateProfile(bad)).toThrow();
  }
  const text = exportProfile(REFERENCE);
  for (const invalid of [text.replace('.v1', '.v2'), text.slice(1),
    text + ' '.repeat(4096), '{"format":"free-vector.lab.v1","other":true}',
    text.replace('"profile":', '"__proto__":{}, "profile":')]) {
    expect(() => importProfile(invalid)).toThrow();
  }
  expect(currentProfile()).toBe(REFERENCE);
});

test('Fixed-input lab runs replay and separate handling from presentation', () => {
  const reference = compareProfiles(createGame, step, REFERENCE);
  expect(reference.reference).toEqual(reference.trial);
  expect(reference.reference.samples.at(-1).tick).toBe(687);
  const appearance = {...REFERENCE, fov: 90, speedAudio: 2, damping: .05, glow: false, chase: 60};
  expect(compareProfiles(createGame, step, appearance).trial.samples).toEqual(reference.reference.samples);
  const profile = {...REFERENCE, pitchRate: 1.5, max: 200, boost: 510};
  const trial = compareProfiles(createGame, step, profile);
  expect(trial.reference).toEqual(reference.reference);
  expect(trial.trial.samples[0].speed).toBe(200);
  expect(trial.trial.samples[1].q).not.toEqual(trial.reference.samples[1].q);
  expect(compareProfiles(createGame, step, importProfile(exportProfile(profile)))).toEqual(trial);
  expect(() => compareProfiles(createGame, step, profile, -1)).toThrow();
});

test('All five regional layers follow clearance, with dry legacy audio fallback', () => {
  const state = {pos:[0,30,0], q:[0,0,0,1], sites:[], terrain:{}};
  const empty = soundField(state, 30);
  expect(Object.values(empty.mix).every(v=>v === 0)).toBe(true);
  for (const id of ['ash','rift','iron','glass','verdant']) {
    state.terrain.region = () => id;
    const near = soundField(state, 30);
    expect(near.mix[id]).toBeGreaterThan(soundField(state, 800).mix[id]);
    expect(Object.values(near.mix).filter(Boolean)).toHaveLength(1);
    expect(near.mix.falls).toBe(0);
  }
});

test('Site audio favours nearest source, rolls with the ship and fades at range', () => {
  const state = {pos:[0,100,0], q:[0,0,0,1], sites:[
    {kind:'vent', x:400, z:0, ground:100},
    {kind:'power', x:-400, z:0, ground:100},
    {kind:'mine', x:500, z:0, ground:100},
    {kind:'falls', x:150, z:0, ground:100}
  ], terrain:{region:()=> 'glass'}};
  const {mix,pan} = soundField(state, 100);
  expect(pan.iron).toBeCloseTo(-.85);
  expect(pan.ash).toBeCloseTo(.85);
  expect(pan.falls).toBeCloseTo(.85);
  state.sites.reverse();
  expect(soundField(state, 100)).toEqual({mix,pan});
  state.q = [0,0,1,0];
  expect(soundField(state, 100).pan.falls).toBeCloseTo(-.85);
  state.pos[1] = 2300;
  const far = soundField(state, 2300);
  for (const id of ['iron','ash','falls']) {
    expect(far.mix[id]).toBe(0);
    expect(far.pan[id]).toBe(0);
  }
});
