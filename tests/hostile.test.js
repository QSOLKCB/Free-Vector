import { expect, test } from 'bun:test';
import { createGame, step, HZ } from '../src/sim.js';
import { blocked, encounters, inbound } from '../src/hostile.js';
import { obstacle } from '../src/expedition.js';

const seed = 49619;
const live = (density = 'frontier') => createGame(seed, 'free', {density});
const events = (g, type) => g.events.filter(e => e.type === type);
const bolt = (pos, vel, kind = 'bolt') => ({source: 'probe', kind, pos, vel, life: 375});
const pulse = pos => ({weapon: 1, pos, vel: [0, 0, -1250], power: 1, life: 1});
const screen = {site: 'test', min: [-200, 100, 2500], max: [200, 750, 2500.01]};

// Keep one actual spawned scout. The tests below move it to controlled
// approaches inside the original valley, away from other patrols.
function fixture() {
  const g = live(), c = g.combat;
  const t = c.objects.find(o => o.air && o.id.endsWith('/0/0/0'));
  c.objects = [t];
  c.pickups = [];
  g.boxes = [];
  g.pos = [0, 600, 3000];
  t.pos = [0, 600, 1900];
  t.home = t.pos.slice();
  t.vel = [0, 0, 0];
  t.ready = 0;
  return {g, c, t};
}

// Run one sensor decision, omitting intermediate motion in memory tests.
function decide(g, at) {
  g.tick = at;
  g.events.length = 0;
  encounters(g, g.pos);
}

test('encounters respect the chosen density, historical range, laboratory and survey modes', () => {
  expect(createGame(seed, 'free').encounters).toBeUndefined();
  for (const mode of ['legacy', 'training', 'lab', 'survey', 'rift', 'impact', 'circuit']) {
    expect(createGame(seed, mode, {density: 'warzone'}).encounters).toBeUndefined();
  }
  for (const density of ['frontier', 'hostile', 'warzone']) {
    const g = live(density);
    expect(g.combat.density).toBe(density);
    expect(g.combat.objects.some(o => o.air)).toBe(true);
  }
  expect(() => live('__proto__')).toThrow(RangeError);
});

test('a real patrol emits a travelling bolt before shield loss in unmodified free flight', () => {
  const g = live();
  const fired = new Map();
  for (let i = 0; i < 450 && g.shield === 100; i++) {
    step(g);
    for (const e of events(g, 'incoming')) {
      expect(g.combat.incoming.some(b => b.source === e.source)).toBe(true);
      fired.set(e.source, g.tick);
    }
  }
  const impact = events(g, 'impact')[0];
  expect(impact.source.startsWith('patrol:v1:')).toBe(true);
  expect(fired.get(impact.source)).toBeLessThan(g.tick);
  expect([g.shield, g.combat.hull, g.status]).toEqual([91, 100, 'flying']);
});

test('pursuit uses the last visible position, breaks off at close range and returns after memory expires', () => {
  const {g, t} = fixture();
  g.pos[2] = 4200;
  decide(g, 1);
  expect(t.state).toBe('pursuit');
  expect(events(g, 'incoming')).toHaveLength(0);
  g.pos[2] = 3000;
  decide(g, 13);
  expect(t.state).toBe('attack');
  expect(events(g, 'incoming')).toHaveLength(1);
  g.boxes = [screen];
  g.pos[0] = 100;
  t.ready = 0;
  decide(g, 25);
  expect(t.state).toBe('pursuit');
  expect(t.seen).toEqual([0, 600, 3000]);
  expect(events(g, 'incoming')).toHaveLength(0);
  t.home = [0, 600, 700];
  decide(g, 217);
  expect(t.seen).toBeNull();
  expect(t.state).toBe('return');
  g.boxes = [];
  g.pos = [0, 600, 2100];
  decide(g, 229);
  expect(t.state).toBe('evade');
  expect(t.escape[1]).toBeGreaterThan(t.pos[1]);
  expect(events(g, 'incoming')).toHaveLength(0);
  g.pos[2] = 3000;
  decide(g, 241);
  expect(t.state).toBe('evade');
});

test('terrain and static structures screen both air patrols and ground installations', () => {
  for (const terrain of [true, false]) {
    const {g, c, t} = fixture();
    if (terrain) {
      g.pos = [840, 530, 1720];
      t.pos = [480, 530, 1720];
      t.home = t.pos.slice();
      expect(g.terrain.height(720, 1720)).toBeGreaterThan(530);
    } else g.boxes = [screen];
    const post = {id: 'tower', hp: 10, role: 'silo', pos: t.pos.slice(), ready: 0, radius: 8};
    c.objects.push(post);
    expect(obstacle(g, t.pos, g.pos)).not.toBeNull();
    decide(g, 1);
    expect([t.state, post.state, t.seen]).toEqual(['patrol', 'watch', null]);
    expect(c.incoming).toHaveLength(0);
    // Force both flight paths toward the hidden player. Neither can cross.
    const axis = terrain ? 0 : 2;
    for (const kind of ['bolt', 'seeker']) {
      const vel = [0, 0, 0];
      vel[axis] = kind === 'bolt' ? 815 : 525;
      c.incoming.push(bolt(post.pos.slice(), vel, kind));
    }
    for (let i = 0; i < 300 && c.incoming.length; i++) inbound(g, g.pos);
    expect(c.incoming).toHaveLength(0);
    expect([g.shield, c.hull]).toEqual([100, 100]);
    g.boxes = [];
    t.pos = [0, 1800, 1900];
    t.home = post.pos = t.pos.slice();
    g.pos = [0, 1800, 3000];
    decide(g, 13);
    expect(c.incoming.map(b => b.kind)).toEqual(['bolt', 'seeker']);
  }
});

test('a moving scout climbs before touching a ridge or a thin beam between sensor updates', () => {
  for (const terrain of [true, false]) {
    const {g, t} = fixture();
    if (terrain) t.pos = [615, 530, 1720];
    else g.boxes = [{site: 'beam', min: [25, 500, 1850], max: [25.01, 700, 1950]}];
    t.home = t.pos.slice();
    t.vel = [t.speed, 0, 0];
    const start = t.pos.slice(), proposed = start.slice();
    proposed[0] += t.speed / HZ;
    expect(blocked(g, start, start, t.radius)).toBe(false);
    expect(blocked(g, start, proposed, t.radius)).toBe(true);
    decide(g, 2);
    expect(t.pos[1]).toBeGreaterThan(start[1]);
    expect(t.pos[0]).toBe(start[0]);
    expect(blocked(g, start, t.pos, t.radius)).toBe(false);
  }
});

test('crossing a moving scout hits its shield even with both endpoints clear', () => {
  const {g, t} = fixture();
  t.home = [23.3, 600, 2950];
  t.pos = t.home.slice();
  t.vel = [191, 0, 0];
  g.tick = 1;
  const start = [0, 600, 2956.25];
  expect(Math.hypot(23.3, 6.25)).toBeGreaterThan(t.radius);
  g.shots.push(pulse(start));
  step(g);
  // A sweep against only the final pose would miss the shield entirely.
  expect(t.pos[0]).toBeGreaterThan(t.radius);
  expect(events(g, 'hit').map(e => e.id)).toEqual([t.id]);
  expect([t.hp, t.shield]).toEqual([3, 0]);
  g.shots.push(pulse(t.pos.slice()));
  step(g);
  expect([t.hp, t.shield]).toEqual([2, 0]);
});

test('incoming contact uses relative motion and guard expires before the next hit', () => {
  const {g, c} = fixture();
  const crossing = () => bolt([13.2, 600, 2991.2], [0, 0, 815]);
  const previous = [5, 600, 3000];
  expect(Math.hypot(8.2, 8.8)).toBeGreaterThan(12);
  // The two endpoints clear 12 m. At one third of a tick the separation is smaller.
  expect(Math.hypot(8.2 + 5 / 3, 8.8 - 815 / (3 * HZ))).toBeLessThan(12);
  c.guardUntil = 2;
  g.tick = 1;
  c.incoming.push(crossing());
  inbound(g, previous);
  expect([g.shield, c.incoming.length, events(g, 'impact').length]).toEqual([100, 0, 0]);
  g.tick++;
  c.incoming.push(crossing());
  inbound(g, previous);
  expect([g.shield, c.incoming.length, events(g, 'impact').length]).toEqual([91, 0, 1]);
});

test('seeker overflow reaches hull, zero shield still permits fire and a breach ends the flight once', () => {
  const {g, c} = fixture();
  c.objects = [];
  g.shield = 5;
  c.incoming.push(bolt([0, 600, 3013], [0, 0, -525], 'seeker'));
  step(g, {fire: true});
  expect([g.shield, c.hull, g.status]).toEqual([0, 88, 'flying']);
  expect(events(g, 'fire')).toHaveLength(1);
  for (let i = 0; i < 10; i++) c.incoming.push(bolt([0, 600, 3012], [0, 0, -815]));
  step(g);
  expect([g.shield, c.hull, g.status, g.reason]).toEqual([0, 0, 'lost', 'Hull breached']);
  expect(events(g, 'lost')).toHaveLength(1);
  step(g, {fire: true});
  expect([g.tick, g.events.length]).toEqual([2, 0]);
});

test('killed patrols cease pursuit and fire, drop one salvage and stay dead across sector changes', () => {
  const {g, c, t} = fixture();
  g.tick = 1;
  g.waypoint = {object: t.id, pos: t.pos.slice()};
  g.shots = Array.from({length: 5}, () => pulse(t.pos.slice()));
  step(g);
  expect([t.hp, t.state, c.airKills, c.kills, g.waypoint]).toEqual([0, 'dead', 1, 1, null]);
  expect(events(g, 'hit')).toHaveLength(4);
  expect(events(g, 'destroy')).toHaveLength(1);
  const wreck = t.pos.slice();
  expect(c.pickups.map(p => [p.salvage, p.kind])).toEqual([[true, 'shield']]);
  for (let i = 0; i < 45; i++) {
    step(g);
    expect(t.pos).toEqual(wreck);
    expect(events(g, 'incoming')).toHaveLength(0);
  }
  const origin = g.pos.slice();
  g.pos = [15000, 2000, 15000];
  decide(g, 60);
  g.pos = origin;
  decide(g, 120);
  expect(g.encounters[t.id]).toBe(0);
  expect(c.objects.some(o => o.id === t.id)).toBe(false);
  expect(c.pickups).toHaveLength(1);
});

test('wounded patrols retain damage after eviction and recover on restart only', () => {
  const {g, c, t} = fixture();
  g.tick = 1;
  g.shots.push(pulse(t.pos.slice()));
  step(g);
  const origin = g.pos.slice();
  g.pos = [15000, 2000, 15000];
  decide(g, 60);
  expect(c.objects.some(o => o.id === t.id)).toBe(false);
  expect(g.encounters[t.id]).toBe(3);
  g.pos = origin;
  decide(g, 120);
  const restored = c.objects.find(o => o.id === t.id);
  expect([restored.hp, restored.shield]).toEqual([3, 0]);
  const reset = live().combat.objects.find(o => o.id === t.id);
  expect([reset.hp, reset.shield]).toEqual([4, 1]);
});

test('simultaneous emplacements cannot exceed 32 active incoming shots', () => {
  const {g, c} = fixture();
  c.objects = Array.from({length: 40}, (_, i) => ({
    id: 'post-' + i, hp: 1, radius: 3, pos: [i * 8, 600, 1900], role: 'battery', ready: 0,
  }));
  decide(g, 1);
  expect([events(g, 'incoming').length, c.incoming.length]).toEqual([32, 32]);
  for (const b of c.incoming) b.life = 1;
  decide(g, 13);
  expect(c.incoming).toHaveLength(0);
  decide(g, 25);
  expect(c.incoming).toHaveLength(8);
  expect(c.incoming.every(b => Number(b.source.slice(5)) >= 32)).toBe(true);
});

test('salvage retains sixteen drops, favours spent slots, and forgets evicted marks', () => {
  const {g, c, t} = fixture();
  const loot = [
    ['scout', 'shield', 0], ['interceptor', 'ammo', 0],
    ['heavy', 'weapon', 5], ['guardian', 'weapon', 7],
  ];
  for (let i = 0; i < 18; i++) {
    const [kind, supply, weapon] = loot[i % loot.length];
    const actor = {...t, id: 'fixture-' + i, kind, hp: 1, shield: 0, ready: 1000};
    c.objects = [actor];
    if (i === 16) {
      c.pickups[3].taken = true;
      g.waypoint = {pickup: c.pickups[0].id};
    }
    g.shots.push(pulse(actor.pos.slice()));
    step(g);
    expect(c.pickups).toHaveLength(Math.min(i + 1, 16));
    const drop = c.pickups.at(-1);
    expect([drop.salvage, drop.kind, drop.weapon]).toEqual([true, supply, weapon]);
    if (i === 16) {
      expect(c.pickups.some(p => p.taken)).toBe(false);
      expect(g.waypoint?.pickup).toBe(c.pickups[0].id);
    }
  }
  expect(c.airKills).toBe(18);
  expect(g.waypoint).toBeNull();
  expect(new Set(c.pickups.map(p => p.id)).size).toBe(16);
});

test('destroying an active installation ends its fire and leaves the other emplacements awake', () => {
  const g = createGame(seed, 'hammer', {density: 'hostile'}), c = g.combat;
  const tower = c.objects.find(o => o.site === 'refinery');
  const survivor = c.objects.find(o => o.site === 'foundry');
  expect([tower.role, survivor.role]).toEqual(['sentry', 'battery']);
  c.objects = [tower, survivor];
  for (let i = 0; i < 140; i++) step(g, {secondary: i === 0});
  expect([tower.hp, tower.state]).toEqual([0, 'dead']);
  tower.ready = survivor.ready = 0;
  survivor.pos = [g.pos[0], g.pos[1], g.pos[2] - 500];
  decide(g, 145);
  expect(events(g, 'incoming').map(e => e.source)).toEqual([survivor.id]);
});
