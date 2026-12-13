import { test, expect } from 'bun:test';
import { Box3, Euler, Quaternion, Ray, Vector3 } from '../vendor/three/three.core.min.js';
import { HULL, hullSweep, boxSweep } from '../src/hull.js';
import { CELL, CHUNK, createTerrain } from '../src/terrain.js';
import { createShip } from '../src/ship.js';
import { createGame, step } from '../src/sim.js';

const level = [0, 0, 0, 1], inverted = [0, 0, 1, 0];
const box = (min, max) => ({ min, max });
const still = (terrain, boxes, p, q = level) => hullSweep(terrain, boxes, p, p, q, q);
const sea = {
  knot: () => -100,
  sweep: (a, b, h) => a[1] <= h ? 0 : b[1] <= h ? (h - a[1]) / (b[1] - a[1]) : null,
};

function corners({ min, max }) {
  return Array.from({ length: 8 }, (_, k) => min.map((x, j) => k & (1 << j) ? max[j] : x));
}

// Split convex patches until each whole polygon fits a single solid box.
// Merely checking the original vertices would miss an uncovered triangle interior.
function covered(points, planes) {
  if (HULL.some(({ min, max }) => points.every(p => p.every((v, k) => v >= min[k] && v <= max[k])))) {
    return true;
  }
  for (let i = 0; i < planes.length; i++) {
    const [axis, cut] = planes[i];
    if (!points.some(p => p[axis] < cut) || !points.some(p => p[axis] > cut)) continue;
    const left = [], right = [];
    points.forEach((p, k) => {
      const q = points[(k + 1) % points.length];
      const a = p[axis] - cut, b = q[axis] - cut;
      if (a <= 0) left.push(p);
      if (a >= 0) right.push(p);
      if (a * b < 0) {
        const meet = p.map((v, j) => v + (q[j] - v) * a / (a - b));
        left.push(meet);
        right.push(meet);
      }
    });
    return covered(left, planes.slice(i + 1)) && covered(right, planes.slice(i + 1));
  }
  return false;
}

// A witness vertex for the entire cell. The cell radius accounts for every
// point between cell centres, so this is a spatial upper bound, not a sample.
function maxOverreach(vertices) {
  let worst = 0;
  for (const { min, max } of HULL) {
    const count = max.map((x, i) => Math.ceil((x - min[i]) / .5));
    const width = max.map((x, i) => (x - min[i]) / count[i]);
    const radius = Math.hypot(...width) / 2;
    for (let i = 0; i < count[0]; i++) {
      for (let j = 0; j < count[1]; j++) {
        for (let k = 0; k < count[2]; k++) {
          const [x, y, z] = [i, j, k].map((n, d) => min[d] + (n + .5) * width[d]);
          let best = Infinity;
          for (const v of vertices) {
            best = Math.min(best, (v[0]-x)**2 + (v[1]-y)**2 + (v[2]-z)**2);
          }
          worst = Math.max(worst, Math.sqrt(best) + radius);
        }
      }
    }
  }
  return worst;
}

test('every rigid Kestrel triangle is covered, including cockpit, lights, fins and tail', () => {
  const planes = [[2, -4.52], [2, -3], [1, 1.15], [2, .08],
    ...[-6,-4.8,-3.45,-3,-1.4,1.4,3,3.45,4.8,6].map(x => [0, x])];
  // Canvas operations only generate colours. Construct the real model without a GPU.
  const previous = globalThis.document;
  const context = new Proxy({}, { get: () => () => context });
  globalThis.document = { createElement: () => ({ getContext: () => context }) };
  let ship;
  try {
    ship = createShip();
  } finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
  ship.group.updateMatrixWorld(true);
  let count = 0;
  const unique = new Map();
  for (const mesh of ship.group.children.filter(m => m.isMesh)) {
    const pos = mesh.geometry.attributes.position;
    expect(mesh.geometry.index).toBeNull();
    for (let i = 0; i < pos.count; i += 3) {
      const triangle = [i, i+1, i+2].map(k =>
        new Vector3().fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld).toArray());
      expect(covered(triangle, planes)).toBe(true);
      for (const p of triangle) unique.set(p.join(','), p);
      count++;
    }
  }
  ship.dispose();
  expect(count).toBe(1804);
  expect(Math.max(...HULL.flatMap(corners).map(v => Math.hypot(...v)))).toBeLessThan(9.1);
  expect(maxOverreach([...unique.values()])).toBeLessThan(1.80);
});

test('FV-001 reproduced wing-tip miss at 620 m/s now stops before penetration', () => {
  const terrain = createTerrain(49619);
  const a = [415, 105.84429408750573, 1780], b = [415, a[1], 1780 - 620 / 120];
  expect(terrain.sweep(a, b, 8)).toBeNull();
  expect(b[1] - .60904 - terrain.height(422.28, b[2] + 5.33)).toBeCloseTo(-.5, 5);
  // The leading vertex on that section penetrated even farther in the baseline.
  expect(b[1] - .60904 - terrain.height(422.28, b[2] + 4.03)).toBeCloseTo(-2.04268, 5);
  expect(still(terrain, [], a)).toBeNull();
  const hit = hullSweep(terrain, [], a, b, level, level);
  expect(hit.kind).toBe('terrain');
  expect(hit.t).toBeGreaterThan(0);
  expect(hit.t).toBeLessThan(1);
  expect(a[1] - .60904).toBeGreaterThan(terrain.height(422.28, a[2] + 5.33 - hit.t * 620 / 120));
  const g = createGame(49619, 'free');
  g.pos = a.slice();
  g.speed = 620;
  step(g, { boost: true });
  expect(g.reason).toBe('Terrain impact');
  expect(still(g.terrain, g.boxes, g.pos, g.q)).toBeNull();
});

test('an intervening ridge catches only the outer wing between two clear poses on a chunk seam', () => {
  // The centre stays at x = CHUNK and y = 110. Its ground never exceeds 100.
  const ridge = {
    knot: (i, j) => 100 + 1.45 * (i * CELL - CHUNK) - 8 * Math.abs(j * CELL),
    sweep: () => null,
  };
  const a = [CHUNK, 110, -2.02], b = [CHUNK, 110, -2.02 - 620 / 120];
  expect(still(ridge, [], a)).toBeNull();
  expect(still(ridge, [], b)).toBeNull();
  const hit = hullSweep(ridge, [], a, b, level, level);
  expect(hit.kind).toBe('terrain');
  expect(hit.t).toBeGreaterThan(0);
  expect(hit.t).toBeLessThan(.5);
});

test('full half-roll crosses a gantry even though both endpoint poses clear it', () => {
  const a = [0, 80, 0], b = [0, 80, -620 / 120];
  const gantry = [box([.3, 87, 1], [.7, 87.1, 2])];
  expect(still(sea, gantry, a)).toBeNull();
  expect(still(sea, gantry, b, inverted)).toBeNull();
  const hit = hullSweep(sea, gantry, a, b, level, inverted);
  expect(hit.kind).toBe('structure');
  expect(hit.t).toBeGreaterThan(0);
  expect(hit.t).toBeLessThanOrEqual(.5);
  const higher = [box([.3, 87.6, 1], [.7, 87.8, 2])];
  expect(hullSweep(sea, higher, a, b, level, inverted)).toBeNull();
  expect(hullSweep(sea, gantry, a, b, level, [0,0,0,-1])).toBeNull();
});

test('mixed-axis turns catch a point on each rotating corner at an interior time', () => {
  const a = [63960, 156, -63837];
  HULL.flatMap(corners).forEach((local, i) => {
    // Construct a known encounter with axis-angle rotation independently
    // of the collision routine's shortest-arc quaternion interpolation.
    const start = new Quaternion().setFromEuler(new Euler(i*.03, i*.7, -i*.81));
    const axis = new Vector3(Math.sin(i), Math.cos(i), Math.sin(i*.13)).normalize();
    const angle = .001 + (i * .291) % 3.14, t = (1 + (i * 83) % 990) / 1000;
    const end = start.clone().multiply(new Quaternion().setFromAxisAngle(axis, angle));
    const travel = new Vector3(0, 0, -(65 + (i * 183.87) % 555) / 120).applyQuaternion(end);
    const b = new Vector3(...a).add(travel).toArray();
    const p = new Vector3(...local).applyAxisAngle(axis, t * angle).applyQuaternion(start)
      .addScaledVector(travel, t).add(new Vector3(...a)).toArray();
    const hit = hullSweep(sea, [box(p, p)], a, b, start.toArray(), end.toArray());
    expect(hit.kind).toBe('structure');
    expect(hit.t).toBeLessThanOrEqual(t);
  });
});

test('fin and exhaust bell contact depend on orientation, including inversion', () => {
  for (const [x,y,z] of [[3.5, 2.92, 4.2], [-3.5, 2.92, 4.2], [2.5, 0, 5.97]]) {
    const point = [x, 85 + y, z];
    expect(still(sea, [box(point, point)], [0, 85, 0])).toEqual({ t: 0, kind: 'structure' });
    if (y > 0) expect(still(sea, [box(point, point)], [0, 85, 0], inverted)).toBeNull();
  }
});

test('vertical and inverted dives protect the nose ahead of the arcade clearance', () => {
  const s = Math.SQRT1_2, a = [0, 12, 0], b = [0, 12 - 620 / 120, 0];
  for (const q of [[-s, 0, 0, s], [0, s, s, 0]]) {
    const hit = hullSweep(sea, [], a, b, q, q);
    expect(hit.kind).toBe('terrain');
    expect(hit.t).toBeCloseTo((12 - 8.38001) / (620 / 120), 6);
  }
  expect(hullSweep(sea, [], a, b, level, level).t).toBeCloseTo(4 / (620 / 120), 10);
});

test('grazing a thin plate from 65 to 620 m/s, with independent nose contact fractions', () => {
  for (let speed = 65; speed <= 620; speed++) {
    const d = speed / 120;
    const a = [-64000, 88, 0], b = [-64000, 88, -d];
    const wall = [box([-63999.05, 88, -8.39 - d/2], [-63998, 89, -8.38 - d/2])];
    const hit = hullSweep(sea, wall, a, b, level, level);
    expect(hit.kind).toBe('structure');
    expect(hit.t).toBeCloseTo(.5 - .00001 / d, 8);
    wall[0].min[0] += .001;
    expect(hullSweep(sea, wall, a, b, level, level)).toBeNull();
  }
});

test('independent corner support on affine slopes across positive and negative chunk boundaries', () => {
  const points = HULL.flatMap(corners);
  for (let i = 0; i < 128; i++) {
    const x = (i % 99 - 49) * CHUNK, z = (i % 39 - 19) * CHUNK;
    const q = new Quaternion().setFromEuler(new Euler(i * .83, i * .37, i * .18));
    const u = 4 * Math.cos(i), v = 4 * Math.sin(i);
    const highest = Math.max(8, ...points.map(p => {
      const r = new Vector3(...p).applyQuaternion(q);
      return u*r.x + v*r.z - r.y;
    }));
    const slope = {
      knot: (ix, iz) => 700 + u*(ix*CELL - x) + v*(iz*CELL - z),
      sweep: (a, b, h) => b[1] > 700 + h ? null : (a[1] - 700 - h) / (a[1] - b[1]),
    };
    const hit = hullSweep(slope, [], [x, 702 + highest, z], [x, 698 + highest, z], q.toArray(), q.toArray());
    expect(hit.kind).toBe('terrain');
    expect(hit.t).toBeCloseTo(.5, 4);
  }
});

test('independent point rays agree with indexed structures, tangencies and padded camera path', () => {
  const boxes = Object.freeze(Array.from({ length: 100 }, (_, i) => {
    const x = (i - 50) * 256;
    return box([x-3, 20, -3], [x+5, 90, 7]);
  }));
  for (let i = 0; i < 100; i++) {
    const x = (i - 50) * 256;
    const a = [x-80, 20 + i, -100], b = [x+80, 20 + i, 100];
    const origin = new Vector3(...a), delta = new Vector3(...b).sub(origin);
    const ray = new Ray(origin, delta.clone().normalize());
    const times = boxes.map(({ min, max }) => {
      const point = ray.intersectBox(new Box3(new Vector3(...min), new Vector3(...max)), new Vector3());
      return point ? point.distanceTo(origin) / delta.length() : Infinity;
    });
    const reference = Math.min(...times);
    if (reference > 1) expect(boxSweep(boxes, a, b)).toBeNull();
    else expect(boxSweep(boxes, a, b)).toBeCloseTo(reference, 10);
  }
  expect(boxSweep(boxes, [0, 90, 0], [0, 90, 0])).toBe(0);
  expect(boxSweep(boxes, [0, 91, 0], [0, 91, 0])).toBeNull();
  expect(boxSweep(boxes, [0, 91, 0], [0, 91, 0], 1)).toBe(0);
  expect(boxSweep(boxes.slice(0, 49), [0, 90, 0], [0, 90, 0])).toBeNull();
});

test('the same narrow barrier stops the pulse first and then the airframe', () => {
  for (const assist of [true, false]) {
    const g = createGame(49619);
    g.boxes = [box([-5, 200, 3079.999], [5, 230, 3080])];
    g.targets[0].pos = [0, 215, 3010];
    step(g, { fire: true, assist });
    expect(g.shots.length).toBe(1);
    step(g);
    expect(g.shots.length).toBe(0);
    for (let i = 0; i < 15; i++) step(g);
    expect(g.reason).toBe('Structure impact');
    expect(g.pos[2]).toBeGreaterThan(3088.38);
    expect(g.targets[0].hp).toBe(3);
  }
});
