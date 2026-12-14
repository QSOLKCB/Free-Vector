// SPDX-License-Identifier: Apache-2.0
// Local flight never changes coordinates. A survey fix expresses that same
// flight in a planet-fixed basis, including objects in transit on this tick.
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';

export const SURVEY_RADIUS=128000;
const spacing=4096;
const longitude={cinder:0,iskra:30,vesper:75,aurelia:130,pelagos:175,brimstone:245,noctis:315};
const frames=new Map(Object.entries(longitude).map(([world,degrees])=>{
  const a=degrees*Math.PI/180;
  // Rotation columns are east [-s,c,0], up [c,s,0] and south [0,0,-1].
  // This is a half-turn about the horizontal bisector of +X and east.
  const axis=a/2+Math.PI/4;
  return [world,{c:Math.cos(a),s:Math.sin(a),q:new Quaternion(Math.cos(axis),Math.sin(axis),0,0)}];
}));

function frame(world){
  const f=frames.get(world);
  if(!f)throw RangeError('Unknown survey frame');
  return f;
}

function check(v,n=3){
  if(!Array.isArray(v)||v.length!==n)throw TypeError('Expected a Cartesian tuple');
  for(let i=0;i<n;i++)if(!Number.isFinite(v[i])||Math.abs(v[i])>512000)
    throw RangeError('Outside the survey envelope');
  return v;
}

// Both physical origins are fixed. The static rotation equals its transpose.
// There is no translation or velocity offset for free vectors in these frames.
export function toPlanet(world,p){
  const {s,c}=frame(world),[x,y,z]=check(p);
  const r=y+SURVEY_RADIUS;
  return [c*r-s*x,s*r+c*x,-z];
}

export function toPatch(world,p){
  const {s,c}=frame(world),[x,y,z]=check(p);
  return [c*y-s*x,c*x+s*y-SURVEY_RADIUS,-z];
}

export function rotateVector(world,v){
  const {s,c}=frame(world),[x,y,z]=check(v);
  return [c*y-s*x,c*x+s*y,-z];
}

function unitQuaternion(q){
  const orientation=new Quaternion().fromArray(check(q,4));
  if(Math.abs(orientation.lengthSq()-1)>1e-9)throw RangeError('Expected a unit attitude');
  return orientation;
}

export function rotateAttitude(world,q,inverse=false){
  const basis=frame(world).q;
  if(typeof inverse!=='boolean')throw TypeError('Expected a rotation direction');
  return unitQuaternion(q).premultiply(inverse?basis.clone().conjugate():basis).normalize().toArray();
}

// A signed triplet of exact metre offsets identifies a static cell. Replacing
// the chosen origin is a reporting operation, never a force or a new velocity.
export function cellOrigin(p){
  return check(p).map(x=>spacing*Math.round(x/spacing));
}

export function projectBox(world,box){
  const {min,max}=box;
  check(min);check(max);
  if(min.some((x,i)=>x>max[i]))throw RangeError('Inside-out survey box');
  const centre=min.map((x,i)=>(x+max[i])/2);
  return {site:box.site,pos:toPlanet(world,centre),q:rotateAttitude(world,[0,0,0,1]),
    half:min.map((x,i)=>(max[i]-x)/2)};
}

// Average shortest rotation over a tick, expressed in patch axes. Raw
// controls cannot account for mouse deltas, pilot aids or collision response.
export function tickOmega(previous,current){
  const d=unitQuaternion(current);
  if(previous==null)return [0,0,0];
  d.multiply(unitQuaternion(previous).conjugate());
  const sin=Math.hypot(d.x,d.y,d.z);
  if(!sin)return [0,0,0];
  const scale=240*Math.atan2(sin,Math.abs(d.w))*(d.w<0?-1:1)/sin;
  return [d.x*scale,d.y*scale,d.z*scale];
}

export function frameReport(g,camera){
  if(!g.orbit)return null;
  const {worldId:world,tick,orbit,combat:c,career:leg}=g;
  const point=p=>toPlanet(world,p);
  const vector=v=>rotateVector(world,v);
  const pos=point(g.pos),origin=cellOrigin(pos);
  const forward=new Vector3(0,0,-g.speed).applyQuaternion(new Quaternion().fromArray(g.q));
  const actor=t=>({id:t.id,pos:point(t.pos),vel:vector(t.vel)});
  const nav=t=>({id:t.id??t.object??t.discovery??t.pickup??t.port??t.facility??null,pos:point(t.pos),
    ...(t.normal?{normal:vector(t.normal)}:{})});
  return {
    id:'survey:v1/'+world,world,tick,domain:orbit.domain,origin,
    player:{id:g.captain?.vessel??'practice',pos,offset:pos.map((x,i)=>x-origin[i]),
      q:rotateAttitude(world,g.q),vel:vector(forward.toArray()),
      omega:vector(tickOmega(orbit.previousQ,g.q))},
    camera:camera?{pos:point(camera.position.toArray()),q:rotateAttitude(world,camera.quaternion.toArray())}:null,
    contacts:c.objects.filter(t=>t.air&&t.hp).concat(c.allies.filter(t=>t.hp),c.freighters??[]).map(actor),
    projectiles:g.shots.concat(c.incoming).map(actor),
    target:c.focus,destination:leg?.dock?.id??null,waypoint:g.waypoint?.pos?nav(g.waypoint):null,
    navigation:[...(leg?.gates??[]),leg?.field,leg?.signal,leg?.wreck].filter(t=>t?.pos).map(nav),
    solids:(g.network?[...orbit.station.boxes,...g.network.boxes]:orbit.station.boxes).map(box=>projectBox(world,box)),
  };
}
