// SPDX-License-Identifier: Apache-2.0
// 14 hulls × 7 planets. Set up a chartered synthetic owner for each ship.
// All motion after launch uses the unchanged 120 Hz integrator. No pose edits
// on the gate-to-gate circuits. Input comparisons use a separate launch pose.
import assert from 'node:assert/strict';
import {createGame,createClock,step,HZ} from '../src/sim.js';
import {ALL_HULLS} from '../src/fleet.js';
import {newV3,transact} from '../src/career.js';
import {WORLDS} from '../src/worlds.js';
import {command,fixture,rigs,schedules} from './input-equivalence.js';

const seed=49619, cap=800, metreTolerance=1e-7;
const cruise={boost:true,throttle:1};
const hash=value=>new Bun.CryptoHasher('sha256').update(JSON.stringify(value)).digest('hex');
const delta=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
function commit(p,action){
  const r=transact(p,action);
  assert(r.ok,JSON.stringify({action,error:r.text,from:p.station,ship:p.hull}));
  return r.player;
}
function owner(world,hull){
  let p=commit(newV3(seed),{type:'charter'});
  p={...p,hull,hp:ALL_HULLS[hull].hp-1};
  p=commit(p,{type:'buy',qty:1,good:'machinery'});
  if(world!=='cinder')p=commit(p,{type:'transfer',id:world});
  return p;
}
const launch=(p,to,handling='fv004')=>createGame(seed,'career',{player:p,to,ascension:true,density:'peaceful',atmosphere:{handling}});
function fly(p,to,handling,legs){
  const g=launch(p,to,handling),a=g.pos.slice(),gate=g.career.dock;
  const started=JSON.stringify(p),events=[];
  const lane=!!p.berth&&gate.orbital;
  let last,peak=0,sling=0;
  while(g.status==='flying'&&g.tick<26000){
    last=g.pos;
    if(g.lane)sling++;
    step(g,cruise);
    const d=Math.hypot(...delta(last,g.pos));
    assert(Math.abs(d-g.speed/HZ)<metreTolerance&&g.speed<=cap+1e-9);
    assert(Math.abs(Math.hypot(...g.q)-1)<1e-12);
    peak=Math.max(peak,g.speed);
    for(const e of g.events)if(e.type==='laneEnter'||e.type==='laneExit')events.push([e.type,e.id,g.tick]);
  }
  assert.equal(g.status,'won',JSON.stringify([p.hull,p.world,g.career.from,to,g.reason,g.pos]));
  const {action}=g.career;
  assert.equal(gate.port,to);
  assert.equal(action.to,to==='orbit'?WORLDS[p.world].hub:to);
  assert.equal(g.career.laneEntries,lane?1:0);
  assert.deepEqual(events.map(e=>e[0]),lane?['laneEnter','laneExit']:[]);
  if(lane){
    assert.equal(peak,800);
    assert.equal(events[0][1],events[1][1]);
    assert(events[0][2]>0&&events[1][2]<g.tick&&sling===events[1][2]-events[0][2]);
  }
  // Independent finite disk intersection on the final segment.
  const u=dot(delta(last,gate.pos),gate.normal),v=dot(delta(g.pos,gate.pos),gate.normal);
  assert(u!==0&&u*v<=0);
  const t=u/(u-v);
  const miss=Math.hypot(...gate.pos.map((x,i)=>last[i]+t*(g.pos[i]-last[i])-x));
  assert(miss<=gate.radius&&miss<.001);
  assert.equal(JSON.stringify(p),started);
  const arrived=commit(p,action);
  for(const key of ['vessel','hull','cargo','ammo','equipment','hp'])assert.deepEqual(arrived[key],p[key]);
  assert.equal(arrived.rev,p.rev+1);
  assert.equal(arrived.day,p.day+1);
  assert.equal(arrived.berth?.id,gate.orbital?gate.id:undefined);
  legs.push({from:g.career.from,to,ticks:g.tick,sling,events,peak:Math.round(peak*1000),missUm:Math.ceil(miss*1e6)});
  return arrived;
}
function circuits(){
  const runs=[];
  for(const w of Object.keys(WORLDS))for(const [i,hull] of Object.keys(ALL_HULLS).entries()){
    const handling=i%2?'classic-v1':'fv004';
    let p=owner(w,hull);
    const hub=p.station,west=w+'West',east=w+'East',legs=[];
    // Every directed edge, including both approaches to the original relay.
    for(const destination of ['orbit',west,east,'orbit',east,west,'orbit',hub])
      p=fly(p,destination,handling,legs);
    runs.push({world:w,hull,handling,legs});
  }
  const all=runs.flatMap(r=>r.legs);
  return {dockings:all.length,laneTrips:all.filter(l=>l.sling>0).length,
    ticks:all.reduce((n,l)=>n+l.ticks,0),maxMissMicrometres:Math.max(...all.map(l=>l.missUm)),runs};
}
function trace(run){
  const p=owner('cinder','kestrel');
  p.station='cinderWest';p.berth={id:p.station,domain:'orbit'};
  const g=launch(p,'cinderEast');
  g.pos[0]+=2386;
  const history=[],steps=[],events=[];
  run(g,input=>{
    const expected=command(g.tick);
    assert.deepEqual(Object.keys(input).sort(),Object.keys(expected).sort());
    for(const key in expected)assert(input[key]===expected[key],key);
    history.push(Object.keys(expected).map(k=>input[k]));
    step(g,input);
    for(const e of g.events)if(e.type.startsWith('lane'))events.push([e.type,g.tick]);
    steps.push(hash([g.pos,g.q,g.axes,g.speed,g.fuel,g.lane,g.events,g.shots,g.career,g.combat.ammo]));
  });
  assert.deepEqual(events,[['laneEnter',67],['laneExit',81]]);
  assert.equal(g.tick,192);
  assert.equal(g.status,'flying');
  return {events,commands:hash(history),stateHistory:hash(steps)};
}
function controls(){
  const reference=trace((g,tick)=>{for(let i=0;i<192;i++)tick(command(i));});
  let matches=0;
  for(const rig of rigs)for(const spans of Object.values(schedules)){
    const result=fixture(rig,(device,sample)=>trace((g,tick)=>{
      const clock=createClock();
      for(let t=0,i=0;t<192;i++){
        if(t%8===0)sample(t);
        device.poll();
        const n=spans[i%spans.length];
        clock.advance(n/HZ,()=>tick(device.read(g.throttle)));
        t+=n;
      }
    }));
    assert.deepEqual(result,reference);
    matches++;
  }
  return {matches,rigs,schedules,...reference};
}
if(import.meta.main){
  const control=controls();
  console.log(JSON.stringify({status:'PASS',scope:'Synthetic ownership, launch and device fixtures. Fixed-step flight. No hardware measurements.',
    seed,cap,metreTolerance,control,...circuits()}));
}
