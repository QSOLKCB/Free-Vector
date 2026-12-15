// Physical envelopes, independent of scene visibility. See docs/COLLISION.md.
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import { CAPTAIN_ENVELOPES } from './fleet-geometry.js';
import { CELL } from './terrain.js';

// Local metres. The core covers the nacelles. Mirrored pieces cover the fins,
// canards and swept wings. The coverage test clips the rigid model's triangles.
function part(x, y, z, X, Y, Z) {
  return Object.freeze({ min: Object.freeze([x, y, z]), max: Object.freeze([X, Y, Z]) });
}
function pair(x, y, z, X, Y, Z) {
  return [part(x, y, z, X, Y, Z), part(-X, y, z, -x, Y, Z)];
}
export const HULL = Object.freeze([
  part(-.95, -.58, -8.38, .95, .53, -4.49),
  part(-2.11, -.74, -4.54, 2.11, 1.04, -2.98),
  part(-3.02, -1.01, -3.02, 3.02, 1.17, 5.99),
  part(-.83, 1.12, -2.72, .83, 1.74, 2.34),
  ...pair(2.47, 1.12, 1.51, 3.62, 3.02, 4.81),
  ...pair(2.98, -.18, -1.84, 3.43, .16, .11),
  ...pair(2.98, -.34, .05, 4.82, .18, 4.87),
  ...pair(4.78, -.48, 1.48, 6.02, -.02, 4.84),
  ...pair(5.98, -.63, 2.7, 7.33, -.18, 5.35),
]);
const RADIUS = 9.1, BROAD = 9.3, MAX_ARC = .02;

// Structures belong to immutable world instances. Each new array gets its
// own lazy index. The WeakMap retains no instance after its last consumer.
const spatial = new WeakMap();
const bucket = n => Math.floor(n / 256);
function candidates(boxes, a, b, pad) {
  if (boxes.length < 32) return boxes;
  const x0 = bucket(Math.min(a[0], b[0]) - pad), x1 = bucket(Math.max(a[0], b[0]) + pad);
  const z0 = bucket(Math.min(a[2], b[2]) - pad), z1 = bucket(Math.max(a[2], b[2]) + pad);
  if ((x1 - x0 + 1) * (z1 - z0 + 1) > 128) return boxes;
  let cells = spatial.get(boxes);
  if (!cells) {
    if (!Object.isFrozen(boxes)) return boxes;
    cells = new Map();
    for (const box of boxes) {
      // Movers keep a fixed, full travel envelope in the shared index.
      const {min,max} = box.envelope ?? box;
      for (let x = bucket(min[0]); x <= bucket(max[0]); x++) {
        for (let z = bucket(min[2]); z <= bucket(max[2]); z++) {
          const key = x + ',' + z;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(box);
        }
      }
    }
    spatial.set(boxes, cells);
  }
  if (x0 === x1 && z0 === z1) return cells.get(x0 + ',' + z0) ?? [];
  const found = new Set();
  for (let x = x0; x <= x1; x++) {
    for (let z = z0; z <= z1; z++) {
      const list = cells.get(x + ',' + z);
      if (list) for (const box of list) found.add(box);
    }
  }
  return found;
}

// Intersect closed intervals of time. A stationary segment inside is a hit.
function slab({ min, max }, a, b, padding) {
  let enter = 0, exit = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i], lo = min[i] - padding - a[i], hi = max[i] + padding - a[i];
    if (d === 0) {
      if (lo > 0 || hi < 0) return null;
    } else {
      enter = Math.max(enter, (d > 0 ? lo : hi) / d);
      exit = Math.min(exit, (d > 0 ? hi : lo) / d);
      if (enter > exit) return null;
    }
  }
  return enter;
}

// min/max are the current (tick end) coordinates. In that reference
// frame a moving object's start is displaced by the same tick delta.
// Relative motion remains linear, even if both world paths are moving.
function relative(box, a) {
  return box.delta ? a.map((x,i)=>x+box.delta[i]) : a;
}

// Visibility queries also serve instantaneous blasts, camera and AI.
// Use the union bound over the previous tick, so neither the initial
// nor the final panel can be ignored by a non-temporal line of sight.
function intervalBox(box) {
  const {delta,min,max}=box;
  return !delta ? box : {
    min:min.map((n,i)=>n-Math.max(0,delta[i])),
    max:max.map((n,i)=>n-Math.min(0,delta[i]))
  };
}

// Return the struck site as well as time. Tie-break by stable site ID.
export function boxContact(boxes,a,b) {
  let first=null;
  for (const box of candidates(boxes,a,b,0)) {
    const t=slab(box,relative(box,a),b,0);
    if(t!==null&&(!first||t<first.t||(t===first.t&&box.site<first.site)))
      first={t,site:box.site};
  }
  return first;
}

export function boxSweep(boxes, a, b, padding = 0) {
  let first = null;
  for (const box of candidates(boxes, a, b, padding)) {
    const t = slab(intervalBox(box), a, b, padding);
    if (t !== null && (first === null || t < first)) first = t;
  }
  return first;
}

const X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], BASIS = [X, Y, Z];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
const support = (axis, lo, hi) =>
  axis[0] * (axis[0] < 0 ? lo[0] : hi[0]) +
  axis[1] * (axis[1] < 0 ? lo[1] : hi[1]) +
  axis[2] * (axis[2] < 0 ? lo[2] : hi[2]);

// Each terrain triangle extends down indefinitely. This also catches a
// stationary wing already under the surface, not only a boundary crossing.
function prism(p, q, r) {
  const edges = [minus(q, p), minus(r, q), minus(p, r), Y];
  return {
    faces: [X, Z, [1, 0, 1], cross(edges[0], edges[1])], edges,
    range(axis) {
      const u = dot(axis, p), v = dot(axis, q), w = dot(axis, r);
      return [axis[1] > 0 ? -Infinity : Math.min(u, v, w),
              axis[1] < 0 ? Infinity : Math.max(u, v, w)];
    },
  };
}
const sea = { faces: [Y], edges: [], range: () => [-Infinity, 0] };

function nearby(terrain, boxes, a, b, broad) {
  const result = [];
  const floor = Math.min(a[1], b[1]) - broad;
  if (floor <= 0) result.push(sea);
  const start = i => Math.floor((Math.min(a[i], b[i]) - broad) / CELL);
  const end = i => Math.floor((Math.max(a[i], b[i]) + broad) / CELL);
  for (let i = start(0); i <= end(0); i++) {
    for (let j = start(2); j <= end(2); j++) {
      const u = terrain.knot(i, j), v = terrain.knot(i + 1, j);
      const w = terrain.knot(i, j + 1), t = terrain.knot(i + 1, j + 1);
      if (Math.max(u, v, w, t) < floor) continue;
      const x = i * CELL, z = j * CELL;
      const q = [x + CELL, v, z], r = [x, w, z + CELL];
      if (Math.max(u, v, w) >= floor) result.push(prism([x, u, z], q, r));
      if (Math.max(t, v, w) >= floor) result.push(prism([x + CELL, t, z + CELL], q, r));
    }
  }
  for (const box of candidates(boxes, a, b, broad)) {
    if (slab(box, relative(box,a), b, broad) !== null) {
      result.push({
        structure: true, faces: BASIS, edges: BASIS, delta: box.delta,
        range: axis => [support(axis, box.max, box.min), support(axis, box.min, box.max)],
      });
    }
  }
  return result;
}

// Continuous separating-axis test for fixed orientation and linear movement.
// All pieces share the same axes. Project the static object only once per axis.
function sweepPieces(object, axes, a, velocity, pad, start, finish, pieces) {
  const tests = [];
  function project(axis) {
    if (!dot(axis, axis)) return;
    const local = axes.map(e => dot(axis, e));
    const margin = pad * (Math.abs(local[0]) + Math.abs(local[1]) + Math.abs(local[2]));
    const [lo, hi] = object.range(axis);
    const origin = dot(axis, a);
    tests.push({ local, lo: lo - origin - margin, hi: hi - origin + margin, speed: dot(axis, velocity) });
  }
  for (const axis of object.faces) project(axis);
  if (object !== sea) {
    for (const axis of axes) {
      project(axis);
      for (const edge of object.edges) project(cross(axis, edge));
    }
  }
  let earliest = Infinity;
  piece: for (const { min, max } of pieces) {
    let enter = start, exit = Math.min(earliest, finish);
    for (const { local, lo, hi, speed } of tests) {
      const left = lo - support(local, min, max), right = hi - support(local, max, min);
      if (!speed) {
        if (left > 0 || right < 0) continue piece;
      } else {
        enter = Math.max(enter, (speed > 0 ? left : right) / speed);
        exit = Math.min(exit, (speed > 0 ? right : left) / speed);
        if (enter > exit) continue piece;
      }
    }
    earliest = enter;
  }
  return earliest;
}

// The path is a linear centre and shortest-arc SLERP. Freeze each interval at
// its middle orientation, then thicken every box enough to contain its entire
// rotation. Each translation is swept, including both interval endpoints.
export function hullSweep(terrain, boxes, a, b, oldQ, newQ, hull) {
  let first = terrain.sweep(a, b, 8) ?? Infinity;
  let kind = 'terrain';
  const shape = CAPTAIN_ENVELOPES[hull];
  const radius = shape?.radius ?? RADIUS;
  // At an interval of 0.02 radians the rotated midpoint needs at most
  // 2R sin(.005) per face. Inflate the sphere by the diagonal of that pad.
  const broad = shape ? radius * 1.018 + .0001 : BROAD;
  const objects = nearby(terrain, boxes, a, b, broad);
  if (objects.length && first > 0) {
    const from = new Quaternion().fromArray(oldQ), to = new Quaternion().fromArray(newQ);
    const angle = from.angleTo(to), count = Math.max(1, Math.ceil(angle / MAX_ARC));
    const pad = 2 * radius * Math.sin(angle / (4 * count)) + .00001;
    const velocity = minus(b, a);
    for (let i = 0; i < count && i / count < first; i++) {
      const q = new Quaternion().slerpQuaternions(from, to, (i + .5) / count);
      const axes = BASIS.map(e => new Vector3(...e).applyQuaternion(q).toArray());
      for (const object of objects) {
        const origin = relative(object,a);
        const speed = object.delta ? minus(velocity,object.delta) : velocity;
        const t = sweepPieces(object, axes, origin, speed, pad, i / count, (i + 1) / count, shape?.boxes ?? HULL);
        if (t < first) {
          first = t;
          kind = object.structure ? 'structure' : 'terrain';
        }
      }
    }
  }
  return first === Infinity ? null : { t: first, kind };
}
