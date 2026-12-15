// SPDX-License-Identifier: Apache-2.0
// Fork the funded FV-006C pilot once per hull, then use purchases, commercial
// bookings and actual 120 Hz gate crossings. No teleports or journal edits.
import assert from 'node:assert/strict';
import {createGame,step,HZ} from '../src/sim.js';
import {INDUSTRIAL_HULLS,miningRig} from '../src/fleet.js';
import {galacticLog,restoreGalactic} from '../src/galactic-log.js';
import {WORLDS} from '../src/worlds.js';

const sha=s=>new Bun.CryptoHasher('sha256').update(s).digest('hex');
const displacement=(a,b)=>Math.hypot(...a.map((n,k)=>n-b[k]));
const cruise={boost:true,throttle:1};

async function circuit(raw,hull,handling){
  const log=galacticLog(null,null);
  await log.restore(raw);
  const pilot=()=>log.snapshot.player,initial=pilot(),legs=[];
  const order=async action=>{
    const ticket=log.ticket;
    const receipt=await log.commit(ticket,action);
    const saved=log.raw;
    assert.deepEqual(await log.commit(ticket,action),receipt);
    assert.equal(log.raw,saved);
  };
  assert.equal(initial.station,'cinderEast');
  await order({type:'industry'});
  await order({type:'buyShip',id:hull});
  const spec=INDUSTRIAL_HULLS[hull], purchased=pilot();
  assert.equal(purchased.credits,initial.credits-spec.price);
  assert.equal(purchased.markets.cinderEast.credits,initial.markets.cinderEast.credits+spec.price);
  assert.equal(purchased.hull,hull);
  assert.notEqual(purchased.vessel,initial.vessel);
  assert.equal(purchased.hangar.at(-1).vessel,initial.vessel);
  assert(miningRig(purchased));
  await order({type:'equip',id:'collector'});
  await order({type:'buy',good:'alloys',qty:1});
  const boarded=pilot();
  const intact=()=>{
    for(const k of ['vessel','hull','equipment','ammo','cargo','hp','capital','hangar','locker'])
      assert.deepEqual(pilot()[k],boarded[k],hull+' changed '+k);
    assert.deepEqual(pilot().industry.spent,{});
    assert.deepEqual(pilot().industry.hold,{});
  };
  async function fly(to){
    const p=pilot(),from=p.berth?.id??p.station;
    const g=createGame(p.seed,'career',{player:p,to,density:'peaceful',ascension:true,atmosphere:{handling}});
    const gate=g.career.dock,lane=!!p.berth&&gate.orbital;
    let last,peak=0;
    const crossings=[];
    while(g.status==='flying'&&g.tick<30000){
      last=g.pos;
      step(g,cruise);
      assert(Math.abs(displacement(g.pos,last)-g.speed/HZ)<1e-7&&g.speed<=800);
      peak=Math.max(peak,g.speed);
      for(const e of g.events)if(e.type==='domain')crossings.push(e.to);
    }
    assert.equal(g.status,'won',JSON.stringify({from,to,hull,reason:g.reason,pos:g.pos}));
    assert.equal(g.career.laneEntries,lane?1:0);
    if(lane)assert.equal(peak,800);
    // Independent intersection of the final segment with the gate disk.
    const side=v=>v.reduce((a,n,k)=>a+(n-gate.pos[k])*gate.normal[k],0);
    const t=side(last)/(side(last)-side(g.pos));
    assert(t>=0&&t<=1);
    const miss=displacement(gate.pos,last.map((x,k)=>x+t*(g.pos[k]-x)));
    assert(miss<.001&&miss<=gate.radius);
    await order(g.career.action);
    assert.equal(pilot().station,to==='orbit'?WORLDS[p.world].hub:to);
    assert.equal(pilot().berth?.id,gate.orbital?gate.id:undefined);
    intact();
    legs.push({world:p.world,from,to,lanes:g.career.laneEntries,ticks:g.tick,missUm:Math.ceil(miss*1e6),crossings});
  }
  await fly('pad');
  for(const world of Object.keys(WORLDS)){
    if(world!==pilot().world)await order({type:'transfer',id:world});
    assert.equal(pilot().world,world);
    intact();
    const west=world+'West',east=world+'East';
    for(const to of ['orbit',west,east,'orbit',east,west,'orbit',WORLDS[world].hub])await fly(to);
  }
  assert.equal(JSON.stringify(await restoreGalactic(log.raw)),log.raw);
  return {hull,handling,vessel:boarded.vessel,rig:miningRig(boarded),legs,
    orders:pilot().rev-initial.rev,finalSha256:sha(log.raw)};
}

export async function industrialFlight(){
  const raw=await Bun.file(new URL('../evidence/fv-006c/voyages/fighter.json',import.meta.url)).text();
  const circuits=[];
  for(const [n,id] of Object.keys(INDUSTRIAL_HULLS).entries())
    circuits.push(await circuit(raw,id,n%2?'classic-v1':'fv004'));
  const legs=circuits.flatMap(r=>r.legs);
  assert.equal(legs.length,228);
  return {status:'PASS',sourceSha256:sha(raw),scope:'Bun Peaceful, funded Capital Fleet test journal, separate purchases. No hardware claim.',
    dockings:legs.length,lanes:legs.reduce((n,l)=>n+l.lanes,0),ticks:legs.reduce((n,l)=>n+l.ticks,0),
    maxMissUm:Math.max(...legs.map(l=>l.missUm)),circuits};
}
if(import.meta.main)console.log(JSON.stringify(await industrialFlight()));
