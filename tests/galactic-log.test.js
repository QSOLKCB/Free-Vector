// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {pilotLog,SLOT as V1} from '../src/pilot-log.js';
import {fleetLog,SLOT as V2} from '../src/fleet-log.js';
import {galacticLog,restoreGalactic,sourceJournal,SLOT} from '../src/galactic-log.js';
import {offers,transact} from '../src/career.js';
import {createGame,step} from '../src/sim.js';
import {cyclePort} from '../src/career-flight.js';
import {STATIONS,WORLDS} from '../src/worlds.js';
import {SITES,sitesFor} from '../src/signals.js';

const fixture=(await Bun.file(new URL('./fixtures/shipyard-v2.json',import.meta.url)).text()).trim();
const seed=49619,travel={type:'transfer',id:'iskra'};
const digest=text=>new Bun.CryptoHasher('sha256').update(text).digest('hex');
function disk(){
  const files=new Map();
  return {files,getItem:k=>files.get(k)??null,setItem(k,v){
    if(this.full)throw Error('Quota');
    files.set(k,v);
  }};
}
function verifyExpansion(earlier,later){
  for(const [key,value] of Object.entries(earlier)){
    if(['markets','produced','consumed'].includes(key))expect(later[key]).toMatchObject(value);
    else if(key!=='version')expect(later[key]).toEqual(value);
  }
  expect(later.world).toBe('cinder');
  expect(later.version).toBe(3);
  expect(Object.keys(later.markets)).toHaveLength(25);
}

test('approved v2 journal with v1 history, stored hull and locker expands exactly once',async()=>{
  const s=disk(),log=galacticLog(s,null);
  s.setItem(V1,'obsolete');
  s.setItem(V2,fixture);
  await log.open(seed+1);
  const {id,entries,migration,player}=JSON.parse(fixture);
  expect(log.snapshot).toMatchObject({id,entries,migration});
  expect(log.snapshot.expansion).toMatchObject({through:25,source:V2,sourceSha256:digest(fixture)});
  verifyExpansion(player,log.snapshot.player);
  const ticket=log.ticket,receipt=await log.commit(ticket,travel);
  expect(receipt.delta).toBe(-110);
  const arrived=log.raw;
  await log.open(99);
  expect(await log.commit(ticket,travel)).toEqual(receipt);
  expect(log.raw).toBe(arrived);
  expect(sourceJournal(await restoreGalactic(arrived))).toBe(fixture);
  expect(s.getItem(V2)).toBe(fixture);
  expect(log.snapshot.player.hangar).toEqual(player.hangar);
  expect(log.snapshot.player.locker).toEqual(player.locker);
  await expect(log.restore(fixture)).rejects.toThrow('older');
  await expect(log.commit(ticket,{...travel,id:'noctis'})).rejects.toThrow('conflict');
  expect(log.raw).toBe(arrived);
});

test('sealed v1 and v2 courier commitments stay on the same local route until settled',async()=>{
  for(const factory of [pilotLog,fleetLog]){
    const s=disk(),previous=factory(s,null);
    await previous.open(seed);
    await previous.commit(previous.ticket,{type:'buy',good:'machinery',qty:1});
    await previous.commit(previous.ticket,{type:'accept',id:offers(previous.snapshot.player)[0].id});
    const log=galacticLog(s,null);
    await log.open(0);
    const before=log.raw,p=log.snapshot.player;
    expect(sourceJournal(log.snapshot)).toEqual(previous.raw);
    expect(p.mission).toEqual(previous.snapshot.player.mission);
    await expect(log.commit(log.ticket,travel)).rejects.toThrow('contract');
    expect(log.raw).toBe(before);
    const flight=createGame(p.seed,'career',{player:p,to:'outpost',density:'peaceful'});
    for(let i=0;i<5000&&flight.status==='flying';i++)step(flight,{boost:true});
    expect(flight.status).toBe('won');
    await log.commit(log.ticket,flight.career.action);
    await log.commit(log.ticket,travel);
    const arrival=await restoreGalactic(log.raw);
    expect(arrival.player.cargo).toEqual({machinery:1});
    expect(arrival.player.stats.missions).toBe(1);
    expect(arrival.player.world).toBe('iskra');
    expect(sourceJournal(arrival)).toBe(previous.raw);
  }
});

test('quota loss, interrupted expansion, stale window and duplicate transfer leave one owner',async()=>{
  const s=disk(),one=galacticLog(s,null),two=galacticLog(s,null);
  s.setItem(V2,fixture);s.full=true;
  await expect(one.open(seed)).rejects.toThrow('Could not save');
  expect(s.getItem(SLOT)).toBeNull();
  expect(one.raw).toBe(fixture);
  s.full=false;
  await one.open(seed);await two.open(seed);
  const old=one.raw,order=one.ticket;
  s.full=true;
  await expect(one.commit(order,travel)).rejects.toThrow('Could not save');
  expect(one.raw).toBe(old);
  expect(s.getItem(SLOT)).toBe(old);
  s.full=false;
  const receipts=await Promise.all([one.commit(order,travel),one.commit(order,travel)]);
  expect(receipts[0]).toEqual(receipts[1]);
  await expect(two.commit(order,{...travel,id:'brimstone'})).rejects.toThrow('Another window');
  expect((await restoreGalactic(s.getItem(SLOT))).player.rev).toBe(order.rev+1);
});

test('tampered boundary, location, endowment, order or receipt cannot replace the dock',async()=>{
  const log=galacticLog(null,null);
  await log.restore(fixture);
  await log.commit(log.ticket,travel);
  const before=log.raw;
  for(const corrupt of [
    q=>q.expansion.through--,q=>q.expansion.source=V1,q=>q.expansion=null,
    q=>q.migration.through++,q=>q.expansion.sourceSha256='changed',q=>q.player.world='noctis',
    q=>q.player.markets.iskra1.stock.water++,q=>q.player.markets.noctis1.credits++,
    q=>q.entries.at(-1).action.id='aurelia',q=>q.entries.at(-1).delta=0,
    q=>q.entries.push(q.entries.at(-1)),q=>q.player.hangar[0].station='iskra1'
  ]){
    const q=JSON.parse(before);corrupt(q);
    await expect(log.restore(JSON.stringify(q))).rejects.toThrow('verification');
    expect(log.raw).toBe(before);
  }
});

test('only local gates and signals exist for a launch, historical sky keys are not destinations',async()=>{
  const log=galacticLog(null,null);
  await log.open(seed);
  expect(Object.keys(SITES)).toHaveLength(83);
  for(const w of Object.values(WORLDS)){
    if(w.id!=='cinder')await log.commit(log.ticket,{...travel,id:w.id});
    const p=log.snapshot.player,to=w.ports[1];
    const launch=to=>createGame(seed,'career',{player:p,to,density:'peaceful'});
    const g=launch(to);
    expect(g.career.planet).toBe(w.sky);
    expect(g.terrain.worldId).toBe(w.id);
    expect(g.career.gates.map(gate=>gate.port)).toEqual(w.ports);
    const other=w.id==='cinder'?'iskra1':'pad';
    expect(()=>launch(other)).toThrow();
    expect(cyclePort(g,other)).toBeFalse();
    const wrong=sitesFor(STATIONS[other].world)[0];
    const forged={type:'flight',to,ticks:5000,kills:0,hp:p.hp,ammo:p.ammo,lost:false,proof:null,
      events:[{kind:wrong.kind,id:'v1/'+p.rev+'/'+wrong.kind+'/'+wrong.id}]};
    expect(transact(p,forged).ok).toBeFalse();
  }
});
