// Local flight, both sides of the atmospheric boundary. Coordinates are metres, velocity is m/s.
// Decisions run every twelve ticks. Moving bodies and bolts sweep every tick.
import { CEILING, CLOUD_BASE, CLOUD_TOP, UPPER } from './atmosphere.js';
import { blocked, DENSITY } from './hostile.js';
import { obstacle } from './expedition.js';
import { interiorFly, interiorOrders, reserved } from './interior-pilot.js';
import { inside } from './depths.js';
import { boxContact } from './hull.js';
import { CAPTAIN_ENVELOPES } from './fleet-geometry.js';
import { sphereEntry } from './contact.js';

const HZ=120;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b,s=1)=>[a[0]+s*b[0],a[1]+s*b[1],a[2]+s*b[2]];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function unit(v,length=1){
  const k=length/(Math.hypot(...v)||1);
  return [v[0]*k,v[1]*k,v[2]*k];
}
const airframes={
  scout:       {name:'Wisp',radius:24,hull:3, shield:1, speed:191, breakAt:410},
  interceptor: {name:'Razor',radius:32,hull:5, shield:3, speed:364, breakAt:285},
  heavy:       {name:'Anvil',radius:43,hull:10,shield:6, speed:212, breakAt:800},
  guardian:    {name:'Warden',radius:60,hull:17,shield:10,speed:256,breakAt:620},
  cargo:       {name:'Union',radius:50,hull:34,shield:16,speed:125}
};

// Registration is a single operation. A failed arrival cannot increase the
// objective denominator. The director owns retirement and identity allocation.
export function spawn(g,{id,kind,pos,ally=kind==='cargo',squad=id,slot=0,required=false,
    order='intercept',destination,route,cargoId,destinationId,originId,name,speed,hp,vel}){
  const c=g.combat, frame=airframes[kind], cargo=kind==='cargo';
  const active=c.objects.filter(t=>t.air&&t.hp).concat(c.allies.filter(t=>t.hp));
  if(!Object.hasOwn(airframes,kind)||!id||id==='player'||cargo&&!ally||
    !Array.isArray(pos)||pos.length!==3||!pos.every(Number.isFinite)||
    Object.hasOwn(g.encounters,id)||c.objects.some(t=>t.id===id)||
    c.allies.some(t=>t.id===id)||active.filter(t=>t.ally===ally).length>=(ally?8:12))return null;
  const {radius}=frame, p=pos.slice(), bound=g.terrain.extent-radius;
  if(Math.max(Math.abs(p[0]),Math.abs(p[2]))>=bound)return null;
  const top=g.atmosphere?(g.orbit?.ceiling??CEILING)-radius:3850;
  p[1]=Math.min(top-50,Math.max(p[1],radius+20));
  while(p[1]<=top&&(blocked(g,p,p,radius)||reserved(g,p,p,radius)||distance(p,g.pos)<radius+25||
      active.some(t=>distance(t.pos,p)<t.radius+radius+15)))p[1]+=70;
  if(p[1]>top)return null;

  const maxHp=hp??frame.hull+frame.shield;
  const maxShield=Math.min(maxHp,frame.shield);
  const cruise=speed??frame.speed;
  const path=route??(destination?[destination]:[]);
  const toward=cargo&&order==='hold'?p:path[0]??(ally?add(p,[0,0,-1]):g.pos);
  const t={id,kind,name:name??(ally&&!cargo?'Skua':frame.name),air:true,ally,squad,slot,order,
    faction:'faction:v1:'+(ally?'union':'dominion'),region:g.terrain.region(p[0],p[2]),
    home:p.slice(),speed:cruise,radius,hp:maxHp,maxHp,shield:maxShield,maxShield,
    pos:p,vel:vel?.slice()??unit(sub(toward,p),cruise*.67),
    state:cargo?'transit':'patrol',required:!ally&&required,site:null,deadTick:null,
    leader:id,target:null,seen:null,until:0,ready:g.tick+88+slot*37,avoid:0,runs:0,
    route:path.map(q=>q.slice()),leg:0,arrived:false};
  if(cargo){
    t.cargoId=cargoId??'cargo:v1:'+id;
    t.destination=path.at(-1)?.slice();
    t.originId=originId;
    t.destinationId=destinationId;
  }
  (ally?c.allies:c.objects).push(t);
  if(t.required)c.total++;
  return t;
}

// Sightings live for 1.5 seconds. One radio hop within the squad can
// communicate a position, but cannot authorise a shot behind a ridge.
function observe(g,t,targets,range){
  let best=null, score=Infinity;
  for(const other of targets){
    const d=distance(t.pos,other.pos);
    if(d>range)continue;
    // Optical acquisition suffers inside the deck. Interpolate by the
    // fraction of the sight line in cloud, including through-layer shots.
    // Existing tracks, radar locks and projectile collisions stay physical.
    if(g.atmosphere){
      const low=Math.min(t.pos[1],other.pos[1]),high=Math.max(t.pos[1],other.pos[1]);
      const overlap=Math.min(CLOUD_TOP,high)-Math.max(CLOUD_BASE,low);
      const fraction=high===low?Number(low>=CLOUD_BASE&&low<CLOUD_TOP):Math.max(0,overlap)/(high-low);
      if(d>range-(range-1400)*fraction)continue;
    }
    const cargo=other.kind==='cargo';
    const priority=cargo?(t.order==='raid' ? .19 : 2.4):
      t.order==='intercept'&&other.id==='player' ? .72 : 1;
    const value=d*priority*(t.target===other.id ? .8 : 1);
    if(value<score&&obstacle(g,t.pos,other.pos)===null){
      best=other;
      score=value;
    }
  }
  return best;
}

// Each flight maintains its own command chain. Losing a leader promotes the
// lowest live slot. A wingman takes a trailing station on alternate sides.
function station(leader,slot){
  const [x,,z]=leader.vel, rank=Math.ceil(slot/2), sign=slot%2?1:-1;
  const forward=unit(x||z?[x,0,z]:[0,0,-1]);
  const side=[-forward[2],.23*sign,forward[0]];
  return add(add(leader.pos,forward,-rank*155),side,sign*rank*185);
}

// A single sortie-local serial covers the two projectile pools. Never
// restart numbering when the pilot crosses a frame or returns to atmosphere.
export function identifyShot(g,shot){
  if(g.orbit){
    const id=g.orbit.shotSerial=(g.orbit.shotSerial??0)+1;
    shot.id='plume:v1/'+g.worldId+'/'+id;
  }
  return shot;
}

function fire(g,t,other,period){
  const c=g.combat;
  if(t.ready>g.tick||c.incoming.length>=32)return;
  const boss=t.kind==='guardian', heavy=t.kind==='heavy';
  const seeker=t.role==='silo'||heavy||boss&&t.runs%3===0;
  const kind=seeker?'seeker':'bolt', speed=seeker?565:840;
  const lead=seeker?0:Math.min(1.25,distance(t.pos,other.pos)/speed);
  const aim=add(other.pos,other.vel,lead);
  const vel=unit(sub(aim,t.pos),speed);
  const shot={kind,source:t.id,ally:!!t.ally,target:other.id,vel,pos:t.pos.slice(),life:seeker?570:380};
  c.incoming.push(identifyShot(g,shot));
  g.events.push({type:'incoming',pos:t.pos.slice(),kind,weapon:1,source:t.id,target:other.id,ally:shot.ally});
  t.runs=(t.runs??0)+1;
  const delay=boss?(t.hp<=t.maxHp/2 ? .41 : .54):heavy?1.18:t.kind==='scout'?1.14:1;
  t.ready=g.tick+Math.round(period*delay);
}

function decide(g,t,group,sight,cargo,period){
  const lead=group[0], slot=group.indexOf(t), seen=sight.get(t);
  t.leader=lead.id;
  const relayed=!seen&&group.find(peer=>sight.has(peer)&&distance(t.pos,peer.pos)<1350);
  const contact=seen||sight.get(relayed);
  if(contact){
    t.target=contact.id;
    t.seen=contact.pos.slice();
    t.until=g.tick+180;
  }else if(g.tick>t.until){
    t.target=t.seen=null;
  }
  // A Wisp signals its patrol on contact. A damaged wing can also call
  // for help. Only the director can admit reinforcements.
  if(g.mode==='living'&&!t.ally&&seen&&!t.called&&(t.kind==='scout'||t.hp<t.maxHp*.5)){
    t.called=true;
    g.living.request=true;
  }

  const p=t.pos, d=t.seen?distance(p,t.seen):Infinity;
  const hand=slot%2?1:-1, boss=t.kind==='guardian';
  const guarded=t.order==='escort'&&cargo;
  const regroup=guarded&&distance(p,cargo.pos)>1550;
  if(t.order==='flee'&&!t.arrived){
    t.state='flee';
    t.goal=t.route[t.leg]??t.home;
    if(seen&&d<1650)fire(g,t,seen,period);
    return;
  }
  if(!boss&&!t.retreat&&t.hp<=t.maxHp/4&&d<1700){
    t.retreat=g.tick+305;
    t.fallback=add(p,unit(sub(p,t.seen),1160));
    t.fallback[1]+=190;
  }
  if(g.tick<t.retreat){
    t.state='retreat';
    t.goal=t.fallback;
    return;
  }
  if(regroup||!t.seen){
    if(guarded){
      t.state=regroup?'regroup':'escort';
      t.goal=station(cargo,slot+1);
    }else if(slot){
      t.state=distance(p,lead.pos)>900?'regroup':'formation';
      t.goal=station(lead,slot);
    }else{
      const phase=g.tick/665+t.slot;
      t.state=distance(p,t.home)>1150?'return':'patrol';
      t.goal=add(t.home,[620*Math.sin(phase),60*Math.sin(phase*2),510*Math.cos(phase)]);
    }
    return;
  }

  if(g.tick<t.evadeUntil){
    t.state='evade';
    return;
  }
  const h=airframes[t.kind];
  const offset=unit(sub(p,t.seen));
  // High patrols split above and below their target. Break across the
  // flight path on a vertical pass instead of steering along the same line.
  const high=g.atmosphere&&p[1]>=UPPER;
  const lateral=high&&Math.abs(offset[1])>.92?[hand,0,.25]:
    [offset[2]*hand,high ? .58*hand:.16,-offset[0]*hand];
  if(seen&&d<2150)fire(g,t,seen,period);
  // Heavies stay on a broad orbit. The Warden closes in once damaged.
  if((t.kind==='heavy'||boss)&&d<1440){
    const spacing=boss&&t.hp<=t.maxHp/2?340:h.breakAt;
    t.state=seen?'attack':'pursuit';
    t.goal=add(add(t.seen,offset,spacing),lateral,boss?520:350);
  }else if(seen&&d<h.breakAt){
    t.state='evade';
    t.evadeUntil=g.tick+(t.kind==='interceptor'?194:268);
    t.goal=add(add(p,lateral,780),offset,t.kind==='interceptor'?-680:235);
  }else{
    t.state=seen&&d<2150?'attack':'pursuit';
    // Wing stations fan out on the approach. Close in for separate passes.
    t.goal=slot&&d>1550&&distance(p,lead.pos)<1000?
      station(lead,slot):add(t.seen,lateral,slot?Math.min(d*.2,195):0);
  }
}

function command(g,active,traffic,posts,player){
  // Patrol contracts can assign one interceptor with ambient traffic off.
  const cfg=DENSITY[g.combat.density]??(g.career?.mission?.kind==='patrol'?DENSITY.frontier:null);
  if(g.under&&!cfg)return;
  const sight=new Map(), groups=new Map();
  const friends=traffic.filter(t=>t.ally);
  const foes=traffic.filter(t=>!t.ally);
  const convoy=friends.filter(t=>t.kind==='cargo');
  friends.push(player);
  for(const t of active){
    // A pursuing sky fighter can cross a mouth without changing identity
    // or joining the facility roster. Hand steering back on emergence.
    if(g.under&&!t.depth){
      const site=Object.values(g.under.facilities).find(f=>inside(f,t.pos));
      if(site)t.visiting=site.id;
      else if(t.visiting)delete t.visiting;
    }
    if(t.depth||t.visiting){
      const seen=observe(g,t,t.ally?foes:friends,Math.min(2350,cfg.notice));
      interiorOrders(g,t,seen,cfg.period,fire);
      continue;
    }
    const key=t.faction+'/'+t.squad;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(t);
    const seen=observe(g,t,t.ally?foes:friends,cfg.notice);
    if(seen)sight.set(t,seen);
    if(blocked(g,t.pos,add(t.pos,t.vel,.71),t.radius+18))t.avoid=g.tick+68;
  }
  for(const group of groups.values()){
    group.sort((a,b)=>a.slot-b.slot);
    for(const t of group){
      let cargo=null;
      if(t.order==='escort'){
        for(const other of convoy){
          if(t.escortId&&t.escortId!==other.id)continue;
          if(!cargo||distance(t.pos,other.pos)<distance(t.pos,cargo.pos))cargo=other;
        }
      }
      decide(g,t,group,sight,cargo,cfg.period);
    }
  }
  for(const post of posts){
    const seen=observe(g,post,friends,Math.min(2700,cfg.notice));
    post.state=seen?'attack':'watch';
    if(seen)fire(g,post,seen,cfg.period*(post.depth?1.3:1));
  }
}

function fly(g,t,traffic){
  if(t.depth||t.visiting)return interiorFly(g,t,traffic);
  const p=t.pos, cargo=t.kind==='cargo';
  if(cargo&&t.order==='hold'){
    t.state='hold';
    t.vel=[0,0,0];
    return;
  }
  if(cargo){
    t.state='transit';
    t.goal=t.route[t.leg]??t.home;
    if(g.tick%12===1&&blocked(g,p,add(p,t.vel,.9),t.radius+12))t.avoid=g.tick+65;
  }
  const goal=t.goal??t.home;
  const rate=t.state==='patrol' ? .64 : t.state==='escort' ? .82 : 1;
  const speed=t.speed*rate;
  const desired=unit(sub(goal,p),Math.min(speed,distance(goal,p)*2));
  // Soft separation steers fighters away from both sides. Freighters retain
  // right of way so an escort cannot push a rescue out of its arrival sphere.
  if(!cargo){
    for(const other of traffic)if(t!==other){
      const limit=t.radius+other.radius+110;
      const d=distance(p,other.previous);
      if(d>=limit)continue;
      const away=d?sub(p,other.previous):[0,t.id>other.id?1:-1,0];
      const repel=unit(away,2.9*speed*(1-d/limit));
      for(let i=0;i<3;i++)desired[i]+=repel[i];
    }
  }
  if(t.avoid>g.tick){
    desired[0]*=.25;
    desired[2]*=.25;
    desired[1]=speed;
  }
  const drive=unit(desired,Math.min(speed,Math.hypot(...desired)));
  const v=t.vel.map((x,i)=>x+.048*(drive[i]-x));
  const bound=g.terrain.extent-t.radius, top=g.atmosphere?(g.orbit?.ceiling??CEILING)-t.radius:3850;
  let end=add(p,v,1/HZ);
  if(Math.abs(end[0])>=bound||Math.abs(end[2])>=bound||end[1]>top){
    t.state='return';
    t.vel=unit(sub(t.home,p),speed);
    return;
  }
  if(blocked(g,p,end,t.radius)||reserved(g,p,end,t.radius)){
    t.avoid=g.tick+68;
    v[0]=v[2]=0;
    v[1]=speed;
    end=add(p,v,1/HZ);
    if(end[1]>top||blocked(g,p,end,t.radius)||reserved(g,p,end,t.radius)){
      t.vel=[0,0,0];
      return;
    }
  }
  t.vel=v;
  t.pos=end;
}

function arrival(g,t){
  const stop=t.route[t.leg];
  if(!stop||t.order==='hold'||distance(stop,t.pos)>150||obstacle(g,t.pos,stop)!==null)return;
  if(++t.leg<t.route.length)return;
  t.arrived=true;
  t.state='arrived';
  if(t.kind==='cargo')t.vel=[0,0,0];
  g.events.push({type:'arrival',id:t.id,kind:t.kind,pos:t.pos.slice(),destinationId:t.destinationId});
}

function strike(g,t,b,pos,damage){
  const c=g.combat, guided=b.kind==='seeker';
  if(t.id==='player'){
    if(g.tick<c.guardUntil)return;
    // A real hostile seeker contact spends the automatic countermeasure.
    // The three-second cycle persists across chambers and interrupted fire.
    if(guided&&g.fit?.counter&&g.tick>=(c.chaffReady??0)){
      c.chaffReady=g.tick+360;
      g.events.push({type:'counter',name:'Chaff · seeker intercepted',pos,source:b.source});
      return;
    }
    const loss=guided?15:8;
    c.hull=Math.max(0,c.hull-Math.max(0,loss-g.shield)*(g.fit?.armor??1));
    g.shield=Math.max(0,g.shield-loss);
    g.events.push({type:'impact',pos:g.pos.slice(),weapon:1,source:b.source});
    return;
  }
  if(!t.ally){
    damage(g,t,guided?3:2,pos,1,true);
    return;
  }
  const amount=Math.min(t.hp,guided?3:2);
  t.hp-=amount;
  t.shield=Math.max(0,t.shield-amount);
  const detail={id:t.id,kind:t.kind,source:b.source,ally:true,victim:true,
    weapon:1,name:t.name,radius:t.radius,amount};
  g.events.push({...detail,type:'hit',pos});
  if(t.hp)return;
  t.state='dead';
  t.deadTick=g.tick;
  g.encounters[t.id]=0;
  g.events.push({...detail,type:'destroy',pos:t.pos.slice(),ground:g.terrain.height(t.pos[0],t.pos[2])});
}

// Sweep both sides in the same tick. Ignore pass-throughs of same-faction
// craft. A closer opposing ship can intercept a bolt aimed at the freighter.
function volleys(g,traffic,player,damage){
  const bolts=g.combat.incoming;
  const targets=[player,...traffic];
  let keep=0;
  for(const b of bolts){
    const p=b.pos;
    if(b.kind==='seeker'){
      const aim=targets.find(t=>t.id===b.target&&t.hp);
      if(aim&&obstacle(g,p,aim.pos)===null){
        b.vel=unit(add(b.vel,unit(sub(aim.pos,p),10)),565);
      }
    }
    const end=add(p,b.vel,1/HZ);
    // Both sides use exact relative translation against moving leaves.
    let first=g.under?Math.min(g.terrain.sweep(p,end)??Infinity,
      boxContact(g.boxes,p,end)?.t??Infinity):obstacle(g,p,end)??Infinity;
    let hit=null;
    for(const t of targets){
      if(!t.hp||t.ally===b.ally||Math.abs(t.pos[0]-p[0])>t.radius+15)continue;
      const a=add(p,sub(t.pos,t.previous));
      const u=sphereEntry(a,end,t.pos,t.radius);
      if(u!==null&&u<first-1e-10){
        first=u;
        hit=t;
      }
    }
    if(hit)strike(g,hit,b,add(p,sub(end,p),first),damage);
    else if(first===Infinity&&--b.life>0){
      b.pos=end;
      bolts[keep++]=b;
    }
  }
  bolts.length=keep;
}

export function squadTick(g,previous,damage){
  const c=g.combat;
  // Hostile rounds strike the shield sphere. Two large airframes
  // extend beyond the legacy 12 m envelope, including at full bank.
  const radius=Math.max(12,CAPTAIN_ENVELOPES[g.career?.hull]?.radius??0);
  const player={id:'player',pos:g.pos,vel:sub(g.pos,previous).map(v=>v*HZ),
    previous,ally:true,radius,hp:c.hull};
  const traffic=c.objects.filter(t=>t.hp&&t.air)
    .concat(c.allies.filter(t=>t.hp&&!(t.kind==='cargo'&&t.arrived)));
  if(g.tick%12===1){
    const posts=c.objects.filter(t=>t.hp&&t.role);
    command(g,traffic.filter(t=>t.kind!=='cargo'),traffic,posts,player);
  }
  // Use the same start-of-tick frame for every separation decision.
  for(const t of traffic)t.previous=t.pos;
  for(const t of traffic)fly(g,t,traffic);
  volleys(g,traffic,player,damage);
  return traffic;
}

// The same craft may cross a waypoint and take fatal damage in one tick.
// Commit route progress only after all sides' projectiles have resolved.
export function settleArrivals(g,traffic){
  for(const t of traffic)if(t.hp&&!t.arrived&&t.route.length)arrival(g,t);
  if(g.network&&g.waypoint?.object){
    const id=g.waypoint.object;
    if(id.startsWith('packet:v1/')||id.startsWith('corsair:v1:')||id.startsWith('customs:v1/')){
      const craft=traffic.find(t=>t.id===id&&t.hp&&!t.arrived)??g.combat.freighters.find(t=>t.id===id);
      if(craft)g.waypoint.pos=craft.pos.slice();
      else g.waypoint=null;
    }
  }
}
