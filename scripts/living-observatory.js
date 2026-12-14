// Bun only. Count what actually happens during flight, including empty trails
// and failed runs. Nothing in the simulation reads these observations.
import { resolve } from 'node:path';
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import * as current from '../src/sim.js';
import { obstacle } from '../src/expedition.js';

const seed = 49619, hz = 120;
const regions = ['rift','iron','ash','glass','verdant'];
const densities = ['frontier','hostile','warzone'];
const check = (ok,why) => { if(!ok)throw Error(why); };
const hash = () => new Bun.CryptoHasher('sha256');
const digest = x => hash().update(JSON.stringify(x)).digest('hex');
const merge = '0b96c0a112db8f55fdaa215fb9d7328e5bf30981';

// Evaluate the same 120 Hz manoeuvre on the merged FV-003 and FV-004.
// Inputs only. Include launch and every tick, even during burner depletion.
export function controls(api,mode) {
  const result = hash();
  const runs = [
    [1,{dy:.40}], [155,{throttle:1,boost:true}], [235,{roll:1,boost:true}],
    [106,{yaw:-.2,boost:true}], [126,{pitch:.15,boost:true,level:true}],
    [184,{dx:.0015,dy:-.001,throttle:-1,level:true}], [200,{yaw:.25,roll:-.16,throttle:1}],
  ];
  check(api.HZ===hz,'Tick frequency');
  for(const start of regions) {
    const g = api.createGame(seed,mode,{start,density:'frontier'});
    function capture(){
      const {tick,pos,q,axes,speed,throttle,fuel,boosting,overheat} = g;
      result.update(JSON.stringify([tick,pos,q,axes,speed,throttle,fuel,boosting,overheat]));
    }
    capture();
    for(const [ticks,input] of runs)for(let i=0;i<ticks;i++){
      api.step(g,input);
      check(g.status==='flying','Incomplete controls trial '+start+' '+g.reason);
      capture();
    }
  }
  return {starts:regions.length,ticksPerFlight:runs.reduce((n,[ticks])=>n+ticks,0),
    sha256:result.digest('hex')};
}

// A central 60° cone fits inside the default 62° vertical field. Check
// occlusion to each centre and count aircraft, never offscreen radar blips.
export function sight(g,craft,wall=obstacle) {
  const nose = new Vector3(0,0,-1).applyQuaternion(new Quaternion(...g.q));
  let forward=0, near=0;
  for(const t of craft){
    const offset = new Vector3(...t.pos).sub(new Vector3(...g.pos));
    const d = offset.length(), cosine = offset.normalize().dot(nose);
    if(d>2300 || cosine<Math.cos(Math.PI/6) || wall(g,g.pos,t.pos)!==null)continue;
    forward++;
    if(d<=1500 && cosine>=Math.cos(2*Math.PI/45))near++;
  }
  return {forward,near};
}

// Require a continuous quiet interval before counting another engagement.
// Delay before first contact and the censored tail are separate observations.
export function episodes(ticks,end,minGap) {
  let first=null,last=null,count=0;
  const gaps=[];
  for(const tick of ticks){
    if(last===null || tick-last>=minGap){
      if(last!==null)gaps.push(tick-last);
      first??=tick;
      count++;
    }
    last=tick;
  }
  return {first,count,gaps,tail:end-(last??0)};
}

export function route(api,mode,start,density,seconds=45) {
  const g=api.createGame(seed,mode,mode==='instant'?{}:{start,density}), c=g.combat;
  const contacts=[], forwardTicks=[], shooters=new Set(), duels=new Set();
  let fires=0,allyShots=0,crossfire=0,hits=0,aim=null,playerWins=0,unionWins=0;
  let samples=0,peakForward=0,active=0,friendly=0,friendlyForward=0,freight=0;
  // Full throttle north, climb for five seconds after the first four.
  while(g.status==='flying' && g.tick<hz*seconds){
    const t=g.tick;
    api.step(g,{fire:true,throttle:1,boost:t>=480&&t<1080,dy:t===480?.52:t===1080?-.52:0});
    for(const e of g.events){
      if(e.type==='incoming'){
        if(e.ally)allyShots++;
        else if(g.ruleset===3||e.target==='player'){
          contacts.push(g.tick);
          fires++;
          shooters.add(e.source);
          if(c.objects.some(a=>a.air&&a.id===e.source))duels.add(e.source);
        }else crossfire++;
      }
      if(e.type==='impact'&&e.source)hits++;
      if(e.type==='destroy'&&duels.has(e.id)){
        if(e.ally)unionWins++;
        else playerWins++;
      }
    }
    if(t%12)continue;
    samples++;
    const aircraft=c.objects.filter(a=>a.air&&a.hp);
    const allies=(c.allies??[]).filter(a=>a.hp&&!a.arrived);
    active+=aircraft.length;
    friendly+=allies.length;
    freight+=c.freighters?.length??0;
    friendlyForward+=sight(g,allies,api.obstacle).forward;
    const {forward,near}=sight(g,aircraft,api.obstacle);
    if(forward)forwardTicks.push(g.tick);
    if(near)aim??=g.tick;
    peakForward=Math.max(peakForward,forward);
  }
  return {start:g.start,density:c.density,ticks:g.tick,outcome:g.reason||'flying',samples,
    active,friendly,freight,friendlyForward,forwardSamples:forwardTicks.length,peakForward,aim,
    fire:episodes(contacts,g.tick,3*hz),forward:episodes(forwardTicks,g.tick,3*hz),
    fires,shooters:shooters.size,allyShots,crossfire,hits,airKills:c.airKills,
    duels:duels.size,playerWins,unionWins};
}

export function compare(api,mode){
  const routes=densities.flatMap(d=>regions.map(r=>route(api,mode,r,d)));
  const sum=key=>routes.reduce((n,r)=>n+r[key],0);
  const summary={routes:routes.length,attacked:routes.filter(r=>r.fires).length,
    latestFirstAttack:Math.max(...routes.map(r=>r.fire.first??0)),
    forwardRoutes:routes.filter(r=>r.forwardSamples).length,
    nearRoutes:routes.filter(r=>r.aim!==null).length,
    nearByTen:routes.filter(r=>r.aim!==null&&r.aim<=10*hz).length,
    samples:sum('samples'),forwardSamples:sum('forwardSamples'),airKills:sum('airKills'),
    duels:sum('duels'),playerWins:sum('playerWins'),unionWins:sum('unionWins'),
    losses:routes.filter(r=>r.outcome!=='flying').length};
  return {summary,routes};
}

// Pinned from a clean FV-003 checkout. --baseline runs the same probes on
// that checkout. The normal path also protects the retained ruleset 3.
const reference = {
  controls:'84d442652a6ef2476ac2b673d00ebac71d0183360c0814317665dbb2b24b7f1d',
  routes:'4f679bf4d540260c6c3c3015818fee8be8cb2955f56073c691d33ffde542e0c4',
};

function historical(api){
  const flight=controls(api,'free'), pacing=compare(api,'free');
  check(flight.sha256===reference.controls,'Protected FV-003 flight changed');
  check(digest(pacing)===reference.routes,'FV-003 encounters changed');
  return {merge,flight,routeSha256:reference.routes,...pacing};
}

function state(g){
  const {terrain,boxes,sites,...data}=g;
  return digest({...data,sites:sites.map(a=>a.id),boxes:boxes.length});
}

function budget(g,peak){
  const c=g.combat, all=c.objects.filter(t=>t.air), ships=all.concat(c.allies,c.freighters??[]);
  const measure=(name,n,cap)=>{
    check(n<=cap,'Exceeded '+name+' ('+n+') at seed '+g.seed+', tick '+g.tick);
    peak[name]=Math.max(peak[name]??0,n);
  };
  check(new Set(ships.map(t=>t.id)).size===ships.length,'Duplicate ship');
  check(!c.ammo.some(x=>x<0)&&c.hull>=0&&g.shield>=0,'Depleted resource');
  measure('dominion',all.filter(t=>t.hp).length,12);
  measure('union',c.allies.filter(t=>t.hp).length,8);
  measure('scheduled',c.freighters?.length??0,6);
  measure('terrainBytes',g.terrain.stats().cacheBytes,4*1024*1024);
  measure('npcShots',c.incoming.length,32);
  measure('playerShots',g.shots.length,48);
  measure('salvage',c.pickups.filter(p=>p.salvage).length,16);
  measure('blasts',c.queue.length,c.objects.length);
  measure('retainedShips',ships.length,64);
  measure('retiredIds',Object.keys(g.encounters).length,64);
  measure('supplies',c.pickups.length,512);
}

// One restart and a second independent flight for every seed. Hash real
// world state, combat state and events at both ends, including quiet ticks.
export function corpus(n=1000){
  const counts={}, peak={}, trace=hash();
  let shooting=0, armed=0;
  for(let i=0;i<n;i++){
    const mode=['living','arcade','instant','instant'][i%4];
    const options=mode==='living'?{start:regions[i%5],density:densities[i%3]}:
      mode==='arcade'?{stage:1+i%5}:{scenario:i%4===2?'dogfight':'convoy'};
    const key=options.scenario??mode;
    counts[key]=(counts[key]??0)+1;
    const fly=()=>{
      const g=current.createGame(i,mode,{...options,ruleset:4});
      check(g.ruleset===4&&g.tick===0&&!g.combat.incoming.length&&!g.shots.length&&
        !g.living.score&&!g.combat.kills&&!g.combat.queue.length,'Stale restart '+i);
      const start=state(g),events=hash();
      let actions=0;
      for(let t=0;t<hz;t++){
        current.step(g,{fire:t>=40,throttle:1});
        if(g.events.length)events.update(JSON.stringify([g.tick,g.events]));
        actions+=g.events.filter(e=>e.type==='incoming').length;
      }
      check(g.tick===hz,'Early finish '+i+' '+g.reason);
      budget(g,peak);
      return [start,events.digest('hex'),state(g),actions,g.combat.objects.some(t=>t.air)];
    };
    const result=fly();
    check(JSON.stringify(result)===JSON.stringify(fly()),'Encounter replay mismatch '+i);
    trace.update(JSON.stringify([i,mode,options,result]));
    if(result[3])shooting++;
    if(result[4])armed++;
  }
  check(armed===n&&shooting>0,'Empty encounter scenarios');
  return {seeds:n,restarts:n,ticksPerRun:hz,counts,armed,shooting,peak,sha256:trace.digest('hex')};
}

export function endurance(seconds=600) {
  const events={},peak={},trace=hash(),losses={};
  let starts=0,longest=0, g;
  for(let i=0;i<seconds*hz;i++){
    if(!g||g.status!=='flying'){
      const start=regions[starts++%regions.length];
      g=current.createGame(seed,'living',{start,density:'warzone'});
    }
    const t=g.tick;
    current.step(g,{fire:true,throttle:1,level:true,yaw:.11*Math.sin(t/193),
      dy:t===380?.38:t===990?-.38:0,boost:t%2300>380&&t%2300<990});
    budget(g,peak);
    longest=Math.max(longest,g.tick);
    if(g.status==='lost')losses[g.reason]=(losses[g.reason]??0)+1;
    if(g.events.length)trace.update(JSON.stringify([i,g.events]));
    for(const e of g.events){
      const name=e.type==='incoming'&&e.ally?'alliedShots':e.type;
      events[name]=(events[name]??0)+1;
    }
  }
  check(events.incoming&&events.fire,'Insufficient activity');
  return {ticks:seconds*hz,starts,longest,losses,events,peak,eventSha256:trace.digest('hex')};
}

// This is a reproducible input pilot, not a model of a player's ability.
// Wait up to 1.9 s. Track the same target until lost. Turn at 10 Hz using
// bounded mouse deltas. Pulse only, no changes to damage or enemy decisions.
export function dogfights(n=20){
  const results=[], trace=hash(), outcomes={won:0,lost:0,unfinished:0};
  const turn=x=>Math.max(-.18,Math.min(.18,x));
  for(let i=0;i<n;i++){
    const g=current.createGame(seed+i,'instant');
    let target=null, first=null, firstHit=null;
    const delay=i*12;
    while(g.status==='flying'&&g.tick<45*hz){
      const cmd={fire:g.tick>=delay,select:g.tick===delay?1:undefined};
      if(cmd.fire&&g.tick%12===0){
        if(!target?.hp||obstacle(g,g.pos,target.pos)!==null)
          target=g.combat.objects.find(t=>t.air&&t.hp&&obstacle(g,g.pos,t.pos)===null);
        if(target){
          const d=new Vector3(...target.pos).sub(new Vector3(...g.pos));
          d.applyQuaternion(new Quaternion(...g.q).invert());
          cmd.dx=turn(Math.atan2(d.x,-d.z));
          cmd.dy=turn(Math.atan2(d.y,Math.hypot(d.x,d.z)));
        }
      }
      current.step(g,cmd);
      for(const e of g.events){
        if(e.type==='incoming'&&e.target==='player')first??=g.tick;
        if(e.type==='hit'&&!e.ally)firstHit??=g.tick;
      }
    }
    const result=g.status==='flying'?'unfinished':g.status;
    outcomes[result]++;
    results.push({seed:g.seed,delay,ticks:g.tick,first,firstHit,result,
      reason:g.reason,kills:g.living.destroyed});
    trace.update(state(g));
  }
  return {outcomes,results,sha256:trace.digest('hex')};
}

if(import.meta.main){
  if(Bun.argv[2]==='--baseline'&&Bun.argv.length===4){
    const previous=await import(resolve(Bun.argv[3],'src/sim.js'));
    const {obstacle}=await import(resolve(Bun.argv[3],'src/expedition.js'));
    console.log(JSON.stringify(historical({...previous,obstacle}),null,2));
  }else{
    check(Bun.argv.length===2,'Usage: bun scripts/living-observatory.js [--baseline PATH]');
    const baseline=historical(current);
    const flight=controls(current,'living');
    check(flight.sha256===reference.controls,'FV-004 flight changed');
    const pacing=compare(current,'living');
    const instant=route(current,'instant','rift','frontier',10);
    check(instant.aim!==null&&instant.fires,'No direct dogfight opportunity in ten seconds');
    const dogfight=dogfights(), scenarios=corpus(), battle=endurance();
    console.log(JSON.stringify({format:'free-vector.pacing.v4',seed,hz,baseline,
      living:{flight,...pacing},instant,dogfight,scenarios,battle,status:'PASS'},null,2));
  }
}
