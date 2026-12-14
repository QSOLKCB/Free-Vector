// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {ADMISSION,installOrbit,stationFor,orbitalSites} from '../src/orbit.js';
import {FLEET} from '../src/fleet.js';
import {WORLDS,STATIONS} from '../src/worlds.js';
import {crossedGate,cyclePort} from '../src/career-flight.js';
import {createGame,step} from '../src/sim.js';
import {newV3} from '../src/career.js';

test('admission explicitly covers the qualified fleet and stops at local orbit',()=>{
  expect(Object.keys(ADMISSION).sort()).toEqual(Object.keys(FLEET).sort());
  for(const p of Object.values(ADMISSION)){
    expect(p).toEqual({atmospheric:true,transatmospheric:true,nearSpace:true,
      orbital:true,reentry:true,deepSpace:false,interstellar:false});
    expect(Object.isFrozen(p)).toBe(true);
  }
  for(const hull of ['prototype','__proto__','constructor'])expect(()=>installOrbit({},false,hull)).toThrow('Unqualified');
});

test('a chart fix resolves to a bidirectional tilted disk, including off-axis crossings',()=>{
  const all=new Set();
  for(const world of Object.keys(WORLDS)){
    const gate=stationFor(world), [x,y,z]=gate.pos, hub=STATIONS[gate.hub];
    expect(hub.world).toBe(world);
    expect(gate.normal[1]).toBeGreaterThan(.8);
    // East is a tangent for all seven service gates. Hold Z fixed and
    // vary Y only to catch projection to a horizontal map or vertical gate.
    const point=(east,up)=>[x+east,y+up,z];
    for(const sign of [-1,1]){
      expect(crossedGate(point(239,sign*2),point(239,-sign*2),gate)).toBe(true);
      expect(crossedGate(point(241,sign*2),point(241,-sign*2),gate)).toBe(false);
      expect(crossedGate(point(0,0),point(0,sign*2),gate)).toBe(false);
      expect(crossedGate(point(-1,sign),point(2,sign),gate)).toBe(false);
    }
    for(const mark of [gate,...orbitalSites(world)]){
      all.add(mark.id);
      expect(mark.world).toBe(world);
      expect(mark.pos.every(Number.isFinite)).toBe(true);
    }
  }
  expect(all.size).toBe(28);
});

test('changing the displayed destination mid-climb preserves trajectory and docks where flown',()=>{
  const player=newV3(49619), g=createGame(player.seed,'career',
    {ascension:true,orbitPractice:true,player,to:'orbit',density:'peaceful'});
  while(g.pos[1]<16000&&g.status==='flying'&&g.tick<12000)step(g,{throttle:1,boost:true});
  const pos=g.pos.slice(), q=g.q.slice(), days=player.day, events=structuredClone(g.career.events);
  expect(g.orbit.domain).toBe('orbit');
  expect(cyclePort(g,'pad')).toBe(true);
  expect(cyclePort(g,'orbital:v1/iskra')).toBe(false);
  expect(g.pos).toEqual(pos);
  expect(g.q).toEqual(q);
  expect(g.career.events).toEqual(events);
  while(g.status==='flying'&&g.tick<12000)step(g,{throttle:1,boost:true});
  expect(g.status).toBe('won');
  expect(g.career.action.outpost).toBe(stationFor('cinder').id);
  expect(player.day).toBe(days);
  expect(player.berth).toBeUndefined();
});
