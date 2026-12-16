// SPDX-License-Identifier: Apache-2.0
// One economic departure, one analytic path. Never register a projection
// as an ambient service, collision object, combat target or salvage source.
import {convoyCover} from './admiral.js';
import {directedLane,networkChart} from './orbital-layout.js';

const HZ=120,MAX_STEP=800/HZ;
const ENTER=428,EXIT=1358,MOOR=1790;
const FORMATION=1000;
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const add=(a,b,t=1)=>a.map((x,i)=>x+b[i]*t);

// East ↔ West is the same 11.2 km chord in every network. The two
// separated offsets also lie in the planes of both service apertures.
function track(lane,tick){
  const d=tick<ENTER?2500*(tick/ENTER-1):tick<EXIT?
    lane.length*(tick-ENTER)/(EXIT-ENTER):
    lane.length+2500*Math.min(1,(tick-EXIT)/(MOOR-EXIT));
  const side=lane.normal[0];
  return add(add(lane.start,lane.normal,d),[0,111,42.18],side);
}

function ringSample(sample,lane,ring){
  if(!Array.isArray(sample)||sample.length!==4||!sample.every(Number.isFinite))return false;
  const [tick,...point]=sample;
  return Number.isSafeInteger(tick)&&tick>0&&tick<=1515&&
    Math.abs(dot(sub(point,ring),lane.normal))<1e-6&&distance(point,ring)<=lane.radius+1e-6&&
    distance(point,track(lane,tick))<=FORMATION;
}

// The live detector retains the two swept hoop intersections. Receipt
// validation checks their independent geometry and reachable timeline.
// One tick of slack covers independently rounded crossing sample times.
export function verifyGuard(p,leg){
  const job=p.merchant?.job,guard=leg?.guard;
  if(job?.kind!=='escort'||!guard||typeof guard!=='object'||Array.isArray(guard)||
     Object.keys(guard).length!==3||guard.shipment!==job.shipment||
     !Number.isSafeInteger(leg.ticks)||![job.from,job.to].includes(leg.to))return false;
  const chart=networkChart(p.world);
  const from=chart.stations.find(s=>s.id===job.from),dock=chart.stations.find(s=>s.id===leg.to);
  const lane=directedLane(chart,job.from,job.to);
  if(!from||!dock||!lane||!ringSample(guard.entry,lane,lane.start)||
    !ringSample(guard.exit,lane,lane.end))return false;
  const [a,...enter]=guard.entry,[b,...leave]=guard.exit;
  return a<b&&b<leg.ticks&&distance(from.pos,enter)<=a*MAX_STEP+1e-6&&
    distance(enter,leave)<=(b-a+1)*MAX_STEP+1e-6&&
    distance(leave,dock.pos)<=dock.radius+(leg.ticks-b+1)*MAX_STEP+1e-6;
}

const BREAK=1516,SCOPE=7200;
const onWatch=(g,shipment)=>g.captain.merchant.job?.kind==='escort'&&
  g.captain.merchant.job.shipment===shipment;

function crossing(g,previous,lane,ring){
  const start=dot(sub(previous,ring),lane.normal);
  const step=sub(g.pos,previous),d=dot(step,lane.normal);
  if(start>=0||start+d<0)return null;
  const sample=[g.tick,...add(previous,step,-start/d)];
  return ringSample(sample,lane,ring)?sample:null;
}

// A protected watch requires an uninterrupted lane engagement, independent
// of visibility or camera position. The same check works in Peaceful.
export function guardTick(g,previous){
  const job=g.captain.merchant.job,leg=g.career;
  if(job?.kind!=='escort'||leg.guard?.exit||g.tick>=BREAK)return;
  for(const e of g.events){
    if(e.from!==job.from||e.to!==job.to)continue;
    const lane=directedLane(g.network,job.from,job.to);
    if(e.type==='laneEnter'){
      const entry=crossing(g,previous,lane,lane.start);
      if(entry)leg.guard={shipment:job.shipment,entry};
    }else if(e.type==='laneExit'&&leg.guard){
      const exit=distance(e.pos,g.pos)===0&&crossing(g,previous,lane,lane.end);
      if(exit)leg.guard.exit=exit;
      else delete leg.guard;
    }
  }
}

// Exactly one live row per direction can be present in the local patch.
// An unloaded row owns the same custody. Never accrue progress on redraw.
export function merchantTraffic(g){
  const m=g.captain?.merchant;
  if(!g.network||!m||g.pos[1]<16000)return [];
  const rows=[];
  for(const s of m.transit){
    const lane=directedLane(g.network,s.from,s.to);
    if(!lane)continue;
    const watch=onWatch(g,s.id);
    const protectedRun=!!convoyCover(g.captain,s)||watch&&g.career.guard?.shipment===s.id&&!!g.career.guard.exit;
    const lost=s.threat&&g.tick>=BREAK&&!protectedRun;
    const pos=track(lane,lost?BREAK:g.tick);
    if(distance(g.pos,pos)>SCOPE)continue;
    const phase=lost?'lost':g.tick>=MOOR?'moored':g.tick>=EXIT?'approach':
      g.tick>=ENTER?'lane':'departure';
    const vel=lost||g.tick>=MOOR?[0,0,0]:sub(track(lane,g.tick+1),pos).map(n=>n*HZ);
    const destination=g.network.stations.find(port=>port.id===s.to).name;
    rows.push({...s,watch,protectedRun,pos,vel,phase,destination,axis:lane.normal[0],
      remaining:Math.max(0,BREAK-g.tick),age:lost?g.tick-BREAK:0});
  }
  return rows;
}

// At most four auxiliary silhouettes. A wing follows the local flight and
// patrols use the same directed chord as the packet they can accompany.
export function wingTraffic(g){
  const roster=g.captain?.command?.roster;
  if(!roster||!g.network||g.pos[1]<16000)return [];
  const rows=[];
  for(const r of roster){
    const a=r.order;
    if(a?.phase!=='deployed'||a.facility)continue;
    const origin=g.network.stations.find(s=>s.id===a.from);
    if(!origin)continue;
    const other=g.network.stations.find(s=>s.id!==a.from);
    const lane=other&&directedLane(g.network,a.from,other.id);
    if(!lane)continue;
    const escort=a.duty==='escort',patrol=a.duty==='patrol';
    const wing=a.duty==='form'&&a.from===g.captain.station;
    const centre=wing?g.pos:track(lane,escort||patrol||a.from!==a.to?g.tick:0);
    const pos=add(centre,[0,48+rows.length*44,wing?92:142]);
    if(distance(g.pos,pos)<=SCOPE)rows.push({pos,serial:r.serial,heavy:r.crew>1});
  }
  return rows;
}
