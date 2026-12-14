// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {pilotLog,SLOT as V1,restoreLog} from '../src/pilot-log.js';
import {fleetLog,SLOT,restoreFleet,sourceJournal} from '../src/fleet-log.js';
import {offers,newPlayer,transact} from '../src/career.js';

const seed=49619;
function disk(){
  const store=new Map();
  return {getItem:k=>store.get(k)??null,
    setItem(k,v){if(this.full)throw Error('Quota');store.set(k,v);}};
}
const commit=(log,type,id)=>log.commit(log.ticket,{type,id});
const digest=s=>new Bun.CryptoHasher('sha256').update(s).digest('hex');
async function booked(storage){
  const old=pilotLog(storage,null);
  await old.open(seed);
  const send=action=>old.commit(old.ticket,action);
  await send({type:'buy',good:'machinery',qty:14});
  const ammo=old.snapshot.player.ammo.slice();
  ammo[4]--;
  await send({type:'flight',ticks:5600,kills:0,proof:null,lost:false,hp:76,ammo,to:'outpost'});
  await send({type:'sell',good:'machinery',qty:14});
  await commit(old,'hull','swift');
  await commit(old,'equip','ion');
  await send({type:'buy',good:'provisions',qty:2});
  await commit(old,'accept',offers(old.snapshot.player)[0].id);
  return old;
}

test('A v1 booking keeps all seven accounts, cargo, transit, escrow, magazines and receipts',async()=>{
  const store=disk(),original=await booked(store);
  const log=fleetLog(store,null);
  await log.open(817);
  const {player:p,entries,id,migration}=log.snapshot;
  expect([id,entries]).toEqual([original.snapshot.id,original.snapshot.entries]);
  expect(migration).toEqual({operation:'fleet:v1-to-v2',source:V1,through:entries.length,
    sourceSha256:digest(original.raw),stateSha256:digest(JSON.stringify(p))});
  expect(p).toEqual({...original.snapshot.player,version:2,
    vessel:'airframe:v2/7',hangar:[],locker:[],peakWorth:p.peakWorth,
    ammo:[...original.snapshot.player.ammo,0,0,0,0,0,0]});
  expect(p.mission.kind).toBe('courier');
  expect(p.transit.length).toBeGreaterThan(0);
  expect(p.cargo.provisions).toBe(2);
  expect(p.hull).toBe('swift');
  await commit(log,'store','fusion');
  expect(log.snapshot.player.locker[0].ammo).toBe(p.ammo[4]);
  expect(log.snapshot.player.ammo[4]).toBe(0);
  await commit(log,'retrieve','fusion');
  expect(log.snapshot.player.ammo).toEqual(p.ammo);
  expect(log.snapshot.player.mission).toEqual(p.mission);
  const recovered=await restoreFleet(log.raw);
  expect(recovered).toEqual(log.snapshot);
  expect(store.getItem(V1)).toBe(original.raw);
  expect(sourceJournal(recovered)).toBe(original.raw);
  expect(restoreLog(sourceJournal(recovered))).toEqual(original.snapshot);
  expect(()=>restoreLog(log.raw)).toThrow();
  expect(transact(newPlayer(seed),{type:'store',id:'fusion'}).ok).toBeFalse();
});

test('Recomputed checkpoint, operation, transaction IDs and prefix are each binding',async()=>{
  const old=await booked(disk()),good=await restoreFleet(old.raw);
  for(const alter of [
    l=>l.player.credits++, l=>l.player.peakWorth++,l=>l.player.hangar.push({}),
    l=>l.entries[1].id=l.entries[0].id,l=>l.entries[2].delta++,
    l=>l.migration.stateSha256=digest(''), l=>l.migration.sourceSha256=digest(''),
    l=>l.migration.through--,l=>l.migration.operation='reseed',l=>l.migration=null,
  ]){
    const invalid=structuredClone(good);
    alter(invalid);
    await expect(restoreFleet(JSON.stringify(invalid))).rejects.toThrow();
  }
  await expect(restoreFleet(old.raw.slice(0,-1))).rejects.toThrow();
});

test('Interrupted promotion, acquisition and import never replace the last valid captain',async()=>{
  const store=disk(),prior=await booked(store),log=fleetLog(store,null);
  store.full=true;
  await expect(log.open(seed)).rejects.toThrow('save');
  expect(store.getItem(SLOT)).toBeNull();
  expect(log.raw).toBe(prior.raw);
  expect(log.snapshot).toBeNull();
  store.full=false;
  await log.open(seed);
  const saved=log.raw,old=log.snapshot;
  store.full=true;
  await expect(commit(log,'equip','screen')).rejects.toThrow('save');
  await expect(log.restore(prior.raw)).rejects.toThrow('save');
  expect(log.snapshot).toBe(old);
  expect([log.raw,store.getItem(SLOT),store.getItem(V1)]).toEqual([saved,saved,prior.raw]);
  store.full=false;
  await commit(log,'equip','screen');
  await expect(log.restore(saved)).rejects.toThrow('older');
  await expect(log.restore(prior.raw)).rejects.toThrow('older');
  expect(log.snapshot.player.rev).toBe(8);
});

test('One receipt per identity across a queued double confirm, conflicts and stale windows',async()=>{
  const store=disk(),a=fleetLog(store,null),b=fleetLog(store,null);
  await a.open(seed);
  await b.open(seed);
  const ticket=a.ticket;
  const [first,again]=await Promise.all([commit(a,'equip','screen'),commit(a,'equip','screen')]);
  expect(first).toEqual(again);
  expect(a.snapshot.entries).toHaveLength(1);
  const paid=a.raw;
  await expect(a.commit(ticket,{type:'store',id:'fusion'})).rejects.toThrow('conflict');
  await expect(a.commit({...ticket,rev:2},{type:'store',id:'fusion'})).rejects.toThrow('Stale');
  await expect(commit(b,'store','fusion')).rejects.toThrow('window');
  expect(store.getItem(SLOT)).toBe(paid);
  await b.open(seed);
  expect(await b.commit(ticket,{id:'screen',type:'equip'})).toEqual(first);
  expect(b.snapshot.player.credits).toBe(1650);
  expect(sourceJournal(b.snapshot)).toBeNull();
});

test('Corrupt originals stay recoverable, and an empty prefix cannot be stripped on restore',async()=>{
  const store=disk(),old=pilotLog(store,null),log=fleetLog(store,null);
  await old.open(seed);
  store.setItem(V1,'truncated');
  await expect(log.open(seed)).rejects.toThrow();
  expect(log.raw).toBe('truncated');
  expect(store.getItem(SLOT)).toBeNull();
  store.setItem(V1,old.raw);
  await log.open(seed);
  await expect(log.restore(JSON.stringify({...log.snapshot,migration:null}))).rejects.toThrow('conflicts');
  expect(sourceJournal(log.snapshot)).toBe(old.raw);
});
