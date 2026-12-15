// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import {catalogue} from '../src/enterprise-registry.js';
import {fitOut,tenants,beaconColor} from '../src/enterprise-view.js';
import {WORLDS} from '../src/worlds.js';
import {PLANETS} from '../src/planets.js';
import {layout} from '../src/atlas.js';
import {createWorld} from '../src/terrain.js';
import {buildStructures} from '../src/structures.js';
import {createSettlements} from '../src/settlements.js';
import {networkFor} from '../src/orbital-layout.js';
import {networkView} from '../src/network-view.js';
import {createPortView} from '../src/port-view.js';
import {createGame,step} from '../src/sim.js';
import {newV3,transact} from '../src/career.js';

// Rendering stress fixture. Fill each terminal in isolation, including
// upgraded racks and a full livery. No economic actions use these fixtures.
const district=id=>({facilities:Object.fromEntries(catalogue(id).map((row,i)=>[row.id,{
  ...row,owner:'test-pilot',condition:100,work:[],queue:[],modules:['storage','efficiency','capacity'],
  status:i===1?'suspended':'idle',suspended:i===1,stock:{iron:4}
}]))});

function checkHost(boxes,registry,id,orbital=false){
  expect(fitOut(boxes,undefined,id,orbital)).toBe(boxes);
  const before=JSON.stringify(boxes);
  const fit=fitOut(boxes,registry,id,orbital);
  const host=boxes.filter(b=>!fit.includes(b));
  expect(host).toHaveLength(1);
  const {min,max}=host[0],privateParts=fit.filter(b=>!boxes.includes(b));
  expect(privateParts.length).toBeGreaterThan(30);
  expect(privateParts.length).toBeLessThanOrEqual(150);
  expect(privateParts.every(b=>b.min.every((v,k)=>min[k]<=v&&v<b.max[k]&&b.max[k]<=max[k]))).toBe(true);
  expect(JSON.stringify(boxes)).toBe(before);
  return fit;
}

test('all 25 settlements and 14 orbital ports fit the existing solids, reuse batches and release the fittings',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),glow=new T.Texture();
  scene.fog=new T.FogExp2(0xf1bda0,.00024);
  let surfaces=0,orbits=0;
  for(const world of Object.values(WORLDS)){
    const terrain=createWorld(49619,64000,world.id);
    const sites=layout(49619,64000,world.id).filter(s=>world.ports.includes(s.id));
    const boxes=buildStructures(terrain,sites);
    for(const site of sites){
      const registry=district(site.id),local=boxes.filter(b=>b.site===site.id);
      checkHost(local,registry,site.id);
      const art=createSettlements(scene,terrain,[site],local,registry);
      camera.position.set(site.x,1200,site.z);
      art.update(camera,'high',0);
      const {geometry}=scene.children[0],p=geometry.attributes.position;
      const inside=(b,i)=>b.min.every((v,k)=>v<=p.getComponent(i,k)&&p.getComponent(i,k)<=b.max[k]);
      // Every complete triangle fits one original convex solid.
      const {array}=geometry.index;
      for(let k=0;k<array.length;k+=3)
        if(!local.some(b=>inside(b,array[k])&&inside(b,array[k+1])&&inside(b,array[k+2])))
          throw Error('Unprotected industrial face at '+site.id);
      let released=0;
      geometry.addEventListener('dispose',()=>released++);
      art.dispose();
      expect(released).toBe(1);
      expect(scene.children).toHaveLength(0);
      surfaces++;
    }
    const chart=networkFor(world.id,49619);
    for(const port of chart.stations){
      const registry=district(port.id);
      const parts=checkHost(port.boxes,registry,port.id,true);
      const view=networkView(scene,chart,glow,PLANETS[world.sky],registry);
      const mesh=scene.getObjectByName(port.id),matrix=new T.Matrix4();
      expect(mesh.count).toBe(parts.length);
      mesh.geometry.computeBoundingBox();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        const b=mesh.geometry.boundingBox.clone().applyMatrix4(matrix);
        if(!port.boxes.some(({min,max})=>min.every((v,k)=>v<=b.min.getComponent(k)&&b.max.getComponent(k)<=max[k])))
          throw Error('Unprotected orbital fitting at '+port.id+' / '+i);
      }
      let released=0;
      for(const part of [mesh,mesh.geometry,mesh.material])part.addEventListener('dispose',()=>released++);
      view.dispose();
      expect(released).toBe(3);
      expect(scene.children).toHaveLength(0);
      orbits++;
    }
  }
  expect([surfaces,orbits]).toEqual([25,14]);
  glow.dispose();
});

test('manifest signs match the owner, clear the approach, sleep out of range and dispose once',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const port=networkFor('cinder',49619).stations[1],registry=district(port.id);
  const labels=[],rows=tenants(registry,port.id);
  const before=JSON.stringify(registry);
  const dock={...port,port:port.id,orbital:true};
  const leg={gates:[dock],dock,cleared:true};
  const original=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement(){
    return {getContext(){return new Proxy({canvas:this,fillText:t=>labels.push(t),createRadialGradient:()=>({addColorStop(){}})},
      {get:(o,key)=>o[key]??(()=>{})});}};
  }}});
  try{
    const view=createPortView(scene,leg,registry);
    const projection=scene.getObjectByName('Enterprise · '+port.id);
    expect(projection.count).toBeGreaterThan(60);
    expect(projection.count).toBeLessThan(150);
    const owned=new Set(),released=[];
    scene.traverse(m=>{
      if(m.isInstancedMesh)owned.add(m);
      for(const resource of [m.material,m.geometry,m.material?.map])if(resource)owned.add(resource);
    });
    for(const obj of owned)obj.addEventListener('dispose',()=>released.push(obj));
    for(const f of rows){
      expect(labels).toContain((f.id+' · ilot').toUpperCase());
      expect(labels).toContain(f.status.toUpperCase());
    }
    expect(beaconColor(rows[0])).not.toBe(beaconColor(rows[1]));
    const vertical=new T.Vector3(...dock.normal);
    const origin=new T.Vector3(...dock.pos),matrix=new T.Matrix4(),point=new T.Vector3();
    const board=projection.parent;
    projection.geometry.computeBoundingBox();
    for(let n=0;n<24;n++){
      camera.position.copy(origin).addScaledVector(vertical,-2800);
      camera.rotation.set(n*.22,n*.17,n*.84);
      view.update(camera,n);
      expect(board.visible).toBe(true);
      scene.updateMatrixWorld();
      for(let i=0;i<projection.count;i++){
        projection.getMatrixAt(i,matrix);
        const box=projection.geometry.boundingBox.clone().applyMatrix4(matrix.premultiply(projection.matrixWorld));
        const r=box.getSize(point).length()/2;
        box.getCenter(point).sub(origin).projectOnPlane(vertical);
        if(point.length()-r<=dock.radius*1.4)throw Error('Aperture obscured');
      }
      camera.position.copy(origin).addScaledVector(vertical,5000);
      view.update(camera,n);
      expect(board.visible).toBe(false);
    }
    view.dispose();
    expect(scene.children).toHaveLength(0);
    expect(released).toHaveLength(owned.size);
    expect(new Set(released).size).toBe(owned.size);
    expect(JSON.stringify(registry)).toBe(before);
  }finally{
    if(original)Object.defineProperty(globalThis,'document',original);
    else delete globalThis.document;
  }
});

test('leased Courier Deck works preserve a full outbound and return approach at 120 Hz',()=>{
  const post=(p,a)=>{
    const r=transact(p,a);
    expect(r.ok).toBe(true);
    return r.player;
  };
  const pilot=['charter','industry','merchantCharter','enterpriseCharter'].reduce((p,type)=>post(p,{type}),newV3(49619));
  const owned=post(pilot,{type:'acquireWorks',id:'surface/pad',tenure:'lease'});
  function fly(player,to){
    const g=createGame(player.seed,'career',{player,to,density:'peaceful',ascension:true});
    while(g.status==='flying'&&g.tick<4000)step(g,{boost:true,throttle:1});
    expect(g.status).toBe('won');
    return [post(player,g.career.action),g.career.action];
  }
  let a=pilot,b=owned;
  for(const to of ['outpost','pad']){
    const [pa,normal]=fly(a,to),[pb,facility]=fly(b,to);
    expect(facility).toEqual(normal);
    expect(pb.station).toBe(to);
    a=pa;
    b=pb;
  }
  expect(b.enterprise.facilities['surface/pad'].serial).toBe(owned.enterprise.facilities['surface/pad'].serial);
});
