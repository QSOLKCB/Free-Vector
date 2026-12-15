// SPDX-License-Identifier: Apache-2.0
// Rebuild actual flight histories, varying governance separately from the
// input recordings. Never award a sortie by handing the game a success bit.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {galacticLog,restoreGalactic,SLOT} from '../src/galactic-log.js';
import {execute,command} from '../src/pilot-log.js';
import {transact,newV3} from '../src/career.js';
import {OPERATIONS} from '../src/sovereign-story.js';
import {guidedProof} from '../src/sovereign-flight.js';

const dir=process.argv[2]??'evidence/fv-007/playthroughs';
const count=1000;
const genesis=0x7007a5;
let state=genesis;
function draw(n){
  state=(Math.imul(state,1664525)+1013904223)>>>0;
  return Math.floor(state*n/4294967296);
}
const factions=['mutual','office','bond'];
const opening=await restoreGalactic(readFileSync('evidence/fv-006d/studies/return/surface.json','utf8'));
const templates=factions.map(f=>{
  const exportLog=JSON.parse(readFileSync(join(dir,f+'-pilot.json'),'utf8'));
  assert.deepEqual(exportLog.entries.slice(0,opening.entries.length),opening.entries);
  return exportLog.entries.slice(opening.entries.length).map(r=>r.action);
});
const sha=()=>new Bun.CryptoHasher('sha256');
const outcomes=sha(),stops=sha(),graph=sha(),paths=new Set(),unique=new Set();
const report={format:'free-vector.sovereignty.corpus.v1',seed:genesis,
  progression:0,economic:0,failed:0,restored:0,branches:0,endings:{mutual:0,office:0,bond:0},
  overridden:0,rewards:0,duplicateRefusals:0,awards:{min:12000,max:0},interrupted:{},profiles:[0,0,0]};
const faultTypes=['campaignStart','campaignAccept','campaignDecline','campaignFlight'];
// An independent model of votes, reputation and settlement. A sponsor's
// local counterparty has priority while the three-sortie hold is active.
function reference(votes){
  const rep=[0,0,0],points=[0,0,0];
  for(const [i,v] of votes.entries()){
    points[v]+=i===5?20:10;
    for(let j=0;j<3;j++)rep[j]=Math.min(100,Math.max(-100,rep[j]+(v===j?22:j===(v+2)%3?-8:-4)));
  }
  const scores=points.map((n,i)=>n+(rep[i]>=30?5:0));
  return {rep,ending:votes.findLast(v=>scores[v]===Math.max(...scores))};
}
function expectedReward(c){
  const op=OPERATIONS[c.receipts.length],votes=c.decisions.map(d=>factions.indexOf(d.faction));
  const model=reference(votes);
  const last=c.decisions.at(-1);
  const sponsored=votes.some(v=>model.rep[v]>=30&&
    (last.region!==op.system||factions[v]===last.faction));
  return op.reward+(sponsored?25:0)+(c.observations.some(x=>x.op===op.id)?15:0);
}
async function play(n){
  // 137 and 729 are coprime. Cover the full decision graph before the
  // additional 271 histories, each repeated path using a different crew.
  const path=(n*137+genesis)%729;
  const votes=Array.from({length:6},(_,i)=>Math.floor(path/3**i)%3);
  const prior=[...Array(3).keys()].filter(k=>!unique.has(path+'/'+k));
  const profile=prior[draw(prior.length)];
  unique.add(path+'/'+profile);
  report.profiles[profile]++;
  const log={...opening,entries:opening.entries.slice()};
  let vote=0,paid=0;
  for(const recorded of templates[profile]){
    let action=recorded;
    if(recorded.type==='campaignDecide'){
      action=command({...recorded,choice:recorded.op+'-'+factions[votes[vote++]]});
    }
    const prev=log.player;
    const {player,receipt}=execute(log,action);
    if(action.type==='campaignFlight'){
      const amount=expectedReward(prev.sovereignty);
      assert.equal(receipt.delta,amount);
      assert.equal(player.credits-prev.credits,amount);
      assert.equal(prev.sovereignty.fund-player.sovereignty.fund,amount);
      assert.equal(player.sovereignty.receipts.at(-1).events.at(-1).kind,'extract');
      assert.equal(transact(player,action).ok,false);
      assert.equal(transact(player,{...action,rev:player.rev}).ok,false);
      report.duplicateRefusals+=2;
      report.rewards++;
      paid+=amount;
    }else if(action.type.startsWith('campaign'))assert.equal(receipt.delta,0);
    log.player=player;
    log.entries.push(receipt);
  }
  const c=log.player.sovereignty,model=reference(votes);
  assert.deepEqual(factions.map(f=>c.rep[f]),model.rep);
  assert.equal(c.ending,factions[model.ending]);
  assert.equal(new Set(c.receipts.map(r=>r.op)).size,18);
  assert.equal(new Set(c.evidence.map(e=>e.id)).size,18);
  assert.equal(c.decisions.length,6);
  assert.equal(c.paid,paid);
  assert.equal(c.fund,12000-paid);
  assert.equal(log.player.credits,203955+51+paid);
  report.progression++;
  report.economic++;
  report.awards.min=Math.min(report.awards.min,paid);
  report.awards.max=Math.max(report.awards.max,paid);
  if(!paths.has(path)){
    report.endings[c.ending]++;
    if(model.ending!==votes[5])report.overridden++;
    paths.add(path);
    graph.update(votes.join('')+'/'+c.ending+'\n');
  }
  // The public reader must reproduce even the pre-campaign pilot prefix.
  const raw=JSON.stringify(log);
  const restored=await restoreGalactic(raw);
  assert.equal(JSON.stringify(restored),raw);
  assert.equal(transact(restored.player,{type:'campaignStart',rev:restored.player.rev}).ok,false);
  report.restored++;
  outcomes.update(sha().update(raw).digest('hex'));
}

async function interrupt(n){
  const seed=draw(2**31),id=(n+1).toString(16).padStart(32,'0');
  let value=JSON.stringify({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)});
  let stop=false;
  const storage={getItem:key=>key===SLOT?value:null,setItem(key,raw){
    assert.equal(key,SLOT);
    if(stop)throw Error('simulated write failure');
    value=raw;
  }};
  const pilot=galacticLog(storage,null);
  await pilot.open(seed);
  const phase=n%5===0?'campaignFlight':faultTypes[draw(4)];
  const op='cs01';
  if(phase!=='campaignStart')await pilot.commit(pilot.ticket,{type:'campaignStart',rev:0});
  if(!['campaignStart','campaignAccept'].includes(phase))
    await pilot.commit(pilot.ticket,{type:'campaignAccept',op,rev:1});
  const ticket=pilot.ticket,before=value;
  const action={type:phase,rev:ticket.rev};
  if(phase!=='campaignStart')action.op=op;
  if(phase==='campaignFlight'){
    action.proof=guidedProof(pilot.snapshot.player,OPERATIONS[0],{peaceful:!!draw(2),wing:!!draw(2)});
    const bad={...action,proof:{...action.proof,ticks:action.proof.ticks-1}};
    await assert.rejects(pilot.commit(ticket,bad),/unverified/);
  }
  stop=true;
  await assert.rejects(pilot.commit(ticket,action),/Could not save/);
  assert.equal(pilot.raw,before);
  assert.equal(value,before);
  stop=false;
  const reopened=galacticLog(storage,null);
  await reopened.open(seed);
  const receipt=await reopened.commit(ticket,action);
  const settled=value;
  assert.deepEqual(await reopened.commit(ticket,action),receipt);
  await assert.rejects(pilot.commit(ticket,action),/Another window/);
  assert.equal(value,settled);
  assert.equal(JSON.stringify(await restoreGalactic(value)),value);
  stops.update(sha().update(before).update(value).digest('hex'));
  report.interrupted[phase]=(report.interrupted[phase]??0)+1;
  report.failed++;
}
for(let n=0;n<count;n++){
  await play(n);
  await interrupt(n);
  if((n+1)%100===0)console.error('verified',n+1);
}
report.branches=paths.size;
assert.equal(report.branches,729);
assert.equal(unique.size,count);
assert.equal(report.rewards,18000);
assert.equal(report.overridden,246);
assert.deepEqual(Object.values(report.endings),[243,243,243]);
console.log(JSON.stringify({...report,distinctPathsWithCrew:unique.size,closedJournalChain:outcomes.digest('hex'),
  interruptionChain:stops.digest('hex'),decisionChain:graph.digest('hex'),status:'PASS'},null,2));
