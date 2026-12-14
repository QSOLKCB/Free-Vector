import { expect, test } from 'bun:test';
import { Vector3 } from '../vendor/three/three.core.min.js';
import { createGame, HZ, step } from '../src/sim.js';
import { combatTick, WEAPONS } from '../src/armoury.js';
import { cache } from '../src/sorties.js';
import { boxContact } from '../src/hull.js';

const seed = 49619;
const laboratory = () => createGame(seed, 'lab', {rangeHP: 200});
const events = (g, type) => g.events.filter(e => e.type === type);
const forward = new Vector3(0, 0, -1);

// Hold the aircraft in a controlled fixture for supply and expiry checks.
// The normal 120 Hz combat update still owns pickup, fire and damage events.
function tick(g, input = {}, previous = g.pos) {
  g.tick++;
  g.events.length = 0;
  combatTick(g, previous, forward, input);
}

test('seven selectable weapons fire at the expected cadence and apply only travelled hits', () => {
  const stats = [
    // slot, interval, speed, damage per direct hit, area radius
    [1, 14, 1250, 1, 0], [2, 21, 1720, 1, 0], [3, 46, 1080, 6, 0],
    [4, 54, 1390, 9, 165], [5, 65, 1180, 11, 95], [6, 88, 1020, 8, 440],
    [7, 145, 920, 35, 620],
  ];
  expect(new Set(WEAPONS.slice(1).map(w => w.color)).size).toBe(7);
  for (const [id, interval, speed, damage, radius] of stats) {
    const g = laboratory(), c = g.combat, t = c.objects[0], ammo = c.ammo[id];
    const start = id === 5 ? 54 : 1;
    const times = [], hits = [];
    expect(WEAPONS[id].area).toBe(radius);
    for (let i = 1; i <= start + interval + 195; i++) {
      step(g, {select: id, fire: i <= start + interval});
      if (events(g, 'fire').length) {
        times.push(g.tick);
        expect(events(g, 'fire')[0].weapon).toBe(id);
      }
      if (i === start) {
        expect(g.shots).toHaveLength(1);
        expect(Math.hypot(...g.shots[0].vel)).toBeCloseTo(speed, 8);
        expect(t.hp).toBe(200);
      }
      for (const hit of events(g, 'hit')) {
        expect(hit.id).toBe(t.id);
        expect(hit.amount).toBe(damage);
        hits.push(g.tick);
      }
    }
    expect(times).toEqual(id === 2 ? [1, 5, 9, 22, 26, 30] : [start, start + interval]);
    expect(hits.length).toBe(times.length);
    expect(hits.every((at, i) => at > times[i])).toBe(true);
    expect(t.hp).toBe(200 - times.length * damage);
    expect(c.ammo[id]).toBe(id === 1 ? 0 : ammo - times.length);
  }
});

test('both slots reject locked weapons and cycle only unlocked entries', () => {
  const g = createGame(seed, 'hammer'), c = g.combat;
  step(g, {select: 7, selectSecondary: 5});
  expect(events(g, 'unavailable').map(e => e.weapon)).toEqual([7, 5]);
  expect([c.primary, c.secondary]).toEqual([1, 4]);
  step(g, {cycle: -1, cycleSecondary: 1});
  expect([c.primary, c.secondary]).toEqual([4, 1]);
  step(g, {select: 8, selectSecondary: -1, fire: true});
  expect(events(g, 'fire').map(e => e.weapon)).toEqual([4]);
  expect(c.ammo[4]).toBe(7);
  // Switching the trigger and selecting a different slot cannot bypass recharge.
  for (let i = 1; i < 54; i++) {
    step(g, {select: 1, selectSecondary: 4, secondary: true});
    expect(events(g, 'fire')).toHaveLength(0);
  }
  step(g, {secondary: true});
  expect(events(g, 'fire').map(e => e.weapon)).toEqual([4]);
  expect(c.ammo[4]).toBe(6);
});

test('a short Ion magazine completes only funded pulses across a switch', () => {
  const g = laboratory(), c = g.combat, fired = [];
  c.ammo[2] = 2;
  for (let i = 1; i <= 80; i++) {
    step(g, {select: i === 1 ? 2 : 3, selectSecondary: 2, secondary: true});
    for (const e of events(g, 'fire')) fired.push([i, e.weapon]);
    expect(c.ammo[2]).toBeGreaterThanOrEqual(0);
  }
  expect(fired).toEqual([[1, 2], [5, 2]]);
  expect([c.primary, c.secondary, c.ammo[2], c.burst]).toEqual([3, 2, 0, 0]);
  for (let i = 0; i < 20; i++) step(g, {fire: true});
  expect(c.ammo[3]).toBe(49);
});

test('held triggers exhaust each finite inventory without underflow and Pulse remains available', () => {
  const g = laboratory(), c = g.combat;
  c.pickups = [];
  c.objects[0].hp = c.objects[0].maxHp = 100000;
  for (const w of WEAPONS.slice(2)) {
    c.ammo[w.id] = 1;
    let count = 0;
    for (let i = 0; i < 400; i++) {
      tick(g, {select: w.id, fire: true});
      count += events(g, 'fire').length;
      expect(c.ammo[w.id]).toBeGreaterThanOrEqual(0);
    }
    expect([count, c.ammo[w.id]]).toEqual([1, 0]);
  }
  let pulseCount = 0;
  for (let i = 0; i < 1000; i++) {
    tick(g, {select: 1, fire: true});
    pulseCount += events(g, 'fire').length;
    expect(g.shots.length).toBeLessThanOrEqual(11);
  }
  expect(pulseCount).toBeGreaterThan(70);
  expect(c.ammo).toEqual(Array(8).fill(0));
});

test('at capacity, refusing a shot costs no ammunition and expiry releases all slots', () => {
  const g = laboratory();
  g.shots = Array.from({length: 48}, () => ({
    weapon: 1, pos: g.pos.slice(), vel: [0, 0, -1250], life: 1, power: 1, follow: null,
  }));
  step(g, {select: 7, fire: true});
  expect(events(g, 'fire')).toHaveLength(0);
  expect([g.shots.length, g.combat.ammo[7]]).toEqual([0, 9]);
  step(g, {fire: true});
  expect([g.shots.length, g.combat.ammo[7]]).toEqual([1, 8]);
});

test('fly-through supplies collect once, clear the mark, respect caps and preserve locked slots', () => {
  const g = createGame(seed, 'hammer'), c = g.combat;
  c.pickups = [];
  g.shield = 74;
  g.fuel = 4;
  g.overheat = true;
  for (const kind of ['weapon', 'ammo', 'shield', 'fuel']) {
    cache(c, kind, kind, g.pos.slice(), kind === 'weapon' ? 2 : 0);
  }
  g.waypoint = {pickup: c.pickups[0].id};
  tick(g);
  expect(g.waypoint).toBeNull();
  expect(events(g, 'pickup').map(e => e.kind)).toEqual(['weapon', 'ammo', 'shield', 'fuel']);
  expect(c.unlocked[2]).toBe(true);
  expect(c.ammo).toEqual([0, 0, 100, 0, 23, 0, 0, 0]);
  expect([g.shield, g.fuel, g.overheat]).toEqual([100, 100, false]);
  g.shield = g.fuel = 30;
  tick(g);
  expect(events(g, 'pickup')).toHaveLength(0);
  expect([g.shield, g.fuel, c.ammo[2], c.ammo[4]]).toEqual([30, 30, 100, 23]);
  cache(c, 'ion-rounds', 'ammo', g.pos.slice(), 2);
  tick(g);
  expect([c.ammo[2], c.ammo[4]]).toEqual([120, 23]);
  cache(c, 'all-rounds', 'ammo', g.pos.slice());
  tick(g);
  expect(c.ammo).toEqual([0, 0, 120, 0, 30, 0, 0, 0]);
});

test('a grazing pickup uses the full movement segment and rejects a blocked final sight line', () => {
  const g = laboratory(), c = g.combat, [x, y, z] = g.pos;
  c.pickups = [];
  cache(c, 'repair', 'shield', [x + 47.99, y, z + 2]);
  const previous = [x, y, z + 4];
  expect(Math.hypot(47.99, 2)).toBeGreaterThan(c.pickups[0].radius);
  g.shield = 10;
  g.boxes = [{min: [x + 18, y - 1, z], max: [x + 19, y + 1, z + 2], site: 'screen'}];
  tick(g, {}, previous);
  expect(g.shield).toBe(10);
  g.boxes = [];
  tick(g, {}, previous);
  expect(g.shield).toBe(55);
  tick(g, {}, previous);
  expect(g.shield).toBe(55);
});

test('temporary fields protect against own blast and double launch power for exactly 12 seconds', () => {
  const g = laboratory(), c = g.combat, t = c.objects[0];
  t.pos[2] = g.pos[2] - 70;
  cache(c, 'a', 'guard', g.pos.slice());
  cache(c, 'b', 'power', g.pos.slice());
  tick(g, {secondary: true});
  expect([c.guardUntil, c.powerUntil]).toEqual([1 + 12 * HZ, 1 + 12 * HZ]);
  expect([t.hp, g.shield]).toEqual([182, 100]);
  c.queue.push({kind: 'fuel', pos: g.pos.slice(), due: 12 * HZ, weapon: 4});
  while (g.tick < 12 * HZ) tick(g);
  expect(events(g, 'blast')).toHaveLength(1);
  expect([t.hp, g.shield]).toEqual([176, 100]);
  tick(g, {secondary: true});
  expect(events(g, 'impact')).toHaveLength(1);
  expect([t.hp, g.shield]).toEqual([167, 88]);
});

test('zero shield from a nearby detonation ends the flight and suppresses further fire', () => {
  const g = laboratory(), c = g.combat;
  g.shield = 1;
  c.queue.push({kind: 'fuel', pos: g.pos.slice(), due: 1, weapon: 4});
  step(g, {fire: true});
  expect([g.shield, g.status, g.reason]).toEqual([0, 'lost', 'Shield depleted']);
  expect(events(g, 'fire')).toHaveLength(0);
  step(g, {fire: true});
  expect(g.tick).toBe(1);
  expect(g.events).toHaveLength(0);
});

test('Iron Hammer removes the refinery solids only from the active sortie and chains through two cells', () => {
  const g = createGame(seed, 'hammer'), c = g.combat;
  const t = c.objects.find(o => o.site === 'refinery');
  const before = g.boxes, b = before.find(b => b.site === t.site);
  const top = b.max.map((n, k) => k === 1 ? 1800 : (n + b.min[k]) / 2);
  const bottom = [top[0], 0, top[2]];
  expect(boxContact(before, top, bottom).site).toBe(t.site);
  g.waypoint = {object: t.id};
  const deaths = [], blasts = [];
  for (let i = 0; i < 210; i++) {
    step(g, {secondary: i === 0});
    for (const e of events(g, 'destroy')) deaths.push([e.id, g.tick]);
    for (const e of events(g, 'blast')) blasts.push([e.id, g.tick]);
  }
  expect(g.waypoint).toBeNull();
  expect([c.destroyed, c.kills, c.queue.length]).toEqual([1, 3, 0]);
  expect(t.deadTick).toBe(133);
  expect(deaths.map(d => d[1])).toEqual([133, 160, 160]);
  expect(blasts).toEqual(deaths.map(([id, at]) => [id, at + 27]));
  expect(c.pickups.filter(p => p.kind === 'fuel')).toHaveLength(3);
  expect(g.sites.some(s => s.id === t.site)).toBe(false);
  expect(boxContact(g.boxes, top, bottom)).toBeNull();
  expect(g.boxes.length).toBe(before.filter(b => b.site !== t.site).length);
  expect(g.boxes.every(b => b.site !== t.site)).toBe(true);
  const fresh = createGame(seed, 'hammer');
  expect(boxContact(fresh.boxes, top, bottom).site).toBe(t.site);
  expect(fresh.combat.objects.find(o => o.id === t.id).hp).toBe(t.maxHp);
});

test('each family drops one recoverable supply, including an unlock from a crystal', () => {
  for (const [kind, loot] of Object.entries({
    fuel: 'fuel', power: 'power', relay: 'guard', mine: 'ammo', radar: 'shield', crystal: 'weapon',
  })) {
    const g = createGame(seed, 'hammer'), c = g.combat;
    const t = {...c.objects[0], kind, hp: 1, site: null, pos: g.pos.slice()};
    t.pos[2] -= 70;
    c.objects = [t];
    c.pickups = [];
    step(g, {fire: true});
    expect(events(g, 'destroy')).toHaveLength(1);
    expect(c.pickups).toHaveLength(1);
    const p = c.pickups[0];
    expect([p.kind, p.taken]).toEqual([loot, false]);
    let received = 0;
    for (let i = 0; i < 65; i++) {
      step(g, {fire: true});
      received += events(g, 'pickup').length;
    }
    expect([received, p.taken, c.kills, c.pickups.length]).toEqual([1, true, 1, 1]);
    if (kind === 'crystal') expect([c.unlocked[7], c.ammo[7]]).toEqual([true, 3]);
  }
});

test('a dense four-stage chain queues each dead object at most once and never recurses in one tick', () => {
  const g = laboratory(), c = g.combat;
  const first = {...c.objects[0], kind: 'fuel', hp: 1, maxHp: 1, radius: 1};
  c.objects = [first];
  c.pickups = [];
  // Only adjacent rows are in range. Every cell in a row can ignite
  // every cell in the next row, so duplicate settlement would multiply.
  for (let row = 1; row <= 4; row++) {
    for (let col = 0; col < 16; col++) {
      c.objects.push({...first, id: 'cell-' + row + '-' + col,
        pos: [(col - 7.5) * 4, first.pos[1], first.pos[2] - row * 190]});
    }
  }
  c.total = c.objects.length;
  const dead = new Map(), blasted = new Map(), waves = [];
  for (let i = 0; i < 400; i++) {
    step(g, {fire: i === 0});
    const batch = events(g, 'blast');
    if (batch.length) waves.push([g.tick, batch.length]);
    for (const e of events(g, 'destroy')) {
      expect(dead.has(e.id)).toBe(false);
      dead.set(e.id, g.tick);
    }
    for (const e of batch) {
      expect(blasted.has(e.id)).toBe(false);
      expect(g.tick).toBe(dead.get(e.id) + 27);
      blasted.set(e.id, g.tick);
    }
    expect(c.queue.length).toBeLessThanOrEqual(16);
    expect(c.queue.every(e => e.due > g.tick)).toBe(true);
  }
  expect(waves).toEqual([1, 16, 16, 16, 16].map((n, i) => [first.deadTick + 27 * (i + 1), n]));
  expect([dead.size, blasted.size, c.kills, c.destroyed, c.pickups.length]).toEqual([65, 65, 65, 65, 65]);
  expect(new Set(c.pickups.map(p => p.id)).size).toBe(65);
  expect(c.queue).toHaveLength(0);
});

test('1,000 combat restarts discard active shots, inventory changes, deaths, pending blasts and loot', () => {
  const restart = () => createGame(seed, 'lab', {rangeHP: 4});
  const pristine = JSON.stringify(restart().combat);
  for (let i = 0; i < 1000; i++) {
    const g = restart(), c = g.combat;
    expect(JSON.stringify(c)).toBe(pristine);
    expect([g.tick, g.cooldown, g.events.length, g.shots.length]).toEqual([0, 0, 0, 0]);
    // Move the first projector and overdrive ring onto a short colliding path.
    // Two boosted Ion rounds break the cell. The third remains in flight.
    const t = c.objects[0];
    t.kind = 'fuel';
    t.pos[2] = g.pos[2] - 70;
    c.pickups[0].pos = g.pos.slice();
    for (let n = 0; n < 9; n++) {
      step(g, n ? {} : {select: 2, selectSecondary: 7, fire: true});
      expect(g.shots.length).toBeLessThanOrEqual(1);
      expect(c.ammo[2]).toBeGreaterThanOrEqual(117);
    }
    expect([g.shots.length, c.kills, c.queue.length, c.pickups.length, c.ammo[2]]).toEqual([1, 1, 1, 3, 117]);
    expect(c.pickups[0].taken).toBe(true);
    expect(t.deadTick).toBe(5);
  }
}, 15000);
