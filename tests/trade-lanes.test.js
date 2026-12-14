// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {newV3,transact,offers} from '../src/career.js';
import {stationFor,CHARTER_ADMISSION} from '../src/orbit.js';
import {networkFor,directedLane} from '../src/orbital-layout.js';
import {ALL_HULLS} from '../src/fleet.js';
import {createGame,step} from '../src/sim.js';
import {crossedGate,cyclePort} from '../src/career-flight.js';
import {boxContact} from '../src/hull.js';
import {WORLDS} from '../src/worlds.js';
import {frameReport} from '../src/frames.js';
import {project,viewport,selectPoint} from '../src/chart.js';
const seed=49619,boost={boost:true,throttle:1};
function owner(){
  const p=transact(newV3(seed),{type:'charter'}).player;
  p.station='cinderWest';
  p.berth={domain:'orbit',id:p.station};
  return p;
}
const launch=(p=owner(),to='cinderEast')=>createGame(seed,'career',{player:p,ascension:true,to,density:'peaceful'});
function approach(offset=0){
  const g=launch(),lane=directedLane(g.network,'cinderWest','cinderEast');
  g.pos=[lane.start[0]-2,lane.start[1],lane.start[2]+offset];
  g.speed=740;
  return g;
}
test('the discarded bearing clears the aperture but strikes a habitat 250 m later',()=>{
  for(const w in WORLDS)for(const sign of [-1,1]){
    const gate=stationFor(w);
    function bearing(x,z){
      const dir=[sign*x,5000,z],length=Math.hypot(...dir);
      const at=m=>gate.pos.map((v,i)=>v+(i===0?sign*220:0)+m*dir[i]/length);
      expect(crossedGate(at(-1),at(1),gate)).toBeTrue();
      return boxContact(gate.boxes,at(0),at(1000));
    }
    expect(bearing(12000,-18000).t*1000).toBeCloseTo(249.790537,5);
    expect(bearing(5600,-34000)).toBeNull();
  }
});

test('alignment, direction, manual boost and a swept aperture all matter',()=>{
  const manual=approach();
  step(manual,{throttle:1});
  expect(manual.lane).toBeUndefined();
  step(manual,boost);
  expect(manual.lane).toBeUndefined();
  const miss=approach(181);
  step(miss,boost);
  expect(miss.lane).toBeUndefined();
  const skew=approach();
  step(skew,{...boost,dx:.2});
  expect(skew.lane).toBeUndefined();
  const back=approach();
  back.pos[0]+=4;
  step(back,{...boost,dx:Math.PI});
  expect(back.lane).toBeUndefined();
  const other=approach();
  cyclePort(other,'orbit');
  step(other,boost);
  expect(other.lane).toBeUndefined();
});

test('lateral capture is continuous and the pilot can interrupt and cross again',()=>{
  const g=approach(175),snapshot=JSON.stringify(g.captain),at=g.pos.slice();
  step(g,boost);
  expect(g.career.laneEntries).toBe(1);
  expect(Math.abs(g.pos[2]-at[2])).toBeLessThan(1e-6);
  for(let i=0;i<40;i++)step(g,{});
  expect(g.lane).toBeTruthy();
  expect(g.speed).toBe(800);
  step(g,{throttle:-1});
  expect(g.lane).toBeNull();
  expect(g.events.some(e=>e.type==='laneExit')).toBeTrue();
  expect(g.career.action).toBeNull();
  expect(JSON.stringify(g.captain)).toEqual(snapshot);
  const retry=approach();
  step(retry,boost);
  step(retry,{dx:Math.PI});
  expect(retry.lane).toBeNull();
  for(let i=0;i<20;i++)step(retry);
  step(retry,{dx:Math.PI});
  for(let i=0;i<40;i++)step(retry,boost);
  expect(retry.career.laneEntries).toBe(2);
  expect(retry.lane).toBeTruthy();
  expect(cyclePort(retry,'orbit')).toBeTrue();
  step(retry);
  expect(retry.lane).toBeNull();
  expect(retry.career.action).toBeNull();
});

test('lane thrust never suppresses a swept solid, even on an interrupted flight',()=>{
  const g=approach();
  step(g,boost);
  for(let i=0;i<100;i++)step(g,{});
  const [x,y,z]=g.pos,wall=x+60;
  g.boxes=Object.freeze([...g.boxes,{site:'fixture',min:[wall,y-50,z-50],max:[wall+.01,y+50,z+50]}]);
  for(let i=0;i<20&&g.status==='flying';i++)step(g);
  expect(g.reason).toBe('Structure impact');
  expect(g.pos[0]).toBeLessThan(wall);
  expect(g.career.action).toBeNull();
  expect(g.lane).toBeNull();
  expect(g.captain.rev).toBe(1);
});

test('gate travel has a separate exit and settlement with exact ship identity',()=>{
  const p=owner(),g=launch(p),at=p.vessel;
  let exited=false;
  while(g.status==='flying'&&g.tick<4000){
    step(g,boost);
    if(g.events.some(e=>e.type==='laneExit')){
      exited=true;
      expect(g.career.action).toBeNull();
      expect(g.career.dock.pos[0]-g.pos[0]).toBeGreaterThan(2490);
      expect(frameReport(g).player.id).toBe(at);
    }
  }
  expect(exited).toBeTrue();
  expect(g.status).toBe('won');
  expect(g.career.action.outpost).toBe('cinderEast');
  const r=transact(p,g.career.action);
  expect(r.ok).toBeTrue();
  expect(r.player.vessel).toBe(at);
  expect(transact(r.player,g.career.action).ok).toBeFalse();
});

test('synthetic salvage and research contracts cannot complete by holding boost through the direct lane',()=>{
  for(const kind of ['salvage','survey']){
    const p=owner(),offer=offers(p).find(o=>o.kind===kind);
    expect(offer).toBeTruthy();
    const g=launch(transact(p,{type:'accept',id:offer.id}).player);
    for(let i=0;i<2400;i++)step(g,boost);
    expect(g.career.cleared).toBeFalse();
    expect(g.career.action).toBeNull();
    expect(g.career.laneEntries).toEqual(0);
  }
});

test('slowing down at a dark telescope logs one discovery while a fast pass misses',()=>{
  const g=launch(),lens=g.network.sites.find(s=>s.kind==='survey');
  g.pos=lens.pos.slice();g.speed=800;
  step(g,boost);
  expect(g.career.scanWarning).toBeTrue();
  expect(g.career.known.includes(lens.id)).toBeFalse();
  g.speed=400;
  step(g);
  const amount=g.career.pending;
  expect(amount).toBeGreaterThan(0);
  for(let i=0;i<10;i++)step(g);
  expect(g.career.pending).toBe(amount);
  expect(g.career.known.filter(k=>k===lens.id)).toHaveLength(1);
});

test('the tactical chart resolves station and wreck identities in the right patch',()=>{
  const g=launch(),v=viewport(64000);
  for(const obj of [...g.network.stations,...g.network.sites]){
    const [x,,z]=obj.pos,pin=selectPoint(g,v,...project(v,x,z),2);
    expect(pin.discovery??pin.port).toBe(obj.id);
    expect(pin.pos).toEqual(obj.pos);
  }
  expect(()=>launch(owner(),'iskraEast')).toThrow();
  expect(Object.keys(CHARTER_ADMISSION).sort()).toEqual(Object.keys(ALL_HULLS).sort());
  expect(networkFor('cinder',seed)).toEqual(g.network);
});

test('the last available journal entry admits surface recovery and keeps orbital solids in play',()=>{
  for(const ship of ['titan','kestrel']){
    const player={...owner(),hull:ship,hp:ALL_HULLS[ship].hp};
    const g=createGame(seed,'career',{player,to:'pad',ascension:true,density:'peaceful',surfaceOnly:true});
    expect(g.career.gates.some(gate=>gate.orbital)).toBeFalse();
    expect(g.boxes.includes(g.network.boxes[0])).toBeTrue();
    expect(g.pos).toEqual(g.network.stations[0].pos);
    expect(cyclePort(g,'cinderEast')).toBeFalse();
    expect(cyclePort(g,'orbit')).toBeFalse();
  }
});
