// SPDX-License-Identifier: Apache-2.0
// Apertures supply external thrust to this ship. No lane function integrates
// position or handles collisions. Both remain on the normal 120 Hz path.
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {directedLane} from './orbital-layout.js';

export const LANE_RADIUS=180;
// A rig can hold position without moving the throttle. The same brake
// vetoes capture at the hoop and releases existing external thrust.
const braking=(g,input)=>input.throttle<-.1||!!(g.prospect&&input.brake);
const along=(p,l)=>l.normal.reduce((s,v,i)=>s+(p[i]-l.start[i])*v,0);
function offset(p,l,d){
  return p.map((v,i)=>v-l.start[i]-d*l.normal[i]);
}
function event(g,type,reason){
  const {id,from,to}=g.lane;
  g.events.push({type,id,from,to,name:reason,pos:g.pos.slice()});
}
export function interrupt(g,reason){
  if(!g.lane)return;
  event(g,'laneExit',reason);
  g.laneNotice={tick:g.tick,reason};
  g.lane=null;
}

// On the leading side of a tick a deliberate steering input overrides
// assistance. Roll remains fully available. Point back along the local
// line with bounded angular correction, preserving the entry offset.
export function laneSteering(g,nose,input){
  const l=g.lane;
  if(!l)return;
  if(braking(g,input)||Math.abs(input.yaw)>.1||Math.abs(input.pitch)>.1||
     Math.abs(input.dx)>1e-4||Math.abs(input.dy)>1e-4||g.career.to!==l.to){
    interrupt(g,'Manual control');
    return;
  }
  const delta=offset(g.pos,l,l.distance);
  const aim=new Vector3(...l.normal).addScaledVector(new Vector3(...delta),-1/1200).normalize();
  const rotation=new Quaternion().setFromUnitVectors(nose,aim);
  const correction=new Quaternion().rotateTowards(rotation,.006);
  new Quaternion().fromArray(g.q).premultiply(correction).normalize().toArray(g.q);
  nose.applyQuaternion(correction).normalize();
}

// On the trailing side use only the path the swept hull actually travelled.
export function lanePass(g,previous,nose,input){
  if(g.lane){
    const l=g.lane;
    l.distance=along(g.pos,l);
    if(g.status!=='flying')interrupt(g,'Flight ended');
    else if(l.distance>=l.length)interrupt(g,'Approach · fly through gate');
    else if(l.distance<0||Math.hypot(...offset(g.pos,l,l.distance))>LANE_RADIUS)
      interrupt(g,'Outside lane');
    return;
  }
  if(g.status!=='flying'||g.pos[1]<16000||!input.boost||braking(g,input)||
     !g.career.dock.orbital||!g.career.cleared)return;
  // A free pilot may enter from either neighbouring station even after
  // changing destination in mid-flight. Only the selected direction arms.
  for(const source of g.networkOrigins){
    if(source===g.career.to)continue;
    const l=directedLane(g.network,source,g.career.to);
    if(!l)continue;
    const a=along(previous,l),b=along(g.pos,l);
    if(a>=0||b<0||nose.dot(new Vector3(...l.normal))<.995)continue;
    const t=a/(a-b);
    const cross=previous.map((v,i)=>v+t*(g.pos[i]-v));
    if(Math.hypot(...offset(cross,l,0))>LANE_RADIUS)continue;
    g.lane={...l,distance:b};
    g.career.laneEntries++;
    g.laneNotice=null;
    event(g,'laneEnter','Sling engaged');
    break;
  }
}
