// SPDX-License-Identifier: Apache-2.0
// bun scripts/orbital-survey.js [--metrics result.json] [--cost timing.json]
// Synthetic layout, steering and collision fixtures. Full flight receipts
// deliberately live separately. No browser, hardware or economy claims.
import {strict as assert} from 'node:assert';
import {Vector3,Quaternion} from '../vendor/three/three.core.min.js';
import {ALL_HULLS} from '../src/fleet.js';
import {ENVELOPES} from '../src/fleet-geometry.js';
import {HULL,boxSweep,hullSweep} from '../src/hull.js';
import {toPlanet,toPatch,projectBox,rotateVector} from '../src/frames.js';
import {networkFor,directedLane} from '../src/orbital-layout.js';
import {stationFor,domainAt} from '../src/orbit.js';
import {WORLDS,STATIONS} from '../src/worlds.js';
import {lanePass,laneSteering,LANE_RADIUS} from '../src/trade-lanes.js';
import {createWorld} from '../src/terrain.js';

// From the independent 80-digit survey in scripts/frames-check.js. Do not
// call production trig to construct the expected forward coordinates.
const survey={
  cinder:[1,0],iskra:[.8660254037844386,.5],vesper:[.25881904510252074,.9659258262890683],
  aurelia:[-.6427876096865394,.766044443118978],pelagos:[-.9961946980917455,.08715574274765818],
  brimstone:[-.42261826174069944,-.9063077870366499],noctis:[.7071067811865476,-.7071067811865476]
};
const worlds=Object.keys(survey),hulls=Object.keys(ALL_HULLS);
const maxTick=800/120;
const limits={metres:1e-7,velocity:1e-9,contactFraction:1e-8};
const results={layouts:0,travel:0,interrupted:0,staticChecks:0,clearanceRoutes:0,frameChecks:0,
  hullImpacts:0,shotImpacts:0,steps:0,lanes:{},limits,minima:{},maxima:{}};
const timing={generate:[],ride:[],pass:[],contact:[],reject:[]};
function max(key,x){results.maxima[key]=Math.max(results.maxima[key]??0,x)}
function min(key,x){results.minima[key]=Math.min(results.minima[key]??Infinity,x)}
const plus=(a,b,k=1)=>a.map((v,i)=>v+k*b[i]);
const scaled=(a,k)=>a.map(v=>v*k);
const gap=(a,b)=>Math.hypot(...plus(a,b,-1));
const begin=performance.now(),hash=new Bun.CryptoHasher('sha256');
function frame(world,p,actual=toPlanet(world,p)){
  const [c,s]=survey[world];
  const x=p[0],r=128000+p[1];
  const ref=[-s*x+c*r,c*x+s*r,-p[2]];
  const f=gap(actual,ref),b=gap(toPatch(world,ref),p);
  max('forwardM',f);max('inverseM',b);
  assert(f<=limits.metres&&b<=limits.metres);
  results.frameChecks++;
}

// Independent of runtime time-of-entry slab intersection. Find the smallest
// L-infinity inflation for which all separating axes close. Candidate axes
// are three box normals and the three segment x edge directions.
function clearance(boxes,a,b){
  const d=b.map((n,i)=>(n-a[i])/2),m=b.map((n,i)=>(n+a[i])/2);
  const q=[0,0,0],h=[0,0,0];
  let best=Infinity;
  for(const {min,max} of boxes){
    results.staticChecks++;
    let lo=0;
    for(let i=0;i<3;i++){
      q[i]=m[i]-(max[i]+min[i])/2;
      h[i]=(max[i]-min[i])/2;
      lo=Math.max(lo,Math.abs(q[i])-h[i]-Math.abs(d[i]));
    }
    if(lo>=best)continue;
    for(let i=0;i<3;i++){
      const j=(i+1)%3,den=Math.abs(d[i])+Math.abs(d[j]);
      if(den)lo=Math.max(lo,(Math.abs(q[i]*d[j]-q[j]*d[i])-h[i]*Math.abs(d[j])-h[j]*Math.abs(d[i]))/den);
    }
    best=Math.min(best,lo);
  }
  return best;
}
function clear(key,boxes,a,b,pad){
  const r=clearance(boxes,a.pos,b.pos);
  assert(r>pad,JSON.stringify({key,r,pad,world:a.world,from:a.id,to:b.id}));
  assert.equal(boxSweep(boxes,a.pos,b.pos,pad),null);
  min(key,r);
  results.clearanceRoutes++;
}

function inspect(n,i){
  const {world,stations,sites,field,lanes,boxes,rocks}=n;
  const relay=stationFor(world),ports=[relay,...stations];
  assert.equal(rocks.length,64);
  const ids=[...ports,...sites,...rocks,...lanes].map(x=>x.id);
  assert.equal(ids.length,new Set(ids).size);
  const gates=Object.fromEntries([['orbit',relay],...stations.map(s=>[s.id,s])]);
  for(const p of [...stations,...sites])frame(world,p.pos,p.fix);
  for(const r of rocks){
    frame(world,r.pos);
    for(const box of r.boxes)for(let k=0;k<3;k++){
      assert(box.min[k]>=field.pos[k]-field.half[k]&&box.max[k]<=field.pos[k]+field.half[k]);
    }
  }
  for(const box of boxes){
    const {min,max}=box;
    assert(min[1]>16000&&max[1]<30000&&min[0]>-64000&&min[2]>-64000&&max[0]<64000&&max[2]<64000);
    assert(min[0]<max[0]&&min[1]<max[1]&&min[2]<max[2]);
    for(let axis=0;axis<3;axis++){
      assert.equal(Math.fround(min[axis]),min[axis]);
      assert.equal(Math.fround(max[axis]),max[axis]);
    }
  }
  const box=boxes[i%boxes.length],reported=projectBox(world,box);
  assert.equal(reported.site,box.site);
  frame(world,scaled(plus(box.min,box.max),.5),reported.pos);
  const solids=Object.freeze([...boxes,...relay.boxes]);
  for(const lane of lanes){
    const a=gates[lane.from],b=gates[lane.to];
    assert.equal(lane.radius,LANE_RADIUS);
    assert(Math.abs(gap(a.pos,b.pos)-5000-lane.length)<limits.metres);
    assert(Math.abs(gap(a.pos,lane.start)-2500)<limits.metres);
    assert(Math.abs(gap(b.pos,lane.end)-2500)<limits.metres);
    const rev=directedLane(n,lane.to,lane.from);
    assert.equal(rev.id,lane.id);
    assert.equal(rev.start,lane.end);
    assert.equal(rev.end,lane.start);
    frame(world,lane.start);frame(world,lane.end);
    const [c,s]=survey[world],[x,y,z]=scaled(lane.normal,800);
    const error=gap(rotateVector(world,[x,y,z]),[y*c-x*s,y*s+x*c,-z]);
    assert(error<=limits.velocity);max('velocityMps',error);
    clear('terminalChordM',solids,a,b,260);
    clear('laneM',solids,{pos:lane.start},{pos:lane.end},620);
  }
  for(const p of ports){
    for(const s of sites)clear('discoveryChordM',solids,p,s,22);
    for(const id of WORLDS[world].ports)
      clear('fromSurfaceAgainstNewBoxesM',p===relay?boxes:solids,STATIONS[id],p,260);
  }
  results.layouts++;
}

// At the middle of an asteroid, the earliest contact in +Z flight is the
// foremost occupied plane minus the outermost +Z extent of the static ship.
// Compare a 120 Hz sweep with this 1D oracle and verify a thin shot crossing.
function collide(n,i){
  const rock=n.rocks[(i*17)%n.rocks.length],h=hulls[i%hulls.length];
  const body=ENVELOPES[h]?.boxes??HULL;
  const front=Math.min(...rock.boxes.map(b=>b.min[2]));
  const depth=Math.max(...body.map(b=>b.max[2]));
  const terrain=createWorld(n.seed,64000,n.world);
  const q=[0,0,0,1],z=[0,0,1],fraction=(i%97+1)/99;
  const a=[rock.pos[0],rock.pos[1],front-depth-maxTick*fraction];
  const b=plus(a,z,maxTick);
  const t=performance.now();
  const hit=hullSweep(terrain,n.boxes,a,b,q,q,h);
  timing.contact.push(performance.now()-t);
  assert.equal(hit?.kind,'structure');
  const error=Math.abs(hit.t-(fraction-.00001/maxTick));
  assert(error<limits.contactFraction);max('hullTickError',error);
  // A projectile starts outside, passes the complete body and ends outside.
  const start=[rock.pos[0],rock.pos[1],front-270],end=plus(start,z,1320);
  const shot=boxSweep(rock.boxes,start,end);
  assert(Math.abs(shot-270/1320)<limits.contactFraction);
  assert.equal(boxSweep(rock.boxes,end,end),null);
  const lane=n.lanes[i%3],far=plus(lane.start,lane.normal,maxTick);
  const before=performance.now();
  assert.equal(hullSweep(terrain,n.boxes,lane.start,far,q,q,h),null);
  timing.reject.push(performance.now()-before);
  results.hullImpacts++;results.shotImpacts++;
}

// Test production capture, bounded attitude correction and release. This
// fixture drives translation at the 800 m/s ceiling throughout. Full engine
// takeoff, throttle and settlement are exercised in separate game tests.
function ride(n,i){
  const direction=Math.floor(i/7)%6;
  const raw=n.lanes[direction%3];
  const l=direction<3?raw:directedLane(n,raw.to,raw.from);
  const aim=new Vector3(...l.normal),nose=new Vector3(0,0,-1);
  const q=new Quaternion().setFromUnitVectors(nose,aim);
  const side=new Vector3(0,1,0).cross(aim).normalize().toArray();
  const off=(i%73-36)*4.8;
  const anchor=plus(l.start,side,off);
  const g={network:n,networkOrigins:['orbit',...n.stations.map(s=>s.id)],
    status:'flying',career:{from:l.from,to:l.to,dock:{orbital:true},cleared:true,laneEntries:0},
    tick:0,q:q.toArray(),pos:plus(anchor,l.normal,maxTick/2),events:[]};
  const input={boost:true};
  const t=performance.now();
  lanePass(g,plus(anchor,l.normal,-maxTick/2),aim,input);
  assert.equal(g.lane?.id,l.id);
  assert.equal(g.career.laneEntries,1);
  if(i%6===0){
    const interrupted={...g,events:[]};
    laneSteering(interrupted,aim,{yaw:1});
    assert.equal(interrupted.lane,null);assert.equal(interrupted.events[0].type,'laneExit');
    results.interrupted++;
  }
  const v=new Vector3(),attitude=new Quaternion();
  while(g.lane){
    assert(g.tick++<5000);
    const previous=g.pos;
    v.set(0,0,-1).applyQuaternion(attitude.fromArray(g.q)).normalize();
    laneSteering(g,v,input);
    g.pos=[previous[0]+maxTick*v.x,previous[1]+maxTick*v.y,previous[2]+maxTick*v.z];
    lanePass(g,previous,v,input);
  }
  timing.ride.push(performance.now()-t);
  assert(gap(g.pos,l.end)<maxTick+2);
  assert.deepEqual(g.events.map(e=>e.type),['laneEnter','laneExit']);
  assert.equal(g.events[1].name,'Approach · fly through gate');
  assert.equal(g.career.laneEntries,1);
  results.lanes[l.from+'→'+l.to]=(results.lanes[l.from+'→'+l.to]??0)+1;
  results.steps+=g.tick;
  results.travel++;
  hash.update(JSON.stringify([n.world,n.seed,n.rocks[0].pos,g.pos,g.tick,l.id]));
}

for(let i=0;i<1008;i++){
  const world=worlds[i%7],seed=Math.imul(i,2654435761)>>>0;
  const t=performance.now();
  const n=networkFor(world,seed);
  timing.generate.push(performance.now()-t);
  const start=performance.now();
  inspect(n,i);
  timing.pass.push(performance.now()-start);
  collide(n,i);
  ride(n,i);
}
assert.equal(Object.keys(results.lanes).length,42);
assert(Object.values(results.lanes).every(n=>n===24));
const decision=toPatch('vesper',toPlanet('vesper',[1,12000,0]));
assert.notEqual(domainAt(12000),domainAt(decision[1]));
const report={result:'PASS',scope:'Bun synthetic geometry, flight steering and impacts, no physical device or GPU data',
  seed:'uint32(i * 2654435761), i=0..1007, world index i mod 7',hulls,...results,
  retainedVesper:{original:[1,12000,0],decision},digest:hash.digest('hex')};
const write=async(flag,value)=>{
  const i=process.argv.indexOf(flag);
  if(i>0)await Bun.write(process.argv[i+1],JSON.stringify(value,null,2)+'\n');
};
const costs={runtime:Bun.version,units:'ms',elapsed:performance.now()-begin,
  scope:'In-process wall clock, including GC. Contact uses a cold lazy index and terrain. Reject uses the same index. Pass includes independent oracles. Ride includes the 800 m/s steering fixture.'};
for(const [key,v] of Object.entries(timing)){
  v.sort((a,b)=>a-b);
  costs[key]={n:v.length,median:v[v.length>>1],p95:v[Math.floor(.95*v.length)],max:v.at(-1)};
}
await write('--metrics',report);
await write('--cost',costs);
console.log(report.result,results.layouts,results.travel,results.steps,report.digest);
