// SPDX-License-Identifier: Apache-2.0
// Independent survey anchors, same-law tick integration and contact tests.
// Budgets and domain are declared in docs/COORDINATE-FRAMES.md.
import { strict as assert } from 'node:assert';
import { createGame, step } from '../src/sim.js';
import { newV3 } from '../src/career.js';
import { WORLDS } from '../src/worlds.js';
import { domainAt } from '../src/orbit.js';
import { boxContact } from '../src/hull.js';
import { toPatch, toPlanet, rotateVector, rotateAttitude, tickOmega, frameReport, cellOrigin, projectBox } from '../src/frames.js';

const limits={metres:1e-7,metresPerSecond:1e-9,angularRate:1e-10,attitudeChord:1e-12,contactTick:1e-8};
const peak={};
function bound(name,key,value){
  assert(value<=limits[key],name+' '+value+' exceeds '+limits[key]);
  peak[name]=Math.max(value,peak[name]??0);
}
const distance=(a,b)=>Math.max(...a.map((x,i)=>Math.abs(x-b[i])));
const compare=(name,a,b)=>bound(name,'metres',distance(a,b));
const add=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]);
const mult=(a,k)=>a.map(x=>x*k);
const dot=(a,b)=>a.reduce((d,x,i)=>d+x*b[i],0);
const norm=v=>mult(v,1/Math.hypot(...v));
const axisAngle=(a,t)=>[...mult(a,Math.sin(t/2)),Math.cos(t/2)];
const conjugate=([x,y,z,w])=>[-x,-y,-z,w];
function times([x,y,z,w],[a,b,c,d]){
  return [w*a+x*d+y*c-z*b,w*b+y*d+z*a-x*c,w*c+z*d+x*b-y*a,w*d-x*a-y*b-z*c];
}
const rotate=(q,v)=>times(times(q,[...v,0]),conjugate(q)).slice(0,3);
const chord=(a,b)=>Math.min(Math.hypot(...add(a,b)),Math.hypot(...add(a,b,-1)));

// Rounded values from 50 Taylor terms in 80-digit Decimal arithmetic,
// checked into the test independently of the application's runtime trig.
const meridians={
  cinder:[1,0],iskra:[.8660254037844386,.5],vesper:[.25881904510252074,.9659258262890683],
  aurelia:[-.6427876096865394,.766044443118978],pelagos:[-.9961946980917455,.08715574274765818],
  brimstone:[-.42261826174069944,-.9063077870366499],noctis:[.7071067811865476,-.7071067811865476]
};
const worlds=Object.keys(meridians);
assert.deepEqual(worlds,Object.keys(WORLDS));
const games=new Map();
for(const world of worlds){
  const player={...newV3(49619),world,station:WORLDS[world].hub};
  games.set(world,createGame(player.seed,'career',{player,to:'orbit',density:'peaceful',ascension:true}));
}

let rebases=0,forwardFailures=0;
const cases=1024,cycles=64;
for(let i=1;i<=cases;i++){
  let seed=Math.imul(i,2654435761)>>>0;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*2-1;
  const axis=()=>norm([rnd(),rnd(),rnd()]);
  const world=worlds[i%7], [c,s]=meridians[world];
  const east=[-s,c,0],up=[c,s,0],south=[0,0,-1];
  const vector=([x,y,z])=>add(add(mult(east,x),up,y),south,z);
  const point=v=>add(mult(up,128000),vector(v));
  // The rotation axis bisects local X and the expressed east vector.
  const basis=[...norm(add([1,0,0],east)),0];
  const p=[64000*rnd(),15000*(1+rnd()),64000*rnd()];
  const v=mult(axis(),i%2?3600:800);
  const q=axisAngle(axis(),i%9?Math.PI*rnd():Math.PI);
  const fixed=toPlanet(world,p);
  compare('point',fixed,point(p));
  compare('inverse',toPatch(world,point(p)),p);
  bound('velocity','metresPerSecond',distance(rotateVector(world,v),vector(v)));
  const attitude=rotateAttitude(world,q);
  bound('attitude','attitudeChord',chord(attitude,times(basis,q)));
  const spin=axis(),angle=(Math.PI-1e-6)*rnd();
  const next=times(axisAngle(spin,angle),q);
  const omega=tickOmega(attitude,rotateAttitude(world,next));
  bound('angular','angularRate',distance(omega,vector(mult(spin,120*angle))));
  compare('coast',toPlanet(world,add(p,v,1/120)),add(fixed,vector(v),1/120));
  // Force a change of origin with all points expressed in the same cell.
  const anchor=fixed.slice();
  anchor[0]=cellOrigin(fixed)[0]+2047;
  const far=anchor.slice();far[0]+=2;
  const before=cellOrigin(anchor),after=cellOrigin(far);
  assert.equal(after[0]-before[0],4096);
  rebases++;
  for(const contact of [fixed,add(fixed,v,1/120),point(add(p,axis(),31))]){
    const relative=add(contact,before,-1);
    const shifted=add(relative,add(before,after,-1));
    compare('rebased',add(after,shifted),contact);
  }

  let restored=p,rotation=q,velocity=v;
  for(let k=0;k<cycles;k++){
    restored=toPatch(world,toPlanet(world,restored));
    rotation=rotateAttitude(world,rotateAttitude(world,rotation),true);
    velocity=rotateVector(world,rotateVector(world,velocity));
  }
  compare('repeatedPosition',restored,p);
  bound('repeatedOrientation','attitudeChord',chord(rotation,q));
  bound('repeatedVelocity','metresPerSecond',distance(velocity,v));

  // Instrument a single clear step in the real career simulation. Synthetic
  // start poses are independent cases, not an assertion of continuous flight.
  const g=games.get(world);
  const start=[rnd()*63000,i%2?12000+rnd()*2:16000+rnd()*2,rnd()*63000];
  const braking=i%4<2;
  g.pos=start;g.q=q.slice();g.speed=braking?800:65;g.throttle=0;
  g.orbit.domain=domainAt(start[1]);
  const dx=Math.PI*rnd(),dy=Math.PI*rnd();
  // Integrate the same body commands directly in survey coordinates.
  // Zero throttle has the same lower limit and braking rate in both media.
  const aimed=times(times(times(basis,q),axisAngle([0,1,0],-dx)),axisAngle([1,0,0],dy));
  const speed=braking?800-235/120:65;
  const velocityB=rotate(aimed,[0,0,-speed]);
  const expected=add(point(start),velocityB,1/120);
  step(g,{dx,dy});
  assert.equal(g.status,'flying');
  const eye=add(g.pos,rotate(g.q,[0,9.2,30]));
  const survey=frameReport(g,{position:{toArray:()=>eye},quaternion:{toArray:()=>g.q}});
  compare('camera',survey.camera.pos,point(eye));
  compare('realStep',survey.player.pos,expected);
  bound('realVelocity','metresPerSecond',distance(survey.player.vel,velocityB));
  bound('realAttitude','attitudeChord',chord(survey.player.q,aimed));
  assert.equal(survey.player.id,g.captain.vessel);
  assert.equal(survey.tick,g.tick);
  assert.equal(survey.world,world);
  assert.deepEqual(survey.navigation.slice(0,g.career.gates.length).map(t=>t.id),g.career.gates.map(t=>t.id));

  // A transverse projectile crosses one face of one actual outpost solid.
  // Compare the game's slab contact to its analytic plane in the survey frame.
  const {boxes}=g.orbit.station, box=boxes[i%boxes.length],d=i%3;
  const centre=box.min.map((x,j)=>(x+box.max[j])/2);
  const solid=projectBox(world,box);
  compare('boxCentre',solid.pos,point(centre));
  const a=centre.slice(),b=centre.slice();
  a[d]=box.min[d]-10+8*rnd();b[d]=a[d]+30;
  const hit=boxContact([box],a,b);
  assert.equal(hit.site,solid.site);
  const n=rotate(solid.q, [0,1,2].map(j=>Number(j===d)));
  const numerator=dot(n,add(solid.pos,point(a),-1))-solid.half[d];
  const expectedT=numerator/dot(n,add(point(b),point(a),-1));
  bound('solidHit','contactTick',Math.abs(hit.t-expectedT));
  const miss=a.slice();miss[(d+1)%3]=box.max[(d+1)%3]+1;
  const end=miss.slice();end[d]+=30;
  assert.equal(boxContact([box],toPatch(world,point(miss)),toPatch(world,point(end))),null);

  // Counterexample: the identity and its inverse agree perfectly but
  // ignore the admitted basis and origin in every single forward case.
  if(distance(p,fixed)>limits.metres)forwardFailures++;
}
assert.equal(forwardFailures,cases);
const boundary=[1,12000,0];
const back=toPatch('vesper',toPlanet('vesper',boundary));
compare('threshold',back,boundary);
console.log(JSON.stringify({status:'PASS',cases,worlds,cycles,roundTrips:cycles*cases,
  realCommandSteps:cases,transverseHits:cases,clearMisses:cases,rebases,
  wrongTransformRejected:forwardFailures,limits,peak,
  boundaryExample:{local:boundary,recovered:back,physical:domainAt(boundary[1]),
    ifReclassified:domainAt(back[1])}},null,2));
