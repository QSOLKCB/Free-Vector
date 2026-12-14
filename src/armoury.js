// Ruleset 3, one fixed 120 Hz tick at a time. The two triggers share one
// magazine per weapon and a common recharge. Supply is local to this sortie.
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import { obstacle } from './expedition.js';
import { boxContact } from './hull.js';
import { sphereEntry } from './contact.js';
import { squadTick, settleArrivals } from './squadron.js';
import { encounters } from './hostile.js';
import { cache } from './sorties.js';

function spec(id,name,color,speed,life,interval,damage,capacity,area=0){
  return Object.freeze({id,name,color,speed,life,interval,damage,capacity,area});
}
export const WEAPONS=Object.freeze([null,
  spec(1,'Pulse Cannon',0x46f8ff,1250,144,14,1,0),
  spec(2,'Ion Blaster',0x99ff43,1720,136,21,1,120),
  spec(3,'Plasma Accelerator',0xff46cf,1080,285,46,6,50),
  spec(4,'Fusion Rocket',0xff7422,1390,225,54,9,30,165),
  spec(5,'Hunter Missile',0xffcf47,1180,420,65,11,24,95),
  spec(6,'Shockwave Torpedo',0x429aff,1020,295,88,8,18,440),
  spec(7,'Singularity Cannon',0xb37dff,920,435,145,35,9,620)
]);
const speedTick=120, lockTicks=54;
const distance=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
const direction=(a,b)=>new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();
const mix=(a,b,t)=>a.map((x,i)=>x+t*(b[i]-x));
function clearMark(g,id) {
  if(g.waypoint?.object===id||g.waypoint?.pickup===id)g.waypoint=null;
}

function collect(g,previous){
  const c=g.combat;
  // A full Classic Atmospheric step can cross more than six metres.
  const reach=g.atmosphere?Math.abs(g.pos[0]-previous[0]):6;
  for(const p of c.pickups){
    if(p.taken||Math.abs(p.pos[0]-g.pos[0])>p.radius+reach||
        sphereEntry(previous,g.pos,p.pos,p.radius)===null||obstacle(g,g.pos,p.pos)!==null)continue;
    const id=p.weapon;
    let name=p.name;
    switch(p.kind){
      case 'weapon':
        name=WEAPONS[id].name+(c.unlocked[id]?' ammo':' online');
        c.unlocked[id]=true;
        c.ammo[id]=Math.min(WEAPONS[id].capacity,c.ammo[id]+Math.ceil(WEAPONS[id].capacity/3));
        break;
      case 'ammo':
        for(const w of WEAPONS.slice(2))if(c.unlocked[w.id]&&(!id||id===w.id))
          c.ammo[w.id]=Math.min(w.capacity,c.ammo[w.id]+Math.ceil(w.capacity/2));
        break;
      case 'shield':g.shield=Math.min(100,g.shield+45);break;
      case 'fuel':g.fuel=100;g.overheat=false;break;
      case 'guard':c.guardUntil=g.tick+1440;break;
      case 'power':c.powerUntil=g.tick+1440;break;
      default:throw Error('Unknown supply');
    }
    clearMark(g,p.id);
    p.taken=true;
    const receipt={type:'pickup',kind:p.kind,id:p.id,name,pos:p.pos.slice(),weapon:id};
    if(p.wreck)receipt.wreck=p.wreck;
    g.events.push(receipt);
  }
}

function select(g,input){
  const c=g.combat;
  for(const [slot,n,cycle] of [['primary',input.select,input.cycle],['secondary',input.selectSecondary,input.cycleSecondary]]){
    if(Number.isInteger(n)&&n>=1&&n<=7){
      if(c.unlocked[n])c[slot]=n;
      else g.events.push({type:'unavailable',weapon:n,name:WEAPONS[n].name+' locked',pos:g.pos.slice()});
    }
    if(cycle===1||cycle===-1){
      do c[slot]=(c[slot]+6+cycle)%7+1;while(!c.unlocked[c[slot]]);
    }
  }
}

// A shutter's aim point is inside its own rigid leaf. Accept the first
// face of that exact target, never a different wall on the same ray.
function visibleTarget(g,p,t){
  if(obstacle(g,p,t.pos)===null)return true;
  if(!g.under||!t.site||t.site!==t.id)return false;
  const contact=boxContact(g.boxes,p,t.pos);
  return contact?.site===t.site&&contact.t<(g.terrain.sweep(p,t.pos)??Infinity);
}

function acquire(g,nose){
  const c=g.combat;
  let best=null,score=.914;
  for(const t of c.objects){
    if(!t.hp||Math.abs(t.pos[0]-g.pos[0])>3600)continue;
    const d=distance(g.pos,t.pos);
    if(d>3600)continue;
    const s=direction(g.pos,t.pos).dot(nose)-d*.000003+(t.id===c.focus ? .003 : 0);
    if(s>score&&visibleTarget(g,g.pos,t)){best=t;score=s;}
  }
  if(c.focus!==best?.id){c.lock=0;c.focus=best?.id??null;}
  if(best&&c.lock<1){
    c.lock=Math.min(lockTicks,Math.round(c.lock*lockTicks)+1)/lockTicks;
    if(c.lock===1&&c.unlocked[5])g.events.push({type:'lock',pos:best.pos.slice(),weapon:5});
  }
  return best;
}

function trigger(g,nose,input,focus){
  const c=g.combat;
  if(g.cooldown)g.cooldown--;
  const burst=c.burst>0;
  if(burst?g.tick<c.nextIon:g.cooldown||!(input.fire||input.secondary))return;
  const id=burst?2:input.secondary?c.secondary:c.primary;
  const w=WEAPONS[id];
  if(!c.unlocked[id]||g.shots.length>=48||(id!==1&&c.ammo[id]<1)){
    c.burst=0;
    if(id!==1&&!c.ammo[id]&&!burst){
      g.events.push({type:'unavailable',weapon:id,name:'Empty · Select 1 for Pulse',pos:g.pos.slice()});
      g.cooldown=12;
    }
    return;
  }
  if(id===5&&(!focus||c.lock<1))return;
  const aimed=focus&&direction(g.pos,focus.pos);
  const assist=aimed&&(id===5||(input.assist!==false&&nose.dot(aimed)>=Math.cos((focus.air?2:1)*Math.PI/45)));
  const heading=assist?aimed:nose.clone();
  if(assist&&focus.air&&id!==5){
    // Short visual lead for crossing patrols. It never guarantees a hit.
    const seconds=Math.min(1.1,distance(g.pos,focus.pos)/w.speed);
    const drift=focus.pos.map((x,i)=>x+focus.vel[i]*seconds);
    heading.copy(direction(g.pos,drift));
  }
  // Hunter peels off the dorsal rail before bending toward its locked core.
  // Its arc can clip a roof even with an unobstructed straight sight line.
  if(id===5)heading.add(new Vector3(0,.28,0).applyQuaternion(new Quaternion().fromArray(g.q))).normalize();
  const vel=heading.multiplyScalar(w.speed).toArray();
  g.shots.push({weapon:id,pos:g.pos.slice(),vel,life:w.life,
    power:g.tick<c.powerUntil?2:1,follow:id===5?focus.id:null});
  if(id!==1)c.ammo[id]--;
  if(!burst)g.cooldown=w.interval;
  if(id===2){
    c.burst=burst?c.burst-1:Math.min(c.ammo[2],2);
    c.nextIon=g.tick+4;
  }
  g.events.push({type:'fire',pos:g.pos.slice(),weapon:id});
}

// Only one call can take an object across zero. Each dead volatile can
// schedule one later event. Removing solids replaces this sortie's arrays,
// leaving the shared atlas and every other flight's index untouched.
function damage(g,t,amount,pos,weapon,ally=false){
  if(!t.hp||amount<=0)return;
  const c=g.combat;
  // A closed guardian field consumes the projectile but reports no hit.
  // Crossing the overdrive threshold latches immediately, even when two
  // impacts or a detonation share this tick. The next phase owns the rest.
  if(t.shielded){
    g.events.push({type:'deflect',pos:pos.slice(),id:t.id,weapon});
    return;
  }
  const floor=t.depth&&t.kind==='guardian'&&g.under.boss.phase==='exposed'?t.maxHp/2:0;
  const dealt=Math.min(t.hp-floor,amount);
  if(floor&&t.hp-dealt===floor)t.shielded=true;
  if(dealt<=0)return;
  t.hp-=dealt;
  if(t.air)t.shield=Math.max(0,t.shield-dealt);
  const detail={id:t.id,weapon,kind:t.kind,name:t.name,site:t.site,radius:t.radius};
  if(ally)detail.ally=true;
  g.events.push({...detail,type:'hit',pos:pos.slice(),amount:dealt});
  if(t.hp)return;
  t.deadTick=g.tick;
  if(t.role||t.air||t.depth)t.state='dead';
  if(t.air){
    g.encounters[t.id]=0;
    if(!ally)c.airKills++;
  }
  if(t.required)c.destroyed++;
  if(!ally)c.kills++;
  if(c.focus===t.id){c.focus=null;c.lock=0;}
  clearMark(g,t.id);
  if(t.site){
    g.boxes=Object.freeze(g.boxes.filter(b=>b.site!==t.site));
    g.sites=Object.freeze(g.sites.filter(s=>s.id!==t.site));
  }
  const [x,y,z]=t.pos,ground=g.terrain.height(x,z);
  if(g.career&&!g.career.mission&&t.air&&!ally)detail.bounty=true;
  g.events.push({...detail,type:'destroy',pos:t.pos.slice(),ground});
  if(t.kind==='fuel'||t.kind==='power'||t.kind==='mine'){
    c.queue.push({...detail,due:g.tick+(t.kind==='fuel'?27:43),pos:t.pos.slice(),ground});
  }
  if(t.air){
    const salvage=c.pickups.filter(p=>p.salvage);
    if(salvage.length>=16){
      const old=salvage.find(p=>p.taken)??salvage[0];
      clearMark(g,old.id);
      c.pickups.splice(c.pickups.indexOf(old),1);
    }
    const loot={scout:'shield',interceptor:'ammo',heavy:'weapon',guardian:'weapon'}[t.kind];
    cache(c,t.id,loot,t.pos.slice(),loot==='weapon'?(t.kind==='guardian'?7:5):0);
    const drop=c.pickups.at(-1);
    drop.salvage=true;
    if(g.career&&!g.career.mission)drop.wreck='wreck:'+t.id;
  }else if(t.kind!=='drone'){
    const loot=({fuel:'fuel',power:'power',relay:'guard',mine:'ammo',radar:'shield',crystal:'weapon'})[t.kind]??'shield';
    cache(c,t.id,loot,[x,y,z],loot==='weapon'?7:0);
  }
}

// Splash uses a point just before contact. A wall between that point and
// another core blocks splash, even if the directly struck site is destroyed.
function wave(g,pos,radius,amount,weapon,exclude){
  if(!radius)return;
  const c=g.combat;
  const victims=c.objects.filter(t=>t.hp&&t!==exclude&&distance(pos,t.pos)<=radius&&
    obstacle(g,pos,t.pos)===null);
  if(g.tick>=c.guardUntil&&distance(g.pos,pos)<radius*.58&&obstacle(g,pos,g.pos)===null){
    const loss=Math.min(36,amount*2);
    if(c.hull!==undefined)c.hull=Math.max(0,c.hull-Math.max(0,loss-g.shield));
    g.shield=Math.max(0,g.shield-loss);
    g.events.push({type:'impact',pos:g.pos.slice(),weapon});
  }
  for(const t of victims)damage(g,t,amount,t.pos,weapon);
}

function detonate(g){
  const c=g.combat,pending=c.queue;
  c.queue=[];
  for(const e of pending){
    if(e.due>g.tick){c.queue.push(e);continue;}
    g.events.push({...e,type:'blast'});
    wave(g,e.pos,e.kind==='mine'?155:252,e.kind==='fuel'?6:9,e.weapon);
  }
}

// Guidance changes only the next velocity. Every chord is swept exactly
// once, including the final tick of a projectile's life.
function projectiles(g){
  const c=g.combat;
  let keep=0;
  for(const shot of g.shots){
    const w=WEAPONS[shot.weapon],a=shot.pos;
    if(shot.follow){
      const follow=c.objects.find(o=>o.id===shot.follow);
      if(!follow?.hp||!visibleTarget(g,a,follow))shot.follow=null;
      else{
        const v=new Vector3().fromArray(shot.vel).normalize();
        const to=direction(a,follow.pos);
        v.lerp(to,.12).normalize().multiplyScalar(w.speed).toArray(shot.vel);
      }
    }
    const b=a.map((x,i)=>x+shot.vel[i]/speedTick);
    let first=g.terrain.sweep(a,b)??Infinity, hit=null;
    const wall=boxContact(g.boxes,a,b);
    // Resolve coincident surfaces in favour of terrain, then solids.
    if(wall&&wall.t<first-1e-10){
      first=wall.t;
      hit=c.objects.find(t=>t.hp&&t.site===wall.site);
    }
    for(const t of c.objects){
      if(!t.hp||Math.abs(a[0]-t.pos[0])>t.radius+19)continue;
      // Relative motion over this tick, including crossing trajectories.
      const relative=t.air&&t.previous?a.map((v,i)=>v+t.pos[i]-t.previous[i]):a;
      const d=sphereEntry(relative,b,t.pos,t.radius);
      if(d!==null&&d<first-1e-10){first=d;hit=t;}
    }
    if(first===Infinity){
      if(--shot.life>0){shot.pos=b;g.shots[keep++]=shot;}
      continue;
    }
    const pos=mix(a,b,first),id=w.id,dmg=w.damage*shot.power;
    if(!hit)g.events.push({type:'miss',pos,weapon:id});
    wave(g,mix(a,b,Math.max(0,first-1e-5)),w.area,Math.ceil(dmg*(id===6?1:.65)),id,hit);
    if(hit)damage(g,hit,dmg,pos,id);
  }
  g.shots.length=keep;
}

export function combatTick(g,previous,nose,input){
  collect(g,previous);
  select(g,input);
  detonate(g);
  let traffic;
  if(g.living)traffic=squadTick(g,previous,damage);
  else if(g.encounters)encounters(g,previous);
  const focus=acquire(g,nose);
  if(g.combat.hull??g.shield)trigger(g,nose,input,focus);
  projectiles(g);
  if(traffic)settleArrivals(g,traffic);
}
