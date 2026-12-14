// SPDX-License-Identifier: Apache-2.0
import { test, expect } from 'bun:test';
import { WORLDS, STATIONS } from '../src/worlds.js';
import { createWorld } from '../src/terrain.js';
import { world, obstacle } from '../src/expedition.js';
import { installDepths } from '../src/depths.js';
import { FACILITIES } from '../src/remote-facilities.js';
import { freight } from '../src/freight.js';
import { newV3, transact } from '../src/career.js';
import { createGame } from '../src/sim.js';

const seed=49619;
const remote=Object.values(WORLDS).filter(w=>w.id!=='cinder');

test('different physical profiles even when all seven effective noise seeds are identical',()=>{
  const profiles=new Set();
  for(const w of Object.values(WORLDS)){
    const t=createWorld(seed^w.seed,64000,w.id);
    expect(t.terrainSeed).toBe(seed);
    const samples=[];
    for(let x=-32000;x<32000;x+=1000)for(let z=-32000;z<32000;z+=1000)
      samples.push(t.height(x,z));
    const sea=samples.filter(y=>y===0).length/samples.length;
    if(w.id==='pelagos')expect(sea).toBeGreaterThan(.45);
    if(['aurelia','vesper'].includes(w.id))expect(sea).toBe(0);
    if(['iskra','brimstone'].includes(w.id))expect(sea).toBeGreaterThan(.03);
    profiles.add(JSON.stringify(samples));
  }
  expect(profiles.size).toBe(7);
  expect(()=>createWorld(7,64000,'unknown')).toThrow();
});

test('changing planet with unchanged pilot seed rebuilds local sites and leaves Cinder unaltered',()=>{
  const reference=world(seed);
  expect(world(seed,64000,'cinder')).toBe(reference);
  for(const w of remote){
    const atlas=world(seed,64000,w.id);
    expect(atlas.terrain.worldId).toBe(w.id);
    expect(atlas.sites.slice(0,3).map(s=>s.id)).toEqual(w.ports);
    for(const id of w.ports){
      const p=STATIONS[id],s=atlas.sites.find(s=>s.id===id);
      expect([s.x,s.z,s.region]).toEqual([p.pos[0],p.pos[2],p.region]);
      expect(obstacle(atlas,p.pos,[s.x,s.ground+500,s.z],20)).toBeNull();
    }
    expect(atlas.sites.every(s=>!Object.hasOwn(STATIONS,s.id)||STATIONS[s.id].world===w.id)).toBe(true);
  }
  const back=world(seed);
  expect(back).not.toBe(reference);
  expect(back.sites).toEqual(reference.sites);
  expect(back.boxes).toEqual(reference.boxes);
});

test('facility entrances and survey lanes clear terrain, equipment bays and other settlements',()=>{
  for(const w of remote){
    const atlas=world(seed,64000,w.id),g={seed,...atlas};
    const rooms=installDepths(g),facility=FACILITIES[w.id],f=rooms[facility.region];
    expect(Object.keys(rooms)).toEqual([facility.region]);
    expect(f.name).toBe(facility.name);
    expect(f.nodes.approach).toEqual([facility.x,560,facility.z+5400]);
    expect(obstacle(g,f.nodes.approach,f.nodes.outside,70)).toBeNull();
    expect(obstacle(g,f.nodes.outside,f.nodes.approach,70)).toBeNull();
    expect(obstacle(g,f.nodes.hub,[facility.x,2500,facility.z+800])).not.toBeNull();
    for(const [a,b] of f.edges)expect(obstacle(g,f.nodes[a],f.nodes[b],90)).toBeNull();
    expect(g.sites.every(s=>g.terrain.height(s.x,s.z)===s.ground)).toBe(true);
  }
});

test('regional leads and freight vary without changing the carrier deck cadence or peace setting',()=>{
  const leads={iskra:'scout',vesper:'interceptor',aurelia:'scout',pelagos:'scout',brimstone:'heavy',noctis:'interceptor'};
  for(const w of remote){
    const player=transact(newV3(seed),{type:'transfer',id:w.id}).player;
    const opts={player,to:w.ports[1]};
    const g=createGame(seed,'career',opts);
    expect(g.combat.objects.find(t=>t.air).kind).toBe(leads[w.id]);
    expect(g.living.next).toBe(1200);
    const traffic=freight(g);
    expect(traffic.length).toBeGreaterThan(0);
    for(const ship of traffic){
      expect(w.ports.map(id=>'site:v1:'+id)).toContain(ship.originId);
      expect(w.ports.map(id=>'site:v1:'+id)).toContain(ship.destinationId);
      expect(obstacle(g,ship.pos,ship.pos,ship.radius)).toBeNull();
    }
    const quiet=createGame(seed,'career',{...opts,density:'peaceful'});
    expect(quiet.combat.objects.some(t=>t.air)).toBe(false);
    expect(quiet.living.wave).toBe(0);
    expect(quiet.terrain).toBe(g.terrain);
  }
});
