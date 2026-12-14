import { test, expect } from 'bun:test';
import { MAX_SPEED, CEILING } from '../src/atmosphere.js';
import { createGame, step, HZ } from '../src/sim.js';
import { cache } from '../src/sorties.js';
import { velocityCorpus } from '../scripts/velocity-corpus.js';

const atmosphere={handling:'classic-v1',departure:'surface'};
const free=()=>createGame(49619,'free',{atmosphere});
const s=Math.SQRT1_2;

test('atmospheric hull, projectile and terrain reference comparisons cover the speed envelope',()=>{
  const r=velocityCorpus();
  expect([r.hz,r.min,r.max,r.stride,r.speeds]).toEqual([120,65,800,.5,1471]);
  expect(r.hullSweeps).toBe(r.speeds*12);
  expect(r.terrainRays).toBe(r.speeds*10);
  expect(r.playerShots).toBe(r.speeds*14);
  expect(r.hostileShots).toBe(r.speeds*5);
  expect(r.afterSeam).toBeGreaterThan(0);
  expect(r.terrainHits).toBeLessThan(r.terrainRays);
  expect(r.status).toBe('PASS');
},15000);

test('one thin plate stops a full-speed Pulse and then the boosting Kestrel',()=>{
  for(const blocked of [true,false])for(const inverted of [true,false]){
    const g=free();
    g.pos=[0,40,256];
    g.q=inverted?[0,0,1,0]:[0,0,0,1];
    g.speed=MAX_SPEED;
    const d=MAX_SPEED/HZ, z=g.pos[2]-8.38-1.2*d;
    g.boxes=blocked?[{min:[-5,35,z-.001],max:[5,45,z]}]:[];
    g.targets=[{id:1,hp:3,radius:31,pos:[0,40,z-31.3]}];
    step(g,{boost:true,fire:true,assist:false});
    expect(g.speed).toBe(800);
    expect(g.events.filter(e=>e.type==='fire')).toHaveLength(1);
    expect(g.targets[0].hp).toBe(blocked?3:2);
    expect(g.shots).toBeEmpty();
    step(g,{boost:true});
    if(blocked){
      expect(g.reason).toBe('Structure impact');
      expect(g.pos[2]-z).toBeGreaterThan(8.38);
    }else expect(g.status).toBe('flying');
  }
});

test('boosted vertical dives stop at the nose and an upper climb stops at the flight boundary',()=>{
  for(const q of [[-s,0,0,s],[0,s,s,0]]){
    const g=free();
    g.pos=[0,12,0];
    g.speed=MAX_SPEED;
    g.q=q;
    step(g,{boost:true});
    expect(g.speed).toBe(MAX_SPEED);
    expect(g.reason).toBe('Terrain impact');
    expect(g.pos[1]).toBeGreaterThan(8.38);
    expect(g.pos[1]).toBeLessThan(8.381);
  }
  const high=free();
  high.pos=[0,CEILING-.5,0];
  high.q=[s,0,0,s];
  step(high,{boost:true});
  expect(high.reason).toBe('Outside flight zone');
  expect(high.pos[1]).toBe(CEILING);
});

test('a boost step over six metres can leave a supply sphere it started inside',()=>{
  const g=createGame(49619,'instant',{scenario:'custom',foes:1,friends:0,atmosphere});
  g.pos=[0,40,256];
  g.q=[0,-s,0,s];
  g.speed=MAX_SPEED;
  g.shield=12;
  cache(g.combat,'edge','shield',[-47.9,40,256]);
  const p=g.combat.pickups.at(-1);
  step(g,{boost:true});
  expect(g.pos[0]-p.pos[0]).toBeGreaterThan(p.radius+6);
  expect(p.taken).toBe(true);
  expect(g.shield).toBe(57);
  step(g,{boost:true});
  expect(g.events.some(e=>e.type==='pickup')).toBe(false);
  expect(g.shield).toBe(57);
});
