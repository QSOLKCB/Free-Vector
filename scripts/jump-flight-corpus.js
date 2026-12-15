// SPDX-License-Identifier: Apache-2.0
// Independent fixed-tick probes and full command histories. No live saves,
// timing inputs, source mutations or renderer samples enter this corpus.
import assert from 'node:assert/strict';
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {SYSTEMS} from '../src/stellar.js';
import {createPassage,passageTick,passageReceipt,verifyPassage} from '../src/jump-flight.js';
import {evaluateCrossing} from '../src/jump-verify.js';

const gates=Object.values(SYSTEMS).flatMap(s=>s.gates);
const report={
  format:'free-vector.jump-flight.v1',hz:120,
  scope:'Seeded synthetic aperture poses plus 120 Hz pilot input histories in bounded local frames. Physical hardware NOT RUN.',
  approaches:0,histories:0,routes:{},crossings:{},arrivals:0,receipts:0,heavy:0,peaceful:0,
  ticks:0,discoveries:0,escorts:0,convoyLosses:0,maxExitError:0,largestReceipt:0
};
const hash=new Bun.CryptoHasher('sha256');
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
const scale=(a,k)=>a.map(n=>n*k);
const count=(obj,key)=>obj[key]=(obj[key]??0)+1;
const facing=n=>new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),new Vector3(...n)).normalize().toArray();
const heavy=['shrike','longhaul','resolute'];
function pilot(gate,seed,hull){
  const active=heavy.includes(hull);
  const current='capital:v1/'+seed;
  return {version:3,seed,rev:seed+1,network:{version:1},vessel:'pilot/'+seed,hp:100,
    hull:active?'kestrel':hull,equipment:[],jump:{system:gate.from,version:1,discoveries:[],
      transit:[{id:'convoy/'+(seed+1),from:gate.from,to:gate.to}]},
    capital:active?{active:current,ships:[{id:current,hull,hp:210}]}:null};
}

// Each synthetic approach is presented to the real fixed-tick loop, then
// compared with a separately predicted category or physical solid contact.
function aperture(gate,seed,kind,random){
  const p=pilot(gate,seed,'kestrel');
  const b=createPassage(p,{to:gate.to,site:null,assist:false});
  const port=gate,ship=b.player,normal=port.normal;
  const tangent=[-normal[2],0,normal[0]];
  const angle=kind==='angle'?.32+random()*.13:kind==='direction'?Math.PI:random()*.14;
  const u=add(scale(normal,Math.cos(angle)),tangent,Math.sin(angle));
  const limit=port.radius-ship.radius;
  const offset=kind==='alignment'?limit+1:limit*(random()-.5);
  const speed=kind==='speed'?360+random()*160:100+random()*180;
  const hit=add(port.pos,tangent,offset),delta=scale(u,speed/120);
  const prior=add(hit,delta,-.45),end=add(hit,delta,.55);
  const test={pos:end,previous:prior,vel:scale(u,speed),q:facing(u)};
  const outcome=evaluateCrossing(port,test,ship.radius,kind!=='clearance',false,kind==='duplicate');
  assert.equal(outcome,kind);
  if(kind==='duplicate'){
    // Arrival already consumed this gate in an earlier tick. A new inward
    // traversal must be refused until another docking and departure.
    b.system=gate.from;
    b.phase='arrival';
    b.arrivalTick=600;
    b.samples.exit={tick:600,pos:port.pos.slice()};
    b.convoy={pos:[5000,0,0],vel:[0,0,0],hp:60};
  }
  if(kind!=='clearance'){
    b.tick=620;
    b.samples.clear={tick:420,pos:scale(normal,700)};
  }
  ship.pos=prior;
  ship.q=test.q;
  ship.speed=speed;
  ship.throttle=Math.min(1,(speed-65)/(330-65));
  ship.vel=test.vel;
  passageTick(b);
  if(kind==='alignment')assert.equal(b.status,'lost');
  else if(kind==='accepted')assert.equal(b.phase,'transit');
  else assert.equal(b.info.reason,kind);
  count(report.crossings,outcome);
  report.approaches++;
  hash.update(JSON.stringify([seed,port.id,ship.pos,outcome])+'\n');
}

// Independent oracle expressed in a local horizontal tangent, vertical
// and forward basis. No quaternion or application frame mapper participates.
function project(gate,exit,v){
  const a=gate.normal,b=exit.normal;
  const forward=dot(v,a),side=-a[2]*v[0]+a[0]*v[2];
  return [side*b[2]-forward*b[0],v[1],-side*b[0]-forward*b[2]];
}
function plane(port,sample,radius,sign){
  const d=add(sample.previous,port.pos,-1),e=add(sample.pos,port.pos,-1);
  const before=dot(d,port.normal)*sign,after=dot(e,port.normal)*sign;
  assert(before<0&&after>=0);
  const centre=add(d,add(e,d,-1),before/(before-after));
  assert(Math.hypot(...centre)+radius<port.radius);
  const closing=dot(sample.vel,port.normal)*sign;
  assert(closing>0);
  if(sign===1){
    assert(Math.hypot(...sample.vel)<=350);
    assert(closing/Math.hypot(...sample.vel)>Math.cos(Math.PI/12));
  }else{
    assert(closing<=200);
    assert(Math.hypot(...sample.vel)<Math.SQRT2*closing);
  }
}
function voyage(gate,seed,n,random){
  const hull=gate.heavy&&n%2?heavy[n%3]:['kestrel','leviathan','harvester','nomad','excavator'][n%5];
  const p=pilot(gate,seed,hull),key=gate.from+'>'+gate.to;
  const index=n%6;
  const site=index?SYSTEMS[gate.to].sites[index-1].id:null;
  const difficulty=n%5<2?'peaceful':'frontier';
  const b=createPassage(p,{to:gate.to,site,difficulty,assist:false});
  const ship=b.player;
  const turn={yaw:random()*.8-.4,pitch:random()*.26-.13,throttle:random()*.6-.3};
  const autopilot=12+Math.floor(random()*80),after={fire:n%3!==0};
  let jumps=0,arrivals=0,docks=0;
  while(b.status==='flying'&&b.tick<12500){
    const previous=ship.pos,prior=b.phase;
    passageTick(b,b.tick<autopilot?turn:b.tick===autopilot?{dock:true}:after);
    if(prior!=='transit'){
      const dest=add(previous,ship.vel,1/120);
      assert(distance(ship.pos,dest)<1e-8);
    }
    if(b.events.some(e=>e.type==='jump'))jumps++;
    if(b.events.some(e=>e.type==='arrive'))arrivals++;
    if(b.events.some(e=>e.type==='dock'))docks++;
    if(b.tick%120===0)hash.update(JSON.stringify([b.tick,b.phase,ship.pos,ship.vel,ship.hp])+'\n');
  }
  assert.equal(b.status,'won',JSON.stringify([gate.id,seed,hull,site,b.tick,b.reason,b.info.message]));
  assert.equal(jumps,1);
  assert.equal(arrivals,1);
  assert.equal(docks,1);
  const r=passageReceipt(b),s=r.samples;
  assert(verifyPassage(p,r));
  assert.deepEqual(r.discoveries,site?[site]:[]);
  assert.equal(s.exit.tick-s.gate.tick,180);
  assert.equal(s.exit.fuel,s.gate.fuel);
  plane(gate,s.gate,ship.radius,1);
  plane(SYSTEMS[b.to].station,s.dock,ship.radius,-1);
  const dest=add(b.exit.pos,project(gate,b.exit,add(s.gate.pos,gate.pos,-1)));
  const err=Math.max(distance(s.exit.pos,dest),distance(s.exit.vel,project(gate,b.exit,s.gate.vel)));
  assert(err<1e-8);
  assert(Math.abs(Math.hypot(...s.exit.q)-1)<1e-12);
  if(difficulty==='peaceful')assert(!b.raider&&!r.escort&&!r.convoyLost);
  const bytes=JSON.stringify(r);
  assert(bytes.length<8192);
  report.largestReceipt=Math.max(report.largestReceipt,bytes.length);
  hash.update(bytes+'\n');
  report.maxExitError=Math.max(report.maxExitError,err);
  report.arrivals+=arrivals;
  report.receipts++;
  report.histories++;
  report.heavy+=Number(b.heavy);
  report.peaceful+=Number(difficulty==='peaceful');
  report.discoveries+=r.discoveries.length;
  report.escorts+=Number(r.escort);
  report.convoyLosses+=Number(r.convoyLost);
  report.ticks+=b.tick;
  count(report.routes,key);
  passageTick(b,{dock:true,fire:true});
  assert.equal(b.tick,r.samples.dock.tick);
}
function stream(seed){
  let x=seed^0x49ac7812;
  return ()=>((x=Math.imul(1664525,x)+1013904223>>>0)/4294967296);
}
const classifications=['accepted','accepted','direction','speed','angle','alignment','clearance','duplicate'];
for(let i=0;i<1024;i++)aperture(gates[i%4],i+1,classifications[(i>>2)%8],stream(i+1));
for(let i=0;i<1008;i++)voyage(gates[i%4],i+1,i>>2,stream(i+1));
assert(report.heavy&&report.escorts&&report.convoyLosses&&report.arrivals===1008);
report.sha256=hash.digest('hex');
console.log(JSON.stringify(report,null,2));
