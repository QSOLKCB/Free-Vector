// SPDX-License-Identifier: Apache-2.0
// Adapted from QSOLKCB/OFFLINE-GAMES, IRONWAKE/js/sim/world.js
// (2ccc87108316327ff19b622d62952114d555aee7). Shared scans, separate
// battery timers, deflection and shield spill. Free-Vector uses 3D mount
// frames, six sectors, obstructed fire and one 120 Hz clock throughout.
import {point,rotate,unrotate} from './carrier.js';
import {HULLS,segmentHit} from './capital-hulls.js';
import {hardpoints} from './fleet-geometry.js';
import {boxSweep} from './hull.js';

const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const length=v=>Math.sqrt(dot(v,v));
const unit=v=>scale(v,1/(length(v)||1));
const forward=[0,0,-1];

export const SECTORS=Object.freeze(['Fore','Aft','Port','Starboard','Dorsal','Ventral']);
// "From" points back along the relative incoming velocity. Compare
// magnitudes in the ship frame. Break numerical ties Z, X, Y in that order.
export function shieldSector(q,from){
  const [x,y,z]=unrotate(q,from);
  const a=Math.abs(x), b=Math.abs(y), c=Math.abs(z), max=Math.max(a,b,c);
  if(!Number.isFinite(max)||!max)throw RangeError('Expected a finite incoming bearing');
  const tie=max*1e-12;
  if(max-c<=tie)return z<0?0:1;
  if(max-a<=tie)return x<0?2:3;
  return y>0?4:5;
}

// Speed in metres per second. Range is travelled distance, cycle in ticks.
// Damage is the unscreened hull amount. Shield and subsystem factors are
// independent, so a precision burst needn't also annihilate the hull.
const gun=(color,speed,range,cycle,power,damage,screen,precision,cone)=>
  Object.freeze({color,speed,range,cycle,power,damage,screen,precision,arc:Math.cos(cone*Math.PI/180)});
export const BATTERIES=Object.freeze({
  Pulse:     gun(0x65fff9,2200,2350,14,0,11,1,1.5,18),
  Cannon:    gun(0xffcf70,2000,2600,40,5,42,1,1,22),
  Broadside: gun(0xff8864,1700,2100,80,6,59,1,1.3,44),
  Beam:      gun(0x92afff,3600,2500,30,9,18,2,1.4,15),
  Plasma:    gun(0xf784ff,1100,2000,66,14,86,.65,1.5,20),
  Torpedo:   gun(0xffa23d,920,3300,150,5,165,.75,.6,24),
  Turret:    gun(0xb2fc9e,2100,2400,60,3,13,1,1,98),
  Flare:     gun(0x8de2ff,2850,2050,36,2,8,1.15,1,98),
});
export const MODES=Object.freeze(['Auto','Selected','Fighters','Capitals','Protect','Hold']);
const banks=['Cannon','Broadside','Beam','Plasma','Torpedo'];
const allocation=['Even',...SECTORS];
const MAX_SHOTS=192;
const fighter=s=>s.hull==='fighter';
const live=s=>!!s&&s.hp>0&&!s.retired;
const active=(s,id)=>!s.systems[id]||s.systems[id].hp>0;
const cycle=(list,id)=>list[(list.indexOf(id)+1)%list.length];

export function arm(s,upgrades=[]){
  const h=HULLS[s.hull], small=fighter(s), gear=new Set(upgrades);
  s.maxHp=s.fit?.hp??h.hp;
  s.hp??=s.maxHp;
  s.shieldMax=Math.round((s.fit?.shield??h.shield)*(gear.has('shield')?1.5:1));
  s.shields=Array(small?1:6).fill(s.shieldMax);
  s.shieldTimers=s.shields.map(()=>0);
  s.shieldMode='Even';
  s.deflectUntil=s.deflectReady=0;
  s.energy=s.maxEnergy=s.fit?.energy??(small?80:150);
  s.regen=(small?18:22)*(gear.has('reactor')?1.5:1)*(s.fit?.cooling??1);
  s.ammo=small?2:6;
  s.mode='Auto';
  s.systems={};
  for(const {id,pos} of h.systems){
    const max=Math.round(Math.min(140,Math.max(45,h.hp*.12)));
    s.systems[id]={id,hp:max,max,pos};
  }
  // Each attached turret shares its system ID and its physical pivot.
  s.turrets=[]; s.fixed=[];
  for(const mount of h.mounts){
    if(mount.kind==='turret'){
      const weapon=s.turrets.length%2?'Flare':'Turret';
      const delay=BATTERIES[weapon].cycle*(gear.has('turret')?.75:1);
      s.turrets.push({...mount,weapon,delay,ready:s.turrets.length*7,target:null,
        yaw:0,elevation:0,dir:forward.slice(),slew:(weapon==='Flare'?3.2:1.8)/120});
    }else s.fixed.push({...mount,ready:0});
  }
  if(small&&s.airframe){
    const mounts=hardpoints(s.airframe);
    const pos=mounts.at(-1);
    s.fixed=[{id:'pulse',kind:'forward',normal:forward,pos,ready:0}];
  }
  s.battery=small?'Pulse':'Cannon';
  s.tracks=[]; s.scan=0;
  return s;
}

function effect(b,type,pos,color){
  if(b.effects.length===64)b.effects.shift();
  b.effects.push({type,pos:pos.slice(),color,start:b.tick,until:b.tick+(type==='hit'?18:60)});
}

// The sweep consumes its projectile exactly once, even on an immune contact.
// Disabled modules remain solid. Apply hull spill once and copy a fraction
// into the struck module. A lock by itself never determines the struck part.
export function impact(b,s,shot,system,pos){
  if(shot.spent||!live(s)||s.hull==='berth'||(system&&!Object.hasOwn(s.systems,system)))return false;
  const w=BATTERIES[shot.weapon], sector=fighter(s)?0:shieldSector(s.q,sub(s.vel,shot.vel));
  shot.spent=true;
  const power=shot.damage*(s.deflectUntil>b.tick?.25:1);
  const absorb=Math.min(s.shields[sector],power*w.screen);
  s.shields[sector]-=absorb;
  s.shieldTimers[sector]=b.tick+600;
  const spill=Math.max(0,power*w.screen-absorb)/w.screen;
  const hull=Math.min(s.hp,spill*(s.fit?.armor??1));
  s.hp-=hull; s.lastHit=b.tick;
  if(shot.owner===b.player.id)s.playerHit=true;
  const info={id:s.id,source:shot.owner,pos,shot:shot.id,sector,absorb,hull,system};
  b.events.push({...info,type:'hit'});
  if(spill&&system&&s.systems[system].hp>0){
    const part=s.systems[system];
    part.hp=Math.max(0,part.hp-spill*w.precision);
    if(!part.hp){
      b.events.push({...info,type:'disabled'});
      effect(b,'disabled',pos,0xffb135);
    }
  }
  if(!s.hp){
    s.killedBy=shot.owner;
    b.events.push({...info,type:'destroyed'});
    effect(b,'destroyed',s.pos,0xff6534);
  }else effect(b,'hit',pos,absorb?0x4adfff:0xffbc66);
  return true;
}

function recharge(s,tick){
  const rate=active(s,'reactor')?1:.25;
  s.energy=Math.min(s.maxEnergy,s.energy+s.regen*rate/120);
  if(!active(s,'shield'))return;
  const focus=allocation.indexOf(s.shieldMode)-1;
  for(let i=0;i<s.shields.length;++i){
    if(s.shieldTimers[i]>tick)continue;
    // Allocating to one sector takes 40% from each of the five others.
    const fraction=focus<0?1:focus===i?3:.6;
    s.shields[i]=Math.min(s.shieldMax,s.shields[i]+fraction*rate*HULLS[s.hull].shield/2400);
  }
}
function orders(s,tick,input){
  if(fighter(s))return;
  for(const key of input.fleet??[]){
    if(key==='turret'){s.mode=cycle(MODES,s.mode);s.scan=tick;}
    if(key==='battery')s.battery=cycle(banks,s.battery);
    if(key==='shield'){
      s.shieldMode=cycle(allocation,s.shieldMode);
      if(active(s,'shield')&&tick>=s.deflectReady&&s.energy>=25){
        s.energy-=25; s.deflectUntil=tick+240; s.deflectReady=tick+1440;
      }
    }
  }
}

// One shared search per vessel per 36 ticks. Each mount considers at most
// three tracks. A scan is permission to track, never permission to fire.
function enemy(b,s,t){
  return live(t)&&s.side!==t.side&&t.hull!=='berth'&&
    (s===b.player||!(b.tick<t.reservedUntil));
}
function scan(b,s,actors){
  if(b.tick<s.scan)return;
  s.scan=b.tick+36;
  const guard=actors.get(b.protect)??b.home;
  const list=[];
  for(const t of b.ships){
    b.combatStats.visits++;
    if(!enemy(b,s,t))continue;
    const r=sub(t.pos,s.pos), d=dot(r,r);
    if(d>4000*4000)continue;
    let score=d;
    if(s.mode==='Fighters'&&!fighter(t)||s.mode==='Capitals'&&fighter(t))score*=100;
    if(s.mode==='Protect'&&guard){
      const offset=sub(t.pos,guard.pos);
      score=dot(offset,offset)*(t.target===guard.id?.1:1);
    }
    list.push({id:t.id,score});
  }
  b.combatStats.scans++;
  list.sort((a,b)=>a.score-b.score||(a.id<b.id?-1:1));
  s.tracks=list.slice(0,3).map(x=>x.id);
}

// World velocity of a shot is fixed at launch. The prediction uses the
// selected socket's present position and the tracked ship's linear velocity.
// Roll, changes of course and carrier movement can spoil the shot.
function solution(s,m,w,t,part){
  const origin=point(s,m.pos);
  const target=part?point(t,part.pos):t.pos;
  const r=sub(target,origin),v=t.vel;
  const a=w.speed*w.speed-dot(v,v),d=dot(r,v),l2=dot(r,r);
  if(!(a>0&&l2>0))return null;
  const time=(d+Math.sqrt(d*d+a*l2))/a;
  if(time*w.speed>w.range*(active(s,'sensor')?1:.45))return null;
  const end=add(target,v,time);
  const dir=unrotate(s.q,unit(sub(end,origin)));
  if(dot(dir,m.normal)<w.arc)return null;
  return {origin,end,dir};
}

export function visible(b,s,t,origin,end){
  if(b.boxes?.length&&boxSweep(b.boxes,origin,end)!==null)return false;
  for(const other of b.ships){
    // Historical fighter hardpoints sit just inside their own wing box.
    if(other===t||other===s&&fighter(s)||!live(other))continue;
    if(segmentHit(other,origin,end))return false;
  }
  return true;
}

function fire(b,s,m,weapon,aim,t){
  const w=BATTERIES[weapon];
  if(m.ready>b.tick||s.energy<w.power||weapon==='Torpedo'&&!s.ammo||
      b.shots.length>=MAX_SHOTS)return;
  if(t&&m.blocked===t.id&&b.tick<m.retry)return;
  b.combatStats.sightChecks++;
  if(!visible(b,s,t,aim.origin,aim.end)){
    m.blocked=t?.id; m.retry=b.tick+12;
    b.combatStats.obstructed++;
    return;
  }
  // Admission and expenditure are a single transition. Charge no energy,
  // round or cooldown on a refused launch.
  s.energy-=w.power;
  if(weapon==='Torpedo')s.ammo--;
  const pilot=s===b.player;
  m.ready=b.tick+(m.delay??w.cycle)*(pilot?1:fighter(s)?3:2);
  const damage=w.damage*(pilot?(b.difficulty==='cadet'?1.5:1):
    s.side===b.player.side?.47:b.difficulty==='cadet'?.25:b.difficulty==='ace'?1:.6);
  const id=++b.combatStats.fired;
  b.shots.push({id,owner:s.id,side:s.side,mount:m.id,weapon,pos:aim.origin,
    vel:scale(rotate(s.q,aim.dir),w.speed),remaining:w.range,damage,color:s.side==='hostile'?0xff6253:w.color});
  b.events.push({type:'fire',id:s.id,pos:aim.origin,mount:m.id,weapon,shot:id,target:t?.id??null});
  b.combatStats.peak=Math.max(b.combatStats.peak,b.shots.length);
}

function fixedGuns(b,s,t,input){
  const pilot=s===b.player;
  if(pilot?!input.fire&&!input.secondary:!t)return;
  const part=t&&pilot&&b.subsystem?Object.hasOwn(t.systems,b.subsystem)&&t.systems[b.subsystem]:null;
  if(pilot&&b.subsystem&&!part)return;
  for(const m of s.fixed){
    if(b.tick<m.ready)continue;
    const weapon=pilot?(input.secondary?'Torpedo':s.battery):
      fighter(s)?'Pulse':m.kind==='broadside'?'Broadside':'Cannon';
    if((weapon==='Broadside')!==(m.kind==='broadside'))continue;
    const w=BATTERIES[weapon];
    let aim=t&&solution(s,m,w,t,part);
    if(!aim){
      if(!pilot||weapon==='Torpedo'||weapon==='Broadside')continue;
      const origin=point(s,m.pos);
      aim={origin,dir:m.normal,end:add(origin,rotate(s.q,m.normal),w.range)};
      // A free shot can strike the first hostile in its path. All stations
      // and friendly ships, as well as the firing vessel, remain solid.
      const hit=firstContact(b,origin,aim.end,s.id,false);
      if(hit&&!enemy(b,s,hit.ship))continue;
      if(hit)aim.end=add(origin,sub(aim.end,origin),hit.t);
      fire(b,s,m,weapon,aim,hit?.ship);
    }else fire(b,s,m,weapon,aim,t);
  }
}

// Full azimuth. Elevation runs from -8° to +90° above this mount's
// deck. Limit the joint yaw/elevation step, including across the yaw seam.
// A great-circle shortcut could dip through the deck between two low aims.
function turn(m,to){
  const flat=Math.hypot(to[0],to[2]), sign=m.normal[1];
  const yaw=flat<1e-12?m.yaw:Math.atan2(to[0],-to[2]);
  const dy=Math.atan2(Math.sin(yaw-m.yaw),Math.cos(yaw-m.yaw));
  const de=Math.atan2(to[1]*sign,flat)-m.elevation;
  const k=Math.min(1,m.slew/(Math.hypot(dy,de)||m.slew));
  m.yaw+=dy*k; m.elevation+=de*k;
  m.yaw=Math.atan2(Math.sin(m.yaw),Math.cos(m.yaw));
  const c=Math.cos(m.elevation);
  m.dir=[Math.sin(m.yaw)*c,sign*Math.sin(m.elevation),-Math.cos(m.yaw)*c];
  return k===1;
}

function traverse(b,s,actors,t){
  const selected=s.mode==='Selected';
  for(const m of s.turrets){
    m.target=null;
    if(s.mode==='Hold'||!active(s,m.id))continue;
    const w=BATTERIES[m.weapon];
    for(const id of selected?[t?.id]:s.tracks){
      const other=actors.get(id);
      if(!enemy(b,s,other)||id===m.blocked&&b.tick<m.retry)continue;
      const part=selected&&b.subsystem?other.systems[b.subsystem]:null;
      if(selected&&b.subsystem&&!Object.hasOwn(other.systems,b.subsystem))break;
      const aim=solution(s,m,w,other,part);
      if(!aim)continue;
      m.target=id;
      if(turn(m,aim.dir))fire(b,s,m,m.weapon,aim,other);
      break;
    }
  }
}

// Resolve nearest physical contact before removing any shot. Stable IDs
// break coincident ship ties and a static wall wins an exact tie.
function firstContact(b,from,to,owner,pads){
  const wall=b.boxes?.length?boxSweep(b.boxes,from,to):null;
  let first=wall===null?null:{t:wall,ship:null};
  for(let i=0;i<b.ships.length;i++){
    const ship=b.ships[i];
    if(!live(ship)||ship.id===owner&&(!pads||fighter(ship)))continue;
    // Sweep against translation, bounding rotation by the arc travelled
    // by the furthest vertex. A capital can turn into its own departing ray.
    const pad=pads?pads[i]:fighter(ship)?2:0;
    const hit=segmentHit(ship,from,to,pad,pads?ship.previous:ship.pos);
    if(hit&&(!first||hit.t<first.t||hit.t===first.t&&first.ship&&ship.id<first.ship.id))
      first={t:hit.t,ship,system:hit.system};
  }
  return first;
}
function advanceBolts(b){
  if(!b.shots.length)return;
  // An impact can kill a ship but cannot change its angular velocity,
  // hull or position in this sweep. Recheck live(ship) for every contact.
  const pads=b.ships.map(s=>fighter(s)?2:live(s)&&s.omega?HULLS[s.hull].radius*length(s.omega)/120:0);
  let count=0;
  for(const shot of b.shots){
    const speed=BATTERIES[shot.weapon].speed;
    const distance=Math.min(shot.remaining,speed/120);
    const end=add(shot.pos,shot.vel,distance/speed);
    const hit=firstContact(b,shot.pos,end,shot.owner,pads);
    if(hit){
      const pos=add(shot.pos,sub(end,shot.pos),hit.t);
      if(hit.ship&&hit.ship.side!==shot.side)impact(b,hit.ship,shot,hit.system,pos);
      else effect(b,'hit',pos,0xcccccc);
    }else if((shot.remaining-=distance)>0){
      shot.pos=end;
      b.shots[count++]=shot;
    }
  }
  b.shots.length=count;
}

export function combatTick(b,input={}){
  if(b.combatTick===b.tick)return;
  b.combatTick=b.tick;
  b.combatStats??={fired:0,peak:0,visits:0,scans:0,sightChecks:0,obstructed:0};
  b.effects=(b.effects??[]).filter(e=>b.tick<e.until);
  const actors=new Map(b.ships.map(s=>[s.id,s]));
  if(live(b.player))orders(b.player,b.tick,input);
  advanceBolts(b);
  for(const s of b.ships){
    if(!live(s)||s.hull==='berth')continue;
    recharge(s,b.tick);
    if(s.holdFire)continue;
    const pilot=s===b.player;
    let target=actors.get(pilot?b.target:s.target);
    if(!enemy(b,s,target))target=null;
    if(s.turrets.length||!pilot&&!target)scan(b,s,actors);
    if(!target&&!pilot)target=s.tracks.map(id=>actors.get(id)).find(t=>enemy(b,s,t));
    fixedGuns(b,s,target,input);
    if(s.turrets.length)traverse(b,s,actors,target);
  }
}
