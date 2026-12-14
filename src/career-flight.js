// SPDX-License-Identifier: Apache-2.0
// One airborne leg. The captain's docked snapshot is never modified here.
import { PORTS } from './ports.js';
import { GEAR, HULLS } from './career-data.js';
import { ahead, call, distance, freeSky } from './director.js';
import { supplyForFit } from './sorties.js';
import { spawn } from './squadron.js';
import { sphereEntry } from './contact.js';

function gate(port,normal){
  return {id:'aperture:v1:'+port.id,name:port.name,pos:port.pos,normal,radius:180};
}

// Apertures are vertical, two-sided, and face along the booked corridor.
// Only a swept centre crossing counts. A flyby parallel to the plane,
// crossing the wrong gate, or hovering at its centre cannot authorise docking.
export function crossedGate(a,b,{pos,normal,radius}){
  const side=p=>(p[0]-pos[0])*normal[0]+(p[2]-pos[2])*normal[2];
  const u=side(a),v=side(b);
  if(u===0||u*v>0)return false;
  const t=u/(u-v);
  return Math.hypot(...a.map((n,i)=>n+t*(b[i]-n)-pos[i]))<=radius;
}

function assignment(mission,a,b,normal,length){
  if(!mission||!['survey','salvage'].includes(mission.kind))return null;
  // A reachable dog-leg. The centre line intentionally misses both jobs.
  const survey=mission.kind==='survey',offset=(survey?1:-1)*Math.min(620,length*.085);
  const pos=a.map((v,i)=>v+(b[i]-v)*.44);
  pos[0]-=normal[2]*offset;
  pos[2]+=normal[0]*offset;
  return {id:mission.id+'/field',name:survey?'Survey beacon':'Lost recorder',
    pos,radius:survey?150:100};
}

function patrol(g,nose){
  // Requesting patrol explicitly authorises the one interdiction even
  // with ambient encounters disabled. It uses normal squadron rules.
  const leg=g.career;
  spawn(g,{id:leg.mission.id+'/patrol',kind:'scout',pos:ahead(g,nose,1240)});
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
  l.objective=leg.objective=leg.cleared?'Fly through '+leg.dock.name+' · auto dock':
    leg.mission.kind==='survey'?'Survey · fly through the beacon':
    leg.mission.kind==='salvage'?'Salvage · recover the recorder':'Patrol · intercept one raider';
}

export function beginCareerFlight(g,p,to){
  const from=p.station;
  if(!Object.hasOwn(PORTS,to)||to===from||p.mission&&(p.mission.from!==from||p.mission.to!==to))
    throw RangeError('Choose the booked destination');
  const a=PORTS[from].pos,b=PORTS[to].pos,length=distance(a,b);
  const normal=b.map((v,i)=>(v-a[i])/length);
  const nose={x:normal[0],y:0,z:normal[2]};
  const half=Math.atan2(-nose.x,-nose.z)/2;
  g.q=[0,Math.sin(half),0,Math.cos(half)];
  const c=g.combat;
  c.mission='career:v1/'+(p.mission?.id??from+'/'+to);
  c.airframe=p.hull==='kestrel'?c.airframe:'ship:v1:'+p.hull;
  c.hull=p.hp;
  c.maxHull=HULLS[p.hull].hp;
  const fitted=p.equipment.map(id=>GEAR[id].weapon).filter(Boolean);
  c.fitted=fitted;
  for(const item of c.pickups)supplyForFit(item,fitted);
  c.unlocked=c.unlocked.map((_,i)=>i===1||fitted.includes(i));
  c.ammo=p.ammo.slice();
  c.secondary=fitted.includes(4)?4:fitted[0]??1;
  const mission=p.mission?{id:p.mission.id,kind:p.mission.kind}:null;
  g.career={from,to,hull:p.hull,fitted,mission,proof:null,action:null,
    cleared:!mission||mission.kind==='courier',dock:gate(PORTS[to],normal),
    field:assignment(mission,a,b,normal,length)};
  g.living.title=HULLS[p.hull].name+' · '+(mission?.kind??'freelance');
  if(mission?.kind==='patrol')patrol(g,nose);
  if(c.density!=='peaceful')freeSky(g,nose);
  task(g);
}

export function careerTick(g,previous,finish){
  const leg=g.career,c=g.combat;
  if(g.status!=='flying'||leg.action)return;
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
  if(!leg.cleared||!crossedGate(previous,g.pos,leg.dock))return;
  // The courier's proof is the crossing itself. Supply pickups may
  // replenish a mounted magazine, but never create installed equipment.
  leg.proof=leg.mission?.id??null;
  leg.action={type:'flight',to:leg.to,ticks:g.tick,hp:Math.ceil(c.hull),
    ammo:c.ammo.map((n,i)=>leg.fitted.includes(i)?n:0),
    kills:c.airKills,proof:leg.proof,lost:false};
  finish(g,'won','Docked at '+leg.dock.name);
}
