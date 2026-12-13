import { describe, expect, test } from 'bun:test';
import { createClock, createClassic as createGame, HZ, LIMITS, PULSE, sphereEntry, step } from '../src/sim.js';
import { pilot, receipt, record, replay, snapshot } from '../src/replay.js';

function run(g, n, input = {}) {
  for (let i = 0; i < n; i++) step(g, input);
}

const near = (a, b) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i], 8));
const types = g => g.events.map(e => e.type);

describe('airframe', () => {
  test('vertical climb, full pitch loop and inversion without a world-up clamp', () => {
    const g = createGame(1);
    const d = 155 / HZ;
    for (const [i, p] of [
      [0, [0, 215 + d, 3100]], [1, [0, 215 + d, 3100 + d]],
      [2, [0, 215, 3100 + d]], [3, [0, 215, 3100]],
    ]) {
      step(g, { dy: Math.PI / 2 });
      near(g.pos, p);
      if (i === 1) near(g.q, [1, 0, 0, 0]);
    }
    near(g.q, [0, 0, 0, -1]);
  });

  test('roll changes local yaw direction, explicit levelling restores bank', () => {
    const g = createGame(1);
    g.q = [0, 0, -1, 0];
    step(g, { dx: Math.PI / 2 });
    near(g.pos, [-155 / HZ, 215, 3100]);
    const h = createGame(1);
    run(h, 35, { roll: 1 });
    run(h, 15);
    expect(h.q[2]).toBeLessThan(-0.3);
    run(h, 300, { level: true });
    expect(Math.abs(h.q[2])).toBeLessThan(0.001);
    near([h.pos[0], h.pos[1]], [0, 215]);
  });

  test('nonzero cruise, bounded acceleration and depletion with recharge hysteresis', () => {
    const g = createGame(1);
    run(g, HZ * 2, { throttle: -1 });
    expect(g.speed).toBe(LIMITS.min);
    run(g, HZ * 2, { throttle: 1 });
    expect(g.speed).toBe(LIMITS.max);
    run(g, HZ * 5, { boost: true });
    expect(g.speed).toBe(LIMITS.boost);
    expect(g.fuel).toBe(0);
    step(g, { boost: true });
    expect(g.boosting).toBe(false);
    expect(g.fuel).toBeGreaterThan(0);
    run(g, HZ * 4);
    step(g, { boost: true });
    expect(g.boosting).toBe(true);
    expect(g.speed).toBeCloseTo(LIMITS.max + LIMITS.ignition / HZ);
  });

  test('long mixed-axis flight stays finite, unit length and bounded', () => {
    const g = createGame(1, 'free');
    run(g, 1, { dx: NaN, dy: Infinity, pitch: NaN, throttle: Infinity });
    let worst = 0;
    for (let i = 0; i < 24000; i++) {
      // A repeated circle in a bounded area, alternating left and right banks.
      step(g, { dx: .04, dy: .001, roll: (i % 120 < 60 ? .25 : -.25), boost: i % 120 < 50 });
      worst = Math.max(worst, Math.abs(Math.hypot(...g.q) - 1));
      if (!g.pos.every(Number.isFinite) || g.speed < LIMITS.min || g.speed > LIMITS.boost
          || g.fuel < 0 || g.fuel > 100) throw Error('bounds');
    }
    expect(g.tick).toBe(24001);
    expect(g.status).toBe('flying');
    expect(worst).toBeLessThan(1e-12);
  });

  test('zone crossing stops at the boundary and settles once', () => {
    const g = createGame(1);
    g.pos[1] = LIMITS.ceiling - 0.2;
    step(g, { dy: Math.PI / 2 });
    expect(g.pos[1]).toBe(LIMITS.ceiling);
    expect(types(g)).toEqual(['lost']);
    step(g, { fire: true });
    expect(types(g)).toEqual([]);
    expect(g.tick).toBe(1);
  });

  test('high-speed dive stops at swept clearance, a glancing scrape rebounds', () => {
    const g = createGame(1);
    g.pos[1] = LIMITS.clearance + 2;
    g.speed = LIMITS.boost;
    step(g, { dy: -Math.PI / 2, boost: true, fire: true });
    expect(g.pos[1]).toBeCloseTo(LIMITS.clearance);
    expect(g.shield).toBe(0);
    expect(types(g)).toEqual(['impact', 'lost']);
    const h = createGame(1);
    h.pos[1] = LIMITS.clearance + 0.05;
    step(h, { dy: -0.1 });
    expect(h.shield).toBe(66);
    expect(types(h)).toEqual(['impact']);
    run(h, 12);
    expect(h.pos[1]).toBeGreaterThan(LIMITS.clearance + 5);
    expect(h.status).toBe('flying');
  });
});

describe('practice range', () => {
  test('segment intersection includes tangency, launch inside and an entire crossed shield', () => {
    const c = [0, 0, 0];
    expect(sphereEntry([-10, 0, 0], [10, 0, 0], c, 1)).toBeCloseTo(0.45);
    expect(sphereEntry([-1, 1, 0], [1, 1, 0], c, 1)).toBeCloseTo(0.5);
    expect(sphereEntry(c, c, c, 1)).toBe(0);
    expect(sphereEntry([-10, 1.01, 0], [10, 1.01, 0], c, 1)).toBeNull();
    expect(sphereEntry([-10, 0, 0], [-2, 0, 0], c, 1)).toBeNull();
  });

  test('a real ridge blocks assisted and unassisted shots even with both endpoints clear', () => {
    for (const assist of [true, false]) {
      const g = createGame(1);
      g.pos = [-160, 215, 3100];
      g.targets[0].pos = [1240, 215, 3100];
      expect(g.terrain.height(1240, 3100)).toBeLessThan(184);
      expect(g.terrain.sweep(g.pos, g.targets[0].pos)).toBeGreaterThan(0);
      step(g, { dx: Math.PI / 2, fire: true, assist });
      run(g, PULSE.lifetime);
      expect(g.shots).toHaveLength(0);
      expect(g.targets[0].hp).toBe(3);
    }
  });

  test('first contact wins, including terrain ties, no duplicate damage', () => {
    for (const ground of [0.25, 0.5, 0.75, null]) {
      const g = createGame(1);
      // Isolate impact priority on a synthetic segment. Include a second shield behind it.
      g.terrain.sweep = (_a, _b, clearance) => clearance ? null : ground;
      g.targets[0].pos = [0, 100, -36];
      g.targets[1].pos = [0, 100, -37];
      g.shots.push({ pos: [0, 100, 0], vel: [0, 0, -10 * HZ], life: 1 });
      step(g);
      const hit = ground === null || ground > 0.5;
      expect(types(g)).toEqual(hit ? ['hit'] : []);
      expect(g.targets[0].hp).toBe(hit ? 2 : 3);
      expect(g.targets[1].hp).toBe(3);
      expect(g.shots).toHaveLength(0);
    }
  });

  test('assist changes launch direction, damage waits for physical impact', () => {
    for (const assist of [true, false]) {
      const g = createGame(1);
      step(g, { dx: .06, fire: true, assist });
      expect(types(g)).toEqual(['fire']);
      expect(g.targets[0].hp).toBe(3);
      run(g, 100);
      expect(g.targets[0].hp).toBe(assist ? 2 : 3);
    }
  });

  test('free flight has no objectives and sustained fire has a strict bound', () => {
    const g = createGame(1, 'free');
    let peak = 0, fired = 0;
    for (let i = 0; i < 3000; ++i) {
      step(g, { fire: true });
      peak = Math.max(peak, g.shots.length);
      fired += Number(types(g).includes('fire'));
    }
    expect(fired).toBe(Math.ceil(3000 / PULSE.interval));
    expect(peak).toBe(Math.ceil(PULSE.lifetime / PULSE.interval));
    expect(g.targets).toHaveLength(0);
    expect(g.status).toBe('flying');
    run(g, PULSE.lifetime);
    expect(g.shots).toHaveLength(0);
  });

  test('timeout, no win by waiting or holding fire on the initial bearing', () => {
    const g = createGame(1);
    run(g, HZ * LIMITS.seconds, { yaw: 1 });
    expect(g.reason).toBe('Time expired');
    expect(g.remaining).toBe(0);
    expect(types(g)).toEqual(['lost']);
    const h = createGame(1);
    run(h, HZ * 48, { fire: true });
    expect(h.targets[0].hp).toBe(0);
    expect(h.targets[1].hp).toBe(3);
    expect(h.status).toBe('flying');
  });

  test('keyboard-only pilot finishes without aim assist or direct mouse deltas', () => {
    const g = createGame(49619);
    // Second, right-turn ticks, pitch-up ticks. Negative durations use the opposite key.
    const turns = [[0, 0, 0], [1, 9, 3], [5, -15, -5], [10, 17, 6], [14, -12, -5]];
    for (let i = 0; i < 20 * HZ && g.status === 'flying'; i++) {
      const [start, yaw, pitch] = turns.findLast(([second]) => second * HZ <= i);
      const key = ticks => i - start * HZ < Math.abs(ticks) ? Math.sign(ticks) : 0;
      step(g, { fire: true, throttle: 1, yaw: key(yaw), pitch: key(pitch), assist: false });
    }
    expect(g.status).toBe('won');
  });

  test('recorded controls alone destroy all drones, each settles once', () => {
    const g = createGame(1);
    const counts = { hit: 0, destroy: 0, won: 0 };
    for (let i = 0; i < 25 * HZ; i++) {
      step(g, pilot(g));
      for (const e of g.events) if (e.type in counts) counts[e.type]++;
    }
    expect(g.status).toBe('won');
    expect(g.targets.map(t => t.hp)).toEqual([0, 0, 0, 0, 0]);
    expect(counts).toEqual({ hit: 15, destroy: 5, won: 1 });
  });
});

describe('time and state isolation', () => {
  test('30, 60, 144 and 165 Hz render schedules yield the same mission state', () => {
    function schedule(fps) {
      const clock = createClock(), g = createGame(99);
      let ticks = 0;
      for (let i = 0; i < 20 * fps; ++i) {
        clock.advance(1 / fps, () => {
          ticks++;
          step(g, pilot(g));
        });
      }
      expect(ticks).toBe(20 * HZ);
      expect(g.status).toBe('won');
      return snapshot(g);
    }
    const baseline = schedule(30);
    for (const fps of [60, 144, 165]) expect(schedule(fps)).toEqual(baseline);
  });

  test('reset drops residual debt, suspension clamps and rejects invalid time', () => {
    const c = createClock();
    let ticks = 0;
    const update = () => ticks++;
    c.advance(.8 / HZ, update);
    c.reset();
    c.advance(.8 / HZ, update);
    for (const dt of [Infinity, -1, NaN]) c.advance(dt, update);
    expect(ticks).toBe(0);
    c.advance(1.5, update);
    expect(ticks).toBe(HZ / 4);
  });

  test('repeatable same-runtime receipt, changed command or rules detected', () => {
    const a = receipt(49619);
    expect(receipt(49619)).toEqual(a);
    expect(a.traceSha256).toMatch(/^[a-f0-9]{64}$/);
    const { game, trace } = record(49619);
    trace.runs[0][1].dy = -Math.PI / 2;
    expect(() => replay(trace)).toThrow('Input after settlement');
    expect(game.status).toBe('won');
    expect(() => replay({ ...trace, hz: 60 })).toThrow('Mismatched');
    expect(() => replay({ ...trace, runs: [[Infinity, {}]] })).toThrow('Invalid');
  });

  test('1000 restarts replace all previous transient state and mutable route coordinates', () => {
    const baseline = snapshot(createGame(1));
    for (let i = 0; i < 1000; ++i) {
      const g = createGame(1);
      expect(snapshot(g)).toEqual(baseline);
      step(g, { roll: 1, boost: true, fire: true });
      g.targets[0].pos[1] = i;
      g.targets[0].hp = 0;
    }
  });
});
