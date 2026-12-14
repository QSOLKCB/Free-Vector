// SPDX-License-Identifier: Apache-2.0
// INV-016 and INV-017 describe the reference domains. All transforms sample
// one simulation instant. R maps local to patch, omega is in patch axes.
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';

const zero=[0,0,0];
function vector(v){
  if(v.length!==3||!Number.isFinite(v[0])||!Number.isFinite(v[1])||!Number.isFinite(v[2]))
    throw RangeError('Expected a finite 3-vector');
  return new Vector3().fromArray(v);
}
function basis(q){
  const r=new Quaternion().fromArray(q);
  if(q.length!==4||!(Math.abs(r.lengthSq()-1)<=1e-9))throw RangeError('Expected a unit attitude');
  return r;
}
export const rotate=(q,v)=>vector(v).applyQuaternion(basis(q)).toArray();
export const unrotate=(q,v)=>vector(v).applyQuaternion(basis(q).conjugate()).toArray();
export const point=(ship,p)=>vector(p).applyQuaternion(basis(ship.q)).add(vector(ship.pos)).toArray();
export const localPoint=(ship,p)=>vector(p).sub(vector(ship.pos)).applyQuaternion(basis(ship.q).conjugate()).toArray();

function anchorVelocity(ship,offset){
  return vector(ship.omega??zero).cross(offset).add(vector(ship.vel??zero));
}
export function velocity(ship,p,v=zero){
  const r=basis(ship.q);
  return vector(v).applyQuaternion(r).add(anchorVelocity(ship,vector(p).applyQuaternion(r))).toArray();
}
export function localVelocity(ship,p,v){
  const at=anchorVelocity(ship,vector(p).sub(vector(ship.pos)));
  return vector(v).sub(at).applyQuaternion(basis(ship.q).conjugate()).toArray();
}

// Fixed aperture only. Admission uses the interpolated plane crossing, never
// proximity or a rounded chart coordinate. Exclude tangency to the lip.
export function crossing(ship,gate,from,to,radius){
  if(!(ship.hp>0&&gate&&Number.isFinite(gate.radius)&&Number.isFinite(radius)&&radius>=0&&radius<gate.radius)||
      (ship.vel??zero).some(x=>x!==0)||(ship.omega??zero).some(x=>x!==0))return false;
  const centre=vector(gate.pos), normal=vector(gate.normal);
  const a=vector(localPoint(ship,from)).sub(centre);
  const b=vector(localPoint(ship,to)).sub(centre);
  const start=a.dot(normal), end=b.dot(normal);
  if(!(start>0&&end<=0))return false;
  return a.lerp(b,start/(start-end)).lengthSq()<(gate.radius-radius)**2;
}

// Serial identities are unique to the issuing carrier. The reserve list is
// supplied once at muster. Live battles issue no reserve authorisations.
const valid=id=>typeof id==='string'&&id.length>0&&id.length<=192;
const groups=['available','airborne','recovery','destroyed'];
export function createHangar(id,count,reserves=[]){
  if(!valid(id)||id.length>140||!Number.isSafeInteger(count)||count<0||count>64||
    !Array.isArray(reserves)||reserves.length>64||!reserves.every(valid))
    throw RangeError('Invalid complement');
  const initial=Array.from({length:count},(_,i)=>id+'/fighter/'+(i+1));
  if(new Set([...initial,...reserves]).size!==count+reserves.length)
    throw RangeError('Duplicate fighter');
  return {id,initial:Object.freeze(initial),reserves:Object.freeze([...reserves]),active:true,
    reinforcements:[],available:initial,airborne:[],recovery:[],destroyed:[],
    revision:0,events:Object.create(null)};
}

export function checkComplement(h){
  if(!h||!valid(h.id)||typeof h.active!=='boolean'||
    ![...groups,'initial','reinforcements','reserves'].every(key=>Array.isArray(h[key])))return false;
  const all=[...h.initial,...h.reinforcements], members=groups.flatMap(k=>h[k]);
  const issued=new Set(all);
  return h.initial.every((id,i)=>id===h.id+'/fighter/'+(i+1))&&
    h.reserves.every(valid)&&new Set([...h.initial,...h.reserves]).size===h.initial.length+h.reserves.length&&
    all.every(valid)&&issued.size===all.length&&members.length===all.length&&
    new Set(members).size===all.length&&members.every(id=>issued.has(id))&&
    h.reinforcements.every(id=>h.reserves.includes(id))&&
    (h.active||!h.available.length&&!h.recovery.length);
}

// Commit one event at its observed revision. A retry after a complete cycle
// still fails even when the aircraft is back in its original state.
export function transfer(h,id,action,eventId,expectedRevision,blocked=false){
  if(!valid(id)||!valid(eventId)||expectedRevision!==h.revision||
    Object.hasOwn(h.events,eventId)||!checkComplement(h))return false;
  const source=groups.find(key=>h[key].includes(id));
  let dest;
  if(action==='loss'){
    if(!source||source==='destroyed')return false;
    dest='destroyed';
  }else{
    if(!h.active||blocked!==false)return false;
    if(action==='launch'&&source==='available')dest='airborne';
    else if(action==='return'&&source==='airborne')dest='recovery';
    else if(action==='recover'&&source==='recovery')dest='available';
    else if(action==='reinforce'&&!source&&h.reserves.includes(id))dest='available';
    else return false;
    // Bound a sortie journal. Always leave capacity for final returns/losses.
    if(h.revision>=4096&&(action==='launch'||action==='reinforce'))return false;
  }
  if(source)h[source]=h[source].filter(s=>s!==id);
  else h.reinforcements=[...h.reinforcements,id];
  h[dest]=[...h[dest],id];
  h.events[eventId]={id,action,revision:++h.revision};
  return true;
}

export function destroyHangar(h){
  if(!h.active||!checkComplement(h))return false;
  let n=0;
  for(const id of [...h.available,...h.recovery]){
    let key;
    do key='carrier-loss/'+n++; while(Object.hasOwn(h.events,key));
    transfer(h,id,'loss',key,h.revision);
  }
  h.active=false;
  return true;
}
