// Authoritative rules. All lengths are metres, all angles are radians.
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import { ACTIVITIES, prepare, explore, obstacle } from './expedition.js';
import { REFERENCE, validateProfile } from './lab.js';
import { hullSweep } from './hull.js';
import { sphereEntry } from './contact.js';
export { sphereEntry } from './contact.js';
import { deploy, OPERATIONS } from './sorties.js';
import { activate, DENSITY } from './hostile.js';
import { launch, adjudicate, direct } from './living.js';
import { combatTick, grantLab } from './armoury.js';
import { prepareCavern } from './cavern.js';
import { airspace, CEILING, cloudbreak, limitsAt, setDeparture } from './atmosphere.js';
import { createTerrain } from './terrain.js';

import { beginProspecting, prospectTick } from './prospect-flight.js';
import { beginCareerFlight, careerTick } from './career-flight.js';
import { installOrbit, updateDomain } from './orbit.js';
import { laneSteering, lanePass } from './trade-lanes.js';
import { networkFor } from './orbital-layout.js';
import { NETWORK_PORTS } from './orbital-economy.js';
import { STATIONS } from './worlds.js';
import { startDepths, beforeFlight, afterMove, settleDepths } from './underworld.js';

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

export function createClassic(seed = 1, mode = 'training') {
  if (mode !== 'training' && mode !== 'free') throw new RangeError('Unknown flight mode');
  return initial(seed, mode, createTerrain(seed >>> 0));
}

export function createGame(seed = 1, mode = 'training', options={}) {
  const {extent=64000,start='rift',profile=REFERENCE,rangeHP=12,density=mode==='career'?'frontier':'peaceful'}=options;
  const career=mode==='career',deep=mode==='underworld'||career;
  const bore=mode==='cavern',course=bore||mode==='cloudbreak';
  const atmospheric=options.atmosphere!==undefined||course||deep;
  if(atmospheric&&!(deep||course||mode==='free'&&density==='peaceful'||mode==='living'||
      mode==='instant'&&options.scenario==='custom'))throw RangeError('Unsupported atmospheric flight');
  if (mode==='legacy') return createClassic(seed);
  if(!Object.hasOwn(DENSITY,density))throw new RangeError('Unknown encounter density');
  const live=density!=='peaceful'&&(mode==='free'||mode!=='lab'&&Object.hasOwn(OPERATIONS,mode));
  const combat=live||Object.hasOwn(OPERATIONS,mode);
  const living=['arcade','instant','story','living'].includes(mode);
  if (!deep && !course && !living && !combat && mode!=='training' && mode!=='free' && !Object.hasOwn(ACTIVITIES,mode))
    throw new RangeError('Unknown flight mode');
  const g=initial(seed,mode,null);
  g.profile=profile===REFERENCE ? REFERENCE : validateProfile(profile);
  g.throttle=(g.speed-profile.min)/(profile.max-profile.min);
  if(atmospheric){
    g.atmosphere=airspace(options.atmosphere===undefined?{}:options.atmosphere);
    if(course&&g.atmosphere.departure!=='surface')throw RangeError('The course requires a surface start');
  }
  if(career){
    const p=options.player;
    const charter=p?.version===3&&p.network?.version===1;
    const yard=charter&&Object.hasOwn(NETWORK_PORTS,p.station)?NETWORK_PORTS[p.station]:null;
    const station=yard??(p&&Object.hasOwn(STATIONS,p.station)?STATIONS[p.station]:null);
    if(!station||p.seed!==g.seed||yard&&p.berth?.id!==yard.id||station.world!==(p.version===3?p.world:"cinder")||g.atmosphere.departure!=='surface'||
        extent!==64000||profile!==REFERENCE)throw RangeError('Invalid career launch');
    if(p.version===3)g.worldId=p.world;
    const orbital=options.ascension===true&&p.version===3;
    if(p.berth&&!orbital)throw RangeError('Orbital berth requires Ascension');
    if(charter&&orbital){
      g.network=networkFor(p.world,p.seed);
      g.networkOrigins=['orbit',...g.network.stations.map(s=>s.id)];
    }
    if(yard&&!g.network)throw RangeError('Network berth requires a chartered flight');
    startDepths(g,extent,{scenario:'free',start:station.region,density,approach:false,player:p,networkOrigin:yard});
    g.ruleset=g.network?10:p.version===3?9:p.version===2?8:7;
    if(orbital){
      installOrbit(g,options.orbitPractice===true,p.hull,charter,p.industry?.version===1);
      if(options.surfaceOnly)g.orbit.surfaceOnly=true;
    }
    beginCareerFlight(g,p,options.to);
    beginProspecting(g,options.deposit);
    return g;
  }
  if(deep){
    startDepths(g,extent,options);
    return g;
  }
  if(living)launch(g,extent,options);
  else{
    if(combat){
      deploy(g,extent,start,rangeHP);
      if(mode==='lab'&&options.labWeapon!=null)grantLab(g,options.labWeapon);
    }
    else prepare(g,extent,course?'rift':start);
    if(bore)prepareCavern(g);
    else if(course)cloudbreak(g);
    else if(atmospheric)setDeparture(g);
    if(live)activate(g,density);
  }
  if(atmospheric)g.ruleset=5;
  return g;
}

function initial(seed,mode,terrain) {
  return {
    seed: seed >>> 0, terrain, mode,
    tick: 0, status: 'flying', reason: '', remaining: mode === 'training' ? LIMITS.seconds : 0,
    pos: [0, 215, 3100], q: [0, 0, 0, 1], axes: [0, 0, 0],
    speed: 155, throttle: (155 - LIMITS.min) / (LIMITS.max - LIMITS.min),
    shield: 100, fuel: 100, boosting: false, overheat: false,
    targets: mode !== 'training' ? [] : ROUTE.map((p, i) => ({ id: i + 1, pos: p.slice(), radius: 31, hp: 3 })),
    shots: [], cooldown: 0, events: [],
  };
}

function finish(g, status, reason) {
  g.status = status;
  g.reason = reason;
  event(g, status, g.pos);
}

export function steer(g, input) {
  const q = new Quaternion().fromArray(g.q);
  const rotation = new Quaternion();
  const desired = [input.pitch, input.yaw, input.roll];
  const p=g.profile??REFERENCE;
  const ramps=[p.pitchRamp,p.yawRamp,p.rollRamp];
  for (let i = 0; i < 3; ++i) {
    const command = bounded(desired[i]);
    g.axes[i] = approach(g.axes[i], command, (command ? ramps[i] : 2*ramps[i]) / HZ);
  }
  const [pitch, yaw, roll] = g.axes;
  const agility=g.fit?.agility??1;
  // Postmultiplication rotates around the pilot's current axes, even inverted.
  q.multiply(rotation.setFromAxisAngle(Y, -yaw * p.yawRate * agility / HZ - bounded(input.dx, Math.PI)*agility));
  q.multiply(rotation.setFromAxisAngle(X, pitch * p.pitchRate * agility / HZ + bounded(input.dy, Math.PI)*agility));
  q.multiply(rotation.setFromAxisAngle(Z, -roll * p.rollRate * agility / HZ));
  const nose = new Vector3(0, 0, -1).applyQuaternion(q);
  if ((input.level||p.level) && !roll && Math.abs(nose.y) < 0.98) {
    const bank = Math.atan2(X.clone().applyQuaternion(q).y, Y.clone().applyQuaternion(q).y);
    q.multiply(rotation.setFromAxisAngle(Z, -bounded(3 * bank, 1.6) / HZ));
  }
  q.normalize().toArray(g.q);
  return nose.normalize();
}

export function engines(g, input) {
  const { min, acceleration, braking, ignition } = g.profile??LIMITS;
  const { max, boost } = g.atmosphere?limitsAt(g):g.profile??LIMITS;
  g.throttle = Math.max(0, bounded(g.throttle + bounded(input.throttle) * 0.8 / HZ));
  if(g.lane){
    g.boosting=false;
    g.speed=approach(g.speed,800,640/HZ);
    return;
  }
  const hold=!!(g.prospect&&input.brake);
  g.boosting = !hold && !!input.boost && !g.overheat && g.fuel > 0;
  if (g.boosting) {
    g.fuel = Math.max(0, g.fuel - 20 / (g.fit?.endurance??1) / HZ);
    if (g.fuel < 1e-9) {
      g.overheat = true;
      g.fuel = 0;
    }
  } else {
    g.fuel = Math.min(100, g.fuel + 8 / HZ);
    if (g.fuel >= 25) g.overheat = false;
  }
  const desired = hold ? 0 : g.boosting ? boost : min + g.throttle * (max - min);
  const drive = g.boosting ? ignition : desired > g.speed ? acceleration : braking;
  const response = g.boosting||desired>g.speed ? g.fit?.accel : g.fit?.brake;
  g.speed = approach(g.speed, desired, drive * (response??1) / HZ);
}

function move(g, nose, oldQ) {
  const { ceiling, clearance, max } = LIMITS;
  const extent = g.terrain.extent ?? LIMITS.extent;
  const start = g.pos;
  const end = advance(start, nose.clone().multiplyScalar(g.speed).toArray());
  const contact = oldQ ? hullSweep(g.terrain,g.boxes,start,end,oldQ,g.q,g.career?.hull) : null;
  const ground = oldQ ? (contact?.t ?? null) : g.terrain.sweep(start,end,clearance);
  function stop(t) {
    g.pos=point(start,end,t);
    if(oldQ) new Quaternion().fromArray(oldQ).slerp(new Quaternion().fromArray(g.q),t).normalize().toArray(g.q);
  }
  let edge = Infinity;
  for (let i = 0; i < 3; ++i) {
    const hi = i === 1 ? (g.atmosphere ? g.orbit?.ceiling??CEILING : ceiling) : extent;
    if (end[i] > hi || end[i] < -extent) {
      edge = Math.min(edge, ((end[i] > hi ? hi : -extent) - start[i]) / (end[i] - start[i]));
    }
  }
  if (edge < (ground ?? Infinity)) {
    stop(edge);
    return finish(g, 'lost', g.orbit?'Left the survey patch':'Outside flight zone');
  }
  if (ground === null) {
    g.pos = end;
    return;
  }
  // Back off well below one centimetre from a conservative first contact.
  stop(oldQ ? Math.max(0,ground-1e-4) : ground);
  event(g, 'impact', g.pos);
  const altitude = ([x, y, z]) => y - g.terrain.height(x, z);
  const closure = g.speed ? (altitude(start) - altitude(end)) * HZ / g.speed : 0;
  if(contact?.kind==='structure') {
    g.shield=0;
    return finish(g,'lost','Structure impact');
  }
  const hard = g.speed > max || closure >= 0.25;
  // A larger shield cannot turn a high-speed terrain strike into a bounce.
  g.shield = hard ? 0 : Math.max(0, g.shield - 34);
  if (!g.shield) return finish(g, 'lost', 'Terrain impact');

  // A glancing contact spends shield, stops at the surface and deflects the nose.
  const impact=g.pos.slice();
  g.pos[1] += 0.05;
  if(oldQ) nose.set(0,0,-1).applyQuaternion(new Quaternion().fromArray(g.q));
  const rebound = nose.clone().setY(Math.max(0.45, nose.y)).normalize();
  const q = new Quaternion().setFromUnitVectors(nose, rebound);
  const next=q.multiply(new Quaternion().fromArray(g.q)).normalize().toArray();
  if(oldQ && hullSweep(g.terrain,g.boxes,impact,g.pos,g.q,next,g.career?.hull)) {
    g.pos=impact;
    g.shield=0;
    return finish(g,'lost','Terrain impact');
  }
  g.q=next;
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
          && obstacle(g,g.pos,target.pos) === null) {
        direction = delta;
        closest = distance;
      }
    }
  }
  g.shots.push({ pos: g.pos.slice(), vel: direction.clone().multiplyScalar(PULSE.speed).toArray(), life: PULSE.lifetime });
  g.cooldown = PULSE.interval;
  event(g, 'fire', g.pos);
}

function pulses(g) {
  let keep = 0;
  for (const shot of g.shots) {
    const end = advance(shot.pos, shot.vel);
    let first = obstacle(g,shot.pos,end) ?? Infinity;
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
  const previous=g.pos, oldQ=g.ruleset>=2?g.q.slice():null;
  if(g.orbit)g.orbit.previousQ=oldQ;
  const nose = steer(g, g.under?beforeFlight(g,input):input);
  if(g.lane)laneSteering(g,nose,input);
  engines(g, input);
  move(g, nose, oldQ);
  if(g.orbit)updateDomain(g);
  if(g.network)lanePass(g,previous,nose,input);
  if (g.status !== 'flying') return;
  if(g.combat){
    explore(g,previous);
    if(g.under)afterMove(g,previous,nose);
    else if(g.living)direct(g,nose);
    combatTick(g,previous,nose,input);
    const c=g.combat;
    if(c.hull===0)return finish(g,'lost','Hull breached');
    if(!g.shield&&c.hull===undefined)return finish(g,'lost','Shield depleted');
    if(g.under){
      settleDepths(g,previous,finish);
      if(g.prospect&&g.status==='flying')prospectTick(g,nose,input);
      if(g.career&&g.status==='flying')careerTick(g,previous,finish);
      return;
    }
    if(g.living)return adjudicate(g,finish);
    if(c.total && c.destroyed===c.total && g.progress===g.route.length){
      c.settleAt??=g.tick+100;
      if(g.tick>=c.settleAt && !c.queue.length)finish(g,'won','All objectives cleared');
    }
    return;
  }
  if (g.cooldown > 0) g.cooldown--;
  if (input.fire && !g.cooldown) fire(g, nose, input.assist !== false);
  pulses(g);
  if((g.ruleset===2||g.ruleset===5) && explore(g,previous)){
    return finish(g,'won',g.route[0].normal?'All gates crossed in order':'Survey complete');
  }
  if (g.mode === 'training') {
    if (g.targets.every(target => !target.hp)) finish(g, 'won', 'All five drones destroyed');
    else if (!g.remaining) finish(g, 'lost', 'Time expired');
  }
}
