// SPDX-License-Identifier: Apache-2.0
// Journal qualification. Synthetic docking receipts exercise the commercial
// clock here. The merchant voyage independently exercises physical crossings.
import {newPlayer,newV2,newV3,offers} from '../src/career.js';
import {SLOT as V1,command,execute} from '../src/pilot-log.js';
import {SLOT as V2} from '../src/fleet-log.js';
import {SLOT,galacticLog,restoreGalactic,sourceJournal,generationOneJournal} from '../src/galactic-log.js';

function require(ok,why){
  if(!ok)throw Error(why);
}
async function rejects(request,pattern){
  try{await request;}
  catch(e){if(pattern.test(e.message))return;throw e;}
  throw Error('Expected refusal · '+pattern);
}

function priorCaptain(seed){
  // Deterministic genesis identifiers let different hosts hash the same
  // histories. Every change to the opening accounts uses the normal ledger.
  const version=[1,2,3,3][seed%4];
  const player=[newPlayer,newV2,newV3][version-1](seed);
  const log={format:[V1,V2,SLOT][version-1],id:seed.toString(16).padStart(32,'0'),seed};
  if(version>1)log.migration=null;
  if(version===3)log.expansion=null;
  Object.assign(log,{entries:[],player});
  const add=a=>{
    const next=execute(log,command(a));
    log.entries.push(next.receipt);
    log.player=next.player;
  };
  add({type:'buy',good:'machinery',qty:1+seed%3});
  if(seed%7===0)add({type:'sell',good:'machinery',qty:1});
  return JSON.stringify(log);
}

export async function migrationCorpus(histories=1000){
  const source={v1:0,v2:0,v3:0};
  const sum=new Bun.CryptoHasher('sha256');
  let interrupted=0,duplicate=0,prefix=0,restored=0,conflicts=0;
  for(let i=0;i<histories;i++){
    const seed=Math.imul(i+1,0x9e3779b1)>>>0;
    const old=priorCaptain(seed);
    let raw=null,fail=false;
    const disk={
      getItem:key=>key===SLOT?raw:null,
      setItem(key,value){
        require(key===SLOT,'Unexpected storage slot');
        if(fail)throw Error('Quota');
        raw=value;
      }
    };
    const log=galacticLog(disk,null);
    await log.restore(old);
    const book=a=>log.commit(log.ticket,a);
    source['v'+JSON.parse(old).player.version]++;
    await book({type:'charter'});
    if(seed%3===0)await book({type:'industry'});
    if(seed%5===0)await book({type:'campaignStart',rev:log.ticket.rev});
    const p=log.snapshot.player;
    await book({type:'flight',to:p.station,returned:true,ticks:300,hp:p.hp,ammo:p.ammo,kills:0,proof:null,lost:false});
    if(seed%2===0)await book({type:'accept',id:offers(log.snapshot.player)[0].id});
    const before=log.raw, ticket=log.ticket, player=log.snapshot.player;
    require(player.transit.length>0&&!player.merchant,'Missing historical cargo');
    const action={type:'merchantCharter'};
    fail=true;
    await rejects(log.commit(ticket,action),/Could not save/);
    require(log.raw===before&&raw===before&&log.snapshot.player===player,'Published failed activation');
    interrupted++;
    fail=false;
    const receipt=await log.commit(ticket,action);
    // Replace rev in place. Removing and re-inserting it at the end would
    // change the canonical field order even for an unchanged account.
    const {merchant,...account}=log.snapshot.player;
    require(merchant.version===1&&merchant.through===ticket.rev&&account.rev===ticket.rev+1&&
      JSON.stringify({...account,rev:ticket.rev})===JSON.stringify(player),'Cutover changed an account');
    if(player.mission)await book({type:'abandon'});
    // Advancing a day makes the active checkpoint different from its prefix.
    await book({type:'flight',to:p.station,returned:true,ticks:300,hp:p.hp,ammo:p.ammo,kills:0,proof:null,lost:false});
    const saved=raw;
    const recovered=await restoreGalactic(saved);
    require(JSON.stringify(recovered)===saved&&recovered.player.day===player.day+1,'Replay mismatch');
    restored++;
    require(await generationOneJournal(recovered)===before&&
      (!recovered.expansion||sourceJournal(recovered)===old),'Prefix mismatch');
    prefix++;
    const reopened=galacticLog(disk,null);
    await reopened.open(0);
    require(JSON.stringify(await reopened.commit(ticket,action))===JSON.stringify(receipt)&&raw===saved,
      'Duplicate charter after reopening');
    duplicate++;
    await rejects(reopened.commit(ticket,{type:'merchantDispatch'}),/conflict/);
    await rejects(reopened.restore(before),/older|conflict/);
    require(raw===saved&&reopened.raw===saved,'Rollback changed the checkpoint');
    conflicts++;
    sum.update(before+'\n'+saved+'\n');
  }
  return {format:'free-vector.merchant-migrations.v1',status:'PASS',histories,sources:source,
    interrupted,duplicate,prefix,restored,conflicts,sha256:sum.digest('hex')};
}
if(import.meta.main)console.log(JSON.stringify(await migrationCorpus(),null,2));
