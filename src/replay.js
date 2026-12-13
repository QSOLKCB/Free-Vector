// Bun evidence utility. Never imported by the flight UI.
import { createClassic as createGame, HZ, LIMITS, PULSE, step } from './sim.js';

// Test pilot using only ordinary tick input. Convert the next drone's offset
// to body axes via the inverse quaternion, independently of the flight code.
export function pilot(game) {
  const target = game.targets.find(t => t.hp);
  if (!target || game.tick % HZ) return { throttle: 1, fire: true };
  const [x, y, z, w] = game.q;
  const [a, b, c] = target.pos.map((item, i) => item - game.pos[i]);
  const u = a * (1 - 2 * (y*y + z*z)) + b * 2 * (x*y + z*w) + c * 2 * (x*z - y*w);
  const v = a * 2 * (x*y - z*w) + b * (1 - 2 * (x*x + z*z)) + c * 2 * (y*z + x*w);
  const s = a * 2 * (x*z + y*w) + b * 2 * (y*z - x*w) + c * (1 - 2 * (x*x + y*y));
  return { throttle: 1, fire: true, dx: Math.atan2(u, -s), dy: Math.atan2(v, Math.hypot(u, s)) };
}

export function record(seed) {
  const game = createGame(seed);
  const runs = [];
  let last;
  while (game.status === 'flying') {
    const input = pilot(game);
    const key = JSON.stringify(input);
    if (last === key) runs.at(-1)[0]++;
    else runs.push([1, input]);
    last = key;
    step(game, input);
  }
  const trace = { seed: game.seed, mode: game.mode, hz: HZ, limits: LIMITS, pulse: PULSE, runs };
  return { game, trace };
}

export function replay(trace) {
  if (trace.hz !== HZ || trace.mode !== 'training' || !Number.isInteger(trace.seed)
      || trace.seed !== (trace.seed >>> 0) || JSON.stringify(trace.limits) !== JSON.stringify(LIMITS)
      || JSON.stringify(trace.pulse) !== JSON.stringify(PULSE)) {
    throw new Error('Mismatched training replay configuration');
  }
  const game = createGame(trace.seed, trace.mode);
  for (const [ticks, input] of trace.runs) {
    if (!Number.isSafeInteger(ticks) || ticks <= 0 || game.tick + ticks > LIMITS.seconds * HZ) {
      throw new RangeError('Invalid training replay length');
    }
    for (let i = 0; i < ticks; i++) {
      if (game.status !== 'flying') throw new Error('Input after settlement');
      step(game, input);
    }
  }
  return game;
}

function digest(value) {
  return new Bun.CryptoHasher('sha256').update(JSON.stringify(value)).digest('hex');
}

export function snapshot(game) {
  // Terrain is a pure function of the recorded seed. Its memo table is transient.
  const { terrain, ...state } = game;
  return state;
}

export function receipt(seed) {
  const { game, trace } = record(seed);
  const finalSha256 = digest(snapshot(game));
  if (game.status !== 'won' || digest(snapshot(replay(JSON.parse(JSON.stringify(trace))))) !== finalSha256) {
    throw new Error('Training replay failed');
  }
  return {
    format: 'free-vector.replay.v1', runtime: 'Bun ' + Bun.version, platform: process.platform + '-' + process.arch,
    status: game.status, ticks: game.tick, traceSha256: digest(trace), finalSha256, trace,
  };
}

if (import.meta.main) console.log(JSON.stringify(receipt(0xC1D3), null, 2));
