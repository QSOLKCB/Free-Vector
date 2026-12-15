// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import {createGame} from '../src/sim.js';
import {newV3,transact} from '../src/career.js';
import {viewport,project,selectPoint,tacticalChart,range} from '../src/chart.js';
import {chartDeposits,nextDeposit,assay} from '../src/prospect-chart.js';
import {prospectHud,rigKeys} from '../src/prospect-hud.js';
import {prospectView} from '../src/prospect-view.js';
import {industryTrafficView} from '../src/industry-traffic-view.js';

function leg(){
  const orders=[{type:'charter'},{type:'industry'},{type:'equip',id:'cutter'}];
  const player=orders.reduce((p,a)=>transact(p,a).player,newV3(49619));
  return createGame(player.seed,'career',{player,to:'cinderWest',ascension:true,density:'peaceful'});
}

test('every mineral mark has its own identity and never changes a sponsor, discovery or pilot account',()=>{
  const g=leg(),saved=structuredClone(g.captain);
  const view=viewport(g.terrain.extent);
  for(const [height,n] of [[1200,4],[18000,12]]){
    g.pos[1]=height;
    const sites=chartDeposits(g);
    expect(sites).toHaveLength(n);
    const seen=new Set();
    for(const s of sites){
      expect(assay(s)).toBe('UNSCANNED');
      const pin=selectPoint(g,view,...project(view,s.pos[0],s.pos[2]),1);
      expect(pin).toEqual({name:s.name,pos:s.pos,deposit:s.id});
      expect(pin.pos).not.toBe(s.pos);
      g.waypoint=nextDeposit(g);
      seen.add(g.waypoint.deposit);
    }
    expect(seen.size).toBe(n);
  }
  expect(g.captain).toEqual(saved);
  expect(g.career.to).toBe('cinderWest');
});

test('R3 and the pointer cycle the same chart sites, while gate and clear remain independent',()=>{
  const g=leg(),handlers={},labels=new Map(),noop=()=>{};
  const context=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(4*w*h)})},
    {get:(c,k)=>c[k]??noop});
  const canvas={style:{},setAttribute:noop,getBoundingClientRect:()=>({left:0,top:0,width:1160,height:760}),
    addEventListener:(t,f)=>{handlers[t]=f;},removeEventListener:t=>delete handlers[t]};
  const env={document:{createElement:()=>({getContext:()=>context})},
    requestAnimationFrame:()=>1,cancelAnimationFrame:noop};
  const restore=Object.entries(env).map(([key,value])=>{
    const old=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    return ()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key];
  });
  const chart=tacticalChart(canvas,context,()=>({w:1160,h:760}),
    (label,x,y)=>labels.set(label,{clientX:x,clientY:y}),noop,noop);
  const command=key=>chart.padMap({held:new Set(),pressed:new Set([key])});
  const before=JSON.stringify(g.prospect);
  try{
    chart.map(g);
    handlers.pointerdown({button:0,pointerId:1,...labels.get('NEXT DEPOSIT')});
    const selected=g.waypoint;
    expect(selected.deposit).toBeDefined();
    command('clear');
    expect(g.waypoint).toBeNull();
    command('deposit');
    expect(g.waypoint).toEqual(selected);
    command('deposit');
    expect(g.waypoint.deposit).not.toBe(selected.deposit);
    expect(g.career.to).toBe('cinderWest');
    command('port');
    expect(g.waypoint).toBeNull();
    expect(g.career.to).not.toBe('cinderWest');
    expect(JSON.stringify(g.prospect)).toBe(before);
    expect(g.tick).toBe(0);
  }finally{
    chart.closeMap();
    restore.forEach(reset=>reset());
  }
  expect(Object.keys(handlers)).toEqual([]);
});

test('industrial displays use physical transforms, remain bounded and release owned resources',()=>{
  const g=leg(),p=g.prospect;
  const camera=new T.PerspectiveCamera(62,16/9,.45,18000);
  const scene=new T.Scene(),shared=new T.Texture();
  const view=prospectView(scene,g,shared),traffic=industryTrafficView(scene);
  const root=scene.getObjectByName('Prospector');
  const ids=()=>{const out=[];scene.traverse(m=>out.push(m.uuid));return out;};
  const initial=ids(),resources=new Set(),releases=new Set();
  scene.traverse(m=>{
    if(m.isInstancedMesh)resources.add(m);
    if(m.geometry&&!m.isSprite)resources.add(m.geometry);
    if(m.material)resources.add(m.material);
  });
  for(const item of [...resources,shared])item.addEventListener('dispose',()=>releases.add(item));
  const m=new T.Matrix4(),point=new T.Vector3();
  const controls=rigKeys({mine:'KeyY'},false,false);
  expect(controls).toContain('Y MINE');
  expect(rigKeys({},true,true)).toContain('AUTO DRONE');
  for(let i=0;i<1000;i++){
    const s=p.sites[i%p.sites.length],mode=['scan','cut','collect'][i%3];
    g.tick=i;
    g.pos=s.pos.map((v,k)=>v+s.normal[k]*400);
    camera.position.fromArray(g.pos);
    camera.lookAt(...s.pos);
    camera.updateMatrixWorld();
    p.target=s;
    s.scanned=mode!=='scan';
    p.mode=mode;
    p.range=400;
    p.drone=mode==='collect'?{pos:g.pos.map((v,k)=>(v+s.pos[k])/2)}:null;
    p.fragment=p.drone?{pos:s.pos.map((v,k)=>v+s.normal[k]*18),qty:2,mineral:s.mineral}:null;
    p.beam=p.fragment?.pos??s.pos;
    const opts={effects:i%2===0};
    const before=JSON.stringify(p);
    view.update(camera,i/120,opts,g);
    traffic.update(g);
    expect(JSON.stringify(p)).toBe(before);
    if(i>=p.sites.length)continue;
    const halo=root.children.find(m=>m.isInstancedMesh&&m.geometry.type==='RingGeometry');
    const index=p.sites.filter(d=>point.fromArray(d.pos).distanceTo(camera.position)<=4100).indexOf(s);
    halo.getMatrixAt(index,m);
    const delta=point.setFromMatrixPosition(m).sub(new T.Vector3(...s.pos));
    expect(delta.distanceTo(new T.Vector3(...s.normal).multiplyScalar(.35))).toBeLessThan(.004);
    const labels=[],noop=()=>{};
    prospectHud(g,camera,opts,{x:580,y:380,box:noop,text:v=>labels.push(v),path:noop,range});
    expect(labels).toContain(assay(s));
    expect(labels.some(v=>v.startsWith('LOOSE '+(p.fragment?.qty??0)))).toBe(true);
    expect(JSON.stringify(p)).toBe(before);
  }
  expect(ids()).toEqual(initial);
  view.dispose();
  traffic.dispose();
  expect(scene.children).toHaveLength(0);
  expect(releases.size).toBe(resources.size);
  expect(releases.has(shared)).toBe(false);
  shared.dispose();
});
