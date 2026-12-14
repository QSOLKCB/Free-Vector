// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {PLANETS,SKY_STYLE} from '../src/planets.js';
import {PORTS} from '../src/ports.js';
import {createGame,step} from '../src/sim.js';
import {cyclePort} from '../src/career-flight.js';
import {newPlayer,offers,transact} from '../src/career.js';
import {createLandscape} from '../src/landscape.js';
import {createWorld} from '../src/terrain.js';
import {Scene,FogExp2,PerspectiveCamera} from '../vendor/three/three.module.min.js';

const ids=Object.keys(PORTS);
const seed=49619;

test('each registry destination has a unique sky and complete terrain and cloud colours',()=>{
  expect(Object.keys(PLANETS).sort()).toEqual(ids.slice().sort());
  expect(PLANETS.pad.name).toBe('Cinder Reach');
  expect(SKY_STYLE[PLANETS.pad.style]).toBe(0);
  for(const field of ['style','name','sky','horizon','land']){
    expect(new Set(ids.map(id=>PLANETS[id][field])).size).toBe(ids.length);
  }
  expect(new Set(ids.map(id=>SKY_STYLE[PLANETS[id].style])).size).toBe(ids.length);
  for(const entry of Object.values(PLANETS)){
    expect(Number.isInteger(SKY_STYLE[entry.style])).toBe(true);
    expect(entry.cover>0&&entry.cover<=1).toBe(true);
    for(const field of ['sky','land','rock','zenith','horizon','sea','accent','cloud']){
      expect(entry[field]).toMatch(/^#[0-9a-f]{6}$/);
    }
  }
});

test('all 42 first bearings fix the sky, even when a pilot diverts or returns home',()=>{
  for(const from of ids){
    const player=newPlayer(seed);
    player.station=from;
    const before=structuredClone(player);
    for(const to of ids)if(from!==to){
      const g=createGame(seed,'career',{player,to});
      expect(g.career.planet).toBe(to);
      for(const id of ids){
        expect(cyclePort(g,id)).toBe(true);
        expect(g.career.to).toBe(id);
        expect(g.career.planet).toBe(to);
      }
    }
    expect(player).toEqual(before);
  }
},20000);

test('bookings lock the world and completed legs keep the original ledger schema',()=>{
  const p=newPlayer(seed);
  for(const offer of offers(p)){
    const {player}=transact(p,{type:'accept',id:offer.id});
    const g=createGame(seed,'career',{player,to:offer.to,density:'peaceful'});
    expect(cyclePort(g,'pad')).toBe(false);
    expect(g.career.planet).toBe(offer.to);
    if(offer.kind!=='courier')continue;
    while(g.status==='flying'&&g.tick<15000)step(g,{throttle:1,boost:true});
    const action=g.career.action;
    expect(action?.to).toBe(offer.to);
    expect(Object.hasOwn(action,'planet')).toBe(false);
    const result=transact(player,action);
    expect(result.ok).toBe(true);
    expect(Object.hasOwn(result.player,'planet')).toBe(false);
    expect(result.player.station).toBe(offer.to);
  }
});

test('changing presentation reuses the same terrain meshes, knots and tile cache',()=>{
  const scene=new Scene(),camera=new PerspectiveCamera();
  scene.fog=new FogExp2();
  const world=createWorld(seed);
  const land=createLandscape(scene,world);
  camera.position.fromArray(PORTS.pad.pos);
  const draw=planet=>land.update(camera,'retro',0,[0,0,0],true,planet);
  draw();
  const first=scene.children[0],resource=land.stats(),elevation=world.height(14540,-10700);
  for(const look of [...Object.values(PLANETS),undefined]){
    draw(look);
    expect(first.material.uniforms.planetStyle.value).toBe(look?SKY_STYLE[look.style]:0);
    expect(scene.children[0]).toBe(first);
    expect(land.stats().builds).toBe(resource.builds);
    expect(world.height(14540,-10700)).toBe(elevation);
  }
  land.dispose();
  expect(scene.children.length).toBe(0);
});
