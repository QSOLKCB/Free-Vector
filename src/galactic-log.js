// SPDX-License-Identifier: Apache-2.0
// A captain has one receipt stream. Validate earlier economic epochs under
// their own catalogue and reconstruct the state at each boundary before
// interpreting any newer commands. No submitted checkpoint is trusted.
import { SLOT as ORIGINAL, command, execute } from './pilot-log.js';
import { SLOT as FLEET, journalSlot, landingBytes, reservedLandings, restoreFleet, fleetPrefix, sourceJournal as firstJournal } from './fleet-log.js';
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
// Both the active slot and the Generation I export replay the same v3 stream.
// Rebuild the earlier checkpoint instead of deleting fields from today's pilot.
async function replayThrough(saved,end){
  const log=saved.expansion?await expand(sourceJournal(saved),saved.expansion.source):create(saved.id,saved.seed);
  if(end<log.entries.length||end>saved.entries.length)invalid();
  for(let i=log.entries.length;i<end;i++){
    const {player,receipt}=execute(log,command(saved.entries[i].action));
    if(JSON.stringify(receipt)!==JSON.stringify(saved.entries[i]))invalid();
    log.entries.push(receipt);
    log.player=player;
  }
  return log;
}
export async function beforeCharter(log,key,type){
  const epoch=log.player[key];
  if(!epoch)return null;
  if(epoch.through!==log.entries.findIndex(e=>e.action.type===type))invalid();
  return JSON.stringify(await replayThrough(log,epoch.through));
}
export async function preEnterpriseJournal(log){
  const e=log.player.enterprise;
  if(!e)return null;
  if(log.format!==SLOT||e.version!==1||e.owner!==log.id||
    !Number.isSafeInteger(e.through)||e.through!==log.entries.findIndex(r=>r.action.type==='enterpriseCharter'))invalid();
  return JSON.stringify(await replayThrough(log,e.through));
}
export async function generationOneJournal(log){
  const m=log.player.merchant;
  if(!m)return null;
  if(log.format!==SLOT||m.version!==1||!Number.isSafeInteger(m.through)||
     m.through!==log.entries.findIndex(e=>e.action.type==='merchantCharter'))invalid();
  return JSON.stringify(await replayThrough(log,m.through));
}
export async function restoreGalactic(raw){
  if(typeof raw!=='string'||encoder.encode(raw).length>MAX_BYTES)invalid();
  try{
    const saved=JSON.parse(raw);
    if(saved.format===ORIGINAL||saved.format===FLEET)return await expand(raw,saved.format);
    if(saved.format!==SLOT||!Array.isArray(saved.entries)||saved.entries.length>MAX_ENTRIES)invalid();
    const log=await replayThrough(saved,saved.entries.length);
    const pending=reservedLandings(log.player);
    if(pending&&(log.entries.length+pending>MAX_ENTRIES||encoder.encode(raw).length>MAX_BYTES-pending*landingBytes(log.player)))invalid();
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
