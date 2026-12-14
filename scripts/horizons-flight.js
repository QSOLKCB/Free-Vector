// SPDX-License-Identifier: Apache-2.0
// bun scripts/horizons-flight.js [world [hull]]
// Controlled hull/starting berth fixtures. After launch only normal step inputs
// can move the aircraft or earn a discovery. No rendering, storage or AI mocks.
import {strict as assert} from 'node:assert';
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {newV3,transact} from '../src/career.js';
import {createGame,HZ,step} from '../src/sim.js';
import {MAX_SPEED,UPPER} from '../src/atmosphere.js';
import {FLEET} from '../src/fleet.js';
import {STATIONS,WORLDS} from '../src/worlds.js';
import {sitesFor} from '../src/signals.js';
import {FACILITIES} from '../src/remote-facilities.js';

const seed=49619, [, , worldFilter,hullFilter]=Bun.argv;
const worlds=Object.values(WORLDS).filter(w=>!worldFilter||worldFilter===w.id);
const hulls=Object.keys(FLEET).filter(h=>!hullFilter||hullFilter===h);
assert(worlds.length&&hulls.length,'Unknown world or ship');
assert.equal(HZ,120);
const speed={throttle:1,boost:true};
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const above=([x,,z])=>[x,4100,z];
const mouse=angle=>.002*Math.max(-16,Math.min(16,Math.round(angle/.002)));
const fixtures=new Map();
function commit(p,action){
  const r=transact(p,action);
  assert(r.ok,JSON.stringify({action,world:p.world,hull:p.hull,reason:r.text}));
  return r.player;
}
function launch(w,hull,from,to,density,handling){
  const key=w.id+'/'+hull;
  if(!fixtures.has(key)){
    let p={...newV3(seed),hull,hp:FLEET[hull].hp};
    p=commit(p,{type:'equip',id:'screen'});
    p=commit(p,{type:'buy',good:'machinery',qty:1});
    const before=p;
    if(w.id!=='cinder')p=commit(p,{type:'transfer',id:w.id});
    assert.equal(p.station,w.hub);
    assert.equal(p.world,w.id);
    for(const k of ['vessel','hull','equipment','hp','cargo','ammo'])assert.deepEqual(p[k],before[k]);
    fixtures.set(key,p);
  }
  const player=structuredClone(fixtures.get(key));
  player.station=from;
  const g=createGame(seed,'career',{player,to,density,atmosphere:{handling}});
  assert.equal(g.worldId,w.id);
  assert.equal(g.terrain.worldId,w.id);
  assert.deepEqual(g.pos,STATIONS[from].pos);
  assert.equal(g.fit.id,hull);
  assert.equal(g.shield,125);
  assert.equal(g.combat.density,density);
  assert.deepEqual(g.career.gates.map(d=>d.port).sort(),[...w.ports].sort());
  return g;
}

// 60 Hz mouse samples, normalised default sensitivity. Aim in local space.
function steer(g,target){
  const v=new Vector3(...target).sub(new Vector3(...g.pos)).applyQuaternion(new Quaternion(...g.q).invert());
  const d=v.length(),forward=-v.z>.96*d;
  return {dx:g.tick%2?0:mouse(Math.atan2(v.x,-v.z)),
    dy:g.tick%2?0:mouse(Math.atan2(v.y,Math.hypot(v.x,v.z))),
    throttle:d>1250&&forward?1:-1,boost:d>2200&&forward};
}

// Independent signed-distance test on the final segment. All ports on one
// world lie in the same horizontal plane, with apertures normal to the leg.
function crossing(a,b,from,to){
  const u=STATIONS[from].pos,v=STATIONS[to].pos;
  const side=p=>(p[0]-v[0])*(v[0]-u[0])+(p[2]-v[2])*(v[2]-u[2]);
  const da=side(a),db=side(b);
  assert(da!==0&&da*db<=0);
  const miss=gap(v,a.map((x,i)=>x+(b[i]-x)*da/(da-db)));
  assert(miss<=180);
  return Math.ceil(miss);
}
function dock(w,hull,from,to,plan='direct'){
  const g=launch(w,hull,from,to,'peaceful',plan==='direct'?'fv004':'classic-v1');
  const route=[],discovered=[],portals=[];
  const tunnel=plan==='tunnel',facility=FACILITIES[w.id];
  if(tunnel){
    const n=g.under.facilities[facility.region].nodes;
    route.push(above(n.approach),n.approach,n.outside,above(n.outside));
  }else if(plan!=='direct'){
    route.push(above(plan.pos),plan.pos,above(plan.pos));
  }
  if(route.length){
    const {normal,pos}=g.career.dock;
    // Stabilise and approach the destination on the origin bearing.
    const line=pos.map((x,i)=>x-1800*normal[i]);
    route.push(above(line),line,pos);
  }
  let i=0,previous,min=Infinity,max=0;
  while(g.status==='flying'&&g.tick<420*HZ){
    previous=g.pos;
    const target=route[i];
    step(g,target?steer(g,target):speed);
    if(target&&i<route.length-1&&gap(g.pos,target)<70)i++;
    assert(gap(previous,g.pos)<=MAX_SPEED/HZ+1e-7&&g.speed<=MAX_SPEED);
    max=Math.max(max,g.speed);
    if(plan==='direct')min=Math.min(min,g.pos[1]-g.terrain.height(g.pos[0],g.pos[2]));
    for(const e of g.events){
      assert(e.type!=='impact'&&e.type!=='incoming',JSON.stringify([w.id,hull,from,to,plan,g.tick,g.pos,e]));
      if(e.type==='portal')portals.push([e.id,e.entering]);
      if(e.type==='discover'&&e.id)discovered.push(e.id);
    }
  }
  const action=g.career.action;
  const details=JSON.stringify([w.id,hull,from,to,plan,i,g.tick,g.pos,g.reason,portals,discovered]);
  assert(g.status==='won'&&action?.to===to&&action.ticks===g.tick,details);
  const miss=crossing(previous,g.pos,from,to);
  assert(!g.living.wave,details);
  const end=commit(g.captain,action);
  assert.equal(end.station,to);
  assert.equal(end.world,w.id);
  assert.equal(end.vessel,g.captain.vessel);
  assert.deepEqual(end.cargo,g.captain.cargo);
  assert.deepEqual(end.equipment,g.captain.equipment);
  assert.deepEqual(end.ammo,g.captain.ammo);
  assert.deepEqual(end.discoveries.toSorted(),discovered.toSorted());
  if(tunnel){
    assert.deepEqual(portals,[[facility.region+'/entry',true],[facility.region+'/exit',false]],details);
    for(const key of ['threshold','vault'])assert(discovered.includes(w.id+'-'+key),details);
  }else if(plan!=='direct')assert(discovered.includes(plan.id),details);
  else assert(min>0,details);
  return {ticks:g.tick,miss,clearance:Math.floor(min),peak:Math.round(max),discovered};
}

function patrol(w,hull,upper){
  // Counterexamples on seed 49619, Kestrel. At Iskra a 3,200 tick upper
  // probe stopped before the first confirmed bounty. Straight flight on the
  // Noctis launch lane produced 12 hits but no kill in 1,800 ticks. Keep a
  // bounded high observation window and steer at the HUD contact below.
  const g=launch(w,hull,w.hub,w.ports[1],'frontier','classic-v1');
  let climb=upper,hits=0,threats=0,bounties=0,aircraft=0,first=null;
  while(g.status==='flying'&&g.tick<(upper?90:15)*HZ){
    if(g.pos[1]>6300)climb=false;
    const pitch=Math.asin(new Vector3(0,0,-1).applyQuaternion(new Quaternion(...g.q)).y);
    // Track the visible HUD focus on the launch lane. For the high patrol
    // keep a straight heading after the climb to sample director arrivals.
    const focus=!upper&&g.combat.objects.find(t=>t.air&&t.hp&&t.id===g.combat.focus);
    step(g,focus?{...steer(g,focus.pos),throttle:1,boost:false,fire:true}:
      {throttle:1,boost:climb,fire:true,dy:g.tick%2?0:mouse((climb?1.46:0)-pitch)});
    if(upper&&g.pos[1]<UPPER)continue;
    const high=p=>!upper||p[1]>=UPPER;
    aircraft=Math.max(aircraft,g.combat.objects.filter(t=>t.hp&&t.air&&high(t.pos)).length);
    for(const e of g.events){
      if(e.ally||!e.pos||!high(e.pos))continue;
      if(e.type==='hit'){hits++;first??=g.tick;}
      if(e.type==='incoming'&&e.target==='player')threats++;
      if(e.type==='destroy'&&e.bounty)bounties++;
    }
    if(hits&&threats&&bounties)break;
  }
  const row={hull,upper,altitude:Math.round(g.pos[1]),ticks:g.tick,first,hits,threats,bounties,aircraft};
  assert(g.status==='flying'&&aircraft&&hits&&threats&&bounties,JSON.stringify([w.id,row,g.reason]));
  return row;
}

const report={format:'free-vector.horizons-flight.v1',seed,hz:HZ,
  scope:'Independent initial hull and local berth fixtures. Real carrier, screen, machinery, flight and docking actions. Synthetic controls only.',
  rules:'Direct lanes hold throttle and boost in fv004. Manual tunnel passes, signal detours and Frontier patrols use Classic Atmospheric. Patrols end at confirmed combat without docking.',
  lanes:['from','to','hull','ticks','minCentreTerrainClearanceFloorM','peakSpeedRounded','gateMissCeilM'],
  worlds:{}};
for(const w of worlds){
  const result=report.worlds[w.id]={lanes:[],tunnels:[],detours:[],patrols:[]};
  const found=new Set();
  function run(...args){
    const r=dock(w,...args);
    for(const id of r.discovered)found.add(id);
    return r;
  }
  for(const hull of hulls){
    if(w.id==='cinder'&&hull!==hulls[0])continue;
    for(const from of w.ports)for(const to of w.ports)if(from!==to){
      const r=run(hull,from,to);
      result.lanes.push([from,to,hull,r.ticks,r.clearance,r.peak,r.miss]);
    }
    if(w.id==='cinder')continue;
    const r=run(hull,w.hub,w.ports[1],'tunnel');
    result.tunnels.push({hull,ticks:r.ticks,peak:r.peak,miss:r.miss,discovered:r.discovered});
    result.patrols.push(patrol(w,hull,true));
  }
  if(w.id==='cinder')continue;
  result.patrols.push(patrol(w,hulls[0],false));
  for(const site of sitesFor(w.id)){
    if(found.has(site.id))continue;
    const to=w.ports.find(id=>id!==site.port);
    const r=run(hulls[0],site.port,to,site);
    result.detours.push({from:site.port,to,id:site.id,ticks:r.ticks,miss:r.miss});
  }
  result.discovered=[...found].sort();
  assert.deepEqual(result.discovered,sitesFor(w.id).map(s=>s.id).sort());
}
console.log(JSON.stringify(report));
