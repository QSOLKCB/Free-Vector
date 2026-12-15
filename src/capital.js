// SPDX-License-Identifier: Apache-2.0
// East-yard operations in the original patch frame. No terrain ticks or
// station transactions run in parallel with this sortie.
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {steer,engines,HZ} from './sim.js';
import {manualHelm,resetHelm} from './helm.js';
import {REFERENCE} from './lab.js';
import {CAPTAIN_ENVELOPES} from './fleet-geometry.js';
import {fitStats} from './fleet.js';
import {networkChart} from './orbital-layout.js';
import {tickOmega} from './frames.js';
import {HULLS,shipsContact,segmentHit} from './capital-hulls.js';
import {arm,combatTick} from './capital-combat.js';
import {point,velocity,localPoint,localVelocity,rotate,crossing,createHangar,transfer,destroyHangar} from './carrier.js';

export const SCENARIOS=[
  ['recovery','Deck qualification','Clear the launch lights, turn out and recover through the carrier mouth.','fighter',[]],
  ['intercept','Picket line','Break the fighter screen before it reaches the deck.','fighter',['fighter','fighter']],
  ['assault','Cut the drive','Intercept the picket, disable the corvette engines and collect its wreck.','fighter',['fighter','shrike']],
  ['escort','Freight under fire','Escort the hauler to the beacon. Help defend its crossing.','longhaul',['fighter','shrike','fighter']],
  ['corvette','Knife range','Try the Shrike against a small raiding party.','shrike',['fighter','shrike','fighter']],
  ['broadside','Cross the bow','Turn the beam of your frigate to bear on the destroyer.','resolute',['fighter','ironclad','shrike','fighter']],
  ['defence','Last redoubt','Defend a friendly battleship against the siege group.','fighter',['fighter','vanguard','ironclad','fighter']],
  ['duel','Deck against deck','Disrupt enemy launches. Guard the home carrier.','shrike',['fighter','ark','resolute']],
  ['battle','The outer line','Join a capital engagement or observe from the launch deck.','resolute',['fighter','dreadstar','vanguard','fighter','ark','ironclad']]
].map(([id,name,brief,hull,enemies])=>({id,name,brief,hull,enemies}));
export const WING_ORDERS=['solo','follow','form up','attack','defend me','protect convoy','engage','hold','disengage','return'];
const baseQ=[0,0,0,1],aftQ=[0,1,0,0];
const zero=()=>[0,0,0];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const len=a=>Math.hypot(...a);
const unit=a=>add(zero(),a,1/(len(a)||1));
const dist=(a,b)=>len(sub(a,b));
const approach=(a,b,d)=>a+Math.max(-d,Math.min(b-a,d));
const live=s=>s.hp>0&&!s.retired;
const enemy=s=>live(s)&&s.side==='hostile';
const fighter=s=>s.hull==='fighter';
const size=s=>CAPTAIN_ENVELOPES[s.airframe]?.radius??HULLS[s.hull].radius;
const disabled=(s,id)=>s.systems?.[id]?.hp===0;
const emit=(b,type,s,extra={})=>b.events.push({type,id:s.id,pos:s.pos.slice(),...extra});
const find=(b,id)=>b.ships.find(s=>s.id===id&&live(s));
function nearest(all,pos,eligible){
  let best=null,range=Infinity;
  for(const item of all){
    if(!eligible(item))continue;
    const d=dist(item.pos,pos);
    if(d<range||(d===range&&item.id<best.id)){best=item;range=d;}
  }
  return best;
}
// Same bounded throttle/fuel and body-axis controls as ordinary flight.
// The last column is the maximum manual yaw with manoeuvring thrusters.
// Guidance and fine adjustments keep the original rate and ramp.
const handling={
  shrike:[275,490,115,155,266,1.18,.97,1.52,5,1.62],
  longhaul:[185,332,53,83,123,.62,.55,.78,2.8,.96],
  resolute:[219,380,70,94,164,.82,.68,.97,3.4,1.18]
};
export function heavyProfile(hull){
  const [max,boost,acceleration,braking,ignition,pitchRate,yawRate,rollRate,ramp,helmRate]=handling[hull];
  return {...REFERENCE,min:0,max,boost,acceleration,braking,ignition,pitchRate,yawRate,rollRate,helmRate,
    pitchRamp:ramp,yawRamp:ramp,rollRamp:ramp};
}
function place(b,id,hull,side,pos,q=baseQ,fields={}){
  const s={id,hull,side,pos,previous:pos,q:q.slice(),vel:zero(),omega:zero(),speed:0,throttle:0,
    formation:b.next++,fleet:side==='union'?'Reach Watch':'Raiders',...fields};
  arm(s,s.upgrades);
  s.bay=HULLS[hull].gate;
  if(hull==='ark'){
    s.hangar=createHangar(id,4);
    s.queue=[];
    s.nextLaunch=side==='union'?180:90;
  }
  b.ships.push(s);
  return s;
}
function deckLaunch(base,speed,depth){
  const local=add(base.bay.pos,[0,0,depth]);
  return {pos:point(base,local),vel:velocity(base,local,[0,0,-speed]),speed,q:base.q.slice()};
}
export function createBattle({seed=49619,world='cinder',scenario='assault',difficulty='standard',hull,career=null}={}){
  const plan=SCENARIOS.find(s=>s.id===scenario);
  if(!plan||!['cadet','standard','ace','peaceful'].includes(difficulty))throw RangeError('Unknown battle');
  const owned=career?.capital?.ships.find(s=>s.id===career.capital.active);
  if(career){
    world=career.world;
    seed=career.seed;
    hull=owned?.hull??'fighter';
    if(!career.network||career.mission||career.station!==world+'East'||career.berth?.id!==career.station||
      (career.capital?.active&&owned?.station!==career.station))throw RangeError('Select an unbooked local vessel at the orbital yard');
  }
  hull??=plan.hull;
  if(hull!=='fighter'&&!Object.hasOwn(handling,hull))throw RangeError('Unavailable hull');
  const yard=networkChart(world).stations[1];
  const origin=add(yard.pos,[6700,0,0]);
  const b={seed,world,origin,station:yard.id,scenario,difficulty,career,tick:0,status:'flying',reason:'',
    ships:[],shots:[],effects:[],target:null,subsystem:null,wing:'solo',objective:plan.brief,
    events:[],log:[],wrecks:[],salvage:[],kills:0,escort:false,convoy:null,assist:null,cleared:false,
    samples:{},next:0,losses:0,launches:0,recoveries:0,disabled:0,contact:false};
  const light=hull==='fighter';
  b.carrier=place(b,'watch/ark','ark','union',add(origin,[light?0:-1250,0,0]));
  b.berth=place(b,'slip/'+yard.id,'berth','union',add(origin,[light?1250:0,0,0]));
  b.home=light?b.carrier:b.berth;
  b.gate=point(b.home,b.home.bay.pos);
  b.launchGate=b.gate.slice();
  b.launchNormal=rotate(b.home.q,b.home.bay.normal);
  b.protect=b.carrier.id;
  const launch=deckLaunch(b.home,light?130:100,light?55:72);
  const fit=light?fitStats(career??{hull:'kestrel',equipment:[]}):null;
  const p=b.player=place(b,owned?.id??career?.vessel??'pilot',hull,'union',launch.pos,launch.q,{
    ...launch,fit,airframe:light?career?.hull??'kestrel':null,upgrades:owned?.upgrades??[],
    profile:light?REFERENCE:heavyProfile(hull),axes:zero(),fuel:100,boosting:false,overheat:false,
    hp:owned?.hp??career?.hp??HULLS[hull].hp
  });
  if(light){
    p.maxHp=fit.hp;
    p.atmosphere={handling:'assisted'};
    p.orbit={};
  }
  p.throttle=(p.speed-p.profile.min)/(p.profile.max-p.profile.min);
  b.log.push({type:'launch',tick:0,id:p.id,source:b.home.id,pos:p.pos.slice(),vel:p.vel.slice()});
  // Keep the launch lane open. Raiding groups arrive above, below and to
  // either side. Seed affects approach offsets, formation and manoeuvres.
  let state=(seed^(career?.rev??0))>>>0;
  const rnd=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296-.5)*2;
  const stations=[[21,18,-1150],[0,0,-1940],[-950,260,-2150],[990,-210,-1700],[1400,380,-2760],[-1950,-330,-1990]];
  if(difficulty!=='peaceful')plan.enemies.forEach((kind,i)=>{
    const jitter=i===0?20:i===1?38:120;
    const pos=add(add(origin,stations[i]),[rnd()*jitter,rnd()*jitter,rnd()*jitter]);
    const heading=i===1&&kind!=='fighter'&&kind!=='ark'?baseQ:aftQ;
    const r=place(b,'raider'+i,kind,'hostile',pos,heading,{staticDrop:true,phase:rnd()*Math.PI,role:i===1?'lead':'picket'});
    if(i<2&&difficulty==='cadet')r.reservedUntil=1800;
  });
  if(scenario==='escort'){
    b.convoy=place(b,'packet','longhaul','union',add(origin,[880,-150,-350]));
    b.convoy.end=add(origin,[880,-150,-2880]);
    b.protect=b.convoy.id;
    b.log.push({type:'depart',tick:0,id:b.convoy.id,pos:b.convoy.pos.slice()});
  }
  if(['escort','defence','battle','duel','broadside'].includes(scenario)){
    place(b,'guard','shrike','union',add(origin,[1480,260,-835]));
  }
  if(scenario==='defence'||scenario==='battle'){
    place(b,'line','dreadstar','union',add(origin,[-1080,-230,-905]));
  }
  if(scenario==='battle')place(b,'flag','vanguard','union',add(origin,[2190,-300,-480]));
  b.target=b.ships.find(enemy)?.id??null;
  b.objective=objective(b);
  return b;
}

function objective(b){
  if(b.status!=='flying')return b.reason;
  if(b.assist==='dock')return b.inbound?'Final approach · keep the channel clear':'Docking guidance · routing to outer marker';
  if(b.assist==='salvage')return 'Tractor run · close on marked debris';
  const d=sub(b.player.pos,b.origin);
  if(Math.abs(d[0])>3400||Math.abs(d[1])>3900||Math.abs(d[2])>4150)return 'Patrol boundary · turn back or request docking';
  if(!b.cleared)return 'Clear the launch corridor by 400 m';
  if(b.convoy&&!b.escort){
    if(b.convoy.retired)return 'Hauler safe · no escort fee · return to base';
    return live(b.convoy)?'Escort the hauler to the beacon':'Convoy lost · return to the slip';
  }
  if(b.scenario==='defence'&&!find(b,'line'))return 'Battleship lost · evacuate to home base';
  if(b.subsystem&&disabled(find(b,b.target)??{},b.subsystem))return 'Module disabled · break away or finish hull';
  if(b.ships.some(enemy)){
    if(b.scenario==='assault'&&!b.disabled)return fighter(find(b,b.target)??{})?
      'Intercept the picket, then lock the drive':'Lock the drive and attack from astern';
    if(b.scenario==='duel')return 'Silence the enemy launch bay';
    return 'Screen the fleet · engage or disengage';
  }
  return b.wrecks.length?'Recover the wreck or return for service':'Return for rearm and service';
}
const next=(list,current)=>list[(list.indexOf(current)+1)%list.length]??null;
function order(b,key){
  const p=b.player;
  if(typeof key!=='string')return;
  if(key==='target'||key.startsWith('target:')){
    const candidates=b.ships.filter(enemy).map(s=>s.id);
    const id=key==='target'?next(candidates,b.target):key.slice(7);
    if(!candidates.includes(id))return;
    b.target=id;
    b.subsystem=null;
  }else if(key==='subsystem'){
    let ship=find(b,b.target);
    if(!ship||fighter(ship))ship=nearest(b.ships,p.pos,s=>enemy(s)&&!fighter(s));
    if(!ship)return;
    const ids=Object.keys(ship.systems).filter(id=>id!=='engine');
    if(ship.systems.engine)ids.unshift('engine');
    b.subsystem=next([...ids,null],ship.id===b.target?b.subsystem:null);
    b.target=ship.id;
  }else if(key.startsWith('protect:')){
    const target=find(b,key.slice(8));
    if(target?.side!=='union')return;
    b.protect=target.id;
  }else if(key==='wing'||key.startsWith('wing:')){
    const cmd=key==='wing'?next(WING_ORDERS,b.wing):key.slice(5);
    if(!WING_ORDERS.includes(cmd))return;
    b.wing=cmd;
    for(const wing of b.ships.filter(s=>s.wingman))wing.hold=wing.pos.slice();
  }else if(key==='assistFleet'){
    if(!find(b,b.target))b.target=nearest(b.ships,p.pos,enemy)?.id??null;
    b.assist=b.target&&b.assist!=='attack'?'attack':null;
  }else if(key==='dock'){
    if(b.assist==='dock')cancelDock(b);
    else{
      b.assist='dock';
      b.notice=null;
      b.dragX=b.dragY=0;
      b.dockLever=null;
    }
    b.route=null;
    p.inbound=b.inbound=false;
  }else if(key==='salvage'||key.startsWith('salvage:')){
    const wreck=key==='salvage'?nearest(b.wrecks,p.pos,()=>true):b.wrecks.find(w=>w.id===key.slice(8));
    if(!wreck)return;
    b.wreckTarget=wreck.id;
    b.assist='salvage';
  }else return;
  emit(b,'command',p,{order:key,target:b.target,subsystem:b.subsystem,wing:b.wing});
}

const nose=new Vector3(0,0,-1);
function face(s,direction,slew){
  if(len(direction)<1e-5)return;
  const target=new Quaternion().setFromUnitVectors(nose,new Vector3(...unit(direction)));
  s.q=new Quaternion().fromArray(s.q).rotateTowards(target,slew/HZ).normalize().toArray();
}
// Navigation assistance is a finite velocity servo. It slews the nose and
// brakes in space, never snapping the pilot to an aperture or to salvage.
function navigate(s,goal,speed,slew,look=goal,brake=380){
  const d=sub(goal,s.pos),range=len(d);
  const v=add(zero(),unit(d),Math.min(speed,Math.sqrt(2*brake*range)*.85,range*HZ));
  const diff=sub(v,s.vel),change=len(diff);
  s.vel=change<=brake/HZ?v:add(s.vel,diff,brake/HZ/change);
  s.speed=len(s.vel);
  face(s,sub(look,s.pos),slew);
  s.pos=add(s.pos,s.vel,1/HZ);
}
function glidepath(base,s){
  const gate=base.bay;
  const range=fighter(s)?625:890;
  const local=localPoint(base,s.pos);
  // From behind a ship, first clear the superstructure on its outer flank.
  if(local[2]>gate.pos[2]-100&&!s.inbound&&Math.abs(local[0])<size(base)+size(s)+100){
    const side=Math.sign(local[0])||1;
    const x=side*(size(base)+size(s)+125);
    return point(base,[x,local[1],local[2]]);
  }
  if(local[2]>gate.pos[2]-100&&!s.inbound)
    return point(base,[local[0],local[1],gate.pos[2]-range]);
  const marker=point(base,add(gate.pos,gate.normal,range));
  if(dist(s.pos,marker)<18&&s.speed<105)s.inbound=true;
  return s.inbound?point(base,add(gate.pos,gate.normal,-130)):marker;
}
// A parked slip and Dawn Ark share the same yard. Rounding the turn
// immediately behind the slip can drive a large hull into either structure.
// Plan straight legs around the actual padded solids. At a corner the
// velocity servo comes to rest before changing course. Contact still wins.
function outerMarker(b){
  const {home,player}=b;
  return point(home,add(home.bay.pos,home.bay.normal,fighter(player)?625:890));
}
function slipRoute(b,marker){
  const p=b.player,[x,y,z]=p.pos;
  const pad=size(p)+8;
  const parked=b.ships.filter(s=>s!==p&&live(s)&&!len(s.vel));
  // A non-contacting hull may already lie inside a conservative padded
  // corner. On the initial exit allow its existing clearance, never less.
  const initial=parked.map(s=>{
    const pos=localPoint(s,p.pos);
    let gap=pad;
    for(const {min,max} of HULLS[s.hull].boxes){
      const d=Math.max(...pos.map((x,i)=>Math.max(min[i]-x,x-max[i])));
      gap=Math.min(gap,Math.max(0,d-1e-5));
    }
    return gap;
  });
  const clear=(a,d)=>!parked.some((s,i)=>segmentHit(s,a,d,a===p.pos?initial[i]:pad));
  if(clear(p.pos,marker))return [];
  // First try a straight run to the outer plane. If blocked, route
  // above/below the structures or around the edge of the slip.
  const reach=size(b.home)+pad+40;
  const [cx,cy,front]=marker;
  const exits=[[x,y,front],[x,cy+reach,z],[x,cy-reach,z],[cx+reach,y,z],[cx-reach,y,z]];
  let shortest=Infinity,route;
  for(const turn of exits){
    if(!clear(p.pos,turn))continue;
    const corner=[turn[0],turn[1],front];
    const direct=clear(turn,marker);
    if(!direct&&(!clear(turn,corner)||!clear(corner,marker)))continue;
    const length=dist(p.pos,turn)+(direct?dist(turn,marker):dist(turn,corner)+dist(corner,marker));
    if(length<shortest){
      shortest=length;
      route=direct?[turn]:[turn,corner];
    }
  }
  return route;
}

function slipCourse(b){
  const p=b.player,marker=outerMarker(b);
  if(!b.route){
    // Keep the straight departure profile. Else brake before planning so
    // that existing momentum cannot drag the turn through an obstruction.
    const straight=p.pos[0]===marker[0]&&p.pos[1]===marker[1]&&!p.vel[0]&&!p.vel[1]&&p.vel[2]<=0;
    if(straight&&!b.cleared)return add(b.launchGate,b.launchNormal,700);
    if(!straight&&p.speed>0)return p.pos;
    b.route=slipRoute(b,marker);
    if(!b.route){
      b.notice={reason:'blocked',until:b.tick+4*HZ};
      p.throttle=0;
      b.assist=null;
      return p.pos;
    }
  }
  if(b.route.length){
    if(dist(p.pos,b.route[0])>.01||p.speed>0)return b.route[0];
    b.route.shift();
    if(b.route.length)return b.route[0];
  }
  if(b.cleared&&dist(p.pos,marker)<18&&p.speed<105)b.inbound=p.inbound=true;
  return b.inbound?point(b.home,add(b.home.bay.pos,b.home.bay.normal,-130)):marker;
}

// Docking ignores incidental stick drift and short mouse jitter. A deliberate
// drag can span several packets. A latched absolute throttle is not a command
// to disengage. Pressing Dock again always transfers control immediately.
function overrideDock(b,input){
  if(input.helmReset){
    b.dragX=b.dragY=0;
    b.dockLever=null;
  }
  b.dockLever??=input.lever;
  const dx=input.dx||0,dy=input.dy||0;
  b.dragX=.94*(b.dragX||0)+dx;
  b.dragY=.94*(b.dragY||0)+dy;
  return Math.hypot(dx,dy)>=.08||Math.hypot(b.dragX,b.dragY)>=.12||
    [input.yaw,input.pitch,input.roll,input.lever==null?input.throttle:0].some(x=>Math.abs(x)>.25)||
    (input.lever!=null&&Math.abs(input.lever-b.dockLever)>.1)||
    input.boost||(!fighter(b.player)&&input.brake);
}

function cancelDock(b){
  b.assist=null;
  b.notice={reason:'cancel',until:b.tick+4*HZ};
}

function copilot(b){
  const p=b.player;
  if(b.assist==='dock'){
    if(!fighter(p))return slipCourse(b);
    if(!b.cleared)return add(b.launchGate,b.launchNormal,700);
    const g=glidepath(b.home,p);
    b.inbound=p.inbound;
    return g;
  }
  if(b.assist==='salvage')return b.wrecks.find(w=>w.id===b.wreckTarget)?.pos;
  if(b.assist==='attack'){
    const target=find(b,b.target);
    if(target)return b.subsystem?point(target,target.systems[b.subsystem].pos):target.pos;
  }
}
function pilot(b,input){
  const p=b.player;
  if(!fighter(p)){
    if(input.helmReset||b.assist)resetHelm(p);
    if(input.helmRoll!==undefined)input={...input,roll:input.helmRoll};
  }
  if(b.assist==='dock'){
    if(overrideDock(b,input))cancelDock(b);
  }else if([input.pitch,input.yaw,input.roll,input.dx,input.dy,input.throttle].some(v=>Math.abs(v)>.02)||input.boost)b.assist=null;
  if(b.assist!=='dock')p.inbound=b.inbound=false;
  const goal=copilot(b);
  const impaired=disabled(p,'engine');
  if(goal){
    const attack=b.assist==='attack';
    const standoff=attack?620:0;
    const direction=unit(sub(goal,p.pos));
    const dest=add(goal,direction,-Math.min(standoff,dist(goal,p.pos)));
    const speed=b.inbound?125:Math.min(360,p.profile.max);
    navigate(p,dest,speed*(impaired?.35:1),p.profile.yawRate,goal,fighter(p)?460:p.profile.braking*2);
    p.boosting=false;
    return;
  }
  b.assist=null;
  const manual=fighter(p)?input:manualHelm(p,input,b.tick);
  const direction=steer(p,manual);
  engines(p,manual);
  if(impaired)p.speed=Math.min(p.speed,p.profile.max*.35);
  p.vel=direction.multiplyScalar(p.speed).toArray();
  p.pos=add(p.pos,p.vel,1/HZ);
}
function aperture(s,base){
  if(!live(base)||disabled(base,'launch')||!base.bay)return false;
  const [vx,vy,vz]=localVelocity(base,s.pos,s.vel);
  return vz>0&&vz<=200&&Math.hypot(vx,vy)<vz&&crossing(base,base.bay,s.previous,s.pos,
    size(s));
}

// Both station-keeping apertures have local normal -Z. Admission below
// remains the swept crossing, never this advisory display.
const messages={
  clearance:'Clear launch by 400 m',direction:'Cross from marker side',
  speed:'Close at 200 m/s or less',angle:'Reduce sideways drift',
  alignment:'Centre the hull inside gate',cancel:'Guidance off · manual flight',
  blocked:'Route blocked · back clear',closed:'Dock unavailable'
};
function gateIssue(b,offset,closing,drift){
  if(!b.cleared||b.tick<HZ)return 'clearance';
  if(closing<=0)return 'direction';
  if(closing>200)return 'speed';
  if(drift>=closing)return 'angle';
  if(offset>=b.home.bay.radius-size(b.player))return 'alignment';
  return null;
}
export function dockingInfo(b){
  const {home,player:p}=b;
  const [x,y,z]=sub(localPoint(home,p.pos),home.bay.pos);
  const [vx,vy,closing]=localVelocity(home,p.pos,p.vel);
  const drift=Math.hypot(vx,vy),offset=Math.hypot(x,y);
  const limit=home.bay.radius-size(p);
  const clearance=b.cleared?0:Math.max(0,400-dist(p.pos,b.launchGate));
  const approach=Math.atan2(drift,closing)*180/Math.PI;
  const stage=b.status==='won'?'moored':!b.cleared?'clear':
    b.assist!=='dock'?'manual':b.inbound?'final':'route';
  const recent=b.notice?.until>b.tick&&b.assist!=='dock'&&stage!=='moored';
  const other=home===b.carrier?b.berth:b.carrier;
  let reason=null,message='Fly through gate to dock';
  if(stage==='moored')message=b.reason;
  else if(recent)reason=b.notice.reason;
  else if(b.assist==='dock')message=stage==='final'?'Final approach · hands off':
    stage==='clear'?messages.clearance:'Routing to outer marker';
  else if(live(other)&&dist(p.pos,point(other,other.bay.pos))<550){
    reason='berth';
    message=home===b.carrier?'Use Dawn Ark instead':'Use external slip instead';
  }else reason=!b.cleared?'clearance':z>=0?'direction':gateIssue(b,offset,closing,drift);
  return {stage,reason,message:messages[reason]??message,recent,axial:-z,offset,limit,closing,drift,
    clearance,approach,marker:outerMarker(b)};
}
function missedGate(b){
  if(b.assist==='dock')return;
  const {player:p,home}=b;
  // Both bases hold identity attitude while the aperture is active.
  if((p.previous[2]-b.gate[2])*(p.pos[2]-b.gate[2])>0)return;
  const [x,y,z]=sub(localPoint(home,p.previous),home.bay.pos);
  const [u,v,w]=sub(localPoint(home,p.pos),home.bay.pos);
  if(!(z<0&&w>=0)&&!(b.cleared&&z>0&&w<=0))return;
  const t=z/(z-w);
  const offset=Math.hypot(x+(u-x)*t,y+(v-y)*t);
  if(offset>home.bay.radius+size(p))return;
  const [vx,vy,closing]=localVelocity(home,p.pos,p.vel);
  const reason=gateIssue(b,offset,closing,Math.hypot(vx,vy))??'closed';
  b.notice={reason,until:b.tick+4*HZ};
}

function transferAt(b,carrier,id,action){
  const h=carrier.hangar;
  return transfer(h,id,action,b.tick+'/'+action+'/'+id,h.revision);
}
function operations(b,carrier){
  if(!live(carrier)||disabled(carrier,'launch'))return;
  const h=carrier.hangar;
  for(const entry of carrier.queue){
    if(b.tick>=entry.due&&transferAt(b,carrier,entry.id,'recover')){
      b.recoveries++;
      emit(b,'recover',carrier,{fighter:entry.id});
    }
  }
  carrier.queue=carrier.queue.filter(r=>r.due>b.tick);
  if(b.tick<carrier.nextLaunch||!h.available.length)return;
  const union=carrier.side==='union';
  const wingman=union&&!['solo','return','disengage'].includes(b.wing)&&!b.ships.some(s=>s.wingman&&live(s));
  if(!wingman){
    if(!b.ships.some(enemy)||b.difficulty==='peaceful'||b.scenario==='recovery')return;
    if(union&&h.available.length<=1)return;
    if((carrier.patrols??0)>=(union?2:4))return;
  }
  const start=deckLaunch(carrier,195,35);
  const safe=point(carrier,add(carrier.bay.pos,carrier.bay.normal,300));
  for(const s of b.ships){
    if(s!==carrier&&live(s)&&segmentHit(s,start.pos,safe,16))return;
    if(s.parent===carrier.id&&s.inbound)return;
  }
  if(b.assist==='dock'&&carrier===b.home)return;
  const id=h.available[0];
  if(!transferAt(b,carrier,id,'launch'))return;
  const ship=place(b,id,'fighter',carrier.side,start.pos,carrier.q,{
    ...start,parent:carrier.id,wingman,departing:true,hold:safe,phase:h.revision,
    assignment:wingman?b.wing:'intercept',squadron:carrier.id+'/flight'
  });
  if(!wingman)carrier.patrols=(carrier.patrols??0)+1;
  b.launches++;
  carrier.nextLaunch=b.tick+240;
  emit(b,'launch',ship,{source:carrier.id,vel:ship.vel.slice(),wingman});
}
function recover(b,s){
  const base=find(b,s.parent);
  if(!base||disabled(base,'launch')){
    s.assignment='regroup';
    s.holdFire=false;
    navigate(s,add(b.origin,[s.side==='union'?2000:-2200,850,-1500]),170,2.5);
    return;
  }
  const pos=glidepath(base,s);
  s.holdFire=true;
  navigate(s,pos,s.inbound?125:275,2.8);
  if(aperture(s,base)&&transferAt(b,base,s.id,'return')){
    s.retired=true;
    base.queue.push({id:s.id,due:b.tick+240});
    emit(b,'return',s,{carrier:base.id});
  }
}

// VAGRANT_STARS inspired leader-local slots and evasive turns, with
// acquisition staggered across the 120 Hz timeline. The wing does not
// participate in the ledger, nor can it spend the pilot's ammunition.
function targetFor(b,s){
  const friendly=s.side==='union';
  const hostile=t=>live(t)&&t.side!==s.side&&t.hull!=='berth';
  if(s.wingman&&b.wing==='attack'&&find(b,b.target))return find(b,b.target);
  if(!friendly&&b.convoy&&live(b.convoy)&&s.formation%2===0)return b.convoy;
  const protect=s.wingman&&b.wing==='defend me'?b.player:
    (s.wingman&&b.wing==='protect convoy'||s.id==='guard')?b.convoy??find(b,b.protect):null;
  return nearest(b.ships,protect?.pos??s.pos,hostile);
}
function autonomous(b,s){
  if(s.hull==='berth')return;
  if(s.hull==='ark'){
    // While a deck is open the carrier holds station. A ship with a
    // disabled launch system withdraws, with its remaining guns live.
    if(disabled(s,'launch')&&dist(s.pos,b.player.pos)>size(s)+size(b.player)+150){
      s.assignment='withdraw';
      navigate(s,add(b.origin,[s.side==='union'?-2100:2100,900,s.side==='union'?1800:-3680]),
        disabled(s,'engine')?8:42,.15,s.pos,26);
    }else{
      s.assignment='station keeping';
      s.vel=zero();
      s.speed=0;
    }
    return;
  }
  const small=fighter(s);
  const dir=s.side==='union'?-1:1;
  const healthy=!disabled(s,'engine');
  if(s===b.convoy){
    navigate(s,s.end,healthy?95:22,.45);
    return;
  }
  if(s.departing){
    const base=find(b,s.parent);
    if(base&&localPoint(base,s.pos)[2]>base.bay.pos[2]-140){
      s.pos=add(s.pos,s.vel,1/HZ);
      return;
    }
    s.departing=false;
  }
  if(s.wingman)s.assignment=b.wing;
  if(s.parent&&(s.hp<s.maxHp*.25||s.wingman&&['solo','return'].includes(b.wing)))s.returning=true;
  if(s.returning)return recover(b,s);
  if(s.nextDecision===undefined||b.tick>=s.nextDecision){
    s.target=targetFor(b,s)?.id??null;
    s.nextDecision=b.tick+(s.nextDecision===undefined?12+s.formation%18:30);
  }
  const target=find(b,s.target);
  const d=target?dist(s.pos,target.pos):Infinity;
  let goal=s.pos,look=target?.pos??s.pos;
  let speed=small?232:62;
  s.holdFire=false;
  if(s.wingman&&['follow','form up','hold','disengage','protect convoy'].includes(b.wing)){
    const ward=b.convoy??find(b,b.protect);
    const leader=b.wing==='protect convoy'&&ward&&ward!==s&&live(ward)?ward:b.player;
    const width=size(leader)+(b.wing==='form up'?78:200);
    goal=b.wing==='hold'?s.hold:point(leader,[width,45,b.wing==='disengage'?650:130]);
    if(b.wing==='disengage')s.holdFire=true;
  }else if(s.hp<s.maxHp*.22){
    s.assignment='retreat';
    goal=add(b.origin,[Math.sin(s.formation)*2100,760,dir===1?-3600:700]);
  }else if(s.role==='lead'&&!small&&b.tick<1650){
    // Flee toward the outer beacon, exposing the drives to pursuit.
    goal=add(b.origin,[0,0,-3280]);
    look=goal;
    speed=64;
    s.assignment='withdraw';
  }else if(target){
    const delta=unit(sub(target.pos,s.pos));
    const range=size(target)+size(s)+(small?285:780);
    const side=s.formation%2?1:-1;
    const tangent=unit([delta[2]*side,.45*Math.sin(b.tick/360+(s.phase??0)),-delta[0]*side]);
    if(small&&d>range+120){
      goal=target.pos;
      s.assignment='intercept';
    }else{
      const offset=add(target.pos,delta,-range);
      goal=add(offset,tangent,small?425:260);
      s.assignment=small?'break':'broadside';
      if(!small&&d<1750)look=add(s.pos,tangent,700);
    }
  }else if(s.parent){
    s.assignment='regroup';
    goal=add(b.origin,[500+180*(s.formation%3),150,-580]);
  }
  // Avoid chasing a retreating pilot out of this orbital engagement.
  goal=goal.map((v,i)=>b.origin[i]+Math.max(-3500,Math.min(3500,v-b.origin[i])));
  const limit=healthy?speed:speed*.2;
  navigate(s,goal,limit,small?3.25:.46,look,small?450:70);
  if(!healthy&&!s.impaired){
    s.impaired=true;
    emit(b,'impaired',s,{normalLimit:speed,limit,speed:s.speed});
  }
}
function finish(b,status,reason){
  b.status=status;
  b.reason=reason;
  emit(b,status,b.player,{reason});
}
// A strict distance rejection followed by a conservative projection onto
// each local box. The exact compound SAT still adjudicates every candidate.
export function contactCandidate(s,t,margin){
  const range=size(s)+size(t)+margin+dist(s.previous,s.pos)+dist(t.previous,t.pos)+.0001;
  if(Math.abs(s.pos[2]-t.pos[2])>range||dist(s.pos,t.pos)>range)return false;
  const [large,small]=size(s)>size(t)?[s,t]:[t,s];
  return !!segmentHit(large,small.previous,small.pos,size(small)+margin+.0001,large.previous);
}
function separation(b){
  for(let i=0;i<b.ships.length;i++){
    const s=b.ships[i];
    if(!live(s))continue;
    for(let n=0;n<i;n++){
      const t=b.ships[n];
      if(!live(t))continue;
      const margin=(size(s)*len(s.omega)+size(t)*len(t.omega))/HZ;
      if(!contactCandidate(s,t,margin))continue;
      if(!shipsContact(s,t,s.previous,t.previous,margin))continue;
      if(s===b.player||t===b.player){
        b.player.pos=b.player.previous;
        b.player.hp=0;
        return finish(b,'lost','Hull collision · last dock retained');
      }
      // NPC collision stops both bodies at their previous safe poses.
      for(const ship of [s,t]){
        ship.vel=zero();
        ship.speed=0;
        ship.pos=ship.previous;
        ship.q=ship.previousQ??ship.q;
        ship.omega=zero();
      }
    }
  }
}
function consequences(b){
  for(const s of b.ships){
    if(s.hp>0||s.dead||s.retired)continue;
    s.dead=true;
    b.losses++;
    if(s.parent){
      const base=b.ships.find(t=>t.id===s.parent);
      if(!transferAt(b,base,s.id,'loss'))throw Error('Unknown fighter on loss');
    }
    if(s.hangar){
      destroyHangar(s.hangar);
      s.queue.length=0;
    }
    if(s.side!=='hostile')continue;
    if(s.killedBy===b.player.id)b.kills++;
    if(s.staticDrop){
      const wreck={id:'wreck/'+(b.career?.rev??0)+'/'+s.id,source:s.id,hull:s.hull,pos:s.pos.slice()};
      b.wrecks.push(wreck);
      emit(b,'wreck',wreck,{source:s.id});
    }
  }
  if(!live(b.player))return finish(b,'lost','Hull breached · last dock retained');
  if(!live(b.home)||disabled(b.home,'launch')){
    b.home=b.berth;
    b.gate=point(b.home,b.home.bay.pos);
    b.inbound=b.player.inbound=false;
    emit(b,'divert',b.home);
  }
  if(!find(b,b.target)){
    b.target=nearest(b.ships,b.player.pos,enemy)?.id??null;
    b.subsystem=null;
  }
  if(b.convoy&&live(b.convoy)&&dist(b.convoy.end,b.convoy.pos)<5){
    b.convoy.retired=true;
    b.escort=b.difficulty!=='peaceful'&&b.tick>=3000&&b.contact;
    emit(b,'arrival',b.convoy,{escort:b.escort});
  }
  b.ships=b.ships.filter(s=>!s.retired);
  b.wrecks=b.wrecks.filter(w=>{
    if(dist(w.pos,b.player.pos)>size(b.player)+92)return true;
    b.salvage.push(w.id);
    emit(b,'salvage',w,{source:w.source});
    if(b.wreckTarget===w.id)b.assist=null;
    return false;
  });
  if(dist(b.player.pos,b.launchGate)>=400)b.cleared=true;
  if(b.cleared&&b.tick>=120&&aperture(b.player,b.home)){
    emit(b,'dock',b.player,{dock:b.home.id,vel:b.player.vel.slice(),hp:b.player.hp,
      previous:b.player.previous.slice(),gate:b.gate.slice(),radius:b.home.bay.radius,craftRadius:size(b.player)});
    finish(b,'won',b.home===b.carrier?'Dawn Ark · recovered and rearmed':'External slip · moored');
  }else missedGate(b);
}
export function battleTick(b,input={}){
  if(b.status!=='flying')return;
  b.tick++;
  b.events.length=0;
  for(const key of input.fleet??[])order(b,key);
  for(const carrier of b.ships)if(carrier.hangar)operations(b,carrier);
  for(const s of b.ships){
    if(!live(s))continue;
    s.previous=s.pos;
    s.previousQ=s.q.slice();
    if(s===b.player)pilot(b,input);
    else autonomous(b,s);
    if(s.hull!=='ark'&&s.hull!=='berth')s.omega=tickOmega(s.previousQ,s.q);
  }
  const d=sub(b.player.pos,b.origin);
  if(Math.abs(d[0])>4200||Math.abs(d[1])>4700||Math.abs(d[2])>5000)
    finish(b,'lost','Left patrol volume · last dock retained');
  else separation(b);
  if(b.status==='flying'){
    combatTick(b,input);
    for(const e of b.events){
      if(e.type==='hit'&&e.source===b.player.id)b.contact=true;
      if(e.type==='disabled'&&e.source===b.player.id)b.disabled++;
    }
    consequences(b);
  }
  b.objective=objective(b);
  for(const e of b.events){
    if(e.type==='fire'||e.type==='hit'){
      // Preserve one auditable example per station without an unbounded
      // fire log. These samples never drive simulation or payment.
      let key;
      if(e.type==='fire'&&e.id===b.player.id)key=e.mount.startsWith('turret')?'turret':'primary';
      if(e.type==='hit'&&e.id===b.player.id&&e.absorb>0)key='shield';
      if(e.type==='hit'&&e.source===b.player.id&&b.ships.some(s=>s.id===e.id&&fighter(s)))key='intercept';
      if(!key||b.samples[key])continue;
      b.samples[key]=true;
    }
    b.log.push({...e,tick:b.tick});
  }
  if(b.log.length>128)b.log.splice(0,b.log.length-128);
}
export function battleOrder(b){
  if(!b.career||b.status!=='won')return null;
  return {type:'capitalFlight',rev:b.career.rev,vessel:b.player.id,station:b.station,scenario:b.scenario,
    ticks:b.tick,hp:Math.ceil(b.player.hp),kills:b.kills,salvage:b.salvage.slice(),escort:b.escort,
    difficulty:b.difficulty,dock:b.home.id,diverted:fighter(b.player)&&b.home===b.berth};
}
