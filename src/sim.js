// Authoritative rules. All lengths are metres, all angles are radians.
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import { createTerrain } from './terrain.js';

export const HZ = 120;
export const LIMITS = Object.freeze({
  extent: 9000, ceiling: 4000, clearance: 8, seconds: 150,
  min: 65, max: 330, boost: 620, acceleration: 175, braking: 235, ignition: 440,
});
export const PULSE = Object.freeze({ speed: 1250, lifetime: 144, interval: 14, cone: Math.PI / 45 });
const ROUTE = [
  [0, 215, 2150], [170, 243, 600], [-155, 190, -900], [185, 255, -2410], [0, 215, -3840],
];
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const bounded = (x, limit = 1) => Number.isFinite(x) ? Math.max(-limit, Math.min(x, limit)) : 0;
const approach = (x, to, amount) => x + bounded(to - x, amount);
const point = (a, b, t) => a.map((v, i) => v + t * (b[i] - v));
const advance = (a, velocity) => a.map((v, i) => v + velocity[i] / HZ);
const event = (g, type, pos) => g.events.push({ type, pos: pos.slice() });

export function createClock() {
  let debt = 0;
  return {
    reset() { debt = 0; },
    advance(elapsedSeconds, update) {
      // Keep the fractional tick, drop excess wall time after a suspension.
      debt += Math.max(0, bounded(elapsedSeconds, 0.25)) * HZ;
      const ticks = Math.floor(debt + 1e-9);
      debt = Math.max(0, debt - ticks);
      for (let i = 0; i < ticks; ++i) update();
      return debt;
    },
  };
}

export function createGame(seed = 1, mode = 'training') {
  if (mode !== 'training' && mode !== 'free') throw new RangeError('Unknown flight mode');
  return {
    seed: seed >>> 0, terrain: createTerrain(seed >>> 0), mode,
    tick: 0, status: 'flying', reason: '', remaining: mode === 'training' ? LIMITS.seconds : 0,
    pos: [0, 215, 3100], q: [0, 0, 0, 1], axes: [0, 0, 0],
    speed: 155, throttle: (155 - LIMITS.min) / (LIMITS.max - LIMITS.min),
    shield: 100, fuel: 100, boosting: false, overheat: false,
    targets: mode === 'free' ? [] : ROUTE.map((p, i) => ({ id: i + 1, pos: p.slice(), radius: 31, hp: 3 })),
    shots: [], cooldown: 0, events: [],
  };
}

function finish(g, status, reason) {
  g.status = status;
  g.reason = reason;
  event(g, status, g.pos);
}

function steer(g, input) {
  const q = new Quaternion().fromArray(g.q);
  const rotation = new Quaternion();
  const desired = [input.pitch, input.yaw, input.roll];
  for (let i = 0; i < 3; ++i) {
    const command = bounded(desired[i]);
    g.axes[i] = approach(g.axes[i], command, (command ? 10 : 20) / HZ);
  }
  const [pitch, yaw, roll] = g.axes;
  // Postmultiplication rotates around the pilot's current axes, even inverted.
  q.multiply(rotation.setFromAxisAngle(Y, -yaw * 1.8 / HZ - bounded(input.dx, Math.PI)));
  q.multiply(rotation.setFromAxisAngle(X, pitch * 2 / HZ + bounded(input.dy, Math.PI)));
  q.multiply(rotation.setFromAxisAngle(Z, -roll * 3.4 / HZ));
  const nose = new Vector3(0, 0, -1).applyQuaternion(q);
  if (input.level && !roll && Math.abs(nose.y) < 0.98) {
    const bank = Math.atan2(X.clone().applyQuaternion(q).y, Y.clone().applyQuaternion(q).y);
    q.multiply(rotation.setFromAxisAngle(Z, -bounded(3 * bank, 1.6) / HZ));
  }
  q.normalize().toArray(g.q);
  return nose.normalize();
}

function engines(g, input) {
  const { min, max, boost, ignition, acceleration, braking } = LIMITS;
  g.throttle = Math.max(0, bounded(g.throttle + bounded(input.throttle) * 0.8 / HZ));
  g.boosting = !!input.boost && !g.overheat && g.fuel > 0;
  if (g.boosting) {
    g.fuel = Math.max(0, g.fuel - 20 / HZ);
    if (g.fuel < 1e-9) {
      g.overheat = true;
      g.fuel = 0;
    }
  } else {
    g.fuel = Math.min(100, g.fuel + 8 / HZ);
    if (g.fuel >= 25) g.overheat = false;
  }
  const desired = g.boosting ? boost : min + g.throttle * (max - min);
  g.speed = approach(g.speed, desired, (g.boosting ? ignition : desired > g.speed ? acceleration : braking) / HZ);
}

function move(g, nose) {
  const { extent, ceiling, clearance, max } = LIMITS;
  const start = g.pos;
  const end = advance(start, nose.clone().multiplyScalar(g.speed).toArray());
  const ground = g.terrain.sweep(start, end, clearance);
  let edge = Infinity;
  for (let i = 0; i < 3; ++i) {
    const hi = i === 1 ? ceiling : extent;
    if (end[i] > hi || end[i] < -extent) {
      edge = Math.min(edge, ((end[i] > hi ? hi : -extent) - start[i]) / (end[i] - start[i]));
    }
  }
  if (edge < (ground ?? Infinity)) {
    g.pos = point(start, end, edge);
    return finish(g, 'lost', 'Outside flight zone');
  }
  if (ground === null) {
    g.pos = end;
    return;
  }
  g.pos = point(start, end, ground);
  event(g, 'impact', g.pos);
  const altitude = ([x, y, z]) => y - g.terrain.height(x, z);
  const closure = (altitude(start) - altitude(end)) * HZ / g.speed;
  const hard = g.speed > max || closure >= 0.25;
  g.shield = Math.max(0, g.shield - (hard ? 100 : 34));
  if (!g.shield) return finish(g, 'lost', 'Terrain impact');

  // A glancing contact spends shield, stops at the surface and deflects the nose.
  g.pos[1] += 0.05;
  const rebound = nose.clone().setY(Math.max(0.45, nose.y)).normalize();
  const q = new Quaternion().setFromUnitVectors(nose, rebound);
  q.multiply(new Quaternion().fromArray(g.q)).normalize().toArray(g.q);
  nose.copy(rebound);
}

function fire(g, nose, assist) {
  let direction = nose;
  if (assist) {
    let closest = PULSE.speed * PULSE.lifetime / HZ;
    for (const target of g.targets) {
      if (target.hp <= 0) continue;
      const delta = new Vector3().fromArray(target.pos).sub(new Vector3().fromArray(g.pos));
      const distance = delta.length();
      if (distance <= closest && delta.normalize().dot(nose) >= Math.cos(PULSE.cone)
          && g.terrain.sweep(g.pos, target.pos) === null) {
        direction = delta;
        closest = distance;
      }
    }
  }
  g.shots.push({ pos: g.pos.slice(), vel: direction.clone().multiplyScalar(PULSE.speed).toArray(), life: PULSE.lifetime });
  g.cooldown = PULSE.interval;
  event(g, 'fire', g.pos);
}

// First root of |a + t(b-a) - centre|² = r². A launch inside the shield hits at t=0.
export function sphereEntry(a, b, centre, radius) {
  const offset = new Vector3().fromArray(a).sub(new Vector3().fromArray(centre));
  const delta = new Vector3().fromArray(b).sub(new Vector3().fromArray(a));
  const c = offset.lengthSq() - radius * radius;
  if (c <= 0) return 0;
  const p = offset.dot(delta);
  if (p >= 0) return null;
  const disc = p * p - delta.lengthSq() * c;
  if (disc < 0) return null;
  const t = c / (-p + Math.sqrt(disc));
  return t <= 1 ? t : null;
}

function pulses(g) {
  let keep = 0;
  for (const shot of g.shots) {
    const end = advance(shot.pos, shot.vel);
    let first = g.terrain.sweep(shot.pos, end) ?? Infinity;
    let hit = null;
    for (const target of g.targets) {
      if (target.hp <= 0) continue;
      const t = sphereEntry(shot.pos, end, target.pos, target.radius);
      if (t !== null && t < first) {
        first = t;
        hit = target;
      }
    }
    if (hit) {
      hit.hp--;
      event(g, 'hit', point(shot.pos, end, first));
      if (!hit.hp) event(g, 'destroy', hit.pos);
    } else if (first === Infinity && --shot.life > 0) {
      shot.pos = end;
      g.shots[keep++] = shot;
    }
  }
  g.shots.length = keep;
}

export function step(g, input = {}) {
  g.events.length = 0;
  if (g.status !== 'flying') return;
  g.tick++;
  if (g.mode === 'training') g.remaining = (LIMITS.seconds * HZ - g.tick) / HZ;
  const nose = steer(g, input);
  engines(g, input);
  move(g, nose);
  if (g.status !== 'flying') return;
  if (g.cooldown > 0) g.cooldown--;
  if (input.fire && !g.cooldown) fire(g, nose, input.assist !== false);
  pulses(g);
  if (g.mode === 'training') {
    if (g.targets.every(target => !target.hp)) finish(g, 'won', 'All five drones destroyed');
    else if (!g.remaining) finish(g, 'lost', 'Time expired');
  }
}
