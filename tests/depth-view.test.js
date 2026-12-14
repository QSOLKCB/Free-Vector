import {test,expect} from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import {facilitiesFor} from '../src/depths.js';
import {createGame} from '../src/sim.js';
import {surfaces,createDepthView} from '../src/depth-view.js';
import {boxSweep} from '../src/hull.js';
import {advanceMachines} from '../src/machines.js';

const V=T.Vector3;

test('1,000 world-space view rays against the independent sealed box sweep',()=>{
  const sample=new T.Raycaster(),reach=8000;
  const ray=new V();
  let count=0;
  for(const f of Object.values(facilitiesFor(49619))){
    const hull=new T.Mesh(surfaces(f),new T.MeshBasicMaterial());
    const stations=Object.values(f.nodes);
    // Oblique rays exercise both triangle windings and partial face clipping
    // where supports meet stone. The rendered mesh has no back-face fallback.
    for(let i=0;i<200;i++){
      const a=stations[i%stations.length];
      const y=1-(i+.5)*.01,s=Math.sqrt(1-y*y);
      ray.set(s*Math.sin(i*2.39996),y,s*Math.cos(i*2.39996));
      const from=new V(...a);
      const t=boxSweep(f.boxes,a,from.clone().addScaledVector(ray,reach).toArray());
      sample.set(from,ray);
      sample.far=reach;
      const hit=sample.intersectObject(hull)[0];
      if(t===null)expect(hit).toBeUndefined();
      else expect(hit?.distance).toBeCloseTo(t*reach,5);
      count++;
    }
    hull.material.dispose();
    hull.geometry.dispose();
  }
  expect(count).toBe(1000);
});

function sceneFixture(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,16/9,.45,18000);
  scene.fog=new T.FogExp2(0xf1bda0,.00024);
  const g=createGame(49619,'underworld',{scenario:'industry'});
  const stone=new T.Texture();
  const depth=createDepthView(scene,g.under.facilities,stone);
  function show(p,quality='classic',up=false){
    camera.position.fromArray(p);
    camera.rotation.x=up?Math.PI/2:0;
    camera.updateMatrixWorld();
    return depth.update(g,camera,{quality,motion:true,effects:true},g.tick/120);
  }
  return {scene,g,stone,depth,show};
}

test('all active equipment uses the physical min/max after every translation and removal',()=>{
  const {scene,g,depth,show}=sceneFixture();
  const f=g.under.facilities.iron;
  const gear=scene.getObjectByName('Moving works');
  const matrix=new T.Matrix4();
  for(const tick of [0,45,120,269,308,601]){
    g.tick=tick;
    advanceMachines(g);
    const before=JSON.stringify(g.under.hazards);
    show(f.nodes.gate,'retro');
    const visible=g.boxes.filter(b=>['piston','shutter','barrier','conduit','turbine','lift'].includes(b.role)&&
      Math.hypot(...b.min.map((v,i)=>(v+b.max[i])*.5-f.nodes.gate[i]))<=6100);
    expect(gear.count).toBe(visible.length);
    for(const [index,b] of visible.entries()){
      gear.getMatrixAt(index,matrix);
      for(const sign of [-1,1]){
        const corner=new V().setScalar(sign*.5).applyMatrix4(matrix).toArray();
        const physical=sign<0?b.min:b.max;
        for(const i of [0,1,2])expect(corner[i]).toBeCloseTo(physical[i],2);
      }
    }
    expect(JSON.stringify(g.under.hazards)).toBe(before);
  }
  const before=gear.count;
  g.boxes=g.boxes.filter(b=>b.role!=='barrier');
  show(f.nodes.gate,'retro');
  expect(gear.count).toBe(before-1);
  depth.dispose();
});

test('frustum excludes sky only inside, capacity stays fixed across 1,000 alternating views',()=>{
  const {scene,g,stone,depth,show}=sceneFixture();
  const stations=Object.values(g.under.facilities);
  for(const {nodes} of stations){
    expect(show(nodes.arena,'high',true)).toBe(true);
    expect(show(nodes.approach,'high',true)).toBe(false);
    expect(show(nodes.entry)).toBe(false);
  }
  const meshes=[];
  scene.traverse(m=>{if(m.geometry)meshes.push(m);});
  let removed=0,shared=0;
  stone.addEventListener('dispose',()=>shared++);
  for(const m of meshes)m.geometry.addEventListener('dispose',()=>removed++);
  for(let i=0;i<1000;i++){
    const f=stations[i%5],quality=['retro','classic','high','ultra'][i%4];
    show(i%2?f.nodes.arena:f.nodes.approach,quality);
  }
  const after=[];
  scene.traverse(m=>{if(m.geometry)after.push(m);});
  expect(after.length).toBe(meshes.length);
  after.forEach((m,i)=>expect(m).toBe(meshes[i]));
  expect(depth.stats().resident).toBe(5);
  expect(removed).toBe(0);
  depth.dispose();
  depth.dispose();
  expect(removed).toBe(meshes.length);
  expect(shared).toBe(0);
  expect(scene.children).toHaveLength(0);
});
