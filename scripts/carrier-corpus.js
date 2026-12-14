// SPDX-License-Identifier: Apache-2.0
// Independent controls over Free-Vector code. No Python donor import.
// bun scripts/carrier-corpus.js > evidence/fv-006c/carrier.json
import {strict as assert} from 'node:assert';
import {point,localPoint,velocity,localVelocity,crossing,
  checkComplement,createHangar,transfer,destroyHangar} from '../src/carrier.js';
import {createBattle,battleTick} from '../src/capital.js';
import {HULLS,segmentHit} from '../src/capital-hulls.js';

const gate=HULLS.ark.gate;
const zero=[0,0,0], identity=[0,0,0,1];
const result={format:'free-vector.carrier.v1',reference:'INV-016 / INV-017',
  frames:{forwardInverse:0,analyticDerivatives:0,limits:{positionM:1e-7,velocityMps:1e-9},
    maximum:{positionM:0,velocityMps:0}},
  aperture:{gate,stationaryTrials:0,admitted:0,refused:0,deniedWhileMoving:0},
  complement:{shortHistories:0,seededHistories:0,accepted:0,refused:0,events:{},carrierLosses:0}};
const {frames,aperture,complement}=result;
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const axis=(j,k)=>zero.map((_,i)=>i===j?k:0);
function compare(key,actual,expected){
  assert.equal(actual.length,3);
  const err=Math.max(...actual.map((x,i)=>Math.abs(x-expected[i])));
  assert(err<=frames.limits[key],key+' deviation '+err);
  frames.maximum[key]=Math.max(frames.maximum[key],err);
}

function checkPose(ship,p,v,world,speed){
  compare('positionM',point(ship,p),world);
  compare('velocityMps',velocity(ship,p,v),speed);
  compare('positionM',localPoint(ship,world),p);
  compare('velocityMps',localVelocity(ship,world,speed),v);
}

// Fixed Z rotations using exact integer pairs and their common denominator.
// Resolve world velocity via the skew matrix, independent of Three.js.
for(const [x,y,d] of [[1,0,1],[0,1,1],[3,4,5]]){
  const q=[0,0,Math.sqrt((d-x)/(2*d)),Math.sqrt((d+x)/(2*d))];
  const turn=([a,b,c])=>[(a*x-b*y)/d,(a*y+b*x)/d,c];
  for(const pos of [zero,[7,-9,2]])for(const vel of [zero,[2,3,-1]])
  for(const omega of [zero,[0,0,2],[1/3,-2,1]])for(const v of [zero,[1,-2,3]]){
    const [a,b,c]=omega;
    const spin=[[0,-c,b],[c,0,-a],[-b,a,0]];
    for(let n=0;n<27;n++){
      const p=[n%3-1,Math.floor(n/3)%3-1,Math.floor(n/9)-1];
      const offset=turn(p), drift=spin.map(row=>row.reduce((sum,x,i)=>sum+x*offset[i],0));
      checkPose({pos,q,vel,omega},p,v,add(pos,offset),add(add(vel,turn(v)),drift));
      frames.forwardInverse++;
    }
  }
}
assert.equal(frames.forwardInverse,1944);

// Analytic time paths near the actual Dawn Ark gate. Differentiate the
// planar matrix entries directly. The gate itself is the k=0 trajectory.
for(let a=0;a<3;a++)for(let t=-2;t<=2;t++)for(let k=0;k<3;k++){
  const i=(a+1)%3,j=(a+2)%3,d=1+t*t,c=(1-t*t)/d,s=2*t/d;
  const dc=-4*t/(d*d),ds=2*(1-t*t)/(d*d);
  const q=[...axis(a,t/Math.sqrt(d)),1/Math.sqrt(d)];
  const pos=[64000-t*t,21000+3*t,-57000+t], vel=[-2*t,3,1];
  const p=add(gate.pos,[k*t,k*t*t,2*k*t]),v=[k,2*k*t,2*k];
  const rotated=p.slice(), derivative=v.slice();
  rotated[i]=c*p[i]-s*p[j];
  rotated[j]=s*p[i]+c*p[j];
  derivative[i]=c*v[i]-s*v[j]+dc*p[i]-ds*p[j];
  derivative[j]=s*v[i]+c*v[j]+ds*p[i]+dc*p[j];
  checkPose({q,pos,vel,omega:axis(a,2/d)},p,v,add(pos,rotated),add(vel,derivative));
  frames.analyticDerivatives++;
}
assert.equal(frames.analyticDerivatives,45);

const anchor={pos:zero,vel:[5,0,0],omega:[0,0,2],q:identity};
const offset=[3,0,0], speed=velocity(anchor,offset);
assert.deepEqual(speed,[5,6,0]);
const missing=localVelocity({...anchor,omega:zero},offset,speed);
assert.deepEqual(missing,[0,6,0]);
frames.missingAngularTerm={anchor,offset,speed,incorrectRelativeVelocity:missing};

// Independent y-axis frame and analytic line/disc intersection. Alternate
// trajectories through the mouth, near the lip, backwards and short of it.
assert.deepEqual(gate.normal,[0,0,-1]);
for(let seed=0;seed<1024;seed++){
  const t=(seed%31-15)/5,d=1+t*t,c=(1-t*t)/d,s=2*t/d;
  const ship={id:'test',hull:'ark',hp:1,pos:[seed*41,22000,seed*-39],
    q:[0,t/Math.sqrt(d),0,1/Math.sqrt(d)]};
  const world=(x,y,z)=>add(ship.pos,[c*x+s*z,y,c*z-s*x]);
  const r=HULLS.fighter.radius,clearance=gate.radius-r;
  const x=[0,clearance-0.1,clearance+0.1,0,0,5,15,clearance][seed%8];
  const y=seed%8===7?1:0;
  const z=gate.pos[2],a=seed%8===3?2:-2,b=seed%8===4?-1:1;
  const from=world(x-1,y,z+a),to=world(x+.5,y,z+b);
  const hit=a<0&&b>=0&&x*x+y*y<clearance*clearance;
  assert.equal(crossing(ship,gate,from,to,r),hit);
  if(hit){
    assert.equal(segmentHit(ship,from,to,r),null);
    aperture.admitted++;
  }else aperture.refused++;
  assert(!crossing({...ship,omega:[0,.1,0]},gate,from,to,r));
  assert(!crossing({...ship,vel:[1,0,0]},gate,from,to,r));
  aperture.deniedWhileMoving+=2;
  aperture.stationaryTrials++;
}
assert(aperture.admitted&&aperture.refused);

const groups=['available','airborne','recovery','destroyed'];
const actions=['recover','launch','return','loss'];
const fingerprint=new Bun.CryptoHasher('sha256');
function history(n,seed){
  const name='ark-'+seed, reserve=name+'/reserve';
  const h=createHangar(name,n,[reserve]);
  const serials=Array.from({length:n},(_,i)=>name+'/fighter/'+(i+1));
  const model=new Map(serials.map(s=>[s,0]));
  const seen=new Set();
  function verify(){
    assert(checkComplement(h));
    for(let i=0;i<groups.length;i++){
      const ids=h[groups[i]];
      assert.equal(ids.length,[...model.values()].filter(state=>state===i).length);
      for(const id of ids)assert.equal(model.get(id),i);
    }
    assert.equal(h.initial.length,n);
    assert.equal(h.reinforcements.length,model.size-n);
    assert.equal(h.reinforcements[0],model.has(reserve)?reserve:undefined);
  }
  verify();
  function issue(id,action,key,revision=seen.size,blocked=false){
    const prev=model.get(id);
    const permit=action==='reinforce'&&id===reserve&&!model.has(id);
    const target=permit?0:actions.indexOf(action);
    const accept=!seen.has(key)&&revision===seen.size&&(action==='loss'||!blocked)&&
      (permit||prev<3&&(target===3||target===(prev+1)%3));
    const prior=h.revision;
    assert.equal(transfer(h,id,action,key,revision,blocked),accept);
    if(accept){
      seen.add(key);
      model.set(id,target);
      assert.deepEqual(h.events[key],{id,action,revision:seen.size});
      complement.events[action]=(complement.events[action]??0)+1;
      complement.accepted++;
    }else{
      assert.equal(h.revision,prior);
      complement.refused++;
    }
    assert.equal(h.revision,seen.size);
    verify();
  }
  const end=()=>{
    for(const [serial,state] of model)if(state===0||state===2)model.set(serial,3);
    assert(destroyHangar(h));
    verify();
    assert(!destroyHangar(h));
    assert(!transfer(h,serials[0],'return','denied',h.revision));
    assert(!transfer(h,reserve,'reinforce','no-bay',h.revision));
    complement.carrierLosses++;
  };
  return {h,serials,reserve,issue,end};
}

// All two-fighter strings over four destinations up to and including length 4.
for(let length=0;length<=4;length++)for(let word=0;word<8**length;word++){
  const {serials,issue}=history(2,word);
  for(let step=0;step<length;step++){
    const code=Math.floor(word/8**step)%8;
    issue(serials[code>>2],actions[code%4],'evt-'+step);
  }
  complement.shortHistories++;
}
assert.equal(complement.shortHistories,4681);

for(let seed=1;seed<=1024;seed++){
  let state=seed;
  const pick=n=>Math.floor(((state=(Math.imul(1664525,state)+1013904223)>>>0)/2**32)*n);
  const {h,serials,reserve,issue,end}=history(2+pick(7),seed);
  const lead=serials[pick(serials.length)];
  issue(lead,'launch','blocked',0,true);
  issue(lead,'launch','depart');
  issue(lead,'launch','again');
  issue(lead,'return','approach');
  issue(lead,'recover','dock');
  issue(lead,'recover','duplicate');
  issue(lead,'launch','depart'); // same state, old event ID, current revision
  issue(lead,'launch','stale',0);
  issue(lead,'loss','lost');
  issue(lead,'launch','resurrect');
  issue(lead,'reinforce','aliased');
  issue('unknown','reinforce','no-authority');
  issue(reserve,'reinforce','admit');
  issue(reserve,'reinforce','again');
  for(let step=0;step<48;step++)
    issue([...serials,reserve][pick(serials.length+1)],actions[pick(4)],'evt-'+step);
  if(seed%2===0)end();
  fingerprint.update(JSON.stringify(h));
  complement.seededHistories++;
}
complement.endStateDigest=fingerprint.digest('hex');
// Real 120 Hz navigation. Only the labelled fault cases inject damage.
// At every tick, compare the serial partition with entities and queue.
result.sorties=[];
for(const fault of ['none','destroyed while airborne','disabled bay','destroyed in recovery','fighter loss','early diversion']){
  const b=createBattle({scenario:'recovery',difficulty:'peaceful'});
  const ark=b.carrier,h=ark.hangar, lead=h.initial[0];
  const log={fault,events:[],ticks:0};
  const early=fault==='early diversion';
  if(early)ark.systems.launch.hp=0;
  const commands=early?new Map([[0,'wing:follow'],[1,'dock']]):
    new Map([[0,'wing:follow'],[750,'wing:return'],[2450,'dock']]);
  assert.equal(b.home,ark);
  assert(b.player.pos[2]>b.gate[2]);
  while(b.status==='flying'&&b.tick<6000){
    const i=b.tick;
    if(i===640){
      if(fault==='destroyed while airborne')ark.hp=0;
      if(fault==='disabled bay')ark.systems.launch.hp=0;
      if(fault==='fighter loss')b.ships.find(s=>s.id===lead).hp=0;
    }
    if(fault==='destroyed in recovery'&&ark.queue.length)ark.hp=0;
    const command=commands.get(i);
    if(early)battleTick(b,command?{fleet:[command]}:{});
    else battleTick(b,{fleet:command?[command]:[],throttle:i>=550&&i<2400?-1:0});
    if(!early&&b.tick===180){ // Pilot still occupies the outward launch corridor.
      assert.equal(h.revision,0);
      assert(b.player.pos[2]>b.gate[2]-300);
    }
    assert(checkComplement(h));
    assert.deepEqual(b.ships.filter(s=>s.parent===ark.id&&s.hp>0&&!s.retired).map(s=>s.id).sort(),
      [...h.airborne].sort());
    assert.deepEqual(ark.queue.map(s=>s.id).sort(),[...h.recovery].sort());
    for(const e of b.events){
      if(!['launch','return','recover','divert','dock'].includes(e.type))continue;
      log.events.push({tick:b.tick,...e});
      if(e.type==='launch'){
        assert.equal(e.source,ark.id);
        assert(e.pos[2]>ark.pos[2]+gate.pos[2]&&e.vel[2]<0);
      }
      if(e.type==='return'){
        assert.equal(e.carrier,ark.id);
        assert(e.pos[2]>=ark.pos[2]+gate.pos[2]);
        assert(h.recovery.includes(e.id));
      }
      if(e.type==='recover'){
        const arrival=log.events.find(a=>a.type==='return'&&a.id===e.fighter);
        assert.equal(b.tick-arrival.tick,240);
        assert(h.available.includes(e.fighter));
      }
      if(e.type==='dock'){
        assert.equal(e.dock,b.home.id);
        assert(b.player.previous[2]<b.gate[2]&&b.player.pos[2]>=b.gate[2]);
      }
    }
  }
  assert.equal(b.status,'won');
  assert.equal(b.home,fault==='none'||fault==='fighter loss'?ark:b.berth);
  if(early){
    assert.equal(b.launches,0);
    assert.equal(h.revision,0);
    assert.equal(log.events[0].type,'divert');
    assert.equal(log.events[0].tick,1);
  }
  if(fault==='none'){
    assert.equal(b.launches,1);
    assert.equal(b.recoveries,1);
    assert.deepEqual([...h.available].sort(),h.initial);
  }
  if(fault==='destroyed while airborne'||fault==='disabled bay'){
    assert.deepEqual(h.airborne,[lead]);
    assert.equal(b.ships.find(s=>s.id===lead).assignment,'regroup');
  }
  if(fault==='destroyed in recovery')assert.deepEqual([...h.destroyed].sort(),h.initial);
  if(fault==='fighter loss')assert.deepEqual(h.destroyed,[lead]);
  log.ticks=b.tick;
  log.final=Object.fromEntries(groups.map(k=>[k,h[k]]));
  result.sorties.push(log);
}
console.log(JSON.stringify(result,null,2));
