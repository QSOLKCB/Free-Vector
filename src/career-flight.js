// SPDX-License-Identifier: Apache-2.0
// One airborne leg. The captain's docked snapshot is never modified here.
import { ALL_PORTS, NETWORK_PORTS, assignment } from './orbital-economy.js';
import { orbitalSites } from './orbit.js';
import { WORLDS, STATIONS } from './worlds.js';
import { sitesFor } from './signals.js';
import { weatherTick } from './world-weather.js';
import { pendingCredits } from './career.js';
import { nearestDiscovery, sweepDiscoveries } from './discoveries.js';
import { obstacle } from './expedition.js';
import { GEAR, HULLS, MAX_EVENTS } from './career-data.js';
import { miningReturn } from './prospect-flight.js';
import { CAPTAIN_KITS as KITS, fitStats } from './fleet.js';
import { ahead, call, distance, freeSky } from './director.js';
import { supplyForFit } from './sorties.js';
import { spawn } from './squadron.js';
import { guardTick } from './merchant-traffic.js';
import { sphereEntry } from './contact.js';

function gate(port,normal){
  return {id:'aperture:v1:'+port.id,port:port.id,name:port.name,pos:port.pos,normal,radius:180};
}

// Surface-only legs retain vertical apertures. Orbital passages have a full 3D normal.
// Only a swept centre crossing counts. A flyby parallel to the plane,
// starting exactly in the plane, or a pass outside the rim cannot authorise docking.
export function crossedGate(a,b,{pos,normal,radius}){
  const side=p=>(p[0]-pos[0])*normal[0]+(p[2]-pos[2])*normal[2]+(p[1]-pos[1])*normal[1];
  const u=side(a),v=side(b);
  if(u===0||u*v>0)return false;
  const t=u/(u-v);
  return Math.hypot(...a.map((n,i)=>n+t*(b[i]-n)-pos[i]))<=radius;
}

function account(g){
  return g.career.to==='orbit'?g.orbit.station.hub:g.career.to;
}

function patrol(g,nose){
  // Requesting patrol explicitly authorises the one interdiction even
  // with ambient encounters disabled. It uses normal squadron rules.
  const leg=g.career;
  spawn(g,{id:leg.mission.id+'/patrol',kind:'scout',pos:ahead(g,nose,1240)});
}

// Selection changes the displayed bearing, never the positions of the
// apertures. Open pilots may turn back or land elsewhere without retargeting.
export function cyclePort(g,port){
  const leg=g.career;
  if(!leg||leg.mission||g.captain?.merchant?.job||g.status!=='flying')return false;
  const gates=leg.gates;
  const target=port?gates.find(d=>d.port===port):gates[(gates.indexOf(leg.dock)+1)%gates.length];
  if(!target)return false;
  leg.to=target.port;
  leg.dock=target;
  g.waypoint=null;
  leg.pending=pendingCredits(g.captain,leg.events,account(g));
  task(g);
  return true;
}

function activity(g,previous){
  const leg=g.career,source=g.captain;
  const expanded=g.orbit&&g.pos[1]>10000?(g.orbitalSignals??orbitalSites(source.world)):
    source.version===3?sitesFor(source.world):source.version===2,sensor=g.fit?.sensor??1;
  if(!leg.departed&&distance(g.pos,leg.from==='orbit'?g.orbit.station.pos:ALL_PORTS[leg.from].pos)>600)leg.departed=true;
  function log(kind,subject,label){
    const id='v1/'+source.rev+'/'+kind+'/'+subject;
    if(leg.events.length>=MAX_EVENTS||leg.events.some(e=>e.id===id))return false;
    leg.events.push({kind,id});
    const pending=pendingCredits(source,leg.events,account(g));
    const increase=pending-leg.pending;
    leg.pending=pending;
    leg.receipt={tick:g.tick,label:label+(increase?' +'+increase+' CR':'')};
    return true;
  }
  for(const e of g.events){
    if(e.type==='destroy'&&e.bounty)log('bounty',e.id,'Bounty');
    if(e.type==='pickup'&&e.wreck)log('salvage',e.wreck,'Wreck salvage');
  }
  // Wreck rewards use the actual swept pickup event. Discovery fields
  // also require clear sight to their centre, including near portal mouths.
  if(g.network)leg.scanWarning=false;
  if(leg.events.length<MAX_EVENTS)for(const site of sweepDiscoveries(previous,g.pos,leg.known,expanded)){
    if(obstacle(g,g.pos,site.pos)!==null)continue;
    if(g.network&&g.network.sites.includes(site)&&site.kind==='survey'&&g.speed>500){
      leg.scanWarning=true;
      continue;
    }
    const label=site.gear?(expanded?KITS:GEAR)[site.gear].name+' kit':site.name;
    if(!log(site.kind,site.id,label))continue;
    leg.known.push(site.id);
    if(g.waypoint?.discovery===site.id)g.waypoint=null;
    g.events.push({type:'discover',id:site.id,name:site.name,pos:site.pos.slice()});
  }
  leg.signal=leg.events.length<MAX_EVENTS?nearestDiscovery(g.pos,leg.known,2500*sensor,expanded):null;
  leg.wreck=null;
  for(const item of g.combat.pickups)if(item.wreck&&!item.taken&&
      distance(item.pos,g.pos)<(leg.wreck?distance(leg.wreck.pos,g.pos):1800*sensor)){
    leg.wreck={id:item.id,pos:item.pos,name:'Wreck salvage',radius:item.radius};
  }
}

function task(g){
  const leg=g.career,l=g.living;
  let target=leg.dock;
  if(!leg.cleared){
    if(leg.field)target=leg.field;
    else {
      // A wingman may have destroyed the original contact. Any genuine
      // hostile aircraft kill by this pilot satisfies the patrol order.
      target=null;
      for(const t of g.combat.objects)if(t.air&&t.hp&&
        (!target||distance(t.pos,g.pos)<distance(target.pos,g.pos)))target=t;
    }
  }
  l.mark=target;
  l.objective=leg.objective=!leg.mission?
    (leg.events.length>=MAX_EVENTS?'Log full · dock now':
    leg.to===leg.from&&!leg.departed?'Clear port · fly 600 m to arm':
    'Open sky · '+leg.pending+' CR at '+leg.dock.name):
    leg.cleared?'Fly through '+leg.dock.name+' · auto dock':
    leg.mission.kind==='survey'?'Survey · fly through the beacon':
    leg.mission.kind==='salvage'?'Salvage · recover the recorder':'Patrol · intercept one raider';
}

export function beginCareerFlight(g,p,to){
  const from=p.berth&&!Object.hasOwn(NETWORK_PORTS,p.station)?'orbit':p.station;
  const ports=g.orbit?.surfaceOnly?[]:g.network?.stations??[];
  if(g.network)g.orbitalSignals=[...orbitalSites(p.world),...(g.network?.sites??[])];
  const sector=WORLDS[p.version===3?p.world:'cinder'];
  if((!sector.ports.includes(to)&&!ports.some(s=>s.id===to)&&!(g.orbit&&!g.orbit.surfaceOnly&&to==='orbit'))||to===from||p.mission&&(p.mission.from!==from||p.mission.to!==to))
    throw RangeError('Choose the booked destination');
  const run=p.merchant?.job;
  if(run&&(from!==run.from||to!==run.to))throw RangeError('Choose the merchant booking or cancel it at port.');
  const remote=g.orbit?.station;
  const a=from==='orbit'?remote.pos:ALL_PORTS[from].pos;
  const b=to==='orbit'?remote.pos:ALL_PORTS[to].pos,length=distance(a,b);
  const normal=b.map((v,i)=>(v-a[i])/length);
  const nose={x:normal[0],y:normal[1],z:normal[2]};
  const half=Math.atan2(-nose.x,-nose.z)/2;
  g.q=[0,Math.sin(half),0,Math.cos(half)];
  if(nose.y){
    const pitch=Math.asin(nose.y)/2,s=Math.sin(pitch),c=Math.cos(pitch);
    g.q=[Math.cos(half)*s,Math.sin(half)*c,-Math.sin(half)*s,Math.cos(half)*c];
  }
  const c=g.combat;
  const expanded=p.version>=2;
  const frame=expanded?fitStats(p):HULLS[p.hull],kits=expanded?KITS:GEAR;
  if(expanded){
    g.fit=frame;
    g.shield=frame.shield;
    c.energy=frame.energy;
    if(frame.emitter)c.emitter=frame.emitter;
    c.unlocked=Array(14).fill(false);
  }
  c.mission=('career:v'+p.version+'/')+(p.mission?.id??from+'/'+to);
  c.airframe=p.hull==='kestrel'?c.airframe:(Object.hasOwn(HULLS,p.hull)?'ship:v1:':'ship:v2:')+p.hull;
  c.hull=p.hp;
  c.maxHull=frame.hp;
  const fitted=p.equipment.map(id=>kits[id].weapon).filter(Boolean);
  c.fitted=fitted;
  for(const item of c.pickups)supplyForFit(item,fitted);
  c.unlocked=c.unlocked.map((_,i)=>i===1||fitted.includes(i));
  c.ammo=p.ammo.slice();
  c.secondary=fitted.includes(4)?4:fitted[0]??1;
  const mission=p.mission?{id:p.mission.id,kind:p.mission.kind}:null;
  const gates=(mission?(Object.hasOwn(NETWORK_PORTS,to)?[]:[STATIONS[to]]):sector.ports.map(id=>STATIONS[id])).map(port=>{
    const d=distance(a,port.pos);
    return gate(port,d?port.pos.map((v,i)=>(v-a[i])/d):normal);
  });
  if(remote&&!mission&&!g.orbit.surfaceOnly)gates.push({id:remote.id,port:'orbit',name:remote.name,
    pos:remote.pos,normal:remote.normal,radius:remote.radius,orbital:true});
  for(const station of ports){
    if(mission&&station.id!==to)continue;
    const {id,name,pos,normal,radius}=station;
    gates.push({id,port:id,name,pos,normal,radius,orbital:true});
  }
  if(run){
    // A return through the origin aperture can abandon the paid route.
    for(let i=gates.length-1;i>=0;i--){
      if(gates[i].port!==from&&gates[i].port!==to)gates.splice(i,1);
    }
  }
  // Read-only quotes for pending earnings. No ledger mutation during flight.
  g.captain=p;
  // Sky stays fixed to the booked or initial bearing even when the pilot diverts.
  g.career={from,to,planet:p.version===3?sector.sky:to,hull:p.hull,fitted,mission,proof:null,action:null,
    cleared:!mission||mission.kind==='courier',dock:gates.find(d=>d.port===to),gates,
    departed:false,events:[],known:p.discoveries.slice(),pending:0,
    field:assignment(p.mission,a,b,normal,length)};
  if(g.network)g.career.laneEntries=0;
  if(p.version===3){
    const h=Math.hypot(nose.x,nose.z);
    g.career.departureNormal=nose.y?[nose.x/h,0,nose.z/h]:normal;
  }
  g.living.title=frame.name+' · '+(mission?.kind??'freelance');
  if(mission?.kind==='patrol')patrol(g,nose);
  if(c.density!=='peaceful')freeSky(g,nose);
  task(g);
}

export function careerTick(g,previous,finish){
  const leg=g.career,c=g.combat;
  if(g.status!=='flying'||leg.action)return;
  if(weatherTick(g))return finish(g,'lost','Hull breached · thermal exposure');
  if(g.captain.merchant?.job)guardTick(g,previous);
  if(!leg.mission)activity(g,previous);
  if(!leg.cleared){
    const field=leg.field;
    if(field?sphereEntry(previous,g.pos,field.pos,field.radius)!==null:c.airKills>0){
      leg.cleared=true;
      leg.proof=leg.mission.id;
      const message=field?field.name+' logged':'Patrol confirmed';
      call(g,'Dispatch','clear',message+'. Dock at '+leg.dock.name+'.');
      g.events.push({type:'checkpoint',id:leg.proof,name:message,pos:g.pos.slice()});
    }
  }
  task(g);
  if(!leg.cleared)return;
  const arrived=leg.gates.find(dock=>(dock.port!==leg.from||leg.departed&&g.tick>=153)&&
    crossedGate(previous,g.pos,dock));
  if(!arrived)return;
  if(arrived!==leg.dock){
    if(g.captain.merchant?.job){
      leg.to=arrived.port;
      leg.dock=arrived;
    }else cyclePort(g,arrived.port);
  }
  // The courier's proof is the crossing itself. Supply pickups may
  // replenish a mounted magazine, but never create installed equipment.
  leg.proof=leg.mission?.id??null;
  leg.action={type:'flight',to:account(g),ticks:g.tick,hp:Math.ceil(c.hull),
    ammo:c.ammo.map((n,i)=>leg.fitted.includes(i)?n:0),
    kills:c.airKills,proof:leg.proof,lost:false};
  if(arrived.orbital)leg.action.outpost=arrived.id;
  if(leg.guard?.exit)leg.action.guard=leg.guard;
  if(leg.events.length)leg.action.events=leg.events.slice();
  if(leg.from===leg.to)leg.action.returned=true;
  if(g.prospect?.lots.length)leg.action.mining=miningReturn(g.prospect);
  finish(g,'won','Docked at '+leg.dock.name);
}
