import { test, expect } from 'bun:test';
import { createWorld } from '../src/terrain.js';
import { layout } from '../src/atlas.js';
import { buildStructures } from '../src/structures.js';
import { hullSweep, boxSweep, boxContact } from '../src/hull.js';
import { installDepths, nearestNode, inside, crossing, depthClearance, path } from '../src/depths.js';

const attitude=[0,0,0,1];
const at=(a,n,d)=>a.map((x,i)=>x+n[i]*d);
function flight(seed=49619,base=createWorld(seed)){
  const sites=layout(seed);
  const g={seed,terrain:base,boxes:buildStructures(base,sites)};
  g.under={facilities:installDepths(g)};
  return g;
}

test('bounded earthworks keep surrounding heights, old launch pads and original atlas intact',()=>{
  const base=createWorld(49619),g=flight(49619,base);
  const other=flight(3309);
  for(const f of Object.values(g.under.facilities)){
    expect(Object.isFrozen(f.boxes)).toBe(true);
    expect(base.region(f.centre[0],f.centre[2])).toBe(f.id);
    expect(f.nodes.bend).not.toEqual(other.under.facilities[f.id].nodes.bend);
    expect(g.terrain.mapHeight(f.centre[0],f.centre[2])).toBeGreaterThanOrEqual(
      Math.max(...f.boxes.map(b=>b.max[1])));
    for(const key in f.nodes){
      const p=f.nodes[key];
      expect(nearestNode(f,p)).toBe(key);
      expect(path(f,'approach',key).at(-1)).toBe(key);
    }
    expect(path(f,'entry','absent')).toEqual([]);
    for(const [a,b] of f.edges){
      const start=f.nodes[a],end=f.nodes[b];
      expect(boxSweep(g.boxes,start,end,90)).toBeNull();
      expect(g.terrain.sweep(start,end,90)).toBeNull();
    }
  }
  for(const s of layout(g.seed)){
    expect(base.height(s.x,s.z)).toBe(g.terrain.height(s.x,s.z));
  }
  // 40 m knots just outside the approach apron. Free Flight should
  // encounter the same distant terrain with or without this world overlay.
  for(const sign of [-1,1])for(let k=-512;k<=512;k+=7){
    const j=sign*500;
    expect(g.terrain.knot(k,j)).toBe(base.knot(k,j));
    expect(g.terrain.knot(j,k)).toBe(base.knot(j,k));
  }
  const a=g.under.facilities.iron.nodes.arena;
  expect(base.height(a[0],a[2])).toBeGreaterThan(g.terrain.height(a[0],a[2]));
  expect(depthClearance(g,a)).toBeCloseTo(450);
  expect(depthClearance(g,at(a,[0,1,0],2600))).toBeLessThan(1600);
  const replay=flight(g.seed,base);
  expect(replay.under.facilities.ash.nodes).toEqual(g.under.facilities.ash.nodes);
  expect(base.height(a[0],a[2])).toBe(createWorld(g.seed).height(a[0],a[2]));
});

test('every portal handles both directions, exact endpoints, off-axis and reversed sweeps',()=>{
  const g=flight();
  for(const f of Object.values(g.under.facilities))for(const p of f.portals){
    const out=at(p.pos,p.normal,150),into=at(p.pos,p.normal,-150);
    expect(inside(f,out)).toBe(false);
    expect(inside(f,into)).toBe(true);
    expect(crossing(f,out,p.pos)).toEqual({key:p.key,entering:true});
    expect(crossing(f,p.pos,into)).toBeNull();
    expect(crossing(f,into,p.pos)).toBeNull();
    expect(crossing(f,p.pos,out)).toEqual({key:p.key,entering:false});
    expect(crossing(f,p.pos,p.pos)).toBeNull();
    for(const [a,b] of [[into,out],[out,into]]){
      expect(hullSweep(g.terrain,g.boxes,a,b,attitude,[0,0,1,0])).toBeNull();
      expect(boxContact(g.boxes,a,b)).toBeNull();
      for(const n of [[0,1,0],[0,-1,0],[p.normal[2],0,p.normal[0]]]){
        const d=n[1]?p.height/2:p.width/2;
        const wallA=at(a,n,d+1),wallB=at(b,n,d+1);
        expect(crossing(f,wallA,wallB)).toBeNull();
        expect(boxContact(g.boxes,wallA,wallB)).not.toBeNull();
        expect(hullSweep(g.terrain,g.boxes,wallA,wallB,attitude,attitude)).not.toBeNull();
      }
    }
  }
});

test('static solids meet only on boundaries and freight clears the exterior posts',()=>{
  const g=flight();
  const stats=g.terrain.stats();
  for(const f of Object.values(g.under.facilities)){
    const boxes=f.boxes;
    for(let i=0;i<boxes.length;i++){
      const a=boxes[i];
      for(let j=0;j<i;j++){
        const b=boxes[j];
        if(a.min.every((v,k)=>v<b.max[k]&&b.min[k]<a.max[k]))
          throw Error('Overlapping '+f.id+' '+a.role+' '+b.role);
      }
      if(a.role==='pier'){
        const x=.5*(a.min[0]+a.max[0]),z=.5*(a.min[2]+a.max[2]);
        expect(g.terrain.mapHeight(x,z)).toBeGreaterThanOrEqual(a.max[1]);
      }
    }
    for(const p of f.portals){
      const mouth=at(p.pos,p.normal,240);
      expect(g.terrain.mapHeight(mouth[0],mouth[2])).toBeLessThanOrEqual(260);
    }
  }
  expect(g.terrain.stats()).toEqual(stats);
});

test('a lift goes vertically through genuine rock and the connected halls allow pitched turns',()=>{
  const g=flight();
  for(const f of Object.values(g.under.facilities)){
    const {spur,shaft,secret,bypass,arena,bend,gate,hub}=f.nodes;
    expect(shaft[0]).toBe(spur[0]);
    expect(shaft[2]).toBe(spur[2]);
    expect(shaft[1]-spur[1]).toBeGreaterThan(600);
    expect(path(f,'hub','secret')).toEqual(['hub','spur','shaft','secret']);
    for(const [a,b] of [[hub,spur],[spur,shaft],[shaft,secret],[secret,bypass],[bypass,arena],[gate,bend],[bend,hub]]){
      expect(hullSweep(g.terrain,g.boxes,a,b,attitude,[1,0,0,0])).toBeNull();
      expect(boxContact(g.boxes,a,b)).toBeNull();
      for(let j=0;j<=20;j++)expect(inside(f,a.map((v,i)=>v+(b[i]-v)*j/20))).toBe(true);
    }
    for(const [a,n,d] of [[spur,[0,1,0],1800],[arena,[0,-1,0],600],[bend,[1,0,0],1100]]){
      const b=at(a,n,d);
      const ray=boxContact(g.boxes,a,b);
      const hit=hullSweep(g.terrain,g.boxes,a,b,attitude,[0,0,.6,.8]);
      expect(hit.kind).toBe('structure');
      expect(hit.t).toBeLessThan(ray.t);
      expect(boxSweep(g.boxes,a,b)).toBe(ray.t);
    }
  }
});

test('at 800 m/s the first hull impact precedes the centre at a floor, wall or ceiling',()=>{
  const g=flight();
  for(const f of Object.values(g.under.facilities)){
    const origin=at(f.nodes.entry,[0,0,-1],460);
    for(const axis of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]]){
      const end=at(origin,axis,500);
      const d=boxContact(g.boxes,origin,end).t*500;
      const rotation=axis[1]?[axis[1]*Math.SQRT1_2,0,0,Math.SQRT1_2]:[0,-axis[0]*Math.SQRT1_2,0,Math.SQRT1_2];
      const start=at(origin,axis,d-10);
      const finish=at(start,axis,800/120);
      expect(boxContact(g.boxes,start,finish)).toBeNull();
      const hit=hullSweep(g.terrain,g.boxes,start,finish,rotation,rotation);
      expect(hit.kind).toBe('structure');
      expect(hit.t).toBeCloseTo((10-8.38)/(800/120),4);
      expect(boxContact(g.boxes,start,at(start,axis,1720/120)).t).toBeCloseTo(10/(1720/120),6);
    }
  }
});

test('thin moving leaf crosses spatial buckets and cannot jump through a shot or hull',()=>{
  const flat={knot:()=>0,sweep:()=>null};
  const blade={min:[256.4,99,-.01],max:[256.41,101,.01],site:'blade',
    delta:[1,0,0],envelope:{min:[252,99,-.01],max:[260,101,.01]}};
  const fillers=Array.from({length:35},(_,i)=>({min:[1000+i,0,0],max:[1001+i,20,20],site:'f'+i}));
  const boxes=Object.freeze([blade,...fillers]);
  const a=[255.9,100,7],b=[255.9,100,-7];
  expect(boxContact(boxes,a,b)?.t).toBeCloseTo(6.99/14,6);
  expect(boxContact([{...blade,delta:undefined}],a,b)).toBeNull();
  expect(boxSweep(boxes,a,b)).not.toBeNull();
  // A fixed hull touches neither endpoint. The swept leaf crosses the wing.
  const probe=[247.9,100,0];
  blade.min=[255.4,99,3];blade.max=[255.41,101,4];
  const moving={...blade,envelope:{min:[240,99,3],max:[256,101,4]},delta:[15,0,0]};
  expect(hullSweep(flat,[{...moving,delta:undefined}],probe,probe,attitude,attitude)).toBeNull();
  const h=hullSweep(flat,[moving],probe,probe,attitude,attitude);
  expect(h.kind).toBe('structure');
  expect(h.t).toBeGreaterThan(0);
  expect(h.t).toBeLessThan(1);
  // The broad phase remains valid at a later position in the same envelope.
  blade.min=[253.5,99,-.01];blade.max=[253.51,101,.01];blade.delta=[0,0,0];
  expect(boxContact(boxes,[253.5,100,7],[253.5,100,-7])?.site).toBe('blade');
});
