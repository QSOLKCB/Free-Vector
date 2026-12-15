// SPDX-License-Identifier: Apache-2.0
// One cutter head, one loose batch and one tractor channel per vessel.
// The flight draft remains private until a real gate crossing publishes
// a return action. No matter is in transit during a cancellable operation.
import {depositsFor} from './deposits.js';
import {miningRig} from './fleet.js';
import {cargoFree} from './career.js';
import {obstacle} from './expedition.js';
import {distance} from './director.js';

const scanCone=Math.cos(Math.PI/6),cutCone=Math.cos(Math.PI/9);
const reach=900,speedLimit=90,shiftLimit=120;

export function beginProspecting(g,deposit){
  const p=g.captain,rig=miningRig(p);
  if(!rig||!g.network||p.mission)return;
  const sites=depositsFor(g.worldId,g.seed)
    .filter(s=>!g.orbit.surfaceOnly||s.domain==='surface')
    .map(s=>({...s,scanned:false,remaining:s.initial-(p.industry.spent[s.id]??0)}));
  const pin=sites.find(s=>s.id===deposit);
  if(pin)g.waypoint={name:pin.name,pos:pin.pos.slice(),deposit:pin.id};
  g.prospect={
    rev:p.rev,vessel:p.vessel,rig,sites,target:pin??null,range:pin?distance(g.pos,pin.pos):0,
    status:'Select a seam or aim at a vein',heat:0,progress:0,mode:null,work:null,
    free:cargoFree(p),collected:0,lots:[],fragment:null,drone:null,beam:null
  };
}

export function miningReturn(m){
  return {rev:m.rev,vessel:m.vessel,lots:m.lots.map(l=>({...l}))};
}

function stop(m,status){
  m.status=status;
  m.mode=m.work=m.beam=m.drone=null;
  m.progress=0;
}

function emit(g,type,id){
  g.events.push({type,id,pos:g.pos.slice()});
}

function alignment(pos,nose,site,d){
  return d?((site.pos[0]-pos[0])*nose.x+(site.pos[1]-pos[1])*nose.y+
    (site.pos[2]-pos[2])*nose.z)/d:0;
}

function acquire(g,nose){
  const m=g.prospect,pin=g.waypoint?.deposit;
  let target=null,range=0,best=-Infinity;
  for(const s of m.sites){
    if(pin===s.id){
      target=s;
      range=distance(g.pos,s.pos);
      break;
    }
    const d=distance(g.pos,s.pos);
    if(d>2500*m.rig.scan)continue;
    // Prefer an in-reach face under the reticle to a distant, slightly
    // better-aligned one. Exact ties retain the generation order.
    const a=alignment(g.pos,nose,s,d);
    const score=a+(d<=reach&&a>=cutCone?2:0);
    if(score>best){target=s;range=d;best=score;}
  }
  m.target=target;
  m.range=range;
}

// Test all solids, including the rest of this same body. Stop a fraction
// of a millimetre before the closed face to avoid a self-hit at t=1.
export function visibleFace(g,site){
  const delta=g.pos.map((x,i)=>x-site.pos[i]);
  const d=Math.hypot(...delta);
  if(delta.reduce((n,x,i)=>n+x*site.normal[i],0)<=.0001)return false;
  const end=site.pos.map((x,i)=>x+delta[i]*(.0001/d));
  return obstacle(g,g.pos,end)===null;
}

// Pay for a pulse on ignition, including an interrupted pulse. Every
// subsequent tick must independently pass the same geometry and speed gates.
function work(g,mode,id,ticks,cost,heat,point){
  const m=g.prospect;
  if(m.mode!==mode||m.work.id!==id){
    if(g.combat.energy<cost)return stop(m,'Recharging · need '+cost+' energy');
    if(m.heat+heat>100)return stop(m,'Cooling · hold position');
    g.combat.energy-=cost;
    m.heat+=heat;
    m.mode=mode;
    m.work={id,ticks:0};
  }
  m.beam=point;
  m.progress=++m.work.ticks/ticks;
  return m.work.ticks===ticks;
}

// Completion is a single transfer. Keep the very same fragment identity
// for any remainder, so a second press cannot replay the original amount.
export function finishCollection(m){
  const f=m.fragment;
  if(!f||!m.free)return 0;
  const qty=Math.min(f.qty,m.free);
  m.free-=qty;
  m.collected+=qty;
  m.lots.at(-1).taken+=qty;
  f.qty-=qty;
  if(!f.qty)m.fragment=null;
  return qty;
}

function recover(g,input){
  const m=g.prospect,f=m.fragment;
  if(!m.free)return stop(m,'Full · '+f.qty+' loose lost on docking');
  if(!input.collect&&!m.rig.drone)return stop(m,'Collect '+f.qty+' loose before cutting');
  if(distance(g.pos,f.pos)>reach)return stop(m,'Close to 900 m from fragment');
  if(g.speed>speedLimit)return stop(m,'Brake below 90 m/s');
  if(obstacle(g,g.pos,f.pos)!==null)return stop(m,'Fragment occluded');
  m.status=m.rig.drone?'Collector in flight':'Tractor engaged';
  const done=work(g,'collect',f.id,72,4,0,f.pos);
  if(m.rig.drone&&m.work){
    // The tether travels out and back. The batch stays in its source
    // account until arrival. Breaking the link releases the entire batch.
    const t=1-Math.abs(1-2*m.progress);
    m.drone={pos:g.pos.map((v,i)=>v+t*(f.pos[i]-v))};
  }
  if(!done)return;
  const qty=finishCollection(m);
  emit(g,'oreCollect',f.id);
  stop(m,'Collected '+qty+(f.qty?' · '+f.qty+' loose':''));
}

function extract(g,s){
  const m=g.prospect,qty=Math.min(3,s.remaining);
  if(!qty)return stop(m,'Deposit exhausted');
  if(!m.free)return stop(m,'Hold full');
  if(m.collected+qty>shiftLimit)return stop(m,'Shift limit reached · dock');
  m.status=s.domain==='orbit'?'Cutting vein':'Drilling seam';
  if(!work(g,'cut',s.id,Math.ceil(240/m.rig.rate),34+4*s.grade,18+6*s.grade,s.pos))return;
  // Order lots by most recent cut. Only the last can have an unclaimed
  // remainder. A later visit to the same site extends its existing lot.
  const index=m.lots.findIndex(l=>l.id===s.id);
  const lot=index<0?{id:s.id,cut:0,taken:0}:m.lots.splice(index,1)[0];
  m.lots.push(lot);
  lot.cut+=qty;
  s.remaining-=qty;
  m.fragment={id:s.id+'/'+m.rev+'/'+lot.cut,mineral:s.mineral,qty,
    pos:s.pos.map((v,i)=>v+s.normal[i]*18)};
  emit(g,'oreCut',m.fragment.id);
  stop(m,qty+' loose · collect before docking');
}

export function prospectTick(g,nose,input){
  const m=g.prospect;
  m.heat=Math.max(0,m.heat-.05*m.rig.cooling);
  acquire(g,nose);
  if(m.fragment)return recover(g,input);
  const s=m.target;
  if(!s)return stop(m,'Select a seam or aim at a vein');
  if(!input.scan&&!input.mine)return stop(m,s.scanned?
    (s.remaining?'Hold cutter within 900 m':'Deposit exhausted'):'Aim and hold scan');
  const cut=input.mine&&s.scanned;
  if(!input.scan&&!cut)return stop(m,'Scan first');
  if(g.lane||g.boosting)return stop(m,'Disengage thrust');
  const limit=cut?reach:2500*m.rig.scan;
  if(m.range>limit)return stop(m,'Close to '+Math.floor(limit)+' m');
  if(cut&&g.speed>speedLimit)return stop(m,'Brake below 90 m/s');
  if(alignment(g.pos,nose,s,m.range)<(cut?cutCone:scanCone))return stop(m,'Aim at the seam');
  if(!visibleFace(g,s))return stop(m,'Occluded · approach exposed face');
  if(cut)return extract(g,s);
  if(s.scanned)return stop(m,'Survey complete');
  m.status='Analysing';
  if(!work(g,'scan',s.id,Math.ceil(144/m.rig.scan),8,0,s.pos))return;
  s.scanned=true;
  emit(g,'assay',s.id);
  stop(m,'Survey complete · '+s.mineral+' G'+s.grade);
}
