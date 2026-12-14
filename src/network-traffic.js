// SPDX-License-Identifier: Apache-2.0
// Charter-only orbital activity. The traffic clock cannot dispatch market
// stock. A wreck can earn normal pilot salvage only through a swept pickup.
import { ORBIT_FLOOR } from './orbit.js';
import { spawn } from './squadron.js';
import { orbitalFreight } from './freight.js';
import { boxSweep } from './hull.js';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const inBelt=g=>g.network.field.half.every((h,i)=>Math.abs(g.network.field.pos[i]-g.pos[i])<=h+450);

// Retain the Ascension picket and recovery corridor on the planet side
// of the relay. The new patrols cover the northbound routes and belt.
export function inNetwork(g){
  if(!g.network||!g.career||g.pos[1]<ORBIT_FLOOR)return false;
  const relay=g.orbit.station;
  if(g.pos[2]>relay.pos[2]-740){
    return g.career.from==='orbit'&&g.network.stations.some(s=>s.id===g.career.to)&&
      distance(relay.pos,g.pos)<2500;
  }
  if(inBelt(g))return true;
  return g.network.lanes.some(({start,normal,length})=>{
    const d=normal.reduce((sum,v,i)=>sum+v*(g.pos[i]-start[i]),0);
    const t=Math.max(0,Math.min(length,d));
    return distance(g.pos,start.map((x,i)=>x+t*normal[i]))<4800;
  });
}

// Promote a scheduled hull once. Retirement (including loss) cannot reset
// damage by promoting the same departure on the next circuit. Only one
// high-water mark per timetable slot is needed, regardless of flight time.
export function meetTraffic(g){
  const c=g.combat;
  const admitted=g.living.admitted??=Array(36).fill(-1);
  let merchants=c.allies.filter(t=>t.service&&t.hp&&!t.arrived).length;
  if(merchants>=2)return;
  const occupied=c.allies.concat(c.objects).filter(t=>t.air&&t.hp);
  for(const trip of orbitalFreight(g)){
    const {slot,serial,pos,destination,id}=trip;
    if(admitted[slot]>=serial||trip.d<650||trip.d>5600||distance(pos,destination)<450)continue;
    // Leave a merchant on its timetable if the aircraft slot is occupied.
    // No ad-hoc climbing off the scheduled centreline at activation.
    if(occupied.some(t=>distance(t.pos,pos)<t.radius+70)||
      boxSweep(g.boxes,pos,destination,trip.radius+20)!==null)continue;
    const ship=spawn(g,{...trip,slot:0,order:'transit',cargoId:'manifest:'+id});
    if(!ship)break;
    admitted[slot]=serial;
    ship.service=trip.service;
    ship.from=trip.from;
    ship.to=trip.to;
    occupied.push(ship);
    // A private explorer flies alone. Reserve slots for dispatch support.
    if(trip.service!=='explorer'&&c.allies.filter(t=>t.hp).length<6){
      const guard=spawn(g,{id:id+'/guard',name:'Skua escort',ally:true,kind:'interceptor',
        order:'escort',pos:[pos[0]+205,pos[1]+120,pos[2]+180],vel:trip.vel});
      if(guard){
        guard.escortId=id;
        occupied.push(guard);
      }
    }
    if(++merchants===2)break;
  }
}

function raider(g,squad,gang,slot,kind,pos,raid){
  const t=spawn(g,{id:squad+'/'+slot,squad,kind,slot,pos,
    order:raid?'raid':'intercept',name:gang==='cutters'?'Cutter Shrike':'Veil Jackal'});
  if(t){
    t.faction='faction:v1:'+gang;
    t.pirate=gang;
  }
  return t;
}

// Reuse an existing dispatch budget. Customs patrols and ambushes replace
// a wave rather than running a second director. Damaged pilots still get
// the normal relief cache and temporary reprieve.
export function networkDispatch(g,nose,rangePoint,slots,hash){
  const c=g.combat, wave=g.living.wave;
  const belt=inBelt(g);
  const terminal=g.network.stations.find(s=>distance(s.pos,g.pos)<3900);
  const freighter=c.allies.find(t=>t.service&&t.hp&&!t.arrived&&distance(t.pos,g.pos)<4600);
  const payload=Object.values(g.captain.cargo).reduce((n,x)=>n+x,0)+(g.captain.mission?.qty??0);
  const loaded=payload>=3;
  const gang=belt||(!freighter&&hash%2===0)||loaded&&wave%2===0?'veil':'cutters';
  const squad=['corsair:v1:'+g.seed,g.worldId,wave,gang].join('/');
  // A station pair defends the approach even when the pilot disengages.
  if(terminal&&c.allies.filter(t=>t.hp&&!t.service).length<4){
    const patrol='customs:v1/'+terminal.id+'/'+wave;
    const [x,y,z]=terminal.pos;
    for(const hand of [-1,1])spawn(g,{id:patrol+'/'+hand,name:'Customs Skua',
      kind:'interceptor',ally:true,order:'patrol',squad:patrol,slot:hand<0?0:1,
      pos:[x+hand*620,y-180,z+930]});
  }
  if(!belt&&wave>1&&wave%({frontier:3,hostile:5,warzone:7})[c.density]===0)
    return {type:'watch',speaker:'Dispatch',code:'station',text:'Patrol holding. Keep the blue channels open.'};
  // A Cutter sortie prioritises a real commercial target. A Veil flight
  // favours loaded pilots, or lurks beside the abandoned belt. Higher
  // densities add wingmen but never exceed the original active cap.
  const raid=gang==='cutters'&&freighter;
  let boarded=false,attacking=false;
  for(let i=0;i<slots;i++){
    const flank=i%2?1:-1;
    if(i===0&&raid){
      const [x,y,z]=freighter.pos;
      boarded=!!raider(g,squad,gang,i,'interceptor',[x+flank*720,y+465,z-625],true);
      if(boarded)continue;
    }
    const kind=i===0?'scout':i===2||belt&&i===1?'heavy':'interceptor';
    const pos=rangePoint(g,nose,1650+i*215,i?flank*410:0,i?-170:0);
    if(raider(g,squad,gang,i,kind,pos,false))attacking=true;
  }
  if(boarded)return {type:'convoy',speaker:freighter.name,code:'mayday',text:'Cutters on our tail! Cover our run to '+freighter.to+'.'};
  if(!attacking)return {type:'watch',speaker:'Dispatch',code:'station',text:'Patrol in position. Trade routes open.'};
  const text=belt?'Veil ambush in '+g.network.field.name+'. Watch the rocks.':
    gang==='cutters'?'Cutter flight closing. Stay on course or break away.':
    loaded?'Veil interceptors are tracking your cargo.':'Veil raiders off the lane. Keep moving.';
  return {type:'ambush',speaker:'Kite',code:'contact',text};
}
