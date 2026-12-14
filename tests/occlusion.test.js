// Ruleset 3 geometric checks. The reference path uses ray/mesh intersections,
// without calling the production grid walk, slab or sphere entry solvers.
import { expect, test } from 'bun:test';
import { Ray, Sphere, Vector3 } from '../vendor/three/three.core.min.js';
import { createGame, step, HZ } from '../src/sim.js';
import { combatTick, WEAPONS } from '../src/armoury.js';
import { CELL, CHUNK } from '../src/terrain.js';

const forward = new Vector3(0, 0, -1);
const point = (p, v, d) => p.clone().addScaledVector(v, d);
const object = (id, pos, radius = 5) =>
  ({id, pos, radius, kind: 'drone', hp: 100, maxHp: 100, site: null});
const shot = (weapon, pos, vel = [0, 0, -WEAPONS[weapon].speed]) =>
  ({weapon, pos, vel, life: WEAPONS[weapon].life, power: 1, follow: null});

function fixture() {
  const g = createGame(49619, 'lab');
  g.boxes = [];
  g.combat.objects = [];
  g.combat.pickups = [];
  return g;
}

function cast(g, input = {}) {
  g.events.length = 0;
  g.tick++;
  combatTick(g, g.pos, forward, input);
}

// Construct the two triangles of every touched grid square and both
// triangles of every box face. The fixture always starts above ground,
// outside the boxes and outside every target.
function reference(world, start, dir, length, boxes, target) {
  const end = point(start, dir, length);
  const ray = new Ray(start, dir), out = new Vector3();
  let distance = Infinity, kind = 'clear';
  function accept(d, type) {
    if (d >= 0 && d <= length && d < distance) {
      distance = d;
      kind = type;
    }
  }
  function triangle(a, b, c, type) {
    if (ray.intersectTriangle(a, b, c, false, out)) accept(start.distanceTo(out), type);
  }
  if (dir.y < 0) accept(-start.y / dir.y, 'sea');
  const knot = (i, j) => new Vector3(i * CELL, world.knot(i, j), j * CELL);
  for (let i = Math.floor(Math.min(start.x, end.x) / CELL); i <= Math.floor(Math.max(start.x, end.x) / CELL); i++) {
    for (let j = Math.floor(Math.min(start.z, end.z) / CELL); j <= Math.floor(Math.max(start.z, end.z) / CELL); j++) {
      const b = knot(i + 1, j), c = knot(i, j + 1);
      triangle(knot(i, j), b, c, 'terrain');
      triangle(knot(i + 1, j + 1), b, c, 'terrain');
    }
  }
  for (const {min, max} of boxes) {
    const vertices = Array.from({length: 8}, (_, mask) =>
      new Vector3(...min.map((v, i) => mask & (1 << i) ? max[i] : v)));
    for (const [axis, u, v] of [[1, 2, 4], [2, 4, 1], [4, 1, 2]]) {
      for (const s of [0, axis]) {
        triangle(vertices[s], vertices[s | u], vertices[s | v], 'building');
        triangle(vertices[s | u | v], vertices[s | v], vertices[s | u], 'building');
      }
    }
  }
  const shield = new Sphere(new Vector3(...target.pos), target.radius);
  if (ray.intersectSphere(shield, out)) accept(start.distanceTo(out), 'shield');
  return {kind, distance};
}

test('1,000 last-tick impacts agree with independent mesh and shield rays', () => {
  const g = fixture(), seen = new Set();
  const length = WEAPONS[1].speed / HZ;
  for (let i = 0; i < 1000; i++) {
    const x = ((i * 17) % 93 - 46) * CHUNK + (i % 3 - 1) * 1.3;
    const z = ((i * 71) % 93 - 46) * CHUNK + i % 17;
    const a = new Vector3(x, g.terrain.height(x, z) + (i % 2 ? 1.3 : 12), z);
    const dir = new Vector3(Math.cos(i), -.75, Math.sin(i)).normalize();
    const t = object('test', point(a, dir, i % 5 ? 8 : 14).toArray(), 1);
    const boxes = [12, i % 3 ? 4.6 : 10].map((d, j) => {
      const centre = point(a, dir, d).toArray();
      return {site: 'solid-' + j, min: centre.map(v => v - .02), max: centre.map(v => v + .02)};
    });
    if (i % 7 === 0) boxes.pop();
    const ref = reference(g.terrain, a, dir, length, boxes, t);
    seen.add(ref.kind);
    g.boxes = boxes;
    g.combat.objects = [t];
    g.shots = [{...shot(1, a.toArray(), dir.clone().multiplyScalar(WEAPONS[1].speed).toArray()), life: 1}];
    cast(g);
    expect(g.shots.length).toBe(0);
    const event = g.events.find(e => e.type === 'hit' || e.type === 'miss');
    expect(t.hp).toBe(ref.kind === 'shield' ? 99 : 100);
    if (ref.kind === 'clear') expect(event).toBeUndefined();
    else {
      expect(event.type).toBe(ref.kind === 'shield' ? 'hit' : 'miss');
      expect(new Vector3(...event.pos).distanceTo(point(a, dir, ref.distance))).toBeLessThan(1e-7);
    }
  }
  expect([...seen].sort()).toEqual(['building', 'clear', 'sea', 'shield', 'terrain']);
});

test('a Hunter needs uninterrupted line of sight and reaches a distant off-axis core', () => {
  const g = fixture(), t = object('far', [340, 425, -330], 40);
  g.combat.objects = [t];
  g.boxes = [{site: 'baffle', min: [0, 380, 2499.9], max: [180, 460, 2500]}];
  const fly = () => step(g, {select: 5, fire: true});
  for (let i = 0; i < 60; i++) fly();
  expect(g.combat.lock).toBe(0);
  expect(g.shots).toHaveLength(0);
  g.boxes = [];
  for (let i = 0; i < 53; i++) fly();
  expect(g.shots).toHaveLength(0);
  fly();
  expect(g.shots[0].follow).toBe(t.id);
  for (let i = 0; i < WEAPONS[5].life && g.shots.length; i++) {
    expect(Math.hypot(...g.shots[0].vel)).toBeCloseTo(WEAPONS[5].speed, 8);
    step(g);
  }
  expect(t.hp).toBe(100 - WEAPONS[5].damage);
  expect(g.shots).toHaveLength(0);
});

test('a thin overhead beam intercepts the Hunter arc despite clear centreline lock', () => {
  const g = fixture(), t = object('far', [0, 425, 1000]);
  g.combat.objects = [t];
  g.boxes = [{site: 'beam', min: [-30, 431, 2992.99], max: [30, 475, 2993]}];
  for (let i = 0; i < 54; i++) step(g, {select: 5, fire: true});
  expect(g.shots[0].follow).toBe(t.id);
  for (let i = 0; i < 10 && g.shots.length; i++) step(g);
  expect(g.shots).toHaveLength(0);
  const impact = g.events.find(e => e.type === 'miss');
  expect(impact.pos[2]).toBeCloseTo(2993, 8);
  expect(impact.pos[1]).toBeGreaterThan(431);
  expect(t.hp).toBe(100);
});

test('directly destroyed wall still shields its far side from that shockwave', () => {
  const g = fixture(), wall = {...object('wall', [0, 530, 0]), site: 'pad', hp: 3};
  const near = object('near', [50, 425, 60]), far = object('far', [0, 425, -45]);
  g.combat.objects = [wall, near, far];
  g.boxes = [{site: 'pad', min: [-40, 350, 4.99], max: [40, 500, 5]}];
  g.shots = [shot(6, [0, 425, 10])];
  cast(g);
  expect([wall.hp, near.hp, far.hp]).toEqual([0, 92, 100]);
  expect(g.boxes).toHaveLength(0);
  expect(g.events.filter(e => e.type === 'hit').map(e => e.id).sort()).toEqual(['near', 'wall']);
});

test('a real ridge shields the far side of a secondary blast', () => {
  const g = fixture(), centre = [600, 530, 1720];
  const near = object('near', [400, 530, 1720]), far = object('far', [840, 530, 1720]);
  expect(g.terrain.height(720, 1720)).toBeGreaterThan(centre[1]);
  for (const x of [400, 600, 840]) expect(g.terrain.height(x, 1720)).toBeLessThan(centre[1]);
  g.combat.objects = [near, far];
  g.combat.queue.push({id: 'plant', kind: 'power', weapon: 4, due: 1, pos: centre});
  cast(g);
  expect([near.hp, far.hp]).toEqual([91, 100]);
});

test('all seven projectile types retire after the last swept chord', () => {
  const g = fixture();
  g.shots = WEAPONS.slice(1).map(w => shot(w.id, [0, 3000, 2900]));
  const limit = Math.max(...g.shots.map(s => s.life));
  for (let i = 1; i <= limit; i++) {
    cast(g);
    expect(g.shots.map(s => s.weapon)).toEqual(WEAPONS.slice(1).filter(w => w.life > i).map(w => w.id));
    for (const s of g.shots) expect(s.pos[2]).toBeCloseTo(2900 - i * WEAPONS[s.weapon].speed / HZ, 7);
  }
});

test('a stationary plate wins an exact contact tie even after rounding the sphere root', () => {
  const g = fixture(), t = object('flush', [0, 425, 1434], 55);
  g.combat.objects = [t];
  // Sphere and plate both start at z=1489. The separate segment solvers
  // round their entry fractions one last-place unit apart for the Ion shot.
  g.boxes = [{site: 'plate', min: [-60, 365, 1488], max: [60, 485, 1489]}];
  g.shots = [shot(2, [0, 425, 1500])];
  cast(g);
  expect(t.hp).toBe(100);
  expect(g.events.map(e => e.type)).toEqual(['miss']);
  // Move the sphere a millimetre forward. The plate can no longer block it.
  t.pos[2] += .001;
  g.shots = [shot(2, [0, 425, 1500])];
  cast(g);
  expect(t.hp).toBe(99);
  expect(g.events.map(e => e.type)).toEqual(['hit']);
});

test('Hunter lock has a finite range and a newly obscured flight stays ballistic', () => {
  const g = fixture(), t = object('remote', [0, 425, -500.01]);
  g.combat.objects = [t];
  cast(g);
  expect(g.combat.focus).toBeNull();
  t.pos[2] = -500;
  for (let i = 0; i < 54; i++) cast(g);
  expect(g.combat.lock).toBe(1);
  cast(g, {select: 5, fire: true});
  const missile = g.shots[0], heading = missile.vel.slice();
  expect(missile.follow).toBe(t.id);
  g.boxes = [{site: 'shutter', min: [-100, 350, 2949.9], max: [100, 580, 2950]}];
  cast(g);
  expect(missile.follow).toBeNull();
  expect(g.combat.lock).toBe(0);
  expect(missile.vel).toEqual(heading);
  for (let i = 0; i < 24 && g.shots.length; i++) cast(g);
  expect(g.shots.length).toBe(0);
  expect(g.events.find(e => e.type === 'miss').pos[2]).toBeCloseTo(2950, 8);
  expect(t.hp).toBe(100);
});

test('terrain wins a site roof tie before site damage is attributed', () => {
  const g = fixture(), x = 1338, z = 55074, h = g.terrain.height(x, z);
  const t = {...object('flush', [x + 10, h + 200, z]), site: 'plant'};
  g.combat.objects = [t];
  const roof = {site: 'plant', min: [x - 15, h - 10, z - 15], max: [x + 15, h, z + 15]};
  g.boxes = [roof];
  const dive = () => {
    g.shots = [shot(3, [x, h + 4, z], [0, -WEAPONS[3].speed, 0])];
    cast(g);
  };
  dive();
  expect(g.events.map(e => e.type)).toEqual(['miss']);
  expect(t.hp).toBe(100);
  roof.max[1] += .001;
  dive();
  expect(g.events.map(e => e.type)).toEqual(['hit']);
  expect(t.hp).toBe(100 - WEAPONS[3].damage);
});
