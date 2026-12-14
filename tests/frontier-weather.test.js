// SPDX-License-Identifier: Apache-2.0
import { expect, test } from 'bun:test';
import { FogExp2, Scene, PerspectiveCamera } from '../vendor/three/three.module.min.js';
import { newV3, transact } from '../src/career.js';
import { createGame, step } from '../src/sim.js';
import { weatherTick } from '../src/world-weather.js';
import { WORLDS, STATIONS } from '../src/worlds.js';
import { PLANETS, SKY_STYLE } from '../src/planets.js';
import { createLandscape } from '../src/landscape.js';
import { createWorld } from '../src/terrain.js';
import { soundField } from '../src/audio.js';

const seed=49619;
function pass(){
  const {player}=transact(newV3(seed),{type:'transfer',id:'brimstone'});
  const g=createGame(seed,'career',{player,to:'brimstone2',density:'peaceful'});
  // A level 155 m/s flight over the lava channel west of the origin.
  g.pos=[-4800,80,400];
  g.q=[0,0,0,1];
  return g;
}

test('Brimstone lava warns then pulses at the 120th consecutive hot sample',()=>{
  const g=pass();
  let warnings=0;
  for(let tick=1;tick<=240;++tick){
    step(g);
    warnings+=g.events.filter(e=>e.type==='warning').length;
    expect(g.terrain.height(g.pos[0],g.pos[2])).toBe(0);
    expect(g.shield).toBe(100-8*Math.floor(tick/120));
    expect(g.events.some(e=>e.source==='brimstone/lava')).toBe(tick%120===0);
  }
  expect(warnings).toBe(1);
  expect(g.pos[2]).toBeCloseTo(90);
  expect(g.status).toBe('flying');
  expect(g.career.thermal).toContain('climb');
  expect(g.combat.hull).toBe(100);
  expect(g.captain.hp).toBe(100);
});

test('At 85 m, on dry land and inside facilities each exposure streak resets',()=>{
  const g=pass();
  const heat=()=>{g.career.heatTicks=119;expect(weatherTick(g)).toBe(false)};
  g.pos[1]=85;
  heat();
  expect(g.career.thermal).toContain('85');
  expect(g.career.heatTicks).toBe(0);
  g.pos[1]=80;
  g.under.inside=true;
  heat();
  expect(g.career.thermal).toBe('');
  expect(g.career.heatTicks).toBe(0);
  g.under.inside=false;
  g.pos=[...STATIONS.brimstone1.pos];
  g.pos[1]=80;
  expect(g.terrain.height(g.pos[0],g.pos[2])).toBeGreaterThan(0);
  heat();
  expect(g.career.heatTicks).toBe(0);
  expect(g.shield).toBe(100);
});

test('Heat respects shield guard, plating and loss before flight settlement',()=>{
  const g=pass();
  g.shield=0;
  g.career.heatTicks=119;
  g.combat.guardUntil=2;
  step(g);
  expect(g.combat.hull).toBe(100);
  g.fit={...g.fit,armor:.75};
  g.career.heatTicks=119;
  step(g);
  expect(g.combat.hull).toBe(94);
  g.combat.hull=6;
  g.career.heatTicks=119;
  step(g);
  expect(g.status).toBe('lost');
  expect(g.career.action).toBeNull();
  for(const worldId of Object.keys(WORLDS))if(worldId!=='brimstone'){
    const fixture={worldId};
    expect(weatherTick(fixture)).toBe(false);
    expect(fixture).toEqual({worldId});
  }
});

test('Planetary ambience is distinct at equal altitude and region, historical fallback preserved',()=>{
  const g={pos:[0,100,0],q:[0,0,0,1],terrain:{region:()=> 'iron'},sites:[]};
  const prior=soundField(g,100);
  const levels=new Set();
  for(const worldId of Object.keys(WORLDS)){
    const {mix,pan}=soundField({...g,worldId},100);
    expect(pan).toEqual(prior.pan);
    expect(Object.values(mix).every(n=>Number.isFinite(n)&&n>=0&&n<=.25)).toBe(true);
    if(worldId==='cinder')expect(mix).toEqual(prior.mix);
    levels.add(JSON.stringify(mix));
  }
  expect(levels.size).toBe(7);
});

test('Seven physical skies at pilot gates release geometry, with one shared terrain atlas per flight',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera();
  scene.fog=new FogExp2();
  for(const {id,sky,hub} of Object.values(WORLDS)){
    const terrain=createWorld(seed,64000,id);
    const land=createLandscape(scene,terrain);
    camera.position.fromArray(STATIONS[hub].pos);
    const h=terrain.height(camera.position.x,camera.position.z);
    land.update(camera,'retro',0,[0,0,0],true,PLANETS[sky],[1,0,0],true);
    expect(land.stats().chunks).toBe(121);
    const material=scene.children[0].material;
    expect(!!material.defines.FRONTIER).toBe(id!=='cinder');
    expect(material.uniforms.planetStyle.value).toBe(SKY_STYLE[PLANETS[sky].style]);
    const liquid=scene.children.flatMap(m=>m.children);
    if(['iskra','pelagos','brimstone'].includes(id))expect(liquid.length).toBeGreaterThan(0);
    for(const surface of liquid){
      expect(surface.geometry).toBe(surface.parent.geometry);
      expect(surface.material.uniforms.stone.value).toBe(land.stone);
    }
    expect(terrain.height(camera.position.x,camera.position.z)).toBe(h);
    land.dispose();
    expect(scene.children.length).toBe(0);
    expect(land.stats().geometryBytes).toBe(0);
  }
},30000);
