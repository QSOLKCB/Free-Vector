// SPDX-License-Identifier: Apache-2.0
import { expect, test } from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import { WORLDS } from '../src/worlds.js';
import { PLANETS } from '../src/planets.js';
import { createWorld } from '../src/terrain.js';
import { createLandscape } from '../src/landscape.js';
import { createSky } from '../src/sky.js';
import { orbitalView } from '../src/orbit-view.js';
import { stationFor } from '../src/orbit.js';
import { limbSine, surveyBuilder } from '../src/orbit-sky.js';

test('all orbital solid mesh bounds match station boxes in patch metres',()=>{
  const scene=new T.Scene(),lamp=new T.Texture(),camera=new T.PerspectiveCamera();
  for(const world of Object.values(WORLDS)){
    const station=stationFor(world.id),view=orbitalView(scene,station,lamp,PLANETS[world.sky]);
    const panels=scene.children[0].children.find(o=>o.isInstancedMesh);
    expect(panels.count).toBe(station.boxes.length);
    panels.geometry.computeBoundingBox();
    scene.updateMatrixWorld();
    station.boxes.forEach((box,i)=>{
      const transform=new T.Matrix4();
      panels.getMatrixAt(i,transform);
      const bounds=panels.geometry.boundingBox.clone().applyMatrix4(transform.premultiply(panels.matrixWorld));
      expect(bounds.min.toArray()).toEqual(box.min);
      expect(bounds.max.toArray()).toEqual(box.max);
    });
    camera.position.fromArray(station.pos);
    view.update(camera,1);
    expect(view.stats().visible).toBe(true);
    camera.position.y=6000;
    view.update(camera,2);
    expect(view.stats().visible).toBe(false);
    let disposed=0;
    for(const o of [panels,panels.geometry,panels.material])o.addEventListener('dispose',()=>disposed++);
    view.dispose();
    expect(disposed).toBe(3);
    expect(scene.children.length).toBe(0);
  }
  lamp.dispose();
});

test('orbital survey is independent of frame budget and leaves collision cache alone',()=>{
  const terrain=createWorld(49619,64000,'pelagos'),before=terrain.stats();
  const read=surveyBuilder(terrain);
  for(let row=0;row<248;row+=8)expect(read(8)).toBeNull();
  const split=read(8),whole=surveyBuilder(terrain)();
  expect(split.image.data).toEqual(whole.image.data);
  expect(terrain.stats()).toEqual(before);
  // Check the mask against independent surface samples at chart texel centres.
  const data=split.image.data;
  for(let i=0;i<256;i+=19)for(let j=0;j<256;j+=17){
    const y=terrain.mapHeight(i*500-63750,j*500-63750);
    expect(data[(i+j*256)*4+2]).toBe(y>0?255:0);
  }
  split.dispose();whole.dispose();
});

test('shared limb descends smoothly and the cloud pass sleeps above the transition',()=>{
  let last=0;
  for(let h=10000;h<=30000;h+=100){
    const s=limbSine(h,T.MathUtils.smoothstep(h,10000,15500));
    expect(s).toBeGreaterThanOrEqual(last);
    if(last)expect(s-last).toBeLessThan(.01);
    last=s;
  }
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  scene.fog=new T.FogExp2(0xf1bda0,.00024);
  const sky=createSky(scene),terrain=createWorld(49619);
  let draws=0;
  const renderer={
    getDrawingBufferSize:size=>size.set(640,360),setRenderTarget(){},render(){draws++}
  };
  function draw(y,world){
    camera.position.y=y;
    sky.update(camera,'retro',0,renderer,true,1,false,PLANETS.pad,null,true,world);
  }
  for(let i=0;i<50;i++){
    draw(18000,terrain);
    expect(sky.stats().visible).toBe(false);
    expect(sky.surveyBytes()).toBe(256*256*4);
    draw(7000,terrain);
    expect(sky.stats().visible).toBe(true);
    expect(scene.children).toHaveLength(5);
  }
  expect(draws).toBe(50);
  draw(6500,undefined);
  expect(sky.surveyBytes()).toBe(0);
  sky.dispose();
  expect(scene.children).toHaveLength(0);
});

test('retain hidden tiles on shallow oscillation and release them on full ascent',()=>{
  const terrain=createWorld(49619),camera=new T.PerspectiveCamera(),scene=new T.Scene();
  scene.fog=new T.FogExp2(0xf1bda0,.00024);
  const land=createLandscape(scene,terrain);
  function at(y,vy=0){
    camera.position.y=y;
    land.update(camera,'retro',0,[0,vy,0],true,PLANETS.pad,null,true,true);
    return land.stats();
  }
  const approach=at(8900);
  expect(approach.chunks).toBeGreaterThan(0);
  for(let i=0;i<50;i++){
    expect(at(10005).disposed).toBe(0);
    expect(scene.children.every(m=>!m.visible)).toBe(true);
    expect(at(9995).builds).toBe(approach.builds);
    expect(scene.children.every(m=>m.visible)).toBe(true);
  }
  expect(at(16000).geometryBytes).toBe(0);
  expect(scene.children).toHaveLength(0);
  expect(at(11400,-800).chunks).toBe(0);
  expect(at(11200,-800).chunks).toBe(3);
  expect(scene.children.every(m=>!m.visible)).toBe(true);
  expect(at(21000).geometryBytes).toBe(0);
  for(let h=11300;h>=10000;h-=25)at(h,-800);
  expect(land.stats().chunks).toBe(approach.chunks);
  expect(scene.children.every(m=>!m.visible)).toBe(true);
  expect(at(8900).chunks).toBe(approach.chunks);
  expect(scene.children.every(m=>m.visible)).toBe(true);
  land.dispose();
  expect(scene.children).toHaveLength(0);
});
