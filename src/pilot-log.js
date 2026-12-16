// SPDX-License-Identifier: Apache-2.0
// One slot, one immutable prefix per captain. Economic time is transaction
// order. Rebuilding never runs a flight, consults the clock or rolls a die.
import { newPlayer, transact } from './career.js';

import {enterpriseReceipt} from './enterprise-registry.js';

export const SLOT='fv.independent.v1';
export const MAX_BYTES=2_000_000, MAX_ENTRIES=6000;
// Leave space for scheduled freight and the arrival receipt, even if
// the last order booked a contract. The limit never evicts old identities.
const arrivalReserve=24000;
const bytes=s=>new TextEncoder().encode(s).length;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const invalid=()=>{throw Error('Logbook verification failed. The previous save is untouched.');};
function genesis(id,seed){
  if(!Number.isSafeInteger(seed)||typeof id!=='string'||!/^[0-9a-f]{32}$/.test(id))invalid();
  return {format:SLOT,id,seed,entries:[],player:newPlayer(seed)};
}
function nonce(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
}
function command(action){
  return Object.fromEntries(Object.entries(structuredClone(action)).sort(([a],[b])=>a<b?-1:a>b?1:0));
}
function execute(log,action){
  const {player,ok,text}=transact(log.player,action,log.id);
  if(!ok)throw Error(text);
  const receipt={id:log.id+'/'+player.rev,action,text,delta:player.credits-log.player.credits};
  if(player.enterprise)receipt.enterprise=enterpriseReceipt(player);
  if(player.regional)receipt.region=player.regional.history.filter(x=>x.rev===player.rev);
  return {player,receipt};
}
export function restoreLog(raw){
  if(typeof raw!=='string'||bytes(raw)>MAX_BYTES)invalid();
  try{
    const saved=JSON.parse(raw);
    if(saved.format!==SLOT||!Array.isArray(saved.entries)||saved.entries.length>MAX_ENTRIES)invalid();
    const log=genesis(saved.id,saved.seed);
    for(const entry of saved.entries){
      const {player,receipt}=execute(log,command(entry.action));
      if(!same(receipt,entry))invalid();
      log.entries.push(receipt);
      log.player=player;
    }
    // Never accept the submitted balances as input. Check even the checkpoint
    // and unrecognised keys against replay of the complete command stream.
    if(JSON.stringify(log)!==raw)invalid();
    return log;
  }catch{invalid();}
}

export function pilotLog(storage,locks=globalThis.navigator?.locks){
  let current=null,raw=null;
  const locked=work=>locks?locks.request(SLOT,work):Promise.resolve().then(work);
  const read=()=>storage?storage.getItem(SLOT):raw;
  function write(log){
    if(read()!==raw)throw Error('Another window changed this captain. Reopen Independent Pilot.');
    const value=JSON.stringify(log);
    if(log.player.mission&&(log.entries.length>=MAX_ENTRIES||bytes(value)>MAX_BYTES-arrivalReserve))
      throw Error('Space reserved for the final docking receipt. Finish your current route or export your logbook.');
    if(bytes(value)>MAX_BYTES)throw Error('Logbook full. Export a copy before starting a new career.');
    // No await between comparison and the single storage operation. Publish
    // the new in-memory checkpoint only AFTER the durable write succeeds.
    try{storage?.setItem(SLOT,value);}
    catch{throw Error('Could not save. Free some browser storage and try again.');}
    raw=value;
    current=log;
  }
  return {
    get snapshot(){return current;},
    get raw(){return raw;},
    get canDepart(){return current.entries.length<MAX_ENTRIES&&bytes(raw)<=MAX_BYTES-arrivalReserve;},
    get ticket(){return {id:current.id,rev:current.player.rev};},
    open(seed){
      return locked(()=>{
        raw=read();
        current=null;
        if(raw===null)write(genesis(nonce(),seed));
        else current=restoreLog(raw);
      });
    },
    reset(seed){return locked(()=>write(genesis(nonce(),seed)));},
    restore(value){
      return locked(()=>{
        const saved=restoreLog(value);
        if(current?.id===saved.id && (current.seed!==saved.seed||
            current.entries.some((e,i)=>!same(e,saved.entries[i]))))
          throw Error('This copy is older or conflicts with this captain’s history.');
        write(saved);
      });
    },
    commit({id,rev},input){
      const action=command(input);
      return locked(()=>{
        if(!current||id!==current.id||!Number.isSafeInteger(rev)||rev<0||rev>current.entries.length)
          throw Error('Stale or invalid order.');
        if(rev<current.entries.length){
          const old=current.entries[rev];
          if(!same(old.action,action))throw Error('Transaction identity conflict.');
          return old;
        }
        if(rev>=MAX_ENTRIES)throw Error('Logbook full. Export a copy before starting a new career.');
        const {player,receipt}=execute(current,action);
        write({...current,entries:[...current.entries,receipt],player});
        return receipt;
      });
    }
  };
}

// The v2 journal uses exactly the same canonical command ordering, identity
// generator and receipt construction. The v1 reader above remains available.
export {command, execute, nonce};
