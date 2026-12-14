// SPDX-License-Identifier: Apache-2.0
import { test, expect } from 'bun:test';
import { createGame, step, HZ } from '../src/sim.js';
import { newPlayer, offers, transact, HULLS } from '../src/career.js';
import { crossedGate } from '../src/career-flight.js';
import { cache } from '../src/sorties.js';
import { PORTS } from '../src/ports.js';

const seed=49619;
function launch(player,to=player.mission?.to,handling='fv004',density='peaceful'){
  return createGame(player.seed,'career',{player,to,atmosphere:{handling},density});
}
function booked(kind,base=newPlayer(seed)){
  const job=offers(base).find(j=>j.kind===kind);
  const {player,ok}=transact(base,{type:'accept',id:job.id});
  expect(ok).toBe(true);
  return player;
}

// Closed loop using only permitted controls. At the default sensitivity
// send at most four pixels horizontally every other tick (60 Hz mouse).
// No corrections for direct flights, couriers or the head-on patrol.
function fly(g){
  const kind=g.career.mission?.kind;
  const steer=kind==='survey'||kind==='salvage';
  let worstStep=0,lowest=Infinity,acquisitions=0;
  while(g.status==='flying'&&g.tick<HZ*120){
    const a=g.pos;
    let dx=0;
    if(steer&&!(g.tick%2)){
      const b=g.living.mark.pos;
      const d=Math.atan2(b[0]-a[0],a[2]-b[2])+2*Math.atan2(g.q[1],g.q[3]);
      const pixels=Math.round(Math.atan2(Math.sin(d),Math.cos(d))/.002);
      dx=.002*Math.min(4,Math.max(-4,pixels));
    }
    step(g,{throttle:1,boost:true,dx,fire:kind==='patrol'&&!g.career.cleared});
    if(g.events.some(e=>e.type==='checkpoint'&&e.id===g.career.mission?.id))acquisitions++;
    const travelled=Math.hypot(...a.map((v,i)=>v-g.pos[i]));
    worstStep=Math.max(worstStep,Math.abs(travelled-g.speed/HZ));
    lowest=Math.min(lowest,g.pos[1]-g.terrain.height(g.pos[0],g.pos[2]));
  }
  expect(g.status).toBe('won');
  expect(acquisitions).toBe(steer||kind==='patrol'?1:0);
  expect(worstStep).toBeLessThan(1e-8);
  expect(lowest).toBeGreaterThan(10);
  const dock=g.career.dock;
  expect(Math.hypot(...dock.pos.map((v,i)=>v-g.pos[i]))).toBeLessThan(dock.radius+800/HZ);
  expect(g.career.action.ticks).toBe(g.tick);
  return g.career.action;
}

for(const from of Object.keys(PORTS)){
  test('service from '+from+' · all six direct flights and four jobs use continuous flight',()=>{
    const base=newPlayer(seed);
    base.station=from;
    for(const to of Object.keys(PORTS)){
      if(to===from)continue;
      const action=fly(launch(base,to));
      expect(action.proof).toBeNull();
      expect(transact(base,action).player.station).toBe(to);
    }
    for(const {kind} of offers(base)){
      const p=booked(kind,base);
      const snapshot=structuredClone(p);
      const g=launch(p,p.mission.to,'classic-v1');
      expect(g.ruleset).toBe(7);
      expect(g.career.action).toBeNull();
      expect(g.career.proof).toBeNull();
      const action=fly(g);
      expect(action.proof).toBe(p.mission.id);
      expect(action.kills).toBe(kind==='patrol'?1:0);
      const result=transact(p,action);
      expect(result.ok).toBe(true);
      expect(result.player.stats.missions).toBe(1);
      expect(result.player.credits).toBe(p.credits+p.mission.reward);
      expect(result.player.station).toBe(p.mission.to);
      expect(transact(result.player,action).ok).toBe(false);
      step(g,{fire:true});
      expect(g.career.action).toBe(action);
      expect(g.events).toEqual([]);
      expect(p).toEqual(snapshot);
    }
  },30000);
}

test('service aperture requires a swept centre crossing in either direction',()=>{
  const gate=launch(newPlayer(seed),'outpost').career.dock;
  const [x,y,z]=gate.pos,r=gate.radius;
  expect(crossedGate([x,y,z+3],[x,y,z-3],gate)).toBe(true);
  expect(crossedGate([x,y,z-3],[x,y,z+3],gate)).toBe(true);
  expect(crossedGate([x,y+r,z-1],[x,y+r,z+1],gate)).toBe(true);
  expect(crossedGate([x+r+.01,y,z+1],[x+r+.01,y,z-1],gate)).toBe(false);
  expect(crossedGate([x-3,y,z],[x+3,y,z],gate)).toBe(false);
  expect(crossedGate([x,y,z+2],[x,y,z+1],gate)).toBe(false);
  expect(crossedGate([x,y,z],[x,y,z],gate)).toBe(false);
});

test('a skipped recorder, observation or hostile cannot be replaced by an early crossing',()=>{
  for(const kind of ['survey','salvage','patrol']){
    const p=booked(kind);
    expect(()=>launch(p,'outpost')).toThrow();
    const g=launch(p);
    const {normal,pos}=g.career.dock;
    g.pos=pos.map((v,i)=>v-normal[i]*.5);
    step(g);
    expect(g.status).toBe('flying');
    expect(g.career.action).toBeNull();
    expect(g.career.proof).toBeNull();
  }
  const g=launch(booked('courier'));
  g.combat.hull=0;
  g.pos=g.career.dock.pos.slice();
  g.pos[2]+=.5;
  step(g);
  expect(g.status).toBe('lost');
  expect(g.career.action).toBeNull();
});

test('all three ship variants keep the pilot handling and their own fitted equipment',()=>{
  for(const hull of Object.keys(HULLS)){
    const player=newPlayer(seed);
    player.hull=hull;
    player.hp=HULLS[hull].hp-9;
    const g=launch(player,'outpost');
    expect(g.combat.maxHull).toBe(HULLS[hull].hp);
    expect(g.combat.hull).toBe(player.hp);
    expect(g.combat.unlocked).toEqual([false,true,false,false,true,false,false,false]);
    step(g,{secondary:true});
    expect(g.combat.ammo[4]).toBe(player.ammo[4]-1);
    expect(player.ammo[4]).toBe(30);
    expect(g.combat.pickups.every(item=>item.kind!=='weapon'||item.weapon===4)).toBe(true);
    cache(g.combat,'fixture','weapon',g.pos.slice(),7);
    expect(g.combat.pickups.at(-1).kind).toBe('ammo');
    step(g);
    expect(g.combat.ammo[7]).toBe(0);
    expect(g.combat.unlocked[7]).toBe(false);
    expect(g.combat.ammo[4]).toBe(30);
    const action=fly(g);
    expect(action.ammo[7]).toBe(0);
    expect(action.hp).toBe(player.hp);
    expect(action.ammo[4]).toBe(30);
    expect(action.ticks).toBe(1588);
  }
});
