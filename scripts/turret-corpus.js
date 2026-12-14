// SPDX-License-Identifier: Apache-2.0
// Arithmetic and geometry controls for Free-Vector, independent of the donors.
// bun scripts/turret-corpus.js > evidence/fv-006c/turret.json
import {strict as assert} from 'node:assert';
import {arm,combatTick,impact,shieldSector,SECTORS} from '../src/capital-combat.js';
import {rotateAttitude,rotateVector} from '../src/frames.js';

const trials=1024;
const result={format:'free-vector.turret.v1',trials,
  damage:{sectors:Object.fromEntries(SECTORS.map(key=>[key,0])),surveyRotations:0,driftedImpacts:0,
    exactTies:0,overflow:0,deflected:0,disabled:0,duplicatesRefused:0},
  tracking:{admitted:0,wallRefusals:0,destroyedRefusals:0,maximumSlew:0,
    maximumPositionError:0,maximumPointingError:0,impactTicks:[Infinity,0],peakShots:0,
    sharedScans:0,shipVisits:0,sightChecks:0}};
const {damage,tracking}=result;
const id=[0,0,0,1], zero=[0,0,0];
const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]);
const length=v=>Math.hypot(...v);
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const unit=v=>v.map(x=>x/length(v));
const worlds=['cinder','iskra','vesper','aurelia','pelagos','brimstone','noctis'];
// Independent Rodrigues formula. Compare to production quaternion transforms.
function axisAngle(axis,angle){
  const cosine=Math.cos(angle),sine=Math.sin(angle), [i,j,k]=axis;
  const q=[...axis.map(x=>x*Math.sin(angle/2)), Math.cos(angle/2)];
  function rotate([x,y,z]){
    const cross=[j*z-k*y,k*x-i*z,i*y-j*x];
    const n=(1-cosine)*dot([x,y,z],axis);
    return add(add(axis.map(c=>c*n),[x,y,z],cosine),cross,sine);
  }
  return {rotate,q};
}
function ship(hull,pos,q,side){
  return arm({hull,id:side,side,pos,q,vel:zero});
}
function battle(player,target){
  return {tick:0,difficulty:'standard',ships:[player,target],player,
    target:target.id,shots:[],effects:[],events:[]};
}

for(let index=1;index<=trials;index++){
  let seed=Math.imul(2654435761,index)>>>0;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const signed=()=>2*rnd()-1;
  const axis=unit([signed(),signed(),signed()]);
  const {q,rotate}=axisAngle(axis,signed()*Math.PI);
  const origin=[45000*signed(),20000+3000*signed(),45000*signed()];
  // Explicitly construct each dominant axis. Outside exact ties, secondary
  // components have magnitude <= 0.8 and cannot decide a near-boundary case.
  const [dimension,sign]=[[2,-1],[2,1],[0,-1],[0,1],[1,1],[1,-1]][index%6];
  const reference=[signed()*.8,signed()*.8,signed()*.8];
  reference[dimension]=sign;
  if(index%5===0&&dimension!==1){
    reference[1]=signed()<0?-1:1;
    if(dimension===2)reference[0]=1;
    damage.exactTies++;
  }
  const incoming=rotate(reference);
  const sector=index%6;
  assert.equal(shieldSector(q,incoming),sector);
  damage.sectors[SECTORS[sector]]++;
  for(const world of worlds){
    assert.equal(shieldSector(rotateAttitude(world,q),rotateVector(world,incoming)),sector);
    damage.surveyRotations++;
  }
  const victim=ship('shrike',origin,q,'hostile');
  const pilot=ship('fighter',zero,id,'union');
  const game=battle(pilot,victim);
  const amount=1+Math.floor(rnd()*180);
  // Both velocities include one common drift, large enough that a
  // classification that forgets the victim's motion will fail.
  victim.vel=axis.map(x=>x*800);
  const shot={id:index,owner:pilot.id,vel:add(victim.vel,incoming,-550),weapon:'Pulse',damage:amount};
  damage.driftedImpacts++;
  if(index%4===0){victim.deflectUntil=240;damage.deflected++;}
  const admitted=index%4===0?amount/4:amount;
  const overflow=Math.max(0,admitted-65);
  const screens=[65,65,65,65,65,65];
  screens[sector]=Math.max(0,65-admitted);
  const engine=add(origin,rotate(victim.systems.engine.pos));
  assert(impact(game,victim,shot,'engine',engine));
  assert(!impact(game,victim,shot,'engine',engine));
  damage.duplicatesRefused++;
  assert.deepEqual(victim.shields,screens);
  assert.equal(victim.hp,390-overflow);
  assert.equal(victim.systems.engine.hp,Math.max(0,47-overflow*1.5));
  if(overflow>0)damage.overflow++;
  if(!victim.systems.engine.hp)damage.disabled++;
  assert.equal(game.events.filter(e=>e.type==='disabled').length,Number(!victim.systems.engine.hp));

  // A real isolated dorsal mount tracks an elevated stationary fighter.
  // Compare every axis of its fired trajectory against the independent pose.
  const vessel=ship('shrike',origin,q,'union');
  vessel.systems.turret1.hp=0;
  const mount=vessel.turrets[0], socket=add(origin,rotate(mount.pos));
  const aim=unit(rotate([signed(),.25+.9*rnd(),-1]));
  const range=300+500*rnd(), dest=add(socket,aim,range);
  const enemy=ship('fighter',dest,id,'hostile');
  enemy.holdFire=true;
  const b=battle(vessel,enemy);
  let fired=0;
  for(let n=1;n<=160;n++){
    b.tick=n;
    const prev=mount.dir;
    combatTick(b);
    const turn=Math.acos(Math.min(1,dot(prev,mount.dir)));
    assert(turn<=1.8/120+1e-11);
    tracking.maximumSlew=Math.max(tracking.maximumSlew,turn);
    if(b.shots.length&&!fired){
      const bolt=b.shots[0];
      assert.equal(bolt.mount,'turret0');
      const positionError=length(add(bolt.pos,socket,-1));
      const pointingError=length(add(unit(bolt.vel),aim,-1));
      assert(positionError<1e-8&&pointingError<1e-11);
      tracking.maximumPositionError=Math.max(tracking.maximumPositionError,positionError);
      tracking.maximumPointingError=Math.max(tracking.maximumPointingError,pointingError);
      fired=n;
    }
    if(enemy.shields[0]<20)break;
  }
  assert(fired>0);
  assert.equal(enemy.shields[0],7);
  assert.equal(b.combatStats.fired,1);
  assert.equal(b.combatStats.scans,Math.ceil(b.tick/36));
  assert.equal(b.combatStats.visits,2*b.combatStats.scans);
  tracking.admitted++;
  tracking.impactTicks[0]=Math.min(tracking.impactTicks[0],b.tick);
  tracking.impactTicks[1]=Math.max(tracking.impactTicks[1],b.tick);
  tracking.peakShots=Math.max(tracking.peakShots,b.combatStats.peak);
  tracking.sharedScans+=b.combatStats.scans;
  tracking.shipVisits+=b.combatStats.visits;
  // Restore the same bearing and raise a wall exactly halfway. With a fresh
  // charge and the same target, neither refusal may consume an energy unit.
  const middle=add(socket,aim,range/2);
  b.boxes=[{min:middle.map(x=>x-5),max:middle.map(x=>x+5)}];
  b.tick=mount.ready;
  vessel.energy=vessel.maxEnergy;
  combatTick(b);
  assert.equal(b.combatStats.obstructed,1);
  assert.equal(vessel.energy,vessel.maxEnergy);
  tracking.wallRefusals++;
  b.boxes=[]; b.tick+=36;
  vessel.systems.turret0.hp=0;
  combatTick(b);
  assert.equal(b.combatStats.fired,1);
  assert.equal(vessel.energy,vessel.maxEnergy);
  tracking.destroyedRefusals++;
  tracking.sightChecks+=b.combatStats.sightChecks;
}
// A binary64 observation beyond the exact-tie and separated test domains.
// Keep it visible. The survey representation must never decide combat.
const world='vesper', vector=[1,0,-1+1e-12];
result.counterexample={world,vector,patch:SECTORS[shieldSector(id,vector)],
  survey:SECTORS[shieldSector(rotateAttitude(world,id),rotateVector(world,vector))]};
console.log(JSON.stringify(result,null,2));
