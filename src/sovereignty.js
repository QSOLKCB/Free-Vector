// SPDX-License-Identifier: Apache-2.0
// Version 1 is an optional journal extension. No command accepts credits,
// objective flags, evidence, story text or a destination from a pilot.
import {SYSTEMS} from './stellar.js';
import {activeCapital} from './capital-ledger.js';
import {openCase,frontier,request,checkCase} from './sovereign-case.js';
import {OPERATIONS,FACTIONS,consequence,resolveEnding,standing} from './sovereign-story.js';
import {replaySortie} from './sovereign-flight.js';
export {campaignFields} from './sovereign-case.js';

const system=p=>p.jump?.system??'reach';
const vessel=p=>p.capital?.active??p.vessel;
const berth=p=>p.jump?.deployment?.mooring??p.station;
const enc=new TextEncoder();
const clamp=n=>Math.max(-100,Math.min(100,n));

function clearance(p,op){
  if(p.version!==3)return 'Reopen Independent Pilot to migrate this log.';
  if(!op)return '';
  if(p.mission||p.jump?.contract)return 'Deliver or cancel your booked freight first. Your assignment can wait.';
  const here=system(p),target=op.system,heavy=activeCapital(p);
  if(heavy&&(op.surface||target==='veil'))
    return 'Return to Sawtooth Yards and board your regular ship. No heavy surface or Veil service.';
  if(here!==target){
    if(here==='reach'&&!p.jump)return 'At Sawtooth Yards open Atlas and sign the free charter. Fly to Spindle in Lyra.';
    const next=here==='lyra'?target:'lyra';
    return 'Fly the jump gate to '+SYSTEMS[next].station.name+' in '+SYSTEMS[next].name+
      (next===target?'.':', then continue to '+SYSTEMS[target].name+'.');
  }
  if(here!=='reach')return p.jump?.deployment?.vessel===vessel(p)&&
      berth(p)===SYSTEMS[here].station.id?'':'Moor the assigned vessel at '+SYSTEMS[here].station.name+'.';
  if(p.world!=='cinder')return 'Book surface passage to Cinder Reach from your local hub.';
  if(op.surface)return p.berth?'Descend to a surface port on Cinder Reach.':'';
  if(!p.network)return 'Join the free Orbital Network from Concourse, then ascend to Sawtooth Yards.';
  return p.station==='cinderEast'&&p.berth?.id===p.station?'':'Fly to Sawtooth Yards in Cinder orbit.';
}

// One chapter mandate ties up a local docket for the next three dispatches.
// While disputed only its named counterparty can sponsor work there.
// Outside that jurisdiction a trusted earlier counterparty can step in.
function sponsorship(c,op){
  if(!c||!op)return {sponsor:null,bonus:0};
  const local=c.regions[op.system];
  const limited=local.through>c.receipts.length;
  const sponsor=c.decisions.slice().reverse().find(d=>
    (!limited||local.authority===d.faction)&&standing(c.rep[d.faction])==='trusted')?.faction??null;
  const documented=c.observations.some(o=>o.op===op.id);
  return {sponsor,bonus:(sponsor?25:0)+(documented?15:0)};
}
export function campaignStatus(p){
  const state=frontier(p.sovereignty,OPERATIONS);
  return {...state,block:clearance(p,state.op),...sponsorship(p.sovereignty,state.op)};
}

// Only successful ordinary transactions enter the file. The investigation
// never moves a shipment, edits a reserve or pays twice for the same record.
export function observeCampaign(before,p,a){
  const c=p.sovereignty;
  if(!c||c.ending)return;
  const {op}=frontier(c,OPERATIONS);
  if(!op)return;
  function note(kind,summary){
    const id=op.id+'/'+kind;
    if(!c.observations.some(o=>o.id===id))c.observations.push({id,op:op.id,rev:p.rev+1,system:system(p),summary});
  }
  if(a.type==='jumpFlight'){
    const r=a.receipt;
    const lot=before.jump.transit.find(s=>s.from===r.from&&s.to===r.to);
    const custody=lot?lot.id+' · '+lot.qty+' '+lot.good+' · '+
      (r.convoyLost?'loss recorded':r.escort?'escort confirmed':'unescorted settlement'):'No funded lot on this leg';
    if(r.to===op.system)note('passage',r.from+' → '+r.to+' · '+custody+'.');
    if(r.discoveries.length)note('signal','Flight log · '+r.discoveries.join(' · '));
  }
  if(op.chapter===2){
    if(a.type==='flight'&&!a.lost&&a.mining?.lots.some(l=>l.taken>0)){
      note('assay','Weighed recovery · '+a.mining.lots.map(l=>l.id+' '+l.taken+'/'+l.cut).join(' · '));
    }
    if(a.type==='process')note('works','Production order · '+a.good+' at '+p.station+'.');
    if(a.type==='collect')note('output','Collected batch · '+a.id+'.');
    if(a.type==='deliver'||a.type==='fulfil')note('supply','Freight accepted · '+(a.id??a.good)+'.');
  }
  if(['buy','sell','jumpBuy','jumpSell','jumpExport'].includes(a.type)&&[1,2,3,4].includes(op.chapter))
    note('trade','Bill at '+berth(p)+' · '+a.type+' '+a.qty+' '+a.good+' · '+(p.credits-before.credits)+' cr.');
  if(a.type==='capitalFlight'&&op.chapter===5)note('fleet','Fleet log · '+vessel(p)+' · '+p.station+'.');
}

function decide(c,op,choice,rev){
  const impact=consequence(op,choice,c);
  const d={op:op.id,choice:choice.id,faction:choice.faction,rev,...impact};
  const region=c.regions[op.system];
  for(const {id} of FACTIONS){
    c.rep[id]=clamp(c.rep[id]+d.delta[id]);
    region.influence[id]=clamp(region.influence[id]+d.delta[id]);
  }
  Object.assign(region,{authority:choice.faction,disruption:d.disruption,access:d.access,
    through:Math.min(OPERATIONS.length,c.receipts.length+3)});
  // Only the current chapter can be unsealed. Its three originals share the
  // mandate but retain their separate acquisition receipts.
  for(const e of c.evidence.slice(-3)){e.state=choice.id;e.disclosed=rev;}
  c.decisions.push(d);
  if(c.receipts.length===OPERATIONS.length)c.ending=resolveEnding(c.decisions,c.rep,c.evidence);
  return choice.label+' · '+d.summary;
}

function extract(p,op,proof,check){
  const {block,sponsor,bonus}=campaignStatus(p);
  check(!block,block);
  let result;
  try{
    if(proof?.op===op.id&&proof.rev===p.rev&&proof.vessel===vessel(p)&&
      enc.encode(JSON.stringify(proof)).length<=310000)result=replaySortie(p,op,proof);
  }catch{/* Malformed or incomplete control tape is never a settlement. */}
  check(result?.ok===true&&result.events?.at(-1)?.kind==='extract',
    'Recovery unverified. Retry the flight from the last dock.');
  const c=p.sovereignty,rev=p.rev+1,reward=op.reward+bonus;
  check(c.fund>=reward,'Investigation trust exhausted.');
  const corroboration=c.observations.filter(o=>o.op===op.id).map(o=>o.id);
  const route=result.escort?'Protected handover':result.recovered?'Recovered recorder':
    result.peaceful?'Civil inspection':'Patrol return';
  const ref={op:op.id,rev,system:system(p),berth:berth(p),route};
  c.evidence.push({...ref,id:op.evidence.id,source:op.evidence.origin,corroboration,
    state:op.choices.length?'sealed':'filed'});
  const {ticks,events,wing,escort,shielded,kills,disabled,launches,peaceful,recovered,assist,hp}=result;
  c.receipts.push({...ref,vessel:vessel(p),ticks,events,wing,escort,shielded,kills,disabled,launches,
    peaceful,recovered,assist,coveredHP:hp,summary:op.debrief,reward,sponsor,bonus,
    corroborated:corroboration.length!==0});
  c.fund-=reward;
  c.paid+=reward;
  p.credits+=reward;
  p.stats.earned+=reward;
  c.accepted=null;
  return op.title+' · '+route+' · +'+reward+' cr.'+(op.choices.length?' Your decision is required.':'');
}

export function campaignOrder(p,a,check){
  const c=p.sovereignty;
  const {start,op,choice}=request(c,OPERATIONS,a,p.rev,check);
  if(start){
    p.sovereignty=openCase(p.rev);
    return 'Case opened · Corporate Sovereignty. No allegiance pledged.';
  }
  let text;
  if(choice)text=decide(c,op,choice,p.rev+1);
  else if(a.type==='campaignFlight')text=extract(p,op,a.proof,check);
  else {
    c.accepted=a.type==='campaignAccept'?op.id:null;
    text=op.title+(c.accepted?' · assigned.':' · stood down. Offer remains open.');
  }
  checkCase(c,check);
  return text;
}
