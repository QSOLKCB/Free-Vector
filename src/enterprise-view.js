// SPDX-License-Identifier: Apache-2.0
// The real installations occupy enclosed bays in existing service buildings.
// Their gate-side cutaways are projected light, like the route markers.
import * as T from '../vendor/three/three.module.min.js';

const bays=['surface','refinery','workshop','warehouse','depot','complex'];
const ink=0x162737,steel=0x67849e,white=0xd3e4ec,gold=0xf4993d,blue=0x4485cb;

export function tenants(enterprise,station){
  if(!enterprise)return [];
  return bays.map(type=>enterprise.facilities[type+'/'+station]).filter(Boolean);
}

export function beaconColor(f){
  if(f.suspended||!f.condition)return 0xff6858;
  if(f.work.length)return 0x7bffb9;
  if(f.queue.length)return 0xffba48;
  return 0x71e7ff;
}

// Each plot is 100 by 80 by 50 local units. Origin on the rear left of
// the loading deck, the cargo door faces +Z. Reuse this recipe at both scales.
function plot(f,part){
  const light=beaconColor(f);
  const block=(x,y,z,w,h,d,color,finish='metal',form='block')=>
    part([x-w/2,y,z-d/2],[x+w/2,y+h,z+d/2],color,finish,form);
  function tank(x,z,h){
    block(x,6,z,17,h,17,steel,'metal','drum');
    block(x,h+6,z,18,4,18,gold,'hazard','drum');
    block(x,h+10,z,15,6,15,white,'metal','cap');
    block(x,h+16,z,5,3,5,light,'light','drum');
  }
  function hall(x,w,h){
    block(x,6,21,w,h,34,steel,'windows');
    block(x,h+6,21,w+2,3,36,white);
    block(x,6,39,w*.7,h*.69,2,ink);
    block(x,6+h*.69,40,w*.75,2,3,light,'light');
  }
  // Loading platform, striped lip, power bus and divided solar bank.
  block(50,0,25,98,6,48,ink,'pad');
  block(50,3,49,94,3,2,gold,'hazard');
  block(10,6,12,10,36,12,steel);
  for(let j=0;j<3;j++)block(10,22+8*j,14,16,7,12,blue,'solar');
  block(10,46,12,4,14,4,white);
  block(10,60,12,5,4,5,light,'light');
  switch(f.type){
    case 'surface':
      hall(43,40,29);
      tank(77,18,31);
      block(75,6,35,41,12,12,gold,'hazard');
      break;
    case 'refinery':
      for(const [x,h] of [[30,37],[51,55],[72,42]])tank(x,19,h);
      block(51,15,32,60,6,6,gold);
      break;
    case 'workshop':
      hall(57,68,32);
      for(let j=0;j<3;j++){
        block(36+j*21,41,19,12,10,23,blue,'solar');
        block(36+j*21,51,19,12,3,23,white);
      }
      break;
    case 'warehouse':
      for(const x of [38,76])hall(x,34,44);
      break;
    case 'depot':
      // Paired legs and a travelling hoist over the cargo handoff.
      for(const x of [30,85])block(x,6,22,7,51,10,gold,'hazard');
      block(57,57,22,78,7,14,white);
      block(57,33,22,3,24,3,steel);
      block(57,27,22,19,7,12,light,'light');
      break;
    case 'complex':
      hall(41,34,38);
      tank(70,19,50);
      tank(89,19,37);
      block(54,31,27,31,7,6,gold);
      break;
  }
  // A surveyed gallery, then an illuminated bridge and independent roof bays.
  // No part extends beyond the 100 × 80 × 50 concession envelope.
  if(f.site){
    const s=f.site;
    const paint=s.work?gold:s.modules.length?0x6fffc9:blue;
    for(const x of [22,94])block(x,6,43,3,64,3,paint,'light');
    block(58,70,43,75,2,4,paint,'hazard');
    for(const [i,key] of s.modules.entries()){
      block(30+17*i,72,39,14,key==='core'?7:4,13,paint,key==='core'?'windows':'solar');
    }
  }
  // The stock lamps represent occupied racks. They never hold another lot.
  const lots=Object.values(f.stock).reduce((a,b)=>a+b,0);
  for(let j=0;j<Math.min(4,lots);j++)block(15+j*22,6,45,17,9,8,j%2?gold:blue);
  for(let j=0;j<f.modules.length;j++)block(8+j*6,1,49,4,2,2,light,'light');
}

// Only the render list changes. Preserve the host's top, base, rear wall
// and side jambs. Nothing moves the public buildings, solids or apertures.
export function fitOut(boxes,enterprise,station,orbital=false){
  const rows=tenants(enterprise,station);
  if(!rows.length)return boxes;
  const host=boxes.filter(b=>orbital?b.role==='habitat':b.finish==='windows'&&b.max[1]-b.min[1]>=20)
    .sort((a,b)=>b.max[2]-a.max[2]||b.max[1]-a.max[1])[0];
  if(!host)throw Error('Missing industrial bay at '+station);
  const panels=boxes.filter(b=>b!==host);
  // Orbital panels are stored as float32 centre and span. A 1/128 m
  // endpoint lattice keeps both, including the half span, exact at 54 km.
  const map=point=>point.map((v,i)=>{
    const metres=host.min[i]+(host.max[i]-host.min[i])*v;
    return orbital?Math.round(metres*128)/128:metres;
  });
  const roles={hazard:'gantry',light:'reactor',solar:'array',windows:'habitat'};
  function put(a,b,paint=steel,finish='metal',form='solid'){
    const bounds={site:station,min:map(a),max:map(b)};
    panels.push(orbital?{...bounds,facility:'orbit',role:roles[finish]??'spine'}:
      {...bounds,form,finish,paint});
  }
  put([0,0,0],[1,.4,1],host.paint,host.finish,host.form);
  put([0,.95,0],[1,1,1],host.paint,host.finish,host.form);
  put([0,.4,0],[1,.95,.52],ink);
  for(const x of [0,.96])put([x,.4,.52],[x+.04,.95,1],gold,'hazard');
  for(const f of rows){
    // Printed plots are fixed to their physical lot even after a resale.
    const bay=bays.indexOf(f.type);
    const project=([x,y,z])=>[.05+.30*(bay%3+x/100),.4+.275*(Math.floor(bay/3)+y/80),.52+.47*z/50];
    plot(f,(a,b,...style)=>put(project(a),project(b),...style));
  }
  return panels;
}

// One batched, enlarged gate projection per occupied district. No ticker,
// client-side queues or allocation inside the draw loop.
export function cutaway(rows){
  const components=[];
  for(const [i,f] of rows.entries())plot(f,(a,b,paint)=>components.push({a,b,paint,i}));
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({
    transparent:true,opacity:.84,fog:false
  }),components.length);
  mesh.name='Enterprise · '+rows[0].station;
  const transform=new T.Matrix4(),color=new T.Color();
  const scale=Math.min(1.2,3.6/rows.length)/100;
  for(const [index,{a,b,paint,i}] of components.entries()){
    const mid=a.map((v,k)=>(v+b[k])*.5);
    transform.makeScale(...b.map((v,k)=>(v-a[k])*scale));
    transform.setPosition((mid[0]+100*(i-rows.length*.5))*scale,
      (mid[1]-40)*scale,(mid[2]-25)*scale);
    mesh.setMatrixAt(index,transform);
    mesh.setColorAt(index,color.setHex(paint));
  }
  mesh.rotation.set(.23,-.08,0);
  return mesh;
}
