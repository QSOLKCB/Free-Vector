// SPDX-License-Identifier: Apache-2.0
// FV-006E. One 120 Hz sortie owns the live vessel across two bounded volumes.
// Only a verified destination crossing can issue an arrival receipt.
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {steer,engines,HZ} from './sim.js';
import {REFERENCE} from './lab.js';
import {manualHelm,resetHelm} from './helm.js';
import {fitStats} from './fleet.js';
import {HULLS} from './capital-hulls.js';
import {limitsAt} from './atmosphere.js';
import {heavyProfile} from './capital.js';
import {merchantCarrier} from './merchant.js';
import {CAPTAIN_ENVELOPES} from './fleet-geometry.js';
import {SYSTEMS,mapFrame} from './stellar.js';
import {TRANSIT,CLEAR,SCAN,INTERCEPT,returnFire,passageRoute,approachInfo,evaluateCrossing,forecast,obstruction} from './jump-verify.js';
export {verifyPassage} from './jump-verify.js';

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const sub=(a,b)=>add(a,b,-1);
const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const length=a=>Math.hypot(...a);
const distance=(a,b)=>length(sub(a,b));
const unit=a=>scale(a,1/(length(a)||1));
const zero=()=>[0,0,0];
const nose=new Vector3(0,0,-1);
const vec=a=>new Vector3(...a);
const facing=d=>new Quaternion().setFromUnitVectors(nose,vec(unit(d)));

const rejection={
  direction:'Cross from the approach side',
  clearance:'Fly clear for 600 m before approach',
  speed:'Reduce speed before crossing',
  heading:'Point the nose through the aperture',
  angle:'Reduce drift · line up with the axis',
  alignment:'Centre the hull inside the aperture',
  duplicate:'Arrival interlock · dock before another jump',
  route:'Gate offline · select its route at a berth',
  invalid:'Gate unavailable',
  launch:'Use the selected jump gate',
  cancel:'Pilot in control · guidance off'
};
const station=b=>SYSTEMS[b.to].station;
const siteById=(b,id)=>SYSTEMS[b.to].sites.find(s=>s.id===id);
const point=(b,pos=b.player.pos)=>({tick:b.tick,pos:pos.slice()});
function sample(b){
  const {previous,vel,q,fuel}=b.player;
  return {...point(b),previous:previous.slice(),vel:vel.slice(),q:q.slice(),fuel};
}
function emit(b,type,item=b.player){
  b.events.push({type,id:item.id,...point(b,item.pos)});
}
function notice(b,message,reason=null){
  b.notice={message,reason,until:b.tick+3*HZ};
}
function reject(b,reason,port){
  b.final=false;
  notice(b,rejection[reason],reason);
  emit(b,'reject',port);
}
function lose(b,reason){
  b.status='lost';
  b.reason=reason;
  emit(b,'lost');
}
function plotContact(id,hull,pos,vel,hp){
  return {id,hull,pos,vel,hp,q:facing(vel).toArray()};
}

export function createPassage(p,{to,difficulty='peaceful',assist=true,site=SYSTEMS[to]?.sites[0].id}={}){
  const {gate,exit,vessel,shipment}=passageRoute(p,to,difficulty);
  const {heavy,hull}=vessel,from=p.jump.system;
  const fit=heavy?null:fitStats(p);
  const profile=heavy?heavyProfile(hull):REFERENCE;
  const speed=heavy?130:235;
  const pos=SYSTEMS[from].station.pos.slice();
  const player={...vessel,pos,previous:pos.slice(),q:facing(gate.normal).toArray(),vel:scale(gate.normal,speed),
    speed,profile,axes:zero(),fit,maxHp:heavy?HULLS[hull].hp:fit.hp,fuel:100,overheat:false,boosting:false,
    ...(!heavy&&{atmosphere:{handling:'fv004'},orbit:{}})};
  player.throttle=(speed-profile.min)/(limitsAt(player).max-profile.min);
  const b={rev:p.rev,contract:p.jump.contract?.id??null,shipment,difficulty,from,to,system:from,gate,exit,
    status:'flying',reason:'',tick:0,phase:'departure',player,heavy,assist:!!assist,site,
    transitDuration:TRANSIT,transitTick:null,arrivalTick:null,convoy:null,raider:null,escort:false,
    known:p.jump.discoveries.slice(),discoveries:[],events:[],effects:[],notice:null,
    samples:{launch:{tick:0,pos:pos.slice()},discoveries:[]}};
  if(p.merchant&&shipment){
    // This service is already outbound at player launch. It uses a
    // separated path through the same aperture and clears before even a
    // theoretical 800 m/s crossing from the station. The far-side rendezvous
    // uses the existing verified escort timeline in the arrival volume.
    const row=p.jump.transit.find(s=>s.id===shipment);
    const haul=gate.heavy?'longhaul':'titan';
    const radius=gate.heavy?HULLS.longhaul.radius:CAPTAIN_ENVELOPES.titan.radius;
    const start=add(scale(gate.normal,3200),[0,gate.heavy?145:82,0]);
    b.manifest={...row,carrier:merchantCarrier(p,row),hull:haul,radius};
    b.convoy=plotContact(shipment,haul,start,scale(gate.normal,320),60);
  }
  if(difficulty==='frontier')b.samples.guard=[];
  if(site!==null&&!siteById(b,site))throw RangeError('Signal outside the selected system.');
  present(b);
  return b;
}

// A flight chart can retarget a signal, never grant a survey or change a
// flight's booked gate. A pilot can cancel before the swept admission.
function commands(b,input){
  const p=b.player;
  if(input.helmReset){
    resetHelm(p);
    b.dragX=b.dragY=0;
    b.lever=null;
  }
  if(b.phase==='arrival'&&input.site!==undefined){
    if(input.site===null||siteById(b,input.site)){
      b.site=input.site;
      b.final=false;
      b.notice=null;
    }else notice(b,'Signal outside this system','route');
  }
  const toggle=!!(input.dock||input.fleet?.includes('dock'));
  if(toggle){
    b.assist=!b.assist;
    b.dragX=b.dragY=0;
    b.lever=null;
    b.final=false;
    b.notice=null;
    if(b.assist)emit(b,'assist');
  }
  // Neutral arming and calibrated lever semantics match the Helmsman.
  if(b.assist){
    b.lever??=input.lever;
    const dx=input.dx||0,dy=input.dy||0;
    b.dragX=(b.dragX||0)*.94+dx;
    b.dragY=(b.dragY||0)*.94+dy;
    if(!input.cancel&&!input.boost&&!input.brake&&Math.hypot(dx,dy)<.08&&Math.hypot(b.dragX,b.dragY)<.12&&
       !(input.lever!=null&&Math.abs(input.lever-b.lever)>.1)&&
       ![input.pitch,input.yaw,input.roll,input.lever==null?input.throttle:0].some(v=>Math.abs(v)>.25)){
      resetHelm(p);
      return;
    }
  }else if(!toggle)return;
  b.assist=false;
  b.final=false;
  notice(b,rejection.cancel,'cancel');
  emit(b,'cancel');
}

function aim(b){
  const depart=b.phase==='departure';
  if(!depart&&!b.samples.released){
    return {target:'Exit corridor',marker:add(b.exit.pos,b.exit.normal,-850),speed:250};
  }
  if(!depart&&b.site){
    const site=siteById(b,b.site);
    return {target:site.name,marker:site.pos,speed:240};
  }
  const port=depart?b.gate:station(b),target=depart?SYSTEMS[b.to].name+' gate':port.name;
  const sign=depart?1:-1;
  const marker=add(port.pos,port.normal,-sign*850);
  const rel=sub(port.pos,b.player.pos),along=sign*dot(rel,port.normal);
  const offset=length(add(rel,port.normal,-sign*along));
  // Stage the turn before crossing. Even a call from behind the plane
  // requires turning back and flying the correct inbound direction.
  const forward=sign*dot(b.player.vel,port.normal);
  const staged=distance(b.player.pos,marker)<30;
  const approach=scale(port.normal,sign);
  const noseDot=dot(nose.clone().applyQuaternion(new Quaternion(...b.player.q)).toArray(),approach);
  if(!b.final&&((along>0&&offset<10&&forward>0)||staged)&&(!depart||noseDot>.97))b.final=true;
  if(!b.final)return {target:'Line up · '+target,marker,speed:250,look:staged?approach:null};
  return {target,marker:port.pos,speed:depart?310:145,through:add(port.pos,port.normal,sign*400)};
}

// A bounded velocity servo shared by automatic departure, survey and
// docking. No waypoint writes a position, ignores a hit or grants an event.
function guided(b){
  const p=b.player,goal=aim(b),brake=p.profile.braking*2;
  const delta=sub(goal.through??goal.marker,p.pos);
  const range=length(delta),dir=unit(delta);
  const velocity=scale(dir,Math.min(goal.speed,limitsAt(p).max,Math.sqrt(2*brake*range)*.8,range*HZ));
  const diff=sub(velocity,p.vel),change=length(diff);
  p.vel=change<=brake/HZ?velocity:add(p.vel,diff,brake/HZ/change);
  p.speed=length(p.vel);
  p.boosting=false;
  if(goal.look||range>.001)p.q=new Quaternion(...p.q).rotateTowards(facing(goal.look??dir),p.profile.yawRate/HZ).normalize().toArray();
  const low=p.profile.min;
  p.throttle=Math.min(1,Math.max(0,(p.speed-low)/(limitsAt(p).max-low)));
}
function pilot(b,input){
  const p=b.player;
  if(b.heavy&&input.helmRoll!==undefined)input={...input,roll:input.helmRoll};
  commands(b,input);
  if(b.assist)guided(b);
  else{
    if(b.heavy)input=manualHelm(p,input,b.tick);
    else if(input.brake){
      const max=(100-p.profile.min)/(limitsAt(p).max-p.profile.min);
      p.throttle=Math.min(p.throttle,max);
      input={...input,boost:false,throttle:Math.min(0,input.throttle||0)};
    }
    const dir=steer(p,input);
    engines(p,input);
    p.vel=dir.multiplyScalar(p.speed).toArray();
  }
  p.previous=p.pos;
  p.pos=add(p.pos,p.vel,1/HZ);
}

function present(b){
  const departure=b.phase==='departure',p=b.player;
  const port=departure?b.gate:station(b);
  const info=approachInfo(port,p,!departure);
  const origin=departure?b.samples.launch:b.samples.exit;
  const clearance=departure?b.samples.clear:b.samples.released;
  const remainder=clearance?0:Math.max(0,CLEAR-(origin?distance(p.pos,origin.pos):0));
  const reason=clearance?forecast(info,p.speed,!departure):'clearance';
  const nav=b.phase==='transit'?{target:SYSTEMS[b.to].name,marker:b.gate.pos}:aim(b);
  const range=distance(p.pos,nav.marker);
  let message=b.assist?'Guidance · '+nav.target:rejection[reason]??'Aligned · fly through';
  let error=b.assist?null:reason;
  if(b.notice?.until>b.tick){message=b.notice.message;error=b.notice.reason;}
  if(b.phase==='transit'){message='In transit · '+nav.target;error=null;}
  if(b.status!=='flying')message=b.reason;
  b.info={...info,marker:nav.marker,target:nav.target,range,clearance:remainder,
    message,reason:error,ready:!reason&&b.phase!=='transit',eta:p.speed>0?range/p.speed:0};
}

function advanceConsignment(b){
  const s=b.convoy,m=b.manifest;
  if(!m||!s)return;
  s.previous=s.pos;
  s.pos=add(s.pos,s.vel,1/HZ);
  if(evaluateCrossing(b.gate,s,m.radius,true)==='accepted'){
    m.gate=point(b,s.pos);
    m.exit={tick:b.tick+TRANSIT,...mapFrame(b.gate,s)};
    b.convoy=null;
  }
}

function depart(b){
  advanceConsignment(b);
  const p=b.player,s=b.samples;
  if(!s.clear&&distance(p.pos,s.launch.pos)>=CLEAR)s.clear=point(b);
  for(const gate of SYSTEMS[b.system].gates){
    const result=evaluateCrossing(gate,p,p.radius,s.clear&&b.tick>=HZ);
    if(result==='miss')continue;
    if(gate.id!==b.gate.id)return reject(b,'route',gate);
    if(result!=='accepted')return reject(b,result,gate);
    s.gate=sample(b);
    b.phase='transit';
    b.transitTick=b.tick;
    b.final=false;
    b.notice=null;
    emit(b,'jump',gate);
    return;
  }
  if(s.clear&&evaluateCrossing(SYSTEMS[b.system].station,p,p.radius,true,true)!=='miss')
    reject(b,'launch',SYSTEMS[b.system].station);
}

// Merchant and pilot use independent gate admission and frame mapping.
// Evaluate the unloaded approach from the merchant's own exit tick. A
// slow pilot meets the carrier holding at the rendezvous. A fast pilot
// sees the remainder of its approach. Neither changes the raid window.
const mix=(a,z,f)=>add(a,sub(z,a),f);
function receivingPlan(b){
  const {exit}=b.manifest,{convoy:path,station:dock}=SYSTEMS[b.to];
  const hold=exit.tick+1430,release=Math.max(hold,b.arrivalTick);
  const turn=b.arrivalTick+2400; // end of the historical interception window
  const join=mix(path.from,path.to,(turn-release)/(50*HZ));
  const berth=add(dock.pos,[0,136,0]),marker=add(berth,dock.normal,750);
  const final=turn+Math.ceil(distance(join,marker)*HZ/350);
  const cross=final+Math.ceil(750*HZ/190);
  return {exit,clear:add(exit.pos,exit.vel,150/HZ),hold,release,path,turn,join,
    marker,final,cross,dock};
}

function receivingTrack(plan,tick){
  const {exit,clear,hold,release,path,turn,join,marker,final,dock}=plan;
  const elapsed=tick-exit.tick;
  if(elapsed<=150)return add(exit.pos,exit.vel,elapsed/HZ);
  if(tick<hold)return mix(clear,path.from,(elapsed-150)/(hold-exit.tick-150));
  if(tick<=turn)return mix(path.from,path.to,Math.max(0,tick-release)/(50*HZ));
  if(tick<=final)return mix(join,marker,(tick-turn)/(final-turn));
  return add(marker,dock.normal,-(tick-final)*190/HZ);
}

function inbound(b){
  const c=b.convoy;
  if(c.retired)return;
  c.previous=c.pos;
  c.pos=receivingTrack(b.receiving,b.tick);
  c.vel=scale(sub(c.pos,c.previous),HZ);
  if(length(c.vel)>0)c.q=facing(c.vel).toArray();
  if(b.tick===b.receiving.cross)handoff(b);
}

// Closing the day first can unload the final approach. Sample the same
// crossing from its schedule without advancing or moving the pilot.
function handoff(b){
  const c=b.convoy,m=b.manifest;
  const {cross,dock}=b.receiving;
  const previous=receivingTrack(b.receiving,cross-1),pos=receivingTrack(b.receiving,cross);
  const vel=scale(sub(pos,previous),HZ),sample={previous,pos,vel,q:facing(vel).toArray()};
  if(evaluateCrossing(dock,sample,m.radius,true,true)!=='accepted')
    return lose(b,'Merchant handoff interrupted · return to the last dock');
  m.moored=cross;
  m.unloaded=b.tick<cross;
  c.retired=true;
}

function arrive(b){
  const p=b.player,s=b.samples;
  const transfer=mapFrame(b.gate,s.gate);
  const exit={...p,...transfer,previous:transfer.pos};
  const contact=obstruction(SYSTEMS[b.to],exit);
  if(contact)return lose(b,'Arrival obstructed · '+contact);
  Object.assign(p,transfer,{previous:transfer.pos.slice()});
  resetHelm(p);
  s.exit={...point(b),vel:p.vel.slice(),q:p.q.slice(),fuel:p.fuel};
  b.system=b.to;
  b.phase='arrival';
  b.arrivalTick=b.tick;
  notice(b,'Arrived · '+SYSTEMS[b.to].name+' · clear the gate');
  emit(b,'arrive',b.exit);
  if(b.shipment===null)return;
  const path=SYSTEMS[b.to].convoy,vel=scale(sub(path.to,path.from),1/50);
  if(b.manifest){
    if(!b.manifest.exit||b.manifest.exit.tick>b.tick)return lose(b,'Merchant passage interrupted · return to the last dock');
    b.receiving=receivingPlan(b);
    const pos=receivingTrack(b.receiving,b.tick);
    b.convoy=plotContact(b.shipment,b.manifest.hull,pos,scale(sub(pos,receivingTrack(b.receiving,b.tick-1)),HZ),60);
  }else b.convoy=plotContact(b.shipment,'longhaul',path.from.slice(),vel,60);
  if(b.difficulty!=='peaceful')b.raider=plotContact('raider/'+b.rev,'fighter',add(path.from,INTERCEPT),vel,3);
}

function effect(b,type,from,to){
  b.effects.push({type,...point(b,from.pos),to:to.pos.slice()});
  emit(b,type,from);
}
function escort(b,input){
  const c=b.convoy,r=b.raider,p=b.player;
  if(!c)return;
  const age=b.tick-b.arrivalTick;
  if(b.manifest&&c.hp)inbound(b);
  if(age<=50*HZ){
    if(c.hp&&!b.manifest)c.pos=add(c.pos,c.vel,1/HZ);
    if(r?.hp)r.pos=add(r.pos,r.vel,1/HZ);
  }
  if(!r?.hp||!c.hp)return;
  if(input.fire&&age>=(b.burst??0)&&returnFire(p.pos,p.q,r.pos)){
    b.samples.guard.push({...point(b),q:p.q.slice()});
    b.burst=age+36;
    effect(b,'shot',p,r);
    if(--r.hp===0){
      b.escort=true;
      effect(b,'burst',r,r);
      notice(b,'Convoy protected · dock for escort pay');
      return;
    }
  }
  if(age%240===0){
    effect(b,'shot',r,c);
    c.hp-=6;
    if(!c.hp){
      effect(b,'burst',c,c);
      notice(b,'Convoy lost');
    }
    if(distance(r.pos,p.pos)<1200){
      effect(b,'hit',r,p);
      p.hp=Math.max(0,p.hp-3);
      if(!p.hp)lose(b,'Interdiction · hull lost');
    }
  }
}
function survey(b){
  const s=siteById(b,b.site);
  if(!s||distance(b.player.pos,s.pos)>SCAN)return;
  if(!b.known.includes(s.id)&&!b.discoveries.includes(s.id)){
    b.discoveries.push(s.id);
    b.samples.discoveries.push(point(b));
    notice(b,(s.kind==='wreck'?'Salvaged · ':'Logged · ')+s.name);
    emit(b,'discover',s);
  }else notice(b,'Already logged · '+s.name);
  b.site=null;
  b.final=false;
}
function returnLeg(b,input){
  const p=b.player,s=b.samples;
  escort(b,input);
  if(b.status!=='flying')return;
  const age=b.tick-b.arrivalTick;
  if(!s.released&&age>=HZ&&distance(p.pos,s.exit.pos)>=CLEAR)s.released=point(b);
  for(const gate of SYSTEMS[b.system].gates){
    if(evaluateCrossing(gate,p,p.radius,false,false,true)==='duplicate')reject(b,'duplicate',gate);
  }
  if(s.released&&b.tick>s.released.tick)survey(b);
  const dock=station(b);
  const result=evaluateCrossing(dock,p,p.radius,!!s.released,true);
  if(result==='miss')return;
  if(result!=='accepted')return reject(b,result,dock);
  if(b.manifest&&b.convoy.hp&&!b.convoy.retired){
    handoff(b);
    if(b.status!=='flying')return;
  }
  s.dock=sample(b);
  b.status='won';
  b.reason=(b.heavy?'External slip · ':'Docked · ')+dock.name;
  emit(b,'dock',dock);
}
export function passageTick(b,input={}){
  if(b.status!=='flying')return;
  b.tick++;
  b.events=[];
  if(b.effects.length)b.effects=b.effects.filter(e=>b.tick-e.tick<40);
  if(b.phase==='transit'){
    // Composite flight is suspended for a bounded fictional passage. Neither
    // clock advancement nor repeated orders can modify the sampled crossing.
    if(b.tick-b.transitTick===TRANSIT)arrive(b);
  }else{
    pilot(b,input);
    const problem=obstruction(SYSTEMS[b.system],b.player);
    if(problem)lose(b,problem);
    else if(b.phase==='departure')depart(b);
    else returnLeg(b,input);
  }
  present(b);
}

export function passageReceipt(b){
  if(b.status!=='won')throw RangeError('A physical destination crossing is required.');
  return structuredClone({version:1,rev:b.rev,from:b.from,to:b.to,vessel:b.player.id,hp:b.player.hp,
    discoveries:b.discoveries,escort:b.escort,convoyLost:b.convoy?.hp===0,contract:b.contract,difficulty:b.difficulty,
    gate:b.gate.id,exit:b.exit.id,berth:station(b).id,samples:b.samples});
}
