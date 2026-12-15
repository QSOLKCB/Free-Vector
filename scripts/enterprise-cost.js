// SPDX-License-Identifier: Apache-2.0
// The Observatory station input is identical across the three trials.
// Measure advancement separately from flight. No renderer or hardware claim.
import assert from 'node:assert/strict';
import {cpus} from 'node:os';
import {galacticLog} from '../src/galactic-log.js';
import {WORKLOADS} from '../src/observatory-workloads.js';
import {createGame,step,HZ} from '../src/sim.js';
import {frameMetrics} from '../src/observatory-telemetry.js';
import {command,execute} from '../src/pilot-log.js';

const modes=['merchant','registered','producing'];
const reference=WORKLOADS.find(w=>w.id==='station'),input=reference.trace[0].input;
const raw=await Bun.file(new URL('../evidence/fv-006d/voyage/orbital.json',import.meta.url)).text();
const sha=x=>new Bun.CryptoHasher('sha256').update(x).digest('hex');
const id='refinery/cinderEast';
async function opening(mode){
  const log=galacticLog(null,null),send=a=>log.commit(log.ticket,a);
  await log.restore(raw);
  await send({type:'merchantCharter'});
  if(mode!=='merchant')await send({type:'enterpriseCharter'});
  if(mode==='producing'){
    await send({type:'acquireWorks',id,tenure:'buy'});
    await send({type:'fundEnterprise',amount:1000});
    await send({type:'storeLots',from:'hold',to:id,good:'iron',qty:8});
    await send({type:'schedule',id,good:'steel',qty:4,reserve:0,limit:4,priority:5});
    assert.equal(log.snapshot.player.enterprise.facilities[id].work.length,2);
  }
  return log.snapshot;
}
const cases=await Promise.all(modes.map(opening));
let action;
function run(index){
  const log=cases[index],player=log.player,mode=modes[index];
  const g=createGame(player.seed,'career',{player,to:'cinderWest',density:'peaceful',ascension:true});
  const times=[];
  while(g.status==='flying'&&g.tick<reference.ticks){
    const start=performance.now();
    step(g,input);
    if(g.status==='flying')step(g,input);
    times.push(performance.now()-start);
  }
  assert.equal(g.status,'won');
  assert.equal(g.tick,1911);
  action??=g.career.action;
  assert.deepEqual(g.career.action,action);
  const {p95Ms,p99Ms}=frameMetrics(times,g.tick);
  const canonical=command(action);
  let final;
  const start=performance.now();
  // Independent evaluations of the SAME previous revision. No repeated
  // publication, no synthetic time advance and no browser storage cost.
  for(let i=0;i<40;i++)final=execute(log,canonical);
  const settlementMs=(performance.now()-start)/40;
  if(mode==='producing'){
    assert.equal(final.receipt.enterprise.batches.length,2);
    assert.equal(final.player.enterprise.facilities[id].stock.steel,2);
    assert.equal(final.player.enterprise.facilities[id].work.length,2);
  }
  return {mode,ticks:g.tick,simulationMs:times.reduce((s,x)=>s+x,0),p95Ms,p99Ms,settlementMs,
    checkpointBytes:Buffer.byteLength(JSON.stringify(final.player)),after:sha(JSON.stringify(final))};
}
const trials=[];
for(let i=0;i<3;i++)run(i);
for(let r=0;r<9;r++)for(let j=0;j<3;j++)trials.push(run((r+j)%3));
const medians={};
for(const mode of modes){
  const selected=trials.filter(t=>t.mode===mode);
  assert.equal(new Set(selected.map(t=>t.after)).size,1);
  medians[mode]=Object.fromEntries(['simulationMs','settlementMs','checkpointBytes']
    .map(k=>[k,selected.map(row=>row[k]).sort((a,b)=>a-b)[4]]));
}
console.log(JSON.stringify({format:'fv.enterprise.cost.v1',scope:'Source CPU, no rendering or persistence',
  reference:reference.id,openingSha256:sha(raw),hz:HZ,input,action,cpu:cpus()[0].model,bun:Bun.version,
  medians,trials},null,2));
