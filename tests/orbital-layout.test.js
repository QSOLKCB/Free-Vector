// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import {PLANETS} from '../src/planets.js';
import {WORLDS} from '../src/worlds.js';
import {stationFor} from '../src/orbit.js';
import {boxSweep} from '../src/hull.js';
import {networkFor,networkChart,directedLane} from '../src/orbital-layout.js';
import {networkView} from '../src/network-view.js';

const worlds=Object.keys(WORLDS);
const offset=(p,d)=>p.map((v,i)=>v+d[i]);

test('fixed worlds own immutable charts and reproducible fields after cache eviction',()=>{
  const ids=new Set();
  for(const w of worlds){
    const a=networkFor(w,0),hash=JSON.stringify(a.rocks);
    expect(networkFor(w,0)).toBe(a);
    expect(networkChart(w).stations).toBe(a.stations);
    expect(a.stations.map(s=>s.id)).toEqual([w+'West',w+'East']);
    expect(a.stations.map(s=>s.family)).toEqual(['exchange','yard']);
    const b=networkFor(w,4294967295);
    expect(a.sites).toBe(b.sites);
    expect(a.lanes).toBe(b.lanes);
    expect(JSON.stringify(b.rocks)).not.toEqual(hash);
    expect(JSON.stringify(networkFor(w,0).rocks)).toEqual(hash);
    for(const entry of [...a.sites,...a.lanes,...a.stations,...a.rocks]){
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
    }
    expect(Object.isFrozen(a.boxes)).toBe(true);
    expect(()=>{a.rocks[0].boxes[0].min[1]=1}).toThrow();
  }
  for(const s of [-1,NaN,1.5,Infinity,4294967296])expect(()=>networkFor('cinder',s)).toThrow();
  expect(()=>networkFor('constructor')).toThrow();
});

test('mechanical gate approaches and lane apertures remain physically clear in both directions',()=>{
  for(const world of worlds){
    const n=networkFor(world),relay=stationFor(world);
    const bodies=Object.freeze([...relay.boxes,...n.boxes]);
    const stations={orbit:relay,...Object.fromEntries(n.stations.map(s=>[s.id,s]))};
    for(const l of n.lanes){
      const reverse=directedLane(n,l.to,l.from);
      expect(reverse.start).toBe(l.end);
      expect(reverse.end).toBe(l.start);
      expect(reverse.id).toBe(l.id);
      for(const route of [l,reverse]){
        expect(boxSweep(bodies,route.start,route.end,route.radius+20)).toBe(null);
        const src=stations[route.from],dst=stations[route.to];
        expect(boxSweep(bodies,src.pos,dst.pos,260)).toBe(null);
        expect(Math.abs(route.normal.reduce((a,n,i)=>a+n*dst.normal[i],0))).toBeGreaterThan(.4);
        expect(directedLane(n,route.from,route.from)).toBeNull();
      }
    }
    const {field}=n;
    expect(boxSweep(n.boxes,offset(field.pos,[0,0,-8100]),offset(field.pos,[0,0,8100]),200)).toBeNull();
    for(const site of n.sites)for(const dock of Object.values(stations))
      expect(boxSweep(bodies,dock.pos,site.pos,30)).toBe(null);
  }
});

test('field envelope contains every fragment and protects the instrumented survey point',()=>{
  for(const world of worlds){
    const n=networkFor(world,49619);
    for(const r of n.rocks){
      for(const {min,max} of r.boxes){
        const radius=Math.hypot(...r.pos.map((x,i)=>Math.max(x-min[i],max[i]-x)));
        expect(radius).toBeLessThanOrEqual(r.radius);
      }
      expect(boxSweep(n.boxes,r.pos,r.pos)).toBe(0);
    }
    for(const site of n.sites)expect(boxSweep(n.boxes,site.pos,site.pos,site.radius+20)).toBeNull();
  }
});

test('all illuminated hulls and fragments have exact mesh-to-collision bounds and bounded disposal',()=>{
  const scene=new T.Scene(),glow=new T.Texture(),camera=new T.PerspectiveCamera();
  let sharedReleased=false;
  glow.addEventListener('dispose',()=>sharedReleased=true);
  for(const world of worlds){
    const n=networkFor(world);
    const view=networkView(scene,n,glow,PLANETS[WORLDS[world].sky]);
    const before=JSON.stringify(n);
    const g={career:{from:'orbit',to:world+'West'}};
    const root=scene.children[0];
    expect(root.children.length).toBeLessThanOrEqual(10);
    let released=0,owned=0,index=0;
    for(const batch of root.children){
      for(const resource of [batch.geometry,batch.material,...(batch.isInstancedMesh?[batch]:[])]){
        resource.addEventListener('dispose',()=>released++);
        owned++;
      }
      if(!batch.isInstancedMesh)continue;
      batch.geometry.computeBoundingBox();
      for(let i=0;i<batch.count;i++){
        const matrix=new T.Matrix4(),box=n.boxes[index++];
        batch.getMatrixAt(i,matrix);
        const b=batch.geometry.boundingBox.clone().applyMatrix4(matrix);
        expect(b.min.toArray()).toEqual(box.min);
        expect(b.max.toArray()).toEqual(box.max);
      }
    }
    expect(index).toBe(n.boxes.length);
    const path=root.children.at(-1);
    for(let i=0;i<30;i++){
      camera.position.fromArray(n.lanes[0].start);
      view.update(camera,i,g);
      expect(view.stats().visible).toBe(true);
      expect(path.material.uniforms.choice.value).toBe(1);
      view.update(camera,i,{lane:directedLane(n,world+'West','orbit')});
      expect(path.material.uniforms.choice.value).toBe(-1);
      camera.position.y=9000;
      view.update(camera,i,g);
      expect(view.stats().visible).toBe(false);
    }
    expect(JSON.stringify(n)).toEqual(before);
    view.dispose();
    expect(scene.children.length).toBe(0);
    expect(released).toBe(owned);
  }
  expect(sharedReleased).toBe(false);
  glow.dispose();
});
