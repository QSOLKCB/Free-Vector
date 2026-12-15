// SPDX-License-Identifier: Apache-2.0
// Independent investigation trust. Only the verified pilot journal can draw
// on this fixed endowment. It is never part of ordinary market liquidity.
export const TRUST=12000;
export const campaignFields=Object.freeze({
  campaignStart:['rev'], campaignAccept:['rev','op'], campaignDecline:['rev','op'],
  campaignFlight:['rev','op','proof'], campaignDecide:['rev','op','choice'],
});
const scores=()=>({mutual:0,office:0,bond:0});
const region=()=>({influence:scores(),disruption:'',access:'',through:0});
export function openCase(rev){
  return {version:1,through:rev,accepted:null,fund:TRUST,paid:0,rep:scores(),
    regions:{reach:region(),lyra:region(),veil:region()},
    decisions:[],observations:[],evidence:[],receipts:[],ending:null};
}

// A closed sortie and its chapter decision are separate durable boundaries.
// Never infer a decision from a currently highlighted menu item.
export function frontier(c,ops){
  const n=c?.receipts.length??0;
  const pending=c?.evidence.at(-1)?.state==='sealed'?ops[n-1]:null;
  const op=pending?null:ops[n]??null;
  return {active:!!c,op,pending,accepted:!!op&&c?.accepted===op.id,complete:!!c?.ending};
}
export function checkCase(c,check){
  const n=c.receipts.length;
  check(c.version===1&&n<=18&&n===c.evidence.length&&c.decisions.length<=6&&
    c.fund+c.paid===TRUST&&c.fund>=0&&c.receipts.reduce((s,r)=>s+r.reward,0)===c.paid&&
    c.receipts.every((r,i)=>Number.isSafeInteger(r.reward)&&r.reward>0&&
      r.rev===c.evidence[i].rev&&r.op===c.evidence[i].op&&r.rev>(c.receipts[i-1]?.rev??c.through))&&
    new Set(c.receipts.map(r=>r.op)).size===n&&new Set(c.evidence.map(e=>e.id)).size===n&&
    Object.values(c.rep).every(x=>Number.isSafeInteger(x)&&Math.abs(x)<=100),
    'Invalid evidence custody, reputation or investigation balance.');
}
export function request(c,ops,a,rev,check){
  check(a.rev===rev,'The case file changed. Reopen the board.');
  if(a.type==='campaignStart'){
    check(!c,'Already registered.');
    return {start:true};
  }
  check(c?.version===1,'Open the investigation first.');
  const {pending,op,accepted,complete}=frontier(c,ops);
  check(!complete,'The case is closed. Use archive practice.');
  if(a.type==='campaignDecide'){
    check(pending&&a.op===pending.id,'No sealed file for this decision.');
    const choice=pending.choices.find(e=>e.id===a.choice);
    check(choice,'This mandate belongs to another chapter.');
    return {op:pending,choice};
  }
  check(op&&a.op===op.id,'This assignment is unavailable. Check the case file.');
  if(a.type==='campaignAccept')check(!accepted,'Assignment already accepted.');
  else check(accepted,'Accept this assignment before flying.');
  return {op};
}
