// SPDX-License-Identifier: Apache-2.0
// bun scripts/ascension-flight.js [--metrics out.json]
// Synthetic pose fixtures cover the boundary, input, impact and timing
// checks. The full port-to-port runs and endurance pilot use controls only.
import {strict as assert} from 'node:assert';
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {frameReport} from '../src/frames.js';
import {newV3,transact} from '../src/career.js';
import {createGame,createClock,step,HZ} from '../src/sim.js';
import {FLEET} from '../src/fleet.js';
import {STATIONS,WORLDS} from '../src/worlds.js';
import {stationFor,orbitalSites,domainAt} from '../src/orbit.js';
import {command,fixture,rigs,schedules} from './input-equivalence.js';

const seed=49619;
const motionToleranceM=1e-7;
const attitudeTolerance=1e-12;
const rateTolerance=1e-9;
const north=[0,0,0,1];
const hash=x=>new Bun.CryptoHasher('sha256').update(JSON.stringify(x)).digest('hex');
const gap=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const position=(a,v,t)=>a.map((x,i)=>x+t*v[i]);
const climb={throttle:1,boost:true};
const worlds=Object.values(WORLDS);
const hulls=Object.keys(FLEET);
const here=WORLDS.cinder;

// Independent of Three's vector projection. -Z is the nose in ship space.
function axis([x,y,z,w]){
  return [-2*(x*z+y*w),2*(x*w-y*z),2*(x*x+y*y)-1];
}
function close(a,b,bound){
  assert(gap(a,b)<=bound,JSON.stringify({a,b,bound}));
}
function commit(p,action){
  const r=transact(p,action);
  assert(r.ok,JSON.stringify([p.hull,p.station,action,r.text]));
  return r.player;
}
function pilot(w,hull='kestrel'){
  // Synthetic owned hull. All purchases, transfers and settlements below
  // still traverse the same rules as a real station.
  let p={...newV3(seed),hull,hp:FLEET[hull].hp-1};
  p=commit(p,{type:'equip',id:'screen'});
  p=commit(p,{type:'buy',good:'machinery',qty:1});
  if(w!==here)p=commit(p,{type:'transfer',id:w.id});
  return p;
}
function launch(player,to='orbit',handling='fv004'){
  const game=createGame(seed,'career',{player,ascension:true,to,density:'peaceful',atmosphere:{handling}});
  assert(game.orbit&&game.career&&game.worldId===player.world);
  return game;
}

// Independent crossing oracle for a finite tilted disk. The launch point
// and first target give the direction, not the gate selected by the game.
function finalChord(a,b,origin,target,radius){
  const side=p=>p.reduce((s,x,i)=>s+(x-target[i])*(target[i]-origin[i]),0);
  const u=side(a),v=side(b);
  assert(u<0&&v>=0,JSON.stringify({a,b,origin,target,u,v}));
  const miss=gap(a.map((x,i)=>x+(b[i]-x)*u/(u-v)),target);
  assert(miss<=radius);
  return Math.ceil(miss*1e6);
}
function directFlight(p,handling,port){
  const w=WORLDS[p.world],station=stationFor(p.world),up=!p.berth,hub=STATIONS[w.hub];
  const local=STATIONS[port].pos;
  const origin=up?local:station.pos,target=up?station.pos:local;
  const before=structuredClone(p);
  const g=launch(p,up?'orbit':port,handling);
  close(g.pos,origin,motionToleranceM);
  assert.equal(g.fit.id,p.hull);
  assert.equal(g.combat.hull,p.hp);
  assert.equal(g.shield,125);
  assert.deepEqual(g.combat.ammo,p.ammo);
  const phases=[],signals=[];
  let previous,peak=0,distance=0;
  while(g.status==='flying'&&g.tick<150*HZ){
    previous=g.pos;
    step(g,climb);
    const d=gap(previous,g.pos);
    assert(g.speed<=800+rateTolerance&&Math.abs(d-g.speed/HZ)<=motionToleranceM);
    assert(Math.abs(Math.hypot(...g.q)-1)<=attitudeTolerance);
    distance+=d;
    peak=Math.max(peak,g.speed);
    for(const e of g.events){
      if(e.type==='domain')phases.push([e.from,e.to,g.tick]);
      if(e.type==='discover'&&e.id)signals.push(e.id);
      assert(e.type!=='impact'&&e.type!=='incoming',JSON.stringify([w.id,p.hull,up,g.tick,e]));
    }
  }
  const detail=JSON.stringify([w.id,p.hull,up,g.tick,g.pos,g.status,g.reason,phases]);
  assert(g.status==='won'&&g.career.action?.ticks===g.tick,detail);
  assert(!g.living.wave,detail);
  assert.deepEqual(g.captain,before);
  assert(Math.abs(distance-gap(origin,target))<=800/HZ+motionToleranceM,detail);
  const trace=phases.filter(([a,b])=>[a,b].includes('near')).map(([a,b])=>[a,b]);
  assert.deepEqual(trace,up?[['upper','near'],['near','orbit']]:[['orbit','near'],['near','upper']],detail);
  const missMicrometres=finalChord(previous,g.pos,up?hub.pos:origin,target,up?240:180);
  const end=commit(p,g.career.action);
  assert.equal(end.station,up?w.hub:port);
  if(up){
    assert.deepEqual(end.berth,{domain:'orbit',id:station.id});
    if(port===w.hub)assert(signals.some(id=>orbitalSites(w.id).some(s=>s.id===id)),detail);
  }else assert(!end.berth);
  const visits=end.discoveries.slice(before.discoveries.length);
  assert.deepEqual(visits,signals);
  assert.equal(new Set(end.discoveries).size,end.discoveries.length);
  for(const field of ['vessel','hull','world','cargo','equipment','ammo','hp','locker','hangar'])
    assert.deepEqual(end[field],before[field]);
  assert.equal(end.rev,p.rev+1);
  assert.equal(end.day,p.day+1);
  return {end,record:{ticks:g.tick,missMicrometres,peakRounded:Math.round(peak),phases,signals}};
}

function directRuns(){
  const results=[];
  for(const w of worlds){
    for(const [i,hull] of hulls.entries()){
      for(const [j,port] of w.ports.entries()){
        const handling=(i+j)%2?'classic-v1':'fv004';
        const p=pilot(w,hull);
        p.station=port; // Synthetic departure fixture.
        const outward=directFlight(p,handling,port);
        const descent=directFlight(outward.end,handling==='fv004'?'classic-v1':'fv004',port);
        results.push({world:w.id,hull,port,ascentProfile:handling,ascent:outward.record,descent:descent.record});
      }
    }
  }
  return results;
}

function source(i){
  let x=i;
  return ()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
}

function controlled(w,index,y,handling='classic-v1'){
  const g=launch(pilot(w),'orbit',handling);
  // Fixture assignment ends here, before any test input is applied.
  g.tick=12*(index%211);
  g.pos=[-32500+index*5,y,29500];
  g.orbit.domain=domainAt(y);
  g.q=north.slice();
  g.shield=71;
  g.speed=800;
  g.fuel=74;
  g.throttle=1;
  return g;
}

// Every case crosses the same boundary in both directions, then aborts the
// descent via a second 180 degree input. These reversals stress the largest
// permitted per-tick mouse command and are not a human input measurement.
function crossing(w,i,y,summary){
  const draw=source(i+seed);
  const g=controlled(w,i,y,i%2?'fv004':'classic-v1');
  const pitch=i%5?Math.asin(.001+.999*draw()):Math.PI/2;
  const roll=i%3?draw()*Math.PI*2:Math.PI;
  const sx=Math.sin(pitch/2),cx=Math.cos(pitch/2),sz=Math.sin(roll/2),cz=Math.cos(roll/2);
  const q=[sx*cz,-sx*sz,cx*sz,cx*cz];
  const reversed=[-q[2],q[3],q[0],-q[1]];
  const vy=Math.sin(pitch),shotVelocity=[0,1390*vy,-1390*Math.cos(pitch)];
  g.q=q.slice();
  g.speed=i%4===0?800:65+735*draw();
  g.pos[1]=y-1.5*g.speed*vy/HZ;
  g.pos[2]+=12000*(draw()-.5);
  const lower=y===12000?'upper':'near',upper=y===12000?'near':'orbit';
  g.orbit.domain=lower;
  const checkpoint=JSON.stringify(g.captain),leg=g.career,materials=g.boxes,loadout=g.fit;
  const snapshot=structuredClone([leg.known,leg.events,leg.to,leg.pending,leg.dock,leg.mission]);
  const ammunition=g.combat.ammo.slice(),start=g.tick;
  let shot,shotId;
  const trace=[];
  for(let j=0;j<4;j++){
    const a=g.pos,prevSpeed=g.speed,fuel=g.fuel;
    const from=g.orbit.domain;
    step(g,{...climb,secondary:j===0,dx:j===2?Math.PI:j===3?-Math.PI:0});
    const direction=j===2?-1:1;
    const motion=[0,direction*vy,-direction*Math.cos(pitch)];
    const expected=j===0||j===2?lower:upper;
    const detail=JSON.stringify([i,j,y,g.pos,from,g.orbit.domain,g.reason]);
    assert.equal(g.status,'flying',detail);
    assert.equal(g.orbit.domain,expected,detail);
    const events=g.events.filter(e=>e.type==='domain');
    assert.deepEqual(events.map(e=>[e.from,e.to]),j?[[from,expected]]:[],detail);
    assert.equal(g.tick,start+j+1);
    assert(Math.abs(g.speed-prevSpeed)<=440/HZ+rateTolerance);
    assert(Math.abs(g.fuel-(fuel-20/HZ))<=rateTolerance);
    close(g.pos,position(a,motion,g.speed/HZ),motionToleranceM);
    close(axis(g.q),motion,attitudeTolerance);
    const expectedQ=j===2?reversed:q;
    assert(Math.min(gap(g.q,expectedQ),gap(g.q,expectedQ.map(v=>-v)))<=attitudeTolerance);
    assert.strictEqual(g.career,leg);
    assert.strictEqual(g.fit,loadout);
    assert.strictEqual(g.boxes,materials);
    assert.equal(g.combat.hull,g.captain.hp);
    assert.equal(g.shield,71);
    assert.equal(g.shots.length,1);
    if(j===0){
      shot=g.shots[0];shotId=shot.id;
      assert(shotId!==undefined&&shot.weapon===4);
      ammunition[4]--;
    }
    assert.strictEqual(g.shots[0],shot);
    assert.equal(shot.id,shotId);
    assert.equal(shot.life,225-j-1);
    assert.equal(g.cooldown,54-j);
    assert.deepEqual(g.combat.ammo,ammunition);
    close(shot.vel,shotVelocity,rateTolerance);
    close(shot.pos,position(trace[0]?.[0]??g.pos,shotVelocity,(j+1)/HZ),motionToleranceM);
    assert(!leg.action);
    trace.push([g.pos,g.q,g.speed,g.fuel,shot.id,shot.pos,g.orbit.domain]);
  }
  assert.equal(JSON.stringify(g.captain),checkpoint);
  assert.deepEqual([leg.known,leg.events,leg.to,leg.pending,leg.dock,leg.mission],snapshot);
  summary.push(hash(trace));
}

function boundaries(){
  const hashes=[];
  for(const [index,w] of worlds.entries())for(let j=0;j<152;j++)
    crossing(w,index*152+j,j%4<2?12000:16000,hashes);
  return {cases:hashes.length,perWorld:152,perHeight:hashes.length/2,
    crossings:hashes.length*3,unchangedCaptainChecks:hashes.length,traceSha256:hash(hashes)};
}

// Quantised, bounded mouse samples on even ticks. No pose corrections.
function steer(g,target){
  const v=new Vector3(...target).sub(new Vector3(...g.pos)).applyQuaternion(new Quaternion(...g.q).invert());
  const mouse=rad=>g.tick%2?0:.002*Math.max(-14,Math.min(14,Math.round(rad/.002)));
  const aligned=-v.z>.95*v.length();
  return {dx:mouse(Math.atan2(v.x,-v.z)),dy:mouse(Math.atan2(v.y,Math.hypot(v.x,v.z))),
    throttle:aligned&&v.length()>700?1:-1,boost:aligned&&v.length()>2400};
}

// Follow the hub's ascent bearing, peel off on the limb, fly all three
// targets, pass back through a known probe, then turn up for the outpost.
function survey(w){
  const p=pilot(w),g=launch(p);
  const [probe,wreck,kit]=orbitalSites(w.id),[x,y,z]=stationFor(w.id).pos;
  const scanned=[],path=[probe.pos,wreck.pos,[x-2300,20600,z+1800],
    [x+1800,20600,z+1800],kit.pos,[x+2700,17200,z+1800],probe.pos,[x,y,z]];
  const snapshot=JSON.stringify(p);
  let i=0,pending=0;
  while(g.status==='flying'&&g.tick<300*HZ){
    step(g,steer(g,path[i]));
    if(gap(g.pos,path[i])<120&&i<path.length-1)i++;
    for(const e of g.events)if(e.type==='discover'&&e.id)scanned.push(e.id);
    if(scanned.length===3){
      pending ||= g.career.pending;
      assert.equal(g.career.pending,pending);
    }
  }
  const details=JSON.stringify([w.id,g.status,g.reason,g.tick,i,g.pos,scanned]);
  assert(g.status==='won'&&i===path.length-1,details);
  assert.deepEqual(scanned,[probe.id,wreck.id,kit.id],details);
  assert.equal(JSON.stringify(g.captain),snapshot);
  const end=commit(p,g.career.action);
  assert.deepEqual(end.discoveries,scanned);
  assert(end.recovered.includes(kit.gear));
  assert.equal(end.credits-p.credits,1100+320);
  return {world:w.id,ticks:g.tick,scanned,gear:kit.gear,paid:end.credits-p.credits};
}

function controlTrace(handling,height,run){
  const g=controlled(here,13,height-220,handling);
  g.orbit.domain=height===12000?'upper':'near';
  g.q=[Math.SQRT1_2,0,0,Math.SQRT1_2];
  g.tick=0;
  const trace=[],history=[];
  let crossingTick;
  run(g,cmd=>{
    const c=command(g.tick);
    assert.deepEqual(Object.keys(c).sort(),Object.keys(cmd).sort());
    // -0 and 0 are intentionally equivalent inputs.
    for(const k in c)assert(cmd[k]===c[k]);
    history.push(Object.keys(c).map(k=>cmd[k]));
    step(g,cmd);
    if(g.events.some(e=>e.type==='domain'))crossingTick=g.tick;
    trace.push(hash([g.pos,g.q,g.speed,g.axes,g.throttle,g.shield,g.fuel,g.combat.ammo,g.events,g.shots,g.orbit]));
  });
  assert.equal(g.tick,192);
  assert(crossingTick>0&&crossingTick<192);
  assert.equal(g.status,'flying');
  const {terrain,...state}=g;
  return {commands:hash(history),trace:hash(trace),final:hash(state),crossingTick};
}
function inputRuns(){
  const results=[];
  for(const handling of ['fv004','classic-v1'])for(const height of [12000,16000]){
    const expected=controlTrace(handling,height,(_,tick)=>{
      for(let i=0;i<192;i++)tick(command(i));
    });
    let matches=0;
    for(const name of rigs)for(const spans of Object.values(schedules)){
      const result=fixture(name,(input,sample)=>controlTrace(handling,height,(g,tick)=>{
        const clock=createClock();
        for(let elapsed=0,i=0;elapsed<192;i++){
          if(elapsed%8===0)sample(elapsed);
          input.poll();
          const span=spans[i%spans.length];
          clock.advance(span/HZ,()=>tick(input.read(g.throttle)));
          elapsed+=span;
        }
      }));
      assert.deepEqual(result,expected,JSON.stringify([handling,height,name,spans]));
      matches++;
    }
    results.push({handling,height,matches,...expected});
  }
  return {rigs,schedules,results};
}

// Thin plates straddle the transition path. An incoming ship traverses
// the threshold before touching the solid. A transit shot from the same
// side would jump both the threshold and plate with endpoint checks.
function plate(y,sign,blocked,inverted){
  const g=launch(pilot(here,'wraith'));
  g.pos=[30000,y-3.4*sign,31000];
  const s=Math.SQRT1_2;
  g.q=inverted?[0,-sign*s,s,0]:[sign*s,0,0,s];
  g.speed=800;
  const lower=y===12000?'upper':'near',upper=y===12000?'near':'orbit';
  g.orbit.domain=sign>0?lower:upper;
  const face=y+12.8*sign;
  const panel={site:'test:panel',min:[29900,Math.min(face,face+sign*.001),30900],
    max:[30100,Math.max(face,face+sign*.001),31100]};
  if(blocked)g.boxes=Object.freeze([...g.boxes,panel]);
  const target={id:'test:far',kind:'drone',hp:9,pos:[30000,y+20*sign,31000],radius:1};
  g.combat.objects.push(target);
  g.shots.push({id:'test:crossing',weapon:9,pos:[...g.pos],vel:[0,3600*sign,0],life:40,power:1});
  step(g,climb);
  assert.equal(g.status,'flying');
  assert.equal(g.shots.length,0);
  assert.equal(target.hp,blocked?9:5);
  assert.equal(g.orbit.domain,sign>0?upper:lower);
  assert.equal(g.events.filter(e=>e.type==='domain').length,1);
  const hit=g.events.find(e=>e.type===(blocked?'miss':'hit'));
  close(hit.pos,[30000,blocked?face:y+19*sign,31000],motionToleranceM);
  const actual=g.speed;
  if(y===16000&&sign<0)assert.equal(actual,800);
  if(y===16000&&sign>0)assert(actual>799.999&&actual<=800);
  step(g,climb);
  assert.equal(target.hp,blocked?9:5);
  if(blocked){
    // Wraith body extends 8.15 m noseward with 10 mm envelope margin.
    const clearance=(face-g.pos[1])*sign;
    assert(clearance>=8.16&&clearance<8.161);
    assert.equal(g.reason,'Structure impact');
    assert.equal(g.status,'lost');
    const tick=g.tick;
    step(g,{fire:true});
    assert.equal(g.tick,tick);
    assert(!g.career.action);
  }else assert.equal(g.status,'flying');
  return {y,sign,blocked,inverted,speed:actual,damage:9-target.hp,flight:g.status};
}
function panels(){
  const out=[];
  for(const y of [12000,16000])for(const sign of [1,-1])
    for(const blocked of [true,false])for(const inverted of [true,false])out.push(plate(y,sign,blocked,inverted));
  return out;
}

function measurements(g){
  Bun.gc(true);
  const {rss,heapUsed}=process.memoryUsage();
  return {tick:g.tick,rss,heapUsed,terrain:g.terrain.stats()};
}

// Continuous exercise on one aircraft. Fly past the probe, repeatedly
// descend and climb, then circle in orbit. No repositioning or reinjection.
function endurance(metrics){
  const g=launch(pilot(here)),start=JSON.stringify(g.captain);
  const [x,,z]=g.orbit.station.pos;
  const a=[x+3300,17400,z+1800],b=[x+3300,10400,z+1800];
  const probe=orbitalSites('cinder')[0];
  const path=[probe.pos,a];
  for(let i=0;i<16;i++)path.push(b,a);
  const stats={pathTicks:0,orbitTicks:1800*HZ,reversals:32,signals:[],peakShots:0,cellChanges:0};
  let i=0,origin='',lastId=0,clock=0;
  const counts={};
  const reference={terrain:g.terrain,boxes:g.boxes,leg:g.career,orbit:g.orbit};
  function observe(){
    assert(g.status==='flying'&&!g.career.action,JSON.stringify([g.tick,g.status,g.reason,g.pos]));
    assert(g.shots.length<=48&&g.combat.incoming.length===0);
    stats.peakShots=Math.max(stats.peakShots,g.shots.length);
    if(g.shots.length)assert(new Set(g.shots.map(s=>s.id)).size===g.shots.length);
    for(const e of g.events){
      if(e.type==='domain'){
        const k=e.from+'/'+e.to;
        counts[k]=(counts[k]??0)+1;
      }
      if(e.type==='discover'&&e.id)stats.signals.push(e.id);
      if(e.type==='fire'){
        assert.equal(g.orbit.shotSerial,lastId+1);
        lastId++;
      }
    }
    if(g.tick%60===0){
      const f=frameReport(g);
      assert.equal(f.player.id,g.captain.vessel);
      assert.deepEqual(f.projectiles.map(x=>x.id),g.shots.map(x=>x.id));
      if(origin&&origin!==f.origin.join(','))stats.cellChanges++;
      origin=f.origin.join(',');
      assert(g.terrain.stats().cacheChunks<=g.terrain.stats().capacity);
      for(const [k,v] of Object.entries(reference))assert.strictEqual(v,k==='leg'?g.career:g[k]);
    }
  }
  const transitStart=performance.now();
  while(i<path.length&&g.tick<900*HZ){
    step(g,{...steer(g,path[i]),fire:true});
    if(gap(g.pos,path[i])<100)i++;
    observe();
  }
  metrics.transitMs=performance.now()-transitStart;
  stats.pathTicks=g.tick;
  assert.equal(i,path.length);
  assert.equal(counts['near/orbit'],17);
  assert.equal(counts['orbit/near'],16);
  assert.equal(counts['upper/near'],17);
  assert.equal(counts['near/upper'],16);
  assert.deepEqual(stats.signals,[probe.id]);

  // Level on a forward offset waypoint, then hold a constant bank-free
  // turn in the horizontal plane for thirty simulated minutes.
  const turn=[x+5700,17400,z+1800];
  for(let j=0;j<1200;j++){
    step(g,{...steer(g,turn),level:true,fire:true});
    observe();
    if(gap(g.pos,turn)<180)break;
  }
  metrics.samples=[measurements(g)];
  // Correct residual pitch/roll gently to keep the turn in the same band.
  for(let k=0;k<stats.orbitTicks;k++){
    const up=axis(g.q)[1],dy=Math.max(-.002,Math.min(.002,(17400-g.pos[1])*1e-4-up*.015));
    const t=performance.now();
    step(g,{throttle:1,yaw:.45,dy,level:true,fire:true});
    clock+=performance.now()-t;
    assert.equal(g.orbit.domain,'orbit');
    observe();
    if((k+1)%(300*HZ)===0)metrics.samples.push(measurements(g));
  }
  metrics.orbitTickUs=clock*1000/stats.orbitTicks;
  stats.finalTick=g.tick;
  stats.transitions=counts;
  stats.plumes=lastId;
  assert(g.career.pending===1100&&g.career.events.length===1);
  assert.equal(JSON.stringify(g.captain),start);
  return stats;
}

// Matched headless commands, no renderer or AI waves. Warm up and sample
// on the same bearing. The governor changes the distance flown by altitude.
function timing(y){
  const run=()=>{
    const g=controlled(here,0,y);
    const steady={fire:true,throttle:1};
    const start=performance.now();
    for(let i=0;i<30*HZ;i++)step(g,steady);
    const elapsed=performance.now()-start;
    assert.equal(g.tick,30*HZ);
    assert.equal(g.status,'flying');
    assert.equal(g.pos[1],y);
    return {altitudeM:y,domain:g.orbit.domain,ticks:g.tick,km:gap(g.pos,[-32500,y,29500])/1000,
      shots:g.orbit.shotSerial,usPerTick:elapsed*1000/g.tick,terrain:g.terrain.stats()};
  };
  run();
  return run();
}

function qualify(metrics){
  Object.defineProperty(globalThis,'localStorage',{value:undefined});
  const routes=directRuns(),boundary=boundaries(),detours=worlds.map(survey),plates=panels();
  const sustained=endurance(metrics),controls=inputRuns();
  const visits=routes.flatMap(r=>[r.ascent,r.descent]);
  assert.equal(routes.length,250);
  assert.equal(detours.length,7);
  assert.equal(boundary.cases,1064);
  assert.equal(plates.length,16);
  assert.equal(controls.results.reduce((n,row)=>n+row.matches,0),96);
  return {
    format:'free-vector.ascension-flight.v1',status:'PASS',seed,hz:HZ,
    scope:'Bun, synthetic controls and fixture starts. Hardware and human gameplay NOT RUN.',
    tolerance:{motionMetres:motionToleranceM,unitAttitude:attitudeTolerance,rate:rateTolerance},
    worlds:worlds.length,hulls:hulls.length,ports:new Set(routes.map(r=>r.port)).size,
    directDockings:visits.length,directTicks:visits.reduce((sum,v)=>sum+v.ticks,0),
    maxGateMissMicrometres:Math.max(...visits.map(v=>v.missMicrometres)),
    boundary,plates,controls,sustained,detours,routes
  };
}

if(import.meta.main){
  const metrics={runtime:'Bun '+Bun.version,scope:'Headless CPU timings and post-GC process samples in bytes. No rendering.'};
  const report=qualify(metrics);
  if(process.argv[2]==='--metrics'){
    metrics.fixedHeight=[8000,14000,18500].map(timing);
    await Bun.write(process.argv[3],JSON.stringify(metrics,null,2)+'\n');
  }
  console.log(JSON.stringify(report));
}

// The Bun suite reuses these pure command and collision fixtures. Only
// the standalone executable above installs synthetic devices.
export {steer,plate};
