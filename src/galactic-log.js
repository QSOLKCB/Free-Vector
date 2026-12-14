// SPDX-License-Identifier: Apache-2.0
// A captain has one receipt stream. Validate earlier economic epochs under
// their own catalogue and reconstruct the state at each boundary before
// interpreting any newer commands. No submitted checkpoint is trusted.
import { SLOT as ORIGINAL, command, execute } from './pilot-log.js';
import { SLOT as FLEET, journalSlot, reserve, reservedLandings, restoreFleet, fleetPrefix, sourceJournal as firstJournal } from './fleet-log.js';
import { newV3, promoteFleet } from './career.js';

export const SLOT='fv.independent.v3';
export const MAX_BYTES=3000000, MAX_ENTRIES=8800;
const encoder=new TextEncoder();
function invalid(){throw Error('Logbook verification failed. The previous save is untouched.');}
async function digest(raw){
  const hash=await crypto.subtle.digest('SHA-256',encoder.encode(raw));
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}
function create(id,seed){
  if(typeof id!=='string'||!/^[0-9a-f]{32}$/.test(id)||!Number.isSafeInteger(seed))invalid();
  return {format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)};
}
async function expand(raw,source){
  const old=await restoreFleet(raw);
  const {id,seed,migration,entries}=old;
  const player=promoteFleet(old.player);
  const expansion={operation:'horizons:v2-to-v3',source,through:entries.length,
    sourceSha256:await digest(raw),stateSha256:await digest(JSON.stringify(player))};
  return {format:SLOT,id,seed,migration,expansion,entries,player};
}
export function sourceJournal(log){
  const b=log.expansion;
  if(!b)return null;
  if(b.source===ORIGINAL)return firstJournal(log);
  if(b.source===FLEET)return fleetPrefix(log,b.through);
  invalid();
}
export async function restoreGalactic(raw){
  if(typeof raw!=='string'||encoder.encode(raw).length>MAX_BYTES)invalid();
  try{
    const saved=JSON.parse(raw);
    if(saved.format===ORIGINAL||saved.format===FLEET)return await expand(raw,saved.format);
    if(saved.format!==SLOT||!Array.isArray(saved.entries)||saved.entries.length>MAX_ENTRIES)invalid();
    const log=saved.expansion?await expand(sourceJournal(saved),saved.expansion.source):create(saved.id,saved.seed);
    for(let i=log.entries.length;i<saved.entries.length;i++){
      const {player,receipt}=execute(log,command(saved.entries[i].action));
      if(JSON.stringify(receipt)!==JSON.stringify(saved.entries[i]))invalid();
      log.entries.push(receipt);
      log.player=player;
    }
    const pending=reservedLandings(log.player);
    if(pending&&(log.entries.length+pending>MAX_ENTRIES||encoder.encode(raw).length>MAX_BYTES-pending*reserve))invalid();
    if(JSON.stringify(log)!==raw)invalid();
    return log;
  }catch{invalid();}
}
function compatible(current,saved){
  const prior=current.expansion,next=saved.expansion;
  if(!prior)return !next;
  if(!next||next.through<prior.through)return false;
  // The old pilot may still be active on an older build. Once a v3 order
  // exists, the entire cutover receipt becomes part of this captain's history.
  if(current.entries.length>prior.through)return JSON.stringify(prior)===JSON.stringify(next);
  return prior.source===next.source||prior.source===ORIGINAL;
}
export function galacticLog(storage,locks=globalThis.navigator?.locks){
  return journalSlot(storage,locks,{SLOT,MAX_BYTES,MAX_ENTRIES,create,restore:restoreGalactic,
    previous:[FLEET,ORIGINAL],compatible});
}
