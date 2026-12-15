// SPDX-License-Identifier: Apache-2.0
// One metric construction plan for visible panels, local contact and sockets.
import {Quaternion, Vector3} from '../vendor/three/three.core.min.js';
import {CAPTAIN_ENVELOPES} from './fleet-geometry.js';
import {HULL} from './hull.js';

const classic={radius:9.3,boxes:HULL};
const basis=[[1,0,0],[0,1,0],[0,0,1]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const axisProduct=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const rotate=(v,q)=>new Vector3(...v).applyQuaternion(q).toArray();
function bounds(ship){
  return ship.hull==='fighter'?(CAPTAIN_ENVELOPES[ship.airframe]??classic):HULLS[ship.hull];
}

// Point sweep in a fixed vessel frame. Use the previous centre for translation
// over a tick. A positive pad expands each face in local metres.
export function segmentHit(ship,from,to,pad=0,previous=ship.pos){
  const {boxes,radius}=bounds(ship);
  // A rotated pad cube can add its half-diagonal along a world axis.
  const limit=radius+Math.sqrt(3)*pad+1e-8;
  for(let i=0;i<3;i++){
    const lo=from[i]-previous[i],hi=to[i]-ship.pos[i];
    if(Math.min(lo,hi)>limit||Math.max(lo,hi)< -limit)return null;
  }
  const inverse=new Quaternion().fromArray(ship.q).conjugate();
  const a=rotate(diff(from,previous),inverse);
  const b=rotate(diff(to,ship.pos),inverse);
  const d=diff(b,a);
  let hit=null;
  // Closed faces, including a stationary segment. Equal times use plan order.
  outer:for(const box of boxes){
    let t=0,end=1;
    for(let k=0;k<3;k++){
      const left=box.min[k]-pad-a[k],right=box.max[k]+pad-a[k];
      if(!d[k]){
        if(left>0||right<0)continue outer;
      }else{
        t=Math.max(t,(d[k]>0?left:right)/d[k]);
        end=Math.min(end,(d[k]>0?right:left)/d[k]);
        if(t>end)continue outer;
      }
    }
    if(!hit||t<hit.t)hit={t,box,system:box.system??null};
  }
  return hit;
}

function support(v,{min,max}){
  return v[0]*(v[0]<0?min[0]:max[0])+v[1]*(v[1]<0?min[1]:max[1])+v[2]*(v[2]<0?min[2]:max[2]);
}

// Swept separating-axis test for two translating compound bodies. A caller
// sweeping rotations can bound the additional excursion with rotationPad.
export function shipsContact(a,b,prevA=a.pos,prevB=b.pos,rotationPad=0){
  const left=bounds(a),right=bounds(b);
  if(left.radius<right.radius)return shipsContact(b,a,prevB,prevA,rotationPad);
  const start=diff(prevB,prevA),end=diff(b.pos,a.pos),delta=diff(end,start);
  const range=left.radius+right.radius+rotationPad;
  for(let i=0;i<3;i++)if(Math.min(start[i],end[i])>range||Math.max(start[i],end[i])< -range)return false;
  const axes=s=>{
    const q=new Quaternion().fromArray(s.q);
    return basis.map(v=>rotate(v,q));
  };
  const A=axes(a),B=axes(b);
  // A swept sphere around the smaller ship cheaply rejects distant ribs
  // of a large vessel. Test only the surviving pairs on the full 15 axes.
  const reach=right.radius+rotationPad+.00001;
  const lo=A.map(v=>Math.min(dot(start,v),dot(end,v))-reach);
  const hi=A.map(v=>Math.max(dot(start,v),dot(end,v))+reach);
  function planesForPair(){
    return [...A,...B,...A.flatMap(x=>B.map(y=>axisProduct(x,y)))].filter(v=>dot(v,v)>1e-24)
      .map(v=>{
        const u=A.map(x=>dot(v,x)),w=B.map(y=>dot(v,y));
        return {a:u,b:w,negA:u.map(x=>-x),negB:w.map(x=>-x),offset:dot(start,v),
          speed:dot(v,delta),pad:Math.sqrt(dot(v,v))*(rotationPad+1e-8)};
      });
  }
  let planes;
  for(const i of left.boxes){
    if(i.max[0]<lo[0]||i.min[0]>hi[0]||i.max[1]<lo[1]||i.min[1]>hi[1]||i.max[2]<lo[2]||i.min[2]>hi[2])continue;
    planes??=planesForPair();
    next:for(const j of right.boxes){
      let enter=0,exit=1;
      for(const p of planes){
        const lo=-support(p.negA,i)-support(p.b,j)-p.offset-p.pad;
        const hi=support(p.a,i)+support(p.negB,j)-p.offset+p.pad;
        if(!p.speed){
          if(lo>0||hi<0)continue next;
        }else{
          enter=Math.max(enter,(p.speed>0?lo:hi)/p.speed);
          exit=Math.min(exit,(p.speed>0?hi:lo)/p.speed);
          if(enter>exit)continue next;
        }
      }
      return true;
    }
  }
  return false;
}

function seal(o){
  if(!o||typeof o!=='object'||Object.isFrozen(o))return o;
  for(const value of Object.values(o))seal(value);
  return Object.freeze(o);
}

function plan(name,role,hp,shield,cargo,paint){
  const boxes=[],mounts=[],systems=[];
  const hull={name,role,hp,shield,cargo,paint,boxes,mounts,systems};
  // Dimensions in full metres. Derive targets directly from exposed parts.
  function part(role,x,y,z,w,h,d,system){
    const pos=[x,y,z],size=[w,h,d];
    const min=pos.map((a,i)=>a-size[i]/2);
    const max=pos.map((a,i)=>a+size[i]/2);
    boxes.push({role,min,max,...(system?{system}:{})});
    if(system)systems.push({id:system,pos});
  }
  const mount=(id,kind,pos,normal)=>mounts.push({id,kind,pos,normal});
  function turret(x,y,z,side=1,r=8){
    const id='turret'+mounts.filter(m=>m.kind==='turret').length;
    part('socket',x,y+side*.2*r,z,2.5*r,.4*r,2.8*r);
    part('turret',x,y+side*.95*r,z,2*r,1.1*r,2*r,id);
    mount(id,'turret',[x,y+side*(1.5*r+3),z],[0,side,0]);
  }
  function end(){
    hull.radius=Math.max(...boxes.map(({min,max})=>
      Math.hypot(...min.map((x,i)=>Math.max(Math.abs(x),Math.abs(max[i]))))));
    return seal(hull);
  }
  return {hull,part,mount,turret,end};
}

function build(id,spec){
  const [name,role,hp,shield,cargo,paint,l,w,h,span,slots]=spec;
  const {hull,part,mount,turret,end}=plan(name,role,hp,shield,cargo,paint);
  // A tapering spine, keel, three stepped decks and an exposed power plant.
  part('keel',0,-.3*h,0,1.32*w,1.74*h,1.65*l);
  part('spine',0,0,.08*l,2*w,2*h,1.41*l);
  part('armour',0,0,-.64*l,1.48*w,1.55*h,.46*l);
  part('stripe',0,.06*h,-.898*l,w,1.12*h,.1*l);
  part('barrel',0,0,-.967*l,.52*w,.53*h,.066*l);
  mount('bow','forward',[0,0,-l-2],[0,0,-1]);
  part('reactor',0,-1.48*h,.27*l,1.08*w,.65*h,.22*l,'reactor');
  part('shield',0,1.31*h,-.17*l,w,.66*h,.2*l,'shield');
  part('bridge',0,1.38*h,.38*l,1.08*w,.85*h,.3*l);
  part('visor',0,1.95*h,.35*l,1.5*w,.42*h,.23*l);
  part('mast',0,2.48*h,.39*l,.22*w,.84*h,.03*l);
  part('sensor',0,3.06*h,.39*l,.86*w,.36*h,.09*l,'sensor');
  part('turbine',0,0,.82*l,1.37*w,1.76*h,.16*l);
  part('engine',0,0,.94*l,1.15*w,1.5*h,.12*l,'engine');
  turret(0,h,-.49*l,1,Math.min(11,.113*l));
  turret(0,-1.17*h,-.46*l,-1,Math.min(11,.103*l));
  for(const s of [-1,1]){
    // Feed the outriggers from the spine, leaving the outboard corridors open.
    part('deck',s*.51*span,0,.035*l,span*.99,1.16*h,.28*l);
    const out=span-w*.46;
    switch(id){
      case 'shrike': // swept fork with two narrow aft fins
        part('stripe',s*out,0,.24*l,.86*w,1.37*h,.66*l);
        part('armour',s*span*.66,0,.4*l,.69*w,1.25*h,.69*l);
        part('fin',s*span*.67,.83*h,.55*l,.163*w,1.51*h,.29*l);
        break;
      case 'longhaul': // stacked containers carried in external saddles
        part('stripe',s*w,0,0,1.54*w,2.02*h,1.26*l);
        for(let i=-2;i<=2;i++)for(const deck of [-1,1])
          part((i+deck)%3?'cargo':'freight',s*1.38*w,deck*.59*h,i*.256*l,1.28*w,1.11*h,.23*l);
        part('girder',s*1.28*w,0,.65*l,1.49*w,2.63*h,.05*l);
        break;
      case 'resolute': // long broadside rails and a cutaway stern
        part('armour',s*out,0,-.11*l,.84*w,1.5*h,1.22*l);
        part('stripe',s*out,0,-.76*l,.53*w,1.1*h,.12*l);
        part('girder',s*.7*span,0,-.55*l,.52*span,.93*h,.14*l);
        part('turbine',s*out,0,.565*l,.78*w,1.21*h,.17*l);
        part('drive',s*out,0,.68*l,.62*w,1.07*h,.065*l);
        break;
      case 'ironclad': // split lance bows
        part('deck',s*.63*span,0,-.36*l,.72*span,1.61*h,1.08*l);
        part('stripe',s*out,0,-.895*l,.79*w,1.26*h,.155*l);
        part('armour',s*1.08*w,0,.29*l,.86*w,1.83*h,.83*l);
        break;
      case 'vanguard': // transverse hammerhead and deep dorsal batteries
        part('armour',s*.55*span,0,-.53*l,.97*span,1.4*h,.37*l);
        part('stripe',s*.79*span,0,-.3*l,.52*w,1.25*h,.96*l);
        part('fin',s*.8*span,0,-.59*l,.17*w,2.91*h,.18*l);
        break;
      case 'dreadstar': // ribbed citadel, three engine housings
        part('deck',s*.66*span,0,0,.747*span,1.92*h,1.41*l);
        for(let i=-3;i<=3;i++)part('rib',s*.7*span,0,i*.197*l,.61*span,2.36*h,.066*l);
        part('stripe',s*.68*span,0,-.746*l,.53*span,1.73*h,.14*l);
        part('turbine',s*.65*span,0,.751*l,.48*span,1.74*h,.24*l);
        part('drive',s*.65*span,0,.89*l,.41*span,1.5*h,.057*l);
        break;
    }
    // Outer rails and proud ports give the broadside its full lateral arc.
    part('battery',s*span,0,.04*l,.32*w,1.02*h,.62*l);
    for(let i=-1;i<=1;i++){
      const z=(.04+.2*i)*l;
      part('barrel',s*(span+.25*w),0,z,.2*w,.53*h,.09*l);
      mount('beam'+s+'/'+i,'broadside',[s*(span+.35*w+2),0,z],[s,0,0]);
    }
    if(slots>=4)slots===8?turret(s*.85*span,1.18*h,0,1,12):turret(s*span,.51*h,.086*l,1,w*.15);
    if(slots>=6)slots===8?turret(s*.85*span,-1.18*h,-.197*l,-1,12):turret(s*span,-.51*h,-.16*l,-1,w*.15);
    if(slots>=8)turret(s*.68*span,1.18*h,.39*l,1,12);
    for(let i=0;i<3;i++)part('vent',s*.95*w,.76*h,(.29+.12*i)*l,.36*w,.34*h,.072*l);
  }
  return end();
}

function ark(){
  const {hull,part,mount,turret,end}=plan('Dawn Ark','Carrier',1350,140,0,0xfbb843);
  hull.gate={pos:[0,0,-350],normal:[0,0,-1],radius:65};
  // An open, bidirectional keel trench, with a command island to starboard.
  part('hangar',0,-80,0,230,26,700);
  part('armour',0,83,25,208,32,590);
  part('bay',0,75,-295,132,16,54,'launch');
  part('reactor',0,-111,80,83,36,109,'reactor');
  part('shield',0,115,-82,64,32,53,'shield');
  part('bridge',90,126,89,62,69,154);
  part('visor',90,167,72,80,21,84);
  part('mast',90,196,94,12,42,14);
  part('sensor',90,220,94,58,15,25,'sensor');
  part('engine',0,84,331,84,38,41,'engine');
  for(const s of [-1,1]){
    part('spine',s*100,0,0,63,192,684);
    part('stripe',s*91,0,-343,48,148,14);
    part('armour',s*142,0,48,58,117,504);
    part('turbine',s*116,0,299,80,176,71);
    for(const y of [-41,41])part('drive',s*116,y,341,65,67,18);
    for(let i=-2;i<=2;i++)part('rib',s*143,0,108*i,71,146,35);
    for(let i=-1;i<=1;i++){
      const z=108*i;
      part('barrel',s*188,0,z,28,20,22);
      mount('beam'+s+'/'+i,'broadside',[s*205,0,z],[s,0,0]);
    }
    for(const y of [-1,1])for(const z of [-216,216])turret(s*148,y*73,z,y,12);
  }
  mount('bow','forward',[-91,0,-352],[0,0,-1]);
  return end();
}

function berth(){
  const {hull,part,end}=plan('External slip','Mooring',1e6,1e5,0,0xf5b343);
  hull.gate={pos:[0,0,0],normal:[0,0,-1],radius:275};
  for(const s of [-1,1]){
    part('spine',s*325,0,0,74,734,108);
    part('stripe',0,s*325,0,584,44,66);
    part('girder',s*374,0,0,65,932,50);
    for(const y of [-305,305]){
      part('visor',s*320,y,0,85,96,196);
      part('deck',s*320,y,-119,75,72,42);
    }
    for(let i=-2;i<=2;i++)part('rib',s*351,i*102,0,111,54,143);
  }
  return end();
}

export const HULLS=seal({
  fighter:{name:'Kestrel 07',role:'Fighter',hp:100,shield:20,cargo:14,radius:9.3,
    boxes:HULL,systems:[],mounts:[{id:'nose',kind:'forward',pos:[0,-.09,-8.35],normal:[0,0,-1]}]},
  // Name, role, hull, sector, hold, livery, half-length, core, deck, span, turrets.
  shrike:build('shrike',['Shrike','Corvette',390,65,48,0xf14c19,78,14,8,34,2]),
  longhaul:build('longhaul',['Longhaul','Heavy transport',500,60,168,0xffa327,119,25,19,55,2]),
  resolute:build('resolute',['Resolute','Frigate',680,90,94,0x0fd2c8,151,25,15,75,4]),
  ironclad:build('ironclad',['Ironclad','Destroyer',820,98,38,0x938bff,173,30,21,77,4]),
  vanguard:build('vanguard',['Vanguard','Cruiser',1100,120,72,0x2ca5fc,210,43,27,121,6]),
  dreadstar:build('dreadstar',['Dreadstar','Battleship',1750,160,52,0xf3c779,295,58,36,144,8]),
  ark:ark(),berth:berth()
});
