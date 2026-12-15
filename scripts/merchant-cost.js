// SPDX-License-Identifier: Apache-2.0
// Source-only CPU observation. No drawing buffer, device claim or FPS verdict.
// Sample complete crossings, not the visible prefix of a wall-clock trial.
import assert from 'node:assert/strict';
import {cpus,platform,release} from 'node:os';
import {Scene} from '../vendor/three/three.module.min.js';
import {WORKLOADS} from '../src/observatory-workloads.js';
import {frameMetrics} from '../src/observatory-telemetry.js';
import {createGame,step,HZ} from '../src/sim.js';
import {merchantTraffic} from '../src/merchant-traffic.js';
import {merchantView} from '../src/merchant-view.js';
import {merchantDesk} from '../src/merchant.js';
import {departure,post} from './merchant-actors.js';

const reference=WORKLOADS.find(w=>w.id==='station');
const {seed}=reference,input=reference.trace[0].input;
const digest=x=>new Bun.CryptoHasher('sha256').update(JSON.stringify(x)).digest('hex');
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
const now=()=>performance.now();
let original;
function trial(mode){
  const active=mode!=='ordinary';
  let player=departure(seed,active);
  if(active)player=post(player,{type:'merchantBook',id:merchantDesk(player).offers.find(o=>o.kind==='escort').id});
  const g=createGame(seed,'career',{player,to:'cinderWest',density:'peaceful',ascension:true});
  const scene=new Scene(),view=mode==='visible'?merchantView(scene):null;
  let peak=0;
  const intervals=[],projection=[],simulation=[];
  const cpu=process.cpuUsage();
  while(g.status==='flying'&&g.tick<reference.ticks){
    const start=now();
    step(g,input);
    if(g.status==='flying')step(g,input);
    const split=now();
    if(view){
      view.update(g,{motion:true,effects:true});
      // The display panel reads one additional analytic snapshot.
      peak=Math.max(peak,merchantTraffic(g).length);
    }
    const end=now();
    intervals.push(end-start);
    projection.push(end-split);
    simulation.push(split-start);
  }
  const {user,system}=process.cpuUsage(cpu);
  const t=now(),after=post(player,g.career.action),settlementMs=now()-t;
  view?.dispose();
  const {guard,...receipt}=g.career.action;
  original??=receipt;
  assert.deepEqual(receipt,original);
  assert.equal(!!guard,active);
  assert.equal(g.status,'won');
  assert.equal(g.tick,1911);
  assert.equal(peak,view?2:0);
  assert.equal(scene.children.length,0);
  const {meanMs,p50Ms,p95Ms,p99Ms,maxMs}=frameMetrics(intervals,g.tick);
  const total=xs=>xs.reduce((a,b)=>a+b,0);
  return {mode,ticks:g.tick,samples:intervals.length,meanMs,p50Ms,p95Ms,p99Ms,maxMs,
    userMs:user/1000,systemMs:system/1000,totalMs:total(intervals),
    projectionMs:total(projection),simulationMs:total(simulation),settlementMs,
    peak,receipt:digest(receipt),settled:digest(after)};
}

const modes=['ordinary','unloaded','visible'];
for(const mode of modes)trial(mode);
const trials=[];
for(let index=0;index<3;index++){
  for(let i=0;i<3;i++)trials.push(trial(modes[(index+i)%3]));
}
assert.equal(new Set(trials.filter(x=>x.mode!=='ordinary').map(x=>x.settled)).size,1);
const medians={};
for(const mode of modes){
  const subset=trials.filter(t=>t.mode===mode);
  medians[mode]=Object.fromEntries(['totalMs','projectionMs','simulationMs','settlementMs']
    .map(key=>[key,median(subset.map(t=>t[key]))]));
}
console.log(JSON.stringify({format:'fv.merchant.cost.v1',scope:'Bun CPU only · no GL submission, HUD text or wall-clock FPS',
  bun:Bun.version,os:platform(),release:release(),cpu:cpus()[0].model,reference:reference.id,
  route:'cinderEast to cinderWest',density:'peaceful',seed,input,hz:HZ,
  warmup:'One full run per mode',cadence:'Two ticks between observations, one on the last sample',
  medians,trials},null,2));
