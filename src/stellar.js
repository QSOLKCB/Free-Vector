// SPDX-License-Identifier: Apache-2.0
// Each chart is local to its station. The atlas is topology, never a metric
// space shared between stars. Coordinates are east, up, south in metres.
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {WORLDS} from './worlds.js';

export const STELLAR_VERSION=1;
function freeze(x){
  if(x&&typeof x==='object'&&!Object.isFrozen(x)){
    for(const child of Object.values(x))freeze(child);
    Object.freeze(x);
  }
  return x;
}
const bodies=(...pairs)=>pairs.map(([id,name])=>({id,name}));
function system(id,name,star,body,list,station,label,color,security,description,resources){
  return {id,name,star,body,bodies:list,color,security,description,resources,
    station:{id:station,name:label,pos:[0,0,0],normal:[0,0,-1],radius:275},
    gates:[],sites:[],rocks:[],convoy:{from:[-2700,50,-3200],to:[1800,50,-1300]}};
}
const reach=system('reach','Reach','Cinder Sun','Cinder Reach',
  Object.values(WORLDS).map(({id,name})=>({id,name})),
  'cinderEast','Sawtooth Yards','#59ddfc','Patrolled',
  'Seven worlds supply the yard. Carry Hull Alloys out to Lyra.',
  ['Hull Alloys','Machine Parts','Water Ice']);
const lyra=system('lyra','Lyra','Lyra A','Rime',
  bodies(['rime','Rime'],['tulle','Tulle']),
  'lyraSpindle','Spindle Refinery','#ffb761','Escorted',
  'Refinery arcs above Rime. Sell alloys here and haul Fuel Cells to Veil.',
  ['Fuel Cells','Volatile ice','Industrial feedstock']);
const veil=system('veil','Veil','Veil Binary','Ione',
  bodies(['ione','Ione'],['moth','Moth'],['quiet','Quiet']),
  'veilVault','Vault Array','#cc9aff','Frontier',
  'The arrays need Fuel Cells. Recover lost surveys and export Quantum Circuits.',
  ['Quantum Circuits','Phase Crystals','Rare silicates']);

function link(a,b,normal,cost,heavy){
  const id=(x,y)=>'jump:v1/'+x.id+'/'+y.id;
  for(const [s,d,n,fee] of [[a,b,normal,cost],[b,a,[0,0,-1],0]]){
    s.gates.push({id:id(s,d),from:s.id,to:d.id,arrivalId:id(d,s),normal:n,
      pos:n.map(v=>v*5000),radius:heavy?360:160,heavy,cost:fee});
  }
}
link(reach,lyra,[0,0,-1],40,true);
link(lyra,veil,[.8,0,-.6],60,false);

function field(s,names,side){
  // Keep a clear corridor around every direct approach. The dense bank
  // lies outside the surveyed routes, with a second shelf above the lane.
  const positions=[[-630,140,-2940],[-1950,-330,-3950],[-2310,490,-2200],
    [1230,640,-3520],[1700,-470,-1720]];
  s.sites=['beacon','distress','wreck','deposit','waypoint'].map((kind,i)=>({
    id:'survey:v1/'+s.id+'/'+kind,name:names[i],kind,reward:[65,155,110,90,75][i],
    pos:positions[i].map((v,k)=>k===0?side*v:v)
  }));
  for(let i=0;i<26;i++){
    const angle=i*2.3999632297;
    const y=(i%5-2)*235;
    const pos=i<18?[-side*(3280+Math.round(400*Math.cos(angle))),y,-950-i*245]:
      [2950-(i-18)*570,1730+Math.round(360*Math.sin(angle)),-3660+Math.round(740*Math.cos(angle))];
    s.rocks.push({id:'reef:v1/'+s.id+'/'+i,pos,radius:72+(i*53%98)});
  }
}
field(reach,['Meridian buoy','Pilgrim SOS','Wreck of Sable','Copper bloom','Third watch'],1);
field(lyra,['Rime sounder','Drifting tender','Empty spindle','Ice chimney','Hidden anchorage'],1);
field(veil,['Binary echo','Orphan cable','Silent cutter','Prism vein','Quiet node'],-1);
export const SYSTEMS=freeze({reach,lyra,veil});

const known=id=>typeof id==='string'&&Object.hasOwn(SYSTEMS,id);
export function gateFor(from,to){
  return known(from)&&known(to)?SYSTEMS[from].gates.find(g=>g.to===to)??null:null;
}

// Breadth first, with declared gate order breaking equal-hop ties. A quoted
// route is a sequence of independent departures, paid on successful docking.
export function planRoute(from,to,heavy=false){
  const fail=reason=>({ok:false,reason,gates:[],cost:0});
  if(!known(from)||!known(to))return fail('Unknown system · select a charted destination.');
  const queue=[{id:from,gates:[],cost:0}],seen=new Set([from]);
  for(const {id,gates,cost} of queue){
    if(id===to)return {ok:true,reason:'',gates,cost};
    for(const gate of SYSTEMS[id].gates){
      if(seen.has(gate.to)||(heavy&&!gate.heavy))continue;
      seen.add(gate.to);
      queue.push({id:gate.to,gates:[...gates,gate],cost:cost+gate.cost});
    }
  }
  return fail(heavy?'Light aperture only · return to Sawtooth and board a regular ship.':'No connected route.');
}

// R is a proper yaw about local up, including at antipodal gates. Rotate
// the residual crossing distance as well as the transverse displacement.
// No origin drift, rotation rate, coordinate scaling or exit speed override.
export function mapFrame(gate,{pos,vel,q}){
  const g=gateFor(gate?.from,gate?.to),h=gateFor(gate?.to,gate?.from);
  const valid=(v,n)=>Array.isArray(v)&&v.length===n&&Array.from(v).every(Number.isFinite);
  if(!g||g.id!==gate.id||g.arrivalId!==h?.id||!valid(pos,3)||!valid(vel,3)||
      !valid(q,4)||Math.abs(Math.hypot(...q)-1)>1e-6)throw RangeError('Invalid gate frame.');
  const a=g.normal,b=h.normal;
  const yaw=Math.atan2(a[0]*b[2]-a[2]*b[0],-a[0]*b[0]-a[2]*b[2]);
  const r=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw);
  return {pos:new Vector3(...pos).sub(new Vector3(...g.pos)).applyQuaternion(r).add(new Vector3(...h.pos)).toArray(),
    vel:new Vector3(...vel).applyQuaternion(r).toArray(),
    q:r.multiply(new Quaternion(...q)).normalize().toArray()};
}
