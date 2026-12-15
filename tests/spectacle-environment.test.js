// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import {createEnvironment,rockSurface} from '../src/spectacle-environment.js';
import {WORLDS} from '../src/worlds.js';
import {PLANETS} from '../src/planets.js';
import {stationFor} from '../src/orbit.js';
import {SYSTEMS} from '../src/stellar.js';

function rig(){
  const camera=new T.PerspectiveCamera(62,16/9,.45,18000),scene=new T.Scene();
  const glow=new T.Texture(),env=createEnvironment(scene,glow);
  const sky=scene.getObjectByName('Spectacle / horizon');
  const gate=scene.getObjectByName('Spectacle / gate induction');
  const batch=scene.getObjectByName('Spectacle / work lights and drift');
  return {camera,scene,env,glow,gate,batch,u:sky.material.uniforms};
}

test('all seven skies are distinct, phase-locked and independent of simulation and clock history',()=>{
  const {camera,env,u,batch}=rig(),profiles=new Set();
  const opts=Object.freeze({quality:'ultra'});
  for(const w of Object.values(WORLDS)){
    const game=Object.freeze({worldId:w.id,terrain:Object.freeze({height(){throw Error('queried terrain');}})});
    env.draw(game,camera,opts,'surface',19);
    profiles.add([u.field.value,u.shade.value.getHex(),u.storm.value].join('/'));
    expect(env.stats().profile).toBe(PLANETS[w.sky].name);
    const active=()=>Array.from(batch.instanceMatrix.array.slice(0,16*batch.count));
    const first=active();
    expect(first.length).toBeGreaterThan(0);
    env.draw(game,camera,{quality:'classic'},'surface',208);
    env.draw(game,camera,opts,'surface',19);
    expect(active()).toEqual(first);
    expect(camera.position.toArray()).toEqual([0,0,0]);
  }
  expect(profiles.size).toBe(7);
  env.dispose();
});

test('weather, flashes, particles and entry are independently bounded and reversible',()=>{
  const {camera,env,u}=rig();
  const game={worldId:'pelagos',showcase:'storm',q:[-.5,0,0,Math.sqrt(.75)],speed:440};
  env.draw(game,camera,{flashes:false},'surface',0);
  expect(u.arc.value).toBe(0);
  expect(u.storm.value).toBe(1);
  env.draw(game,camera,{particles:false},'surface',0);
  expect(env.stats().particles).toBe(0);
  expect(u.arc.value).toBeGreaterThan(0);
  camera.position.y=8850;
  env.draw(game,camera,{},'surface',2);
  expect(env.stats().entry).toBeGreaterThan(.99);
  env.draw(game,camera,{reducedMotion:true},'surface',2);
  expect(env.stats().entry).toBe(0);
  expect(u.t.value).toBe(0);
  expect(u.arc.value).toBe(0);
  env.draw(game,camera,{weather:false},'surface',55);
  expect(env.stats().sky).toBe(false);
  expect(env.stats().instances).toBe(0);
  env.dispose();
});

test('work lights use current machinery bounds and cannot survive reset or leaving a scene',()=>{
  const {env,camera,batch}=rig();
  const hazard={facility:'rift',min:[10,25,-155],max:[40,166,-100],sign:1};
  const under={inside:true,near:'rift',hazards:[hazard]};
  env.draw({under},camera,{},'surface',18);
  expect(env.stats().lights).toBe(8);
  expect(env.stats().sky).toBe(false);
  const before=batch.instanceMatrix.array[12];
  hazard.min[0]+=8;
  env.draw({under},camera,{},'surface',19);
  expect(batch.instanceMatrix.array[12]).toBe(before+8);
  env.draw({under},camera,{lights:false},'surface',19);
  expect(env.stats().lights).toBe(0);
  env.draw({world:'cinder'},camera,{},'fleet',20);
  expect(env.stats().sky).toBe(true);
  expect(env.stats().instances).toBe(0);
  env.reset();
  expect(env.stats().sky).toBe(false);
  env.dispose();
});

test('all directed gate effects use the admitted local frame and yield to quiet transit',()=>{
  const {camera,env,gate,u}=rig();
  for(const source of Object.values(SYSTEMS))for(const route of source.gates){
    const exit=SYSTEMS[route.to].gates.find(x=>x.id===route.arrivalId);
    const flight={gate:route,exit,system:source.id,phase:'departure',tick:55,transitTick:36,transitDuration:38};
    env.draw(flight,camera,{},'jump',1);
    expect(gate.position.toArray()).toEqual(route.pos);
    expect(gate.visible).toBe(true);
    flight.phase='transit';
    env.draw(flight,camera,{},'jump',1);
    expect(u.fold.value).toBeGreaterThan(.9);
    expect(gate.visible).toBe(false);
    env.draw(flight,camera,{motion:false},'jump',1);
    expect(env.stats().sky).toBe(false);
    flight.phase='arrival';
    flight.system=route.to;
    const before=JSON.stringify(flight);
    env.draw(flight,camera,{},'jump',1);
    expect(gate.position.toArray()).toEqual(exit.pos);
    expect(env.stats().profile).toBe(route.to);
    expect(JSON.stringify(flight)).toBe(before);
  }
  env.dispose();
});

test('bounded across 1,000 quality changes and resets, releasing only owned resources',()=>{
  const {camera,scene,env,glow,u}=rig();
  const station=stationFor('cinder');
  camera.position.fromArray(station.pos);
  const g={orbit:{station},network:{stations:Array(10).fill(station)}};
  let freed=0,borrowed=0;
  const release=()=>freed++;
  glow.addEventListener('dispose',()=>borrowed++);
  u.grain.value.addEventListener('dispose',release);
  for(const mesh of scene.children){
    mesh.geometry.addEventListener('dispose',release);
    mesh.material.addEventListener('dispose',release);
  }
  for(let i=0;i<1000;i++){
    const k=i%4,quality=['retro','classic','high','ultra'][k];
    env.draw(g,camera,{quality},'surface',i/120);
    expect(env.stats().instances).toBe([0,80,176,304][k]);
    env.reset();
    expect(scene.children.length).toBe(3);
    expect(env.stats().instances).toBe(0);
  }
  env.dispose();
  env.dispose();
  expect(scene.children.length).toBe(0);
  expect(freed).toBe(7);
  expect(borrowed).toBe(0);
  expect(env.stats().textures).toBe(0);
  glow.dispose();
});

test('asteroid mineral shading preserves every vertex, normal and bounding radius',()=>{
  const geo=new T.IcosahedronGeometry(1,1);
  const shape=()=>[geo.attributes.position.array.slice(),geo.attributes.normal.array.slice(),geo.boundingSphere.radius];
  geo.computeBoundingSphere();
  const initial=shape();
  expect(rockSurface(geo)===geo).toBe(true);
  geo.computeBoundingSphere();
  expect(shape()).toEqual(initial);
  expect(new Set(geo.attributes.color.array).size).toBeGreaterThan(25);
  geo.dispose();
});
