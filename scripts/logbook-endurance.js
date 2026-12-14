// SPDX-License-Identifier: Apache-2.0
// Drive the real serialiser and one-slot storage contract without a clock.
// Generate an exact prefix in memory to avoid quadratic setup writes.
import {newPlayer,offers,transact} from '../src/career.js';
import {SLOT,MAX_ENTRIES,pilotLog,restoreLog} from '../src/pilot-log.js';

const id='0123456789abcdef'.repeat(2),seed=49619;
const data={format:SLOT,id,seed,entries:[],player:newPlayer(seed)};
const book=p=>({id:offers(p)[0].id,type:'accept'});
for(let i=0;i<MAX_ENTRIES-2;i++){
  const action=i%2?{type:'abandon'}:book(data.player);
  const {player,ok,text}=transact(data.player,action);
  if(!ok)throw Error(text);
  data.entries.push({id:id+'/'+player.rev,action,text,delta:player.credits-data.player.credits});
  data.player=player;
}
let raw=JSON.stringify(data),writes=0;
const disk={
  getItem:()=>raw,
  setItem(key,value){if(key!==SLOT)throw Error('Slot');raw=value;writes++;}
};
const log=pilotLog(disk,null);
await log.open(seed);
const ticket=log.ticket;
const reserved=await log.commit(ticket,book(log.snapshot.player));
const job=log.snapshot.player.mission;
if(!log.canDepart)throw Error('No space for arrival');
async function refuse(action){
  const before=raw;
  try{await log.commit(log.ticket,action);}
  catch(e){
    if(raw!==before||!/Space reserved|Logbook full/.test(e.message))throw e;
    return;
  }
  throw Error('Order should have been refused');
}
const buy={type:'buy',good:'machinery',qty:1};
await refuse(buy);
const dock=log.ticket;
const last=await log.commit(dock,{type:'flight',proof:job.id,ammo:data.player.ammo,
  hp:100,to:job.to,ticks:3000,kills:0,lost:false});
await refuse(buy);
const restored=restoreLog(raw);
for(const index of [0,1,3000,MAX_ENTRIES-2,MAX_ENTRIES-1]){
  const prior=restored.entries[index];
  const retry=await log.commit({id,rev:index},prior.action);
  if(JSON.stringify(retry)!==JSON.stringify(prior))throw Error('Receipt drift');
}
if(log.canDepart||writes!==2||restored.player.stats.missions!==1||last.delta!==job.reward||
   restored.entries.length!==MAX_ENTRIES||reserved.id===last.id)throw Error('Bound or settlement failure');
console.log(JSON.stringify({status:'PASS',seed,syntheticPrefix:MAX_ENTRIES-2,entries:restored.entries.length,
  bytes:new TextEncoder().encode(raw).length,retries:5,writes,settled:restored.player.stats.missions,
  sha256:new Bun.CryptoHasher('sha256').update(raw).digest('hex')},null,2));
