// SPDX-License-Identifier: Apache-2.0
import {MATERIALS} from './industry.js';

// Flight instruments are observers. A chart pin owns a copy of the physical
// point. It cannot grant an assay, open a contract or replace the dock.
export const seamTint='#ffd184';
export function chartDeposits(g){
  const domain=g.pos[1]>=10000?'orbit':'surface';
  return g.prospect?.sites.filter(s=>s.domain===domain)??[];
}
export function depositPin(s){
  return {name:s.name,pos:s.pos.slice(),deposit:s.id};
}
export function nextDeposit(g){
  const distance=s=>Math.hypot(s.pos[0]-g.pos[0],s.pos[1]-g.pos[1],s.pos[2]-g.pos[2]);
  const list=chartDeposits(g).sort((a,b)=>distance(a)-distance(b));
  if(!list.length)return null;
  const chosen=list.findIndex(s=>s.id===g.waypoint?.deposit);
  return depositPin(list[(chosen+1)%list.length]);
}
export function assay(s){
  return s.scanned?MATERIALS[s.mineral].name.toUpperCase()+' G'+s.grade+' · '+s.remaining+'/'+s.initial:'UNSCANNED';
}
export function hexagon(path,x,y,r,color){
  const a=.87*r,b=r/2;
  const outline=[x-r,y,x-b,y-a,x+b,y-a,x+r,y,x+b,y+a,x-b,y+a,x-r,y];
  path(outline,'#041422',4);
  path(outline,color,2);
}
