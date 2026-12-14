// SPDX-License-Identifier: Apache-2.0
// Exercise the exact v1 entry limit, promotion, v2 magazine moves and
// reserved arrival. Build the internal prefix without quadratic writes.
import { strict as assert } from 'node:assert';
import { newPlayer,offers } from '../src/career.js';
import { SLOT as LEGACY,MAX_ENTRIES as OLD,execute,command } from '../src/pilot-log.js';
import { fleetLog,restoreFleet,sourceJournal,SLOT,MAX_ENTRIES } from '../src/fleet-log.js';

const id='1234567890abcdef'.repeat(2),seed=49619;
const legacy={format:LEGACY,id,seed,entries:[],player:newPlayer(seed)};
function add(log,a){
  const {player,receipt}=execute(log,command(a));
  assert.equal(receipt.id,id+'/'+(log.entries.length+1));
  log.player=player;
  log.entries.push(receipt);
}
const booking=p=>({type:'accept',id:offers(p)[0].id});
for(let i=0;i<OLD;i++)add(legacy,i%2?{type:'abandon'}:booking(legacy.player));
const source=JSON.stringify(legacy);
const expanded=await restoreFleet(source);
assert.equal(expanded.migration.through,OLD);
assert.equal(expanded.player.credits,legacy.player.credits);
for(let i=OLD;i<MAX_ENTRIES-2;i++)add(expanded,{type:i%2?'retrieve':'store',id:'fusion'});
assert.equal(expanded.player.ammo[4],legacy.player.ammo[4]);
assert.equal(expanded.player.locker.length,0);

const bytes=new Map([[LEGACY,source],[SLOT,JSON.stringify(expanded)]]);
let writes=0;
const log=fleetLog({getItem:key=>bytes.get(key)??null,setItem(key,value){
  assert.equal(key,SLOT);
  bytes.set(key,value);
  writes++;
}},null);
await log.open(seed);
const booked=await log.commit(log.ticket,booking(log.snapshot.player));
const p=log.snapshot.player;
assert(log.canDepart);
const order={type:'store',id:'fusion'};
await assert.rejects(log.commit(log.ticket,order),/Space reserved/);
const arrival=await log.commit(log.ticket,{type:'flight',proof:p.mission.id,ammo:p.ammo,
  hp:p.hp,to:p.mission.to,ticks:3000,kills:0,lost:false});
assert.equal(arrival.delta,p.mission.reward);
assert.notEqual(booked.id,arrival.id);
await assert.rejects(log.commit(log.ticket,order),/Logbook full/);
assert.equal(log.canDepart,false);
const saved=await restoreFleet(log.raw);
assert.equal(saved.entries.length,MAX_ENTRIES);
assert.equal(new Set(saved.entries.map(r=>r.id)).size,MAX_ENTRIES);
assert.equal(saved.player.stats.missions,1);
const retries=[0,OLD-1,OLD,MAX_ENTRIES-3,MAX_ENTRIES-2,MAX_ENTRIES-1];
for(const rev of retries){
  const r=saved.entries[rev];
  assert.deepEqual(await log.commit({id,rev},r.action),r);
}
assert.equal(writes,2);
assert.equal(bytes.get(LEGACY),source);
assert.equal(sourceJournal(saved),source);
assert.equal(bytes.get(SLOT),JSON.stringify(saved));
console.log(JSON.stringify({status:'PASS',scope:'Synthetic entry limits, one booked arrival and boundary retries',
  seed,sourceEntries:OLD,entries:saved.entries.length,migration:saved.migration,
  sourceBytes:Buffer.byteLength(source),finalBytes:Buffer.byteLength(log.raw),
  retriedRevisions:retries,writes,settled:saved.player.stats.missions,
  sha256:new Bun.CryptoHasher('sha256').update(log.raw).digest('hex')},null,2));
