// SPDX-License-Identifier: Apache-2.0
// V2 uses a separate physical slot. Prefix replay always dispatches the
// historical player version. Neither generation trusts exported balances.
import { SLOT as PREVIOUS, restoreLog, command, execute, nonce, MAX_ENTRIES as OLD_LIMIT } from './pilot-log.js';
import { newPlayer, newV2 } from './career.js';
import { upgradePilot } from './fleet-ledger.js';

import {enterpriseReserve} from './enterprise.js';

export const SLOT='fv.independent.v2';
export const MAX_BYTES=2400000, MAX_ENTRIES=7200;
export const reserve=24000;
// Room for a full 33-receipt day, manifests and caches as well as the
// original landing record. Existing pre-charter journals retain their bound.
export const landingBytes=p=>p.enterprise?131072:p.merchant?65536:reserve;
// Keep room to board the retained fighter and descend, or settle a booked
// delivery and descend. Capital command never overlaps a booked delivery.
// An industrial pledge can overlap either activity. Its buyer's escrow
// must still be releasable once regular port service becomes available.
// A sealed chapter must retain a slot for its pending owner decision.
// Even when the journal is almost full, a booked merchant can still unwind
// the shipment without using another commercial day.
const cancellation=p=>Number(!!p.industry?.contract)+Number(p.sovereignty?.evidence.at(-1)?.state==='sealed')+
  Number(!!p.merchant?.job)+enterpriseReserve(p);
// Preserve one free return per remaining gate, including Veil via Lyra.
// Allow cancellation even if a booking was made on the final free entry.
const returnLegs=id=>id==='veil'?2:id==='lyra'?1:0;
export function reservedLandings(p){
  return Number(!!p.berth)+Number(!!p.mission)+Number(!!p.capital?.active)+cancellation(p)+
    returnLegs(p.jump?.system)+Number(!!p.jump?.contract);
}
const encoder=new TextEncoder();
const bytes=s=>encoder.encode(s).length;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const invalid=()=>{throw Error('Logbook verification failed. The previous save is untouched.');};
async function digest(raw){
  const hash=await crypto.subtle.digest('SHA-256',encoder.encode(raw));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function create(id,seed){
  if(typeof id!=='string'||!/^[0-9a-f]{32}$/.test(id))invalid();
  return {format:SLOT,id,seed,migration:null,entries:[],player:newV2(seed)};
}

// No second copy of a potentially large receipt array. Replaying the exact
// old prefix reconstructs the complete old document, including its checkpoint.
export function sourceJournal(log){
  if(!log.migration)return null;
  const {id,seed}=log;
  const through=log.migration.through;
  if(!Number.isSafeInteger(through)||through<0||through>OLD_LIMIT||through>log.entries.length)invalid();
  const prefix={format:PREVIOUS,id,seed,entries:[],player:newPlayer(seed)};
  replay(prefix,log.entries,through);
  return JSON.stringify(prefix);
}
function replay(log,entries,end){
  for(let i=log.entries.length;i<end;i++){
    const entry=entries[i];
    const {player,receipt}=execute(log,command(entry.action));
    if(!same(receipt,entry))invalid();
    log.entries.push(receipt);
    log.player=player;
  }
}
async function promote(verified,raw){
  const {id,seed,entries}=verified;
  const player=upgradePilot(verified.player);
  const migration={operation:'fleet:v1-to-v2',source:PREVIOUS,through:entries.length,
    sourceSha256:await digest(raw),stateSha256:await digest(JSON.stringify(player))};
  return {format:SLOT,id,seed,migration,entries,player};
}
export async function restoreFleet(raw){
  if(typeof raw!=='string'||bytes(raw)>MAX_BYTES)invalid();
  try{
    const saved=JSON.parse(raw);
    if(saved.format===PREVIOUS)return await promote(restoreLog(raw),raw);
    if(saved.format!==SLOT||!Array.isArray(saved.entries)||saved.entries.length>MAX_ENTRIES)invalid();
    let log=create(saved.id,saved.seed);
    if(saved.migration){
      const source=sourceJournal(saved);
      // Source has already been replayed. Check the old reader's size bound
      // and canonical form too, so it remains a valid standalone v1 save.
      log=await promote(restoreLog(source),source);
    }
    replay(log,saved.entries,saved.entries.length);
    if(JSON.stringify(log)!==raw)invalid();
    return log;
  }catch{invalid();}
}

// Rebuild the exact v2 prefix of a v3 export, including any v1 boundary.
// Verification against the v2 reader and the original digest follows in v3.
export function fleetPrefix({id,seed,migration,entries},end){
  if(!Number.isSafeInteger(end)||end<0||end>MAX_ENTRIES||end>entries.length)invalid();
  const log=create(id,seed);
  if(migration){
    const old=restoreLog(sourceJournal({id,seed,migration,entries}));
    if(old.entries.length>end)invalid();
    log.migration=migration;
    log.entries=old.entries;
    log.player=upgradePilot(old.player);
  }
  replay(log,entries,end);
  return JSON.stringify(log);
}

export function fleetLog(storage,locks=globalThis.navigator?.locks){
  return journalSlot(storage,locks,{SLOT,MAX_BYTES,MAX_ENTRIES,create,restore:restoreFleet,previous:[PREVIOUS]});
}

// One shared publication protocol. Readers and migration boundaries are
// versioned separately, including the choice of eligible earlier slots.
export function journalSlot(storage,locks,{SLOT,MAX_BYTES,MAX_ENTRIES,create,restore,previous,compatible=()=>true}){
  function prior(){
    for(const key of previous){
      const value=storage?.getItem(key);
      if(value!=null)return value;
    }
    return null;
  }
  let raw=null,current=null,legacy=null,queue=Promise.resolve();
  // Queue in-process work even without Web Locks. Recheck the stored bytes
  // after async prefix hashing, just before each single atomic write.
  function locked(work){
    const result=queue.then(()=>locks?locks.request(SLOT,work):work());
    queue=result.catch(()=>{});
    return result;
  }
  const read=()=>storage?storage.getItem(SLOT):raw;
  function assertCurrent(){
    if(read()!==raw)throw Error('Another window changed this captain. Reopen Independent Pilot.');
  }
  function write(log){
    const value=JSON.stringify(log);
    const pending=reservedLandings(log.player);
    if(pending&&(log.entries.length+pending>MAX_ENTRIES||bytes(value)>MAX_BYTES-pending*landingBytes(log.player)))
      throw Error(log.player.industry?.contract?
        'Space reserved for docking and your supply contract. Return to port and settle or cancel the order.':
        'Space reserved for the final docking receipt. Land on the surface or export your logbook.');
    if(bytes(value)>MAX_BYTES)throw Error('Logbook full. Export a copy before starting a new career.');
    assertCurrent();
    try{storage?.setItem(SLOT,value);}
    catch{throw Error('Could not save. Free some browser storage and try again.');}
    current=log;
    raw=value;
    legacy=null;
  }
  function hasRoom(receipts){
    const needed=receipts+cancellation(current.player);
    return current.entries.length+needed<=MAX_ENTRIES&&bytes(raw)<=MAX_BYTES-needed*landingBytes(current.player);
  }
  return {
    get snapshot(){return current;},
    get raw(){return raw??legacy;},
    get canDepart(){return hasRoom(1);},
    // Reserve both the orbital arrival and a subsequent surface landing.
    // A booked flight always closes that booking, even on a return to
    // origin. Its receipt uses the cancellation slot already in hasRoom.
    // All independent obligations and the surface slot remain reserved.
    get canStage(){return hasRoom(current.player.merchant?.job?1:2);},
    // A full analogue tape can encode 21,600 distinct ticks. Reserve that
    // proof, one follow-up decision and every outstanding route home.
    get canCampaign(){
      const needed=reservedLandings(current.player)+2;
      return current.entries.length+needed<=MAX_ENTRIES&&bytes(raw)+310000+needed*landingBytes(current.player)<=MAX_BYTES;
    },
    get canBookOrbit(){return hasRoom(3);},
    canJump(to,booking=false){
      // A booking must allow either cancellation at the source or delivery
      // at the destination, then all gates home, reboarding and descent.
      const p=current.player;
      const legs=Math.max(returnLegs(to),booking?returnLegs(p.jump?.system):0);
      return hasRoom(2+Number(booking)+legs+Number(!!p.capital?.active));
    },
    get ticket(){return {id:current.id,rev:current.player.rev};},
    open(seed){
      return locked(async()=>{
        raw=read();
        current=null;
        legacy=null;
        if(raw===null){
          legacy=prior();
          const next=legacy===null?create(nonce(),seed):await restore(legacy);
          if(prior()!==legacy)throw Error('Original logbook changed. Reopen Independent Pilot.');
          write(next);
        }else{
          const opened=await restore(raw);
          if(raw!==JSON.stringify(opened))invalid();
          assertCurrent();
          current=opened;
        }
      });
    },
    reset(seed){return locked(()=>write(create(nonce(),seed)));},
    restore(value){
      return locked(async()=>{
        const saved=await restore(value);
        if(current?.id===saved.id){
          const prefix=current.migration?.through??0, incoming=saved.migration?.through??0;
          // A later v1 export may extend a pure imported prefix. Once any
          // v2 order exists the ruleset switch must stay at the same point.
          if(!compatible(current,saved)||current.seed!==saved.seed||incoming<prefix||(current.migration&&!saved.migration)||
             (current.entries.length>prefix&&incoming!==prefix)||
             current.entries.some((e,i)=>!same(e,saved.entries[i])))
            throw Error('This copy is older or conflicts with this captain’s history.');
        }
        write(saved);
      });
    },
    commit({id,rev},input){
      const action=command(input);
      return locked(()=>{
        assertCurrent();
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
