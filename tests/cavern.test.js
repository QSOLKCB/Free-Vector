import { test, expect } from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import { createGame, HZ, PULSE, step } from '../src/sim.js';
import { obstacle } from '../src/expedition.js';
import { hullSweep } from '../src/hull.js';
import { CELL } from '../src/terrain.js';
import { createSettlements } from '../src/settlements.js';

const seed=49619;
const inBore=b=>b.site==='glasswing-v1';

test('the bore is isolated from the shared atlas, historical modes and other sorties',()=>{
  const free=createGame(seed,'free'), g=createGame(seed,'cavern');
  expect(g.ruleset).toBe(5);
  expect(g.terrain).toBe(free.terrain);
  expect(g.sites.length).toBe(free.sites.length+1);
  expect(g.boxes.some(inBore)).toBe(true);
  expect(Object.isFrozen(g.boxes)).toBe(true);
  expect(g.boxes.filter(inBore).every(b=>[b,b.min,b.max].every(Object.isFrozen))).toBe(true);
  const next=createGame(seed,'free');
  expect(next.sites).toBe(free.sites);
  expect(next.boxes).toBe(free.boxes);
  expect(next.boxes.some(inBore)).toBe(false);
  expect(obstacle(next,[0,300,0],[0,800,0])).toBeNull();
  expect(()=>createGame(seed,'cavern',{atmosphere:{departure:'upper'}})).toThrow();
});

test('entire northbound flight cylinder clears every structure and terrain knot',()=>{
  for(const world of [0,1,seed,0xffffffff]){
    const g=createGame(world,'cavern');
    const r=Math.max(...g.route.map(gate=>gate.radius))+9.3;
    const start=g.pos[2]+r,end=g.route.at(-1).pos[2]-r;
    // Exact transverse distance, including diagonal clearances at the braces.
    let closest=Infinity;
    for(const {min,max} of g.boxes){
      if(min[2]>start||max[2]<end)continue;
      const dx=Math.max(0,min[0],-max[0]),dy=Math.max(0,min[1]-300,300-max[1]);
      closest=Math.min(closest,Math.hypot(dx,dy));
    }
    expect(closest).toBeGreaterThan(r);
    // Cover all triangles touching the wider gallery, including cell edges.
    let peak=-Infinity;
    for(let i=Math.floor(-308/CELL);i<=Math.ceil(308/CELL);i++){
      for(let j=Math.floor(end/CELL);j<=Math.ceil(start/CELL);j++)
        peak=Math.max(peak,g.terrain.knot(i,j));
    }
    expect(peak).toBeLessThan(126);
  }
});

test('continuous boosted rolls cross all seven gates exactly once with both handling profiles',()=>{
  for(const handling of ['fv004','classic-v1']){
    const g=createGame(seed,'cavern',{atmosphere:{handling}});
    const gates=[];
    let error=0;
    while(g.status==='flying'&&g.tick<20*HZ){
      const start=g.pos[2];
      step(g,{throttle:1,boost:true,roll:1});
      error=Math.max(error,Math.abs(start-g.pos[2]-g.speed/HZ));
      for(const e of g.events)if(e.type==='checkpoint')gates.push(e.name);
    }
    expect(error).toBeLessThan(1e-8);
    expect(g.status).toBe('won');
    expect(gates.length).toBe(7);
    expect(gates).toEqual(g.route.map(gate=>gate.name));
    expect(g.pos[2]).toBeLessThanOrEqual(-2150);
    step(g);
    expect(g.events).toEqual([]);
    expect(createGame(seed,'cavern').progress).toBe(0);
  }
});

test('all four walls stop rotating hulls and line of sight at the two shafts, seams and vault',()=>{
  const g=createGame(seed,'cavern');
  for(const z of [-1600,-1080,-560,-559,0,559,560,1080,1600]){
    for(const [x,y] of [[500,300],[-500,300],[0,1000],[0,0]]){
      const start=[0,300,z], end=[x,y,z];
      const t=obstacle(g,start,end);
      expect(t).not.toBeNull();
      const hit=hullSweep(g.terrain,g.boxes,start,end,g.q,[0,0,.6,.8]);
      expect(hit?.kind).toBe('structure');
      expect(hit.t).toBeLessThan(t);
    }
  }
  // The chamber is wider. Its shoulders block bypasses beside both mouths.
  for(const side of [-1,1]){
    expect(obstacle(g,[136,300,0],[136,300,side*900])).not.toBeNull();
  }
});

test('flight and pulse simulation resolve real contacts with the ceiling',()=>{
  const g=createGame(seed,'cavern');
  g.pos=[0,300,1080];
  g.shots.push({pos:[0,390,1080],vel:[0,PULSE.speed,0],life:PULSE.lifetime});
  // One tick spans both a 5 m illuminated rail and a test target in the
  // open space beyond it. Centre samples alone would miss the rail.
  g.targets.push({pos:[58,205,1080],radius:1,hp:1});
  g.shots.push({pos:[49,205,1080],vel:[PULSE.speed,0,0],life:PULSE.lifetime});
  step(g);
  expect(g.shots).toHaveLength(0);
  expect(g.targets[0].hp).toBe(1);
  expect(g.events.some(e=>e.type==='hit')).toBe(false);
  g.pos=[0,386,1080];
  g.speed=620;
  g.q=[Math.SQRT1_2,0,0,Math.SQRT1_2];
  step(g,{boost:true});
  expect(g.status).toBe('lost');
  expect(g.reason).toBe('Structure impact');
  expect(g.pos[1]).toBeLessThan(396-8.37);
});

test('one disposable site mesh matches every solid corner and independent ray intersections',()=>{
  const g=createGame(seed,'cavern');
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  scene.fog=new T.FogExp2(0xf1bda0,.00024);
  const art=createSettlements(scene,g.terrain,g.sites,g.boxes);
  camera.position.fromArray(g.pos);
  art.update(camera,'retro',0);
  const mesh=scene.getObjectByName('Glasswing Bore');
  const parts=g.boxes.filter(inBore);
  const vertices=mesh.geometry.attributes.position;
  // Grow the connected component from buried foundations.
  const grounded=new Set(parts.filter(b=>b.min[1]<=0));
  for(const a of grounded)for(const b of parts){
    if(a.min.every((v,i)=>v<=b.max[i]&&a.max[i]>=b.min[i]))grounded.add(b);
  }
  expect(grounded.size).toBe(parts.length);
  expect(mesh.geometry.index.count).toBe(parts.length*36);
  expect(vertices.count).toBe(parts.length*8);
  for(const [i,{min,max}] of parts.entries()){
    const corners=new Set();
    for(let j=0;j<8;j++){
      const point=new T.Vector3().fromBufferAttribute(vertices,8*i+j).toArray();
      if(point.some((v,k)=>v!==min[k]&&v!==max[k]))throw Error('Displaced corner '+i);
      corners.add(point.join(','));
    }
    if(corners.size!==8)throw Error('Missing corner '+i);
  }
  for(const z of [-1080,0,1080]){
    const origin=new T.Vector3(0,300,z);
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12, dir=new T.Vector3(Math.cos(a),Math.sin(a),.12).normalize();
      const [hit]=new T.Raycaster(origin,dir).intersectObject(mesh);
      const end=origin.clone().addScaledVector(dir,900);
      const t=obstacle(g,origin.toArray(),end.toArray());
      expect(hit.distance).toBeCloseTo(t*900,6);
    }
  }
  let disposed=0;
  mesh.geometry.addEventListener('dispose',()=>disposed++);
  art.dispose();
  expect(disposed).toBe(1);
});
