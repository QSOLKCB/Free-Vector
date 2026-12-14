import { expect, test } from 'bun:test';
import { combatClip, combatPosition, FlightAudio, passingEngine } from '../src/audio.js';

test('combat dispatch separates launch, registered damage, obstruction and pickup sounds', () => {
  const cues = new Set();
  for (let weapon=1; weapon<=7; weapon++) {
    for (const type of ['fire','hit']) cues.add(combatClip(type, {weapon}));
    expect(combatClip('miss', {weapon})).toBe('miss');
  }
  expect(cues.size).toBe(14);
  expect(cues.has('miss')).toBe(false);
  for (const kind of ['weapon','ammo','guard','power','shield','fuel'])
    cues.add(combatClip('pickup', {kind}));
  expect(cues.size).toBe(20);
  for (const kind of ['drone','power','crystal','relay'])
    cues.add(combatClip('destroy', {kind}));
  expect(cues.size).toBe(24);
});

test('combat cues follow the local right axis through a roll, yaw and distance changes', () => {
  const pos = [50,120,300];
  const s = Math.SQRT1_2;
  const right = [550,120,300];
  for (const [q, point] of [
    [[0,0,0,1], right],
    [[0,0,s,s],[50,620,300]],
    [[0,s,0,s],[50,120,-200]],
    [[0,0,1,0],[-450,120,300]],
  ]) {
    const game = {pos, q};
    expect(combatPosition(game,point).pan).toBeCloseTo(.92, 8);
    expect(combatPosition(game,pos)).toEqual({pan:0,level:1});
    const opposite = point.map((v,i)=>2*pos[i]-v);
    expect(combatPosition(game,opposite).pan).toBeCloseTo(-.92, 8);
    expect(combatPosition(game,point).level).toBe(combatPosition(game,opposite).level);
    const far = point.map((v,i)=>pos[i]+6*(v-pos[i]));
    expect(combatPosition(game,far).level).toBeLessThan(combatPosition(game,point).level);
  }
});

// Model only the native node lifetimes. The separate Chromium probe renders
// the real samples through both the live and offline Web Audio implementations.
test('paused positional voices release all transient nodes after a cascade', () => {
  const game = {pos:[0,0,0], q:[0,0,0,1], combat:{}};
  const event = {pos:[10,0,0], weapon:4, kind:'fuel'};
  let nodes = 0;
  function node() {
    nodes++;
    return {
      pan:{}, gain:{}, start(){}, stop(){this.onended();}, connect(dest){return dest;},
      disconnect(){nodes--;},
    };
  }
  const a = new FlightAudio();
  a.context = {createBufferSource:node,createGain:node,createStereoPanner:node,currentTime:0};
  a.master = a.engine = a.wind = {gain:{setTargetAtTime(){}}};
  a.layers = {};
  a.clips = {blast:{}, rupture:{}, won:{}};
  for (let cycle=0; cycle<1000; cycle++) {
    a.active = true;
    for (let i=0; i<30; i++) a.cue('blast',event,game);
    expect(a.voices.size).toBe(20);
    for (let i=0; i<10; i++) a.cue('destroy',event,game);
    a.cue('won', event, game);
    expect(a.voices.size).toBe(24);
    expect(nodes).toBe(23*3+1);
    a.pause();
    a.cue('blast',event,game);
    expect(a.voices.size).toBe(0);
    expect(nodes).toBe(0);
  }
});

test('incoming launches have distinct sounds, positional mixing and a bounded priority', () => {
  const audio = new FlightAudio();
  const pilot = {combat:{}, pos:[0,0,0], q:[0,0,0,1]};
  const nodes = new Set();
  function node() {
    const n = {
      gain:{}, pan:{}, start(){}, stop(){this.onended();},
      connect(dest){this.output=dest;return dest;},
      disconnect(){nodes.delete(this);},
    };
    nodes.add(n);
    return n;
  }
  audio.context = {createBufferSource:node,createGain:node,createStereoPanner:node,currentTime:0};
  audio.master = audio.engine = audio.wind = {gain:{setTargetAtTime(){}}};
  audio.layers = {};
  audio.clips = {fire:{}, 'incoming-bolt':{}, 'incoming-seeker':{}, impact:{}, lost:{}};
  audio.active = true;
  for (let i=0; i<100; i++) audio.cue('fire',{weapon:1},pilot);
  expect(audio.voices.size).toBe(20);
  for (let i=0; i<1000; i++) {
    const [kind,x] = i%2 ? ['seeker',-1640] : ['bolt',820];
    audio.cue('incoming',{weapon:1,kind,pos:[x,0,0]},pilot);
  }
  expect(audio.voices.size).toBe(22);
  const [bolt,seeker] = Array.from(audio.voices).slice(-2);
  expect(bolt.buffer).toBe(audio.clips['incoming-bolt']);
  expect(seeker.buffer).toBe(audio.clips['incoming-seeker']);
  expect(bolt.output.output.pan.value).toBeCloseTo(.92);
  expect(seeker.output.output.pan.value).toBeCloseTo(-.92);
  expect(bolt.output.gain.value).toBeCloseTo(.8);
  expect(seeker.output.gain.value).toBeCloseTo(.5);
  audio.cue('impact',{},pilot);
  audio.cue('lost',{},pilot);
  expect(audio.voices.size).toBe(24);
  expect(nodes.size).toBe(28);
  audio.pause();
  expect(nodes.size).toBe(0);
  expect(audio.voices.size).toBe(0);
});

test('flyby engines select the nearest live airframe on each side without touching game state', () => {
  const ship = (kind,x,hp=3) => ({pos:[x,0,0], vel:[200,0,0], air:true, kind, hp});
  const game = {pos:[0,0,0], q:[0,0,0,1], living:{}, combat:{
    objects:[ship('heavy',-10,0),ship('interceptor',500),ship('scout',-150)],
    allies:[ship('heavy',220),{...ship('cargo',-5),arrived:true}],
    freighters:[ship('cargo',-170)],
  }};
  const snapshot=JSON.stringify(game);
  const traffic=passingEngine(game,'union');
  const wisp=passingEngine(game,'dominion');
  expect(traffic.pan).toBeCloseTo(-.92);
  expect(traffic.level).toBeGreaterThan(0);
  expect(traffic.rate).toBeLessThan(wisp.rate);
  expect(wisp.pan).toBeCloseTo(-.92);
  expect(JSON.stringify(game)).toBe(snapshot);
  game.combat.objects[2].hp=0;
  expect(passingEngine(game,'dominion').pan).toBeCloseTo(.92);
  game.q=[0,0,1,0];
  expect(passingEngine(game,'dominion').pan).toBeCloseTo(-.92);
  game.combat.objects[1].pos[0]=1800;
  expect(passingEngine(game,'dominion').level).toBe(0);
  delete game.living;
  expect(passingEngine(game,'union').level).toBe(0);
});

test('squadron fire and radio use dedicated signals and preserve result headroom', () => {
  const pilot = {combat:{}, pos:[0,0,0], q:[0,0,0,1]};
  const audio = new FlightAudio();
  const rates=[];
  audio.score={gain:{setTargetAtTime(v){rates.push(v);}}};
  const node = () => ({
    pan:{},gain:{},connect(t){return t;},disconnect(){},start(){},stop(){this.onended();},
  });
  audio.context={createBufferSource:node,createGain:node,createStereoPanner:node,currentTime:2};
  audio.clips={'union-bolt':{},'incoming-bolt':{},'radio-mayday':{},'radio-station':{},hit1:{},impact:{},won:{}};
  audio.active=true;
  const target={target:'player',kind:'bolt',pos:[62,0,0]};
  const union={...target,ally:true,target:'raid/01'};
  expect(combatClip('incoming',union)).not.toBe(combatClip('incoming',target));
  expect(combatClip('hit',union)).not.toBe(combatClip('hit',target));
  for (let i=0;i<1000;i++) audio.cue('incoming',union,pilot);
  expect(audio.voices.size).toBe(16);
  for (let i=0;i<1000;i++) audio.cue('incoming',target,pilot);
  expect(audio.voices.size).toBe(22);
  audio.cue('radio',{code:'mayday'},pilot);
  expect(audio.voices.size).toBe(23);
  expect(audio.transmission.buffer).toBe(audio.clips['radio-mayday']);
  expect(rates.at(-1)).toBeLessThan(1);
  audio.cue('won',{},pilot);
  expect(audio.voices.size).toBe(24);
  for (const voice of audio.voices) voice.stop();
  expect(rates.at(-1)).toBe(1);
  audio.cue('radio',{code:'station'},pilot);
  audio.cue('radio',{code:'mayday'},pilot);
  expect(audio.voices.size).toBe(1);
  expect(audio.transmission.buffer).toBe(audio.clips['radio-mayday']);
});
