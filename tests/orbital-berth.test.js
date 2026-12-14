// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {newPlayer,newV2,newV3,offers,transact,maxBuy} from '../src/career.js';
import {galacticLog,restoreGalactic,sourceJournal,SLOT} from '../src/galactic-log.js';
import {journalSlot} from '../src/fleet-log.js';
import {createGame,step} from '../src/sim.js';
import {corpus} from '../scripts/berth-check.js';

const seed=49619, outpost='orbital:v1/cinder';
const launch=p=>({type:'flight',to:'pad',ticks:30000,hp:p.hp,ammo:p.ammo.slice(),kills:0,lost:false,proof:null});
const docking=p=>({...launch(p),outpost});
const claim=p=>({kind:'survey',id:'v1/'+p.rev+'/survey/space|cinder|survey'});
function refused(p,order){
  const saved=JSON.stringify(p), r=transact(p,order);
  expect(r.ok).toBe(false);
  expect(r.player).toBe(p);
  expect(JSON.stringify(r.player)).toBe(saved);
}
function admitted(p,order){
  const result=transact(p,order);
  if(!result.ok)throw Error(result.text);
  return result.player;
}

test('physical Kestrel ascent and return settle at the gate only, sharing the hub account',async()=>{
  const log=galacticLog(null,null);
  await log.open(seed);
  for(const to of ['orbit','pad']){
    const player=log.snapshot.player, prior=log.raw;
    const g=createGame(seed,'career',{player,to,density:'peaceful',ascension:true});
    while(g.status==='flying'&&g.tick<12000)step(g,{boost:true,throttle:1});
    expect(g.status).toBe('won');
    expect(g.orbit.crossings).toBeGreaterThanOrEqual(2);
    expect(log.raw).toBe(prior);
    expect(JSON.stringify(log.snapshot)).toBe(prior);
    const action=g.career.action;
    expect(action.to).toBe('pad');
    expect(action.returned).toBeUndefined();
    expect(action.outpost).toBe(to==='orbit'?outpost:undefined);
    await log.commit(log.ticket,action);
    const next=log.snapshot.player;
    expect(next.day).toBe(player.day+1);
    expect(next.credits).toBe(3600);
    expect(next.discoveries).toEqual(['space|cinder|survey']);
    expect(next.berth).toEqual(to==='orbit'?{domain:'orbit',id:outpost}:undefined);
    expect(await restoreGalactic(log.raw)).toEqual(log.snapshot);
  }
});

test('berth and site extensions belong to v3, never interpreted as old aircraft payouts',()=>{
  for(const p of [newPlayer(seed),newV2(seed)]){
    refused(p,docking(p));
    refused(p,{...launch(p),to:'outpost',events:[claim(p)]});
  }
  const p=newV3(seed);
  for(const event of [
    {kind:'salvage',id:'v1/0/salvage/space|cinder|survey'},
    {kind:'survey',id:'v1/0/survey/space|vesper|survey'},
    {kind:'bounty',id:'v1/0/bounty/space|cinder|survey'},
  ])refused(p,{...docking(p),kills:1,events:[event]});
  refused(p,{...docking(p),to:'ruin'});
  refused(p,{...docking(p),returned:true});
  refused(p,{...docking(p),outpost:null});
  refused(p,{...docking(p),ticks:2500});
  refused(p,{...launch(p),returned:true,ticks:400,events:[claim(p)]});
});

test('same-physical-berth return requires departure, a surface landing clears the berth',()=>{
  const p=newV3(seed), q=admitted(p,docking(p));
  refused(q,docking(q));
  refused(q,{...docking(q),ticks:152,returned:true});
  refused(q,{...launch(q),returned:true});
  refused(q,{...launch(q),ticks:1});
  const r=admitted(q,{...docking(q),returned:true});
  expect(r.berth).toEqual(q.berth);
  expect(r.credits).toEqual(p.credits);
  expect(r.visited).toEqual(p.visited);
  const landed=admitted(r,{...launch(r),to:'ruin'});
  expect(landed.station).toBe('ruin');
  expect(landed.visited).toContain('ruin');
  expect(Object.hasOwn(landed,'berth')).toBe(false);
});

test('contract escrow and destination stay locked during ascent',()=>{
  const p=newV3(seed), job=offers(p).find(o=>o.kind==='courier');
  const q=admitted(p,{type:'accept',id:job.id});
  const g=createGame(seed,'career',{player:q,to:job.to,density:'peaceful',ascension:true});
  expect(g.orbit).toBeDefined();
  expect(g.career.gates.map(d=>d.port)).toEqual([job.to]);
  refused(q,{...docking(q),proof:job.id});
  expect(admitted(q,{...launch(q),to:job.to,proof:job.id}).mission).toBeNull();
});

test('v1→v2→v3 history, personal cargo and fleet survive orbital export and re-entry',async()=>{
  const old=(await Bun.file(new URL('./fixtures/shipyard-v2.json',import.meta.url)).text()).trim();
  const log=galacticLog(null,null);
  await log.restore(old);
  await log.commit(log.ticket,{type:'buy',good:'machinery',qty:1});
  const before=log.snapshot.player;
  await log.commit(log.ticket,docking(before));
  const saved=log.raw;
  await log.open(42);
  const orbit=log.snapshot.player;
  expect(sourceJournal(log.snapshot)).toBe(old);
  expect(maxBuy(orbit,'machinery')).toBe(0);
  for(const action of [
    {type:'transfer',id:'vesper'}, {type:'buy',good:'machinery',qty:1},
    {type:'sell',good:'machinery',qty:1}, {type:'accept',id:'x'}, {type:'abandon'},
    ...['buyShip','switch','hull','equip','store','retrieve','sellKit'].map(type=>({type,id:'fusion'}))
  ])refused(orbit,action);
  for(const k of ['id','domain']){
    const spoof=JSON.parse(saved);
    spoof.player.berth[k]='surface';
    await expect(log.restore(JSON.stringify(spoof))).rejects.toThrow(/verification/);
    expect(log.raw).toBe(saved);
  }
  await log.commit(log.ticket,{...launch(orbit),to:'ruin'});
  const landed=log.snapshot.player;
  for(const k of ['vessel','hull','equipment','ammo','hp','locker','hangar','cargo','credits','rep']){
    expect(orbit[k]).toEqual(before[k]);
    expect(landed[k]).toEqual(before[k]);
  }
  expect(sourceJournal(await restoreGalactic(log.raw))).toBe(old);
});

test('an orbital service cannot spend the last receipt needed to descend',async()=>{
  const log=journalSlot(null,null,{SLOT,MAX_ENTRIES:2,MAX_BYTES:3000000,
    create:(id,seed)=>({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)}),
    restore:restoreGalactic,previous:[]});
  await log.open(seed);
  expect(log.canStage).toBe(true);
  await log.commit(log.ticket,{...docking(log.snapshot.player),hp:90});
  const before=log.raw;
  await expect(log.commit(log.ticket,{type:'repair'})).rejects.toThrow(/Space reserved/);
  expect(log.raw).toBe(before);
  expect(log.canDepart).toBe(true);
  expect(log.canStage).toBe(false);
  const options={player:log.snapshot.player,ascension:true,surfaceOnly:true,density:'peaceful'};
  expect(()=>createGame(seed,'career',{...options,to:'orbit'})).toThrow();
  const g=createGame(seed,'career',{...options,to:'pad'});
  expect(g.career.gates.some(d=>d.port==='orbit')).toBe(false);
  await log.commit(log.ticket,launch(log.snapshot.player));
  expect(log.canDepart).toBe(false);
  expect(log.snapshot.player.berth).toBeUndefined();
});

test('all seven hub treasuries, retries and aborted publication agree with the independent account oracle',async()=>{
  const report=await corpus(7);
  expect(report.failures).toEqual([]);
  expect(report.flights).toBe(14);
  expect(report.interruptions).toBe(7);
});
