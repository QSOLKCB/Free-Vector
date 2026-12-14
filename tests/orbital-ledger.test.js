// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {newPlayer,newV2,newV3,offers,transact,maxBuy,cargoFree} from '../src/career.js';
import {galacticLog,restoreGalactic,SLOT} from '../src/galactic-log.js';
import {journalSlot} from '../src/fleet-log.js';
import {createGame} from '../src/sim.js';
import {NETWORK_PORTS} from '../src/orbital-economy.js';
import {corpus} from '../scripts/orbital-ledger.js';

const seed=49619,west='cinderWest',east='cinderEast',charter={type:'charter'};
const legacy=async()=>(await Bun.file(new URL('../evidence/fv-006a/limb-pilot.json',import.meta.url)).text()).trim();
const land=(p,to)=>({type:'flight',to,hp:p.hp,ammo:p.ammo.slice(),ticks:30000,
  kills:0,lost:false,proof:p.mission?.id??null,...(NETWORK_PORTS[to]?{outpost:to}:{})});
const accept=(p,kind)=>({type:'accept',id:offers(p).find(job=>job.kind===kind).id});
function admitted(p,action){
  const result=transact(p,action);
  if(!result.ok)throw Error(result.text);
  return result.player;
}
function refused(p,action){
  const saved=JSON.stringify(p),r=transact(p,action);
  expect(r.ok).toBe(false);
  expect(r.player).toBe(p);
  expect(JSON.stringify(p)).toBe(saved);
}
const openWest=()=>{
  const p=admitted(newV3(seed),charter);
  return admitted(p,land(p,west));
};

test('a real Ascension orbital backup keeps its exact prefix, berth, accounts and pending freight',async()=>{
  const log=galacticLog(null,null),raw=await legacy();
  await log.restore(raw);
  expect(log.raw).toBe(raw);
  const before=log.snapshot,old=before.player;
  expect(old.berth).toEqual({domain:'orbit',id:'orbital:v1/cinder'});
  refused(old,land(old,west));
  await log.commit(log.ticket,charter);
  const next=log.snapshot, p=next.player;
  expect(next.entries.slice(0,-1)).toEqual(before.entries);
  expect(p.network).toEqual({version:1,through:old.rev});
  for(const key in old)if(!['markets','rev'].includes(key))expect(p[key]).toEqual(old[key]);
  for(const id in old.markets)expect(p.markets[id]).toEqual(old.markets[id]);
  expect(Object.keys(p.markets)).toHaveLength(39);
  expect(maxBuy(p,'machinery')).toBe(0);
  refused(p,{type:'sell',good:'machinery',qty:1});
  refused(p,{type:'buyShip',id:'atlas'});
  refused(p,{type:'transfer',id:'iskra'});
  const stored=log.raw;
  await expect(log.restore(raw)).rejects.toThrow(/older/);
  expect(log.raw).toBe(stored);
  await log.commit(log.ticket,land(p,west));
  expect(log.snapshot.player.station).toBe(west);
  expect(log.snapshot.player.cargo).toEqual(old.cargo);
  expect(log.snapshot.player.visited).toContain(west);
  const q=log.snapshot.player;
  await log.commit(log.ticket,{...land(q,'pad'),outpost:old.berth.id});
  expect(log.snapshot.player.berth).toEqual(old.berth);
  expect(log.snapshot.player.network).toEqual(p.network);
  expect(JSON.stringify(await restoreGalactic(log.raw))).toBe(log.raw);
});

test('same totals cannot excuse a duplicate grant, shifted inventory, forged location or duplicate shipment',async()=>{
  const log=galacticLog(null,null);
  await log.open(seed);
  await log.commit(log.ticket,charter);
  await log.commit(log.ticket,land(log.snapshot.player,west));
  const saved=log.raw;
  for(const mutate of [
    p=>{p.markets[west].credits++;p.markets[east].credits--;},
    p=>{p.markets[west].stock.fuel--;p.markets[east].stock.fuel++;},
    p=>{p.station=east;p.berth.id=east;},
    p=>p.transit[1].id=p.transit[0].id,
    p=>p.network.through++,
    p=>p.network.version++,
  ]){
    const bad=JSON.parse(saved);
    mutate(bad.player);
    await expect(log.restore(JSON.stringify(bad))).rejects.toThrow(/verification/);
    expect(log.raw).toBe(saved);
  }
  refused(log.snapshot.player,charter);
  for(const p of [newPlayer(seed),newV2(seed)])refused(p,charter);
});

test('a surface booking remains sealed over the charter revision and still requires the original gate',()=>{
  const p=newV3(seed),q=admitted(p,accept(p,'courier')),r=admitted(q,charter);
  expect(q.mission).toEqual(r.mission);
  expect(cargoFree(q)).toBe(cargoFree(r));
  refused(r,land(r,west));
  const next=admitted(r,land(r,q.mission.to));
  expect(next.credits-r.credits).toBe(q.mission.reward);
  expect(next.stats.missions).toBe(1);
  expect(next.network).toEqual(r.network);
});

test('orbital subjects cannot be forged as a legacy bounty, another world, the wrong kind or a wreck',()=>{
  for(const p of [newPlayer(seed),newV2(seed),newV3(seed),openWest()]){
    const to=p.network?east:'outpost';
    const reject=(kind,subject)=>refused(p,{...land(p,to),kills:1,
      events:[{kind,id:'v1/'+p.rev+'/'+kind+'/'+subject}]});
    for(const [key,kind] of [['ark','salvage'],['lens','survey']]){
      const local='space|cinder|'+key,foreign='space|iskra|'+key;
      if(!p.network)reject(kind,local);
      reject(kind,foreign);
      for(const subject of [local,foreign]){
        reject('bounty',subject);
        reject('salvage','wreck:'+subject);
        reject(kind==='survey'?'salvage':'survey',subject);
      }
    }
  }
});

test('an orbital job, sealed cargo and removable gear survive exact restore and conflicting import',async()=>{
  const log=galacticLog(null,null);
  await log.restore(await legacy());
  const player=()=>log.snapshot.player, send=a=>log.commit(log.ticket,a);
  await send(charter);
  await send(land(player(),west));
  const ammo=player().ammo[4];
  await send({type:'store',id:'fusion'});
  await send({type:'equip',id:'pulsar'});
  await send(accept(player(),'courier'));
  const saved=log.raw;
  const reopened=galacticLog(null,null);
  await reopened.restore(saved);
  expect(reopened.raw).toBe(saved);
  expect(player().mission.qty).toBe(4);
  expect(player().locker).toEqual([{station:west,id:'fusion',ammo}]);
  expect(player().equipment).toContain('pulsar');
  expect(reopened.snapshot.player).toEqual(player());
  await send({type:'abandon'});
  const ticket=reopened.ticket;
  await reopened.commit(ticket,land(reopened.snapshot.player,east));
  await expect(reopened.restore(log.raw)).rejects.toThrow(/conflicts/);
  expect(reopened.snapshot.player.station).toBe(east);
  expect(reopened.snapshot.player.stats.missions).toBe(player().stats.missions+1);
  refused(reopened.snapshot.player,{type:'retrieve',id:'fusion'});
});

test('orbital orders enforce real hold, stock and treasury bounds and keep sealed freight separate',()=>{
  const p=openWest(),q=admitted(p,accept(p,'courier'));
  expect(cargoFree(q)).toBe(10);
  expect(q.cargo).toEqual({});
  refused(q,{type:'buy',good:'fuel',qty:11});
  refused(q,{type:'sell',good:'fuel',qty:1});
  refused(q,{type:'buy',good:'machinery',qty:1});
  refused({...q,credits:0},{type:'buy',good:'fuel',qty:1});
  const r=admitted(q,{type:'buy',good:'fuel',qty:1});
  r.markets[west].credits=0;
  refused(r,{type:'sell',good:'fuel',qty:1});
  const back=admitted(r,{type:'abandon'});
  expect(back.cargo).toEqual({fuel:1});
  expect(back.markets[west].stock.fuel).toBe(p.markets[west].stock.fuel-1);
  expect(back.markets[west].credits).toBe(q.mission.reward);
});

test('no invented gate, remote salvage, stale location, short visit or phantom carrier transfer',()=>{
  const p=openWest();
  for(const to of [undefined,null,'noctisEast','iskraWest','__proto__','orbit','orbital:v1/cinder'])refused(p,land(p,to));
  refused(p,{...land(p,east),outpost:'orbital:v1/cinder'});
  refused(p,{...land(p,west),returned:true,ticks:152});
  refused(p,{...land(p,east),ticks:1643}); // 10,960 m to the rim at 800 m/s
  refused(p,{...land(p,east),events:[{kind:'survey',id:'v1/'+p.rev+'/survey/space|noctis|lens'}]});
  refused(p,{...land(p,east),events:[{kind:'survey',id:'v1/'+p.rev+'/survey/space|cinder|ark'}]});
  refused(p,{...land(p,east),ticks:1700,events:[{kind:'salvage',id:'v1/'+p.rev+'/salvage/space|cinder|ark'}]});
  refused({...p,berth:{domain:'orbit',id:east}},{type:'buy',good:'fuel',qty:1});
  refused(p,{type:'transfer',id:'iskra'});
  expect(admitted(p,{...land(p,west),returned:true}).berth).toEqual(p.berth);
});

test('booked off-axis fields arm a single destination gate and never settle at launch',()=>{
  const p=openWest();
  for(const kind of ['survey','salvage']){
    const q=admitted(p,accept(p,kind)),before=JSON.stringify(q);
    const g=createGame(seed,'career',{player:q,to:east,ascension:true,density:'peaceful'});
    expect(g.career.gates.map(d=>d.port)).toEqual([east]);
    expect(g.career.field.id).toBe(q.mission.id+'/field');
    expect(Math.abs(g.career.field.pos[2]-g.pos[2])).toBe(620);
    expect(g.career.action).toBeNull();
    expect(g.career.cleared).toBe(false);
    expect(JSON.stringify(q)).toBe(before);
    refused(q,{...land(q,east),proof:null});
  }
});

test('the last two journal slots cover orbital delivery and a physical surface return',async()=>{
  const log=journalSlot(null,null,{SLOT,MAX_ENTRIES:5,MAX_BYTES:3000000,
    create:(id,seed)=>({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)}),
    restore:restoreGalactic,previous:[]});
  const p=()=>log.snapshot.player, send=action=>log.commit(log.ticket,action);
  await log.open(seed);
  await send(charter);
  await send(land(p(),west));
  expect(log.canBookOrbit).toBe(true);
  await send(accept(p(),'courier'));
  expect(log.canBookOrbit).toBe(false);
  expect(log.canStage).toBe(true);
  const saved=log.raw;
  await expect(send({type:'buy',good:'fuel',qty:1})).rejects.toThrow(/Space reserved/);
  expect(log.raw).toBe(saved);
  await send(land(p(),east));
  expect(log.canStage).toBe(false);
  expect(log.canDepart).toBe(true);
  await expect(send(accept(p(),'courier'))).rejects.toThrow(/Space reserved/);
  const opts={player:p(),ascension:true,surfaceOnly:true,density:'peaceful'};
  const g=createGame(seed,'career',{...opts,to:'pad'});
  expect(g.career.gates.every(gate=>!gate.orbital)).toBe(true);
  expect(()=>createGame(seed,'career',{...opts,to:west})).toThrow();
  await send(land(p(),'pad'));
  expect(p().berth).toBeUndefined();
  expect(log.canDepart).toBe(false);
});

test('all seven economies through every orbital contract path with exact retries and interruptions',async()=>{
  const r=await corpus(28);
  expect(r.failures).toEqual([]);
  expect(r.settled).toEqual({courier:7,survey:7,salvage:7,patrol:7});
  expect(r.orbitalShipments).toBe(1176);
  expect(r.interruptions).toBe(56);
  expect(r.restores).toBe(56);
  expect(r.retries).toBe(r.orders);
});
