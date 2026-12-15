// SPDX-License-Identifier: Apache-2.0
// Versioned aperture and receipt rules. This module has no dependency on the
// runtime flight loop. Only the dock ledger can publish a completed passage.
import {Vector3,Quaternion} from '../vendor/three/three.core.min.js';
import {SYSTEMS,gateFor,mapFrame} from './stellar.js';
import {CAPTAIN_ENVELOPES} from './fleet-geometry.js';
import {HULLS} from './capital-hulls.js';
import {sphereEntry} from './contact.js';

export const TRANSIT=180,CLEAR=600,SCAN=180;
const HZ=120;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const sub=(a,b)=>add(a,b,-1);
const length=a=>Math.hypot(...a);
const distance=(a,b)=>length(sub(a,b));
// Array#every skips holes. A sparse coordinate cannot survive JSON replay.
const finite=(a,n=3)=>Array.isArray(a)&&a.length===n&&Object.keys(a).length===n&&
  Number.isFinite(a[0])&&Number.isFinite(a[1])&&Number.isFinite(a[2])&&(n===3||Number.isFinite(a[3]));
const close=(a,b)=>a.every((x,i)=>Math.abs(x-b[i])<1e-7);
const check=(ok,reason)=>{if(!ok)throw RangeError(reason)};
const validTick=n=>Number.isSafeInteger(n)&&n>0;
function keys(obj,list){
  const names=list.split(' ');
  check(Object.keys(obj).length===names.length&&names.every(k=>Object.hasOwn(obj,k)),'Unexpected passage fields.');
}
function fixed(port){
  return finite(port.pos)&&finite(port.normal)&&Math.abs(dot(port.normal,port.normal)-1)<1e-12&&
    Number.isFinite(port.radius)&&port.radius>0&&(!port.vel||finite(port.vel)&&!length(port.vel))&&
    (!port.omega||finite(port.omega)&&!length(port.omega));
}

// The normal points away from a berth but out through a jump gate. Use
// unrounded velocities, attitude and adjacent positions in the source frame.
// The panel uses these same values except for its final display rounding.
export function approachInfo(port,player,berth=false){
  const n=port.normal,{pos,vel,q,radius}=player;
  const rel=sub(pos,port.pos),axial=dot(rel,n),forward=dot(vel,n);
  const closing=berth?-forward:forward,drift=length(add(vel,n,-forward));
  const offset=length(add(rel,n,-axial)),limit=port.radius-radius;
  const alignment=new Vector3(0,0,-1).applyQuaternion(new Quaternion().fromArray(q));
  return {closing,drift,offset,limit,axial:berth?axial:-axial,
    approach:Math.atan2(drift,closing)*180/Math.PI,maxAngle:berth?45:15,maxSpeed:berth?200:350,
    facing:alignment.dot(new Vector3(...n))*(berth?-1:1)};
}
export function forecast(info,speed,berth){
  if(info.closing<=0)return 'direction';
  if((berth?info.closing:speed)>info.maxSpeed)return 'speed';
  if(berth?info.drift>=info.closing:info.drift>=info.closing*Math.tan(Math.PI/12))return 'angle';
  if(!berth&&info.facing<Math.cos(Math.PI/12))return 'heading';
  if(info.offset>=info.limit)return 'alignment';
  return null;
}

// Detect both directions for visible refusals. Neither an endpoint beginning
// on the plane nor an approach within its cylinder grants admission.
export function evaluateCrossing(port,s,radius,cleared,berth=false,used=false){
  if(!fixed(port)||!finite(s.pos)||!finite(s.previous)||!finite(s.vel)||!finite(s.q,4)||
    Math.abs(length(s.q)-1)>1e-9||!(radius>0&&radius<port.radius))return 'invalid';
  const n=port.normal,a=sub(s.previous,port.pos),b=sub(s.pos,port.pos);
  const start=dot(a,n),end=dot(b,n);
  if(!start||start*end>0)return 'miss';
  const hit=add(a,sub(b,a),start/(start-end));
  if(length(hit)>port.radius+radius+75)return 'miss';
  if(used)return 'duplicate';
  if(!cleared)return 'clearance';
  if((berth?start<0:start>0))return 'direction';
  const info=approachInfo(port,{...s,radius},berth);
  info.offset=length(hit);
  return forecast(info,length(s.vel),berth)??'accepted';
}

// Conservative closed annulus. Clip to the padded slab in local metres,
// then intersect the entire radial interval of that clipped segment, never
// just the two endpoints. This is also the arrival-side obstruction test.
export function rimHit(port,from,to,r){
  const n=port.normal,o=sub(from,port.pos),v=sub(to,from);
  const h=dot(o,n),step=dot(v,n),depth=r+35;
  if(Math.abs(h)>depth+Math.abs(step))return false;
  let lo=0,hi=1;
  if(step){
    const l=(-depth-h)/step,u=(depth-h)/step;
    lo=Math.max(lo,Math.min(l,u));
    hi=Math.min(hi,Math.max(l,u));
    if(lo>hi)return false;
  }
  const p=add(o,n,-h),d=add(v,n,-step),den=dot(d,d);
  const nearest=den?Math.max(lo,Math.min(hi,-dot(p,d)/den)):lo;
  return length(add(p,d,nearest))<=port.radius+75+r&&
    Math.max(length(add(p,d,lo)),length(add(p,d,hi)))>=port.radius-r;
}

// One collision rule for the live sweep and each retained ledger sample.
// Positions between sparse samples remain the responsibility of the 120 Hz
// loop. A receipt is a set of witnesses, not a replay of every pilot input.
export function obstruction(system,{pos,previous=pos,radius}){
  if(length(pos)>12000)return 'Left the local survey volume';
  for(const rock of system.rocks){
    const bound=rock.radius+radius;
    if(Math.abs(pos[0]-rock.pos[0])>bound+7)continue;
    if(sphereEntry(previous,pos,rock.pos,bound)!==null)return 'Asteroid impact';
  }
  for(const gate of system.gates)if(rimHit(gate,previous,pos,radius))return 'Gate rim impact · centre the hull';
  if(rimHit(system.station,previous,pos,radius))return 'Station rim impact · centre the hull';
  return null;
}

export function jumpVessel(p){
  const heavy=p.capital?.active!=null;
  const craft=heavy?p.capital.ships.find(s=>s.id===p.capital.active):p;
  const radius=heavy?HULLS[craft?.hull]?.radius:CAPTAIN_ENVELOPES[p.hull]?.radius??9.3;
  check(craft&&radius>0&&craft.hp>0&&(!heavy||['shrike','resolute','longhaul'].includes(craft.hull)),
    'Invalid bonded hull.');
  return {id:heavy?craft.id:p.vessel,hull:heavy?craft.hull:'fighter',airframe:heavy?null:p.hull,
    heavy,radius,hp:craft.hp};
}
export function passageRoute(p,to,difficulty){
  check(p.jump?.version===1&&p.network?.version===1&&p.version===3,'Sign the jump charter first.');
  check(['peaceful','frontier'].includes(difficulty),'Unknown security setting.');
  const from=p.jump.system,gate=gateFor(from,to),exit=gateFor(to,from);
  check(gate&&exit&&gate.arrivalId===exit.id&&fixed(gate)&&fixed(exit),'Select a connected star on the route.');
  const vessel=jumpVessel(p);
  check(!vessel.heavy||gate.heavy&&exit.heavy,'This passage is for regular ships only.');
  check([gate,exit,SYSTEMS[to].station].every(port=>port.radius>vessel.radius),'Insufficient hull clearance.');
  const shipment=p.jump.transit?.find(s=>s.from===from&&s.to===to)?.id??null;
  return {gate,exit,vessel,shipment};
}

function pose(s){
  keys(s,'tick pos previous vel q fuel');
  check(validTick(s.tick)&&finite(s.pos)&&finite(s.previous)&&finite(s.vel)&&finite(s.q,4)&&
    Math.abs(length(s.q)-1)<1e-9&&length(s.vel)<=800+1e-7&&Number.isFinite(s.fuel)&&s.fuel>=0&&s.fuel<=100&&
    close(s.pos,add(s.previous,s.vel,1/HZ)),'Invalid crossing sample.');
}
function reachable(a,b){
  check(finite(b.pos)&&validTick(b.tick)&&a.tick<b.tick&&
    distance(a.pos,b.pos)<=(b.tick-a.tick)*800/HZ+1e-7,'Invalid passage timeline.');
}
function departure(a,b){
  keys(b,'tick pos');
  reachable(a,b);
  check(distance(a.pos,b.pos)>=CLEAR,'Missing clearance.');
}

// The Frontier flight has a single interception. A cash award needs three
// observations against the actual moving target before the convoy falls.
// The time bound and displacement are independent of the live NPC object.
export const INTERCEPT=[300,380,-350];
export function returnFire(position,q,target){
  const aim=sub(target,position),d=length(aim);
  const forward=new Vector3(0,0,-1).applyQuaternion(new Quaternion(...q));
  return d<3200&&forward.dot(new Vector3(...aim))>.8*d;
}
function verifyConvoy(r,s,shipment){
  const path=SYSTEMS[r.to].convoy;
  check(Array.isArray(s.guard)&&s.guard.length<=3,'Unrecognised escort record.');
  if(shipment===null){
    check(s.guard.length===0&&!r.escort&&!r.convoyLost,'No funded convoy.');
    return;
  }
  let last=s.exit;
  for(const hit of s.guard){
    keys(hit,'tick pos q');
    reachable(last,hit);
    const age=hit.tick-s.exit.tick;
    const contact=add(add(path.from,INTERCEPT),sub(path.to,path.from),age/(50*HZ));
    check((last===s.exit||hit.tick-last.tick>=36)&&age<=2400&&hit.tick<=s.dock.tick&&
      finite(hit.q,4)&&Math.abs(length(hit.q)-1)<1e-9&&returnFire(hit.pos,hit.q,contact),
      'Escort outside fire envelope.');
    last=hit;
  }
  // The flight and interception witnesses belong to the same vessel.
  // A hit and an observation can coincide only at the same position.
  const timeline=[s.exit,s.released,...s.discoveries,...s.guard,
    {tick:s.dock.tick-1,pos:s.dock.previous},s.dock].sort((a,b)=>a.tick-b.tick);
  for(let i=1;i<timeline.length;i++){
    const a=timeline[i-1],b=timeline[i];
    if(a.tick===b.tick){
      check(close(a.pos,b.pos)&&(!a.q||!b.q||close(a.q,b.q)),'Conflicting escort sample.');
    }else reachable(a,b);
  }
  check(r.escort===(s.guard.length===3)&&r.convoyLost===(!r.escort&&s.dock.tick-s.exit.tick>=2400),
    'Convoy outcome mismatch.');
}

export function verifyPassage(p,r){
  keys(r,'version rev from to vessel hp discoveries escort convoyLost contract difficulty gate exit berth samples');
  const {gate,exit,vessel,shipment}=passageRoute(p,r.to,r.difficulty);
  const port=SYSTEMS[r.to].station;
  check(r.version===1&&r.rev===p.rev&&r.from===p.jump.system&&r.vessel===vessel.id&&
    r.contract===(p.jump.contract?.id??null)&&r.gate===gate.id&&r.exit===exit.id&&r.berth===port.id,
    'Passage belongs to another departure.');
  check(Number.isSafeInteger(r.hp)&&r.hp>0&&r.hp<=vessel.hp&&
    typeof r.escort==='boolean'&&typeof r.convoyLost==='boolean'&&!(r.escort&&r.convoyLost)&&
    (r.difficulty==='frontier'&&shipment!==null||r.hp===vessel.hp&&!r.escort&&!r.convoyLost),'Invalid convoy outcome.');
  const s=r.samples;
  keys(s,'launch clear gate exit released discoveries dock'+(r.difficulty==='frontier'?' guard':''));
  keys(s.launch,'tick pos');
  check(s.launch.tick===0&&finite(s.launch.pos)&&close(s.launch.pos,SYSTEMS[r.from].station.pos),'Invalid launch anchor.');
  departure(s.launch,s.clear);
  pose(s.gate);
  reachable(s.clear,s.gate);
  check(s.gate.tick>=HZ&&evaluateCrossing(gate,s.gate,vessel.radius,true)==='accepted','Invalid departure gate crossing.');
  const mapped=mapFrame(gate,s.gate);
  keys(s.exit,'tick pos vel q fuel');
  check(s.exit.tick===s.gate.tick+TRANSIT&&s.exit.fuel===s.gate.fuel&&finite(s.exit.pos)&&
    finite(s.exit.vel)&&finite(s.exit.q,4)&&Math.abs(length(s.exit.q)-1)<1e-9&&
    close(s.exit.pos,mapped.pos)&&close(s.exit.vel,mapped.vel)&&close(s.exit.q,mapped.q),'Invalid arrival frame.');
  departure(s.exit,s.released);
  pose(s.dock);
  check(s.released.tick-s.exit.tick>=HZ&&evaluateCrossing(port,s.dock,vessel.radius,true,true)==='accepted',
    'Invalid destination crossing.');
  check(Array.isArray(r.discoveries)&&Array.isArray(s.discoveries)&&r.discoveries.length===s.discoveries.length&&
    new Set(r.discoveries).size===r.discoveries.length&&r.discoveries.length<=SYSTEMS[r.to].sites.length,
    'Invalid observations.');
  let last=s.released;
  for(const [i,id] of r.discoveries.entries()){
    const site=SYSTEMS[r.to].sites.find(d=>d.id===id),sample=s.discoveries[i];
    keys(sample,'tick pos');
    reachable(last,sample);
    check(site&&!p.jump.discoveries.includes(id)&&distance(site.pos,sample.pos)<=SCAN,'Unknown or repeated observation.');
    last=sample;
  }
  reachable(last,s.dock);
  if(r.difficulty==='frontier')verifyConvoy(r,s,shipment);
  for(const sample of [s.launch,s.clear,s.gate])
    check(!obstruction(SYSTEMS[r.from],{...sample,radius:vessel.radius}),'Blocked departure sample.');
  for(const sample of [s.exit,s.released,...s.discoveries,...(s.guard??[]),s.dock])
    check(!obstruction(SYSTEMS[r.to],{...sample,radius:vessel.radius}),'Blocked arrival sample.');
  return true;
}
