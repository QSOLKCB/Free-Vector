// FV-004B. Exercise the same sweep and damage functions used during play.
// Timings are intentionally absent from this deterministic receipt.
import { Ray, Vector3 } from '../vendor/three/three.core.min.js';
import { HZ, LIMITS, createGame } from '../src/sim.js';
import { MAX_SPEED, CEILING } from '../src/atmosphere.js';
import { sphereEntry } from '../src/contact.js';
import { hullSweep } from '../src/hull.js';
import { CELL, CHUNK } from '../src/terrain.js';
import { WEAPONS, combatTick } from '../src/armoury.js';

const seed=49619, tolerance=1e-8;
const forward=new Vector3(1,0,0);
const clear={knot:()=>0,sweep:()=>null};
const near=(a,b)=>Math.abs(a-b)<tolerance;
const roll=a=>[0,0,Math.sin(a/2),Math.cos(a/2)];
function requireCase(ok,speed,label){
  if(!ok)throw Error(label+' at '+speed+' m/s');
}

// Cross an X chunk seam on the actual surface. Intersect the triangles on
// each side in 3D, independent of terrain.sweep's height and grid traversal.
function seam(terrain,x,z,d){
  const a=[x-.3*d,terrain.height(x-.3*d,z)+.56*d,z], b=[x+.3*d,a[1]-.8*d,z];
  const origin=new Vector3(...a), ray=new Ray(origin,new Vector3(.6,-.8,0));
  const hit=new Vector3(), j=Math.floor(z/CELL);
  const point=(i,j)=>new Vector3(i*CELL,terrain.knot(i,j),j*CELL);
  let ref=b[1]<=0?a[1]/(.8*d):Infinity;
  for(const i of [x/CELL-1,x/CELL]){
    const p=point(i,j),q=point(i+1,j),r=point(i,j+1),s=point(i+1,j+1);
    for(const c of [p,s])if(ray.intersectTriangle(c,q,r,false,hit))
      ref=Math.min(ref,origin.distanceTo(hit)/d);
  }
  const t=terrain.sweep(a,b);
  requireCase(ref>1?t===null:t!==null&&near(t,ref),d*HZ,'chunk crossing');
  return t;
}

function airframe(v,x,y,z,inverted){
  const d=v/HZ, sign=inverted?-1:1, angle=inverted?Math.PI:0;
  const q=roll(angle), a=[x,y,z+d/2], b=[x,y,z-d/2];
  // The outer wing leads on the plane y=100+3(x-X)-(z-Z). Its leading
  // lower corner is at (7.33, -.63, 2.70), or (7.33, .18, 2.70) inverted.
  const slope={knot:(i,j)=>100+3*(i*CELL-x)-(j*CELL-z),sweep:()=>null};
  const h=100+3*7.33+(inverted?-.18:.63)-2.70;
  const ground=hullSweep(slope,[],[x,h,a[2]],[x,h,b[2]],q,q);
  requireCase(ground?.kind==='terrain'&&near(ground.t,.5-5e-5/d),v,'wing vs seam');

  // A one-millimetre plate exactly grazes the nose. Moving its near edge
  // one millimetre to the side must turn the contact into a clear pass.
  const wall={min:[x+.95,y-.1,z-8.381],max:[x+1,y+.1,z-8.38]};
  const nose=hullSweep(clear,[wall],a,b,q,q);
  requireCase(nose?.kind==='structure'&&near(nose.t,.5-1e-5/d),v,'nose graze');
  wall.min[0]+=.001;
  requireCase(hullSweep(clear,[wall],a,b,q,q)===null,v,'near miss');

  // Roll at 3.4 rad/s. The small pin lies inside the wing tip at exactly
  // half a tick. Neither endpoint overlaps it, even at minimum cruise.
  const half=1.7/HZ, start=roll(angle-half), finish=roll(angle+half);
  const p=[x+sign*7.329,y-sign*.629,z+4];
  const pin=[{min:p,max:p}];
  const mid=hullSweep(clear,pin,a,b,start,finish);
  requireCase(!hullSweep(clear,pin,a,a,start,start)&&!hullSweep(clear,pin,b,b,finish,finish)
    &&mid?.kind==='structure'&&mid.t<=.5,v,'rolling wing');
  return [ground.t,nose.t,mid.t];
}

// Fire on the last life tick. Both actors move along X, the broad-phase
// rejection axis. Put the contact at 97.5% of the relative-motion chord.
function outgoing(g,previous,target,v,w,blocked){
  const y=g.pos[1], c=g.combat, d=w.speed/HZ;
  const x=32+.975*(w.speed+364)/HZ;
  Object.assign(target,{hp:200,pos:[x,y,0],goal:[-500,y,0],vel:[-364,0,0],state:'attack'});
  c.objects=[target];
  c.guardUntil=10;
  g.boxes=blocked?[{min:[.35*d,y-1,-1],max:[.35*d+.001,y+1,1],site:'plate'}]:[];
  g.shots=[{weapon:w.id,pos:[0,y,0],vel:[w.speed,0,0],life:1,power:1,follow:w.id===5?target.id:null}];
  g.events=[];
  combatTick(g,previous,forward,{});
  const hit=g.events.find(e=>e.type==='hit'), miss=g.events.find(e=>e.type==='miss');
  const contact=blocked?miss:hit;
  requireCase(near(target.pos[0],x-364/HZ)&&!g.shots.length&&contact&&
    near(contact.pos[0],d*(blocked ? .35 : .975))&&target.hp===200-(blocked?0:w.damage)
    &&!(blocked?hit:miss),v,'slot '+w.id+(blocked?' covered':' moving target'));
  return contact.pos[0];
}

// The Kestrel's incoming-fire volume is a radius 12 m sphere. The near
// tangent chord enters and exits while both end positions are clear.
function incoming(g,previous,v,kind,offset,blocked){
  const c=g.combat, bolt=kind==='bolt', speed=bolt?840:565;
  const length=(v+speed)/HZ, start=bolt?length/2:12+length*.75;
  const x=start+previous[0], y=g.pos[1]+offset;
  c.objects=[];
  c.guardUntil=0;
  g.shield=100;
  c.incoming=[{source:'test',kind,ally:false,target:'player',pos:[x,y,0],vel:[-speed,0,0],life:1}];
  const wall=x-.1*speed/HZ;
  g.boxes=blocked?[{min:[wall-.001,y-1,-1],max:[wall,y+1,1]}]:[];
  g.events=[];
  combatTick(g,previous,forward,{});
  const impact=g.events.find(e=>e.type==='impact');
  const expected=!blocked&&offset<12;
  const t=(start-Math.sqrt(Math.max(0,144-offset*offset)))/length;
  const tSweep=sphereEntry([start,offset,0],[start-length,offset,0],[0,0,0],12);
  requireCase(offset>12?tSweep===null:tSweep!==null&&near(tSweep,t),v,'relative entry time');
  requireCase(!c.incoming.length&&g.shield===100-(expected?(bolt?8:15):0)&&
    (expected?impact?.source==='test':!impact),v,'incoming '+kind);
  return [g.shield,tSweep];
}

export function velocityCorpus(){
  const g=createGame(seed,'instant',{scenario:'custom',family:'interceptor',friends:0,foes:1,
    atmosphere:{handling:'classic-v1',departure:'upper'}});
  const target=g.combat.objects[0];
  g.combat.pickups=[];
  g.tick=2; // Between AI decisions. Only movement, collision and combat run.
  const hash=new Bun.CryptoHasher('sha256');
  const stats={format:'free-vector.velocity.v1',seed,hz:HZ,min:LIMITS.min,max:MAX_SPEED,
    stride:.5,tolerance,speeds:0,hullSweeps:0,terrainRays:0,terrainHits:0,afterSeam:0,
    playerShots:0,hostileShots:0};
  for(let v=stats.min;v<=stats.max;v+=stats.stride){
    const i=stats.speeds++, x=(i*37%99-49)*CHUNK, z=(i*19%99-49)*CHUNK;
    const y=[1650,2900,7600,CEILING-40][i%4];
    const sample=[v];
    for(const inverted of [false,true]){
      sample.push(airframe(v,x,y,z,inverted));
      stats.hullSweeps+=6;
    }
    g.pos=[0,y,0];
    const previous=[-v/HZ,y,0];
    for(const w of WEAPONS.slice(1)){
      sample.push(outgoing(g,previous,target,v,w,false),outgoing(g,previous,target,v,w,true));
      stats.playerShots+=2;
    }
    for(const blocked of [false,true]){
      sample.push(incoming(g,previous,v,'bolt',11.99,blocked),incoming(g,previous,v,'seeker',0,blocked));
      stats.hostileShots+=2;
    }
    sample.push(incoming(g,previous,v,'bolt',12.01,false));
    stats.hostileShots++;
    for(const speed of [v,...WEAPONS.slice(1).map(w=>w.speed),565,840]){
      const t=seam(g.terrain,x,z+17+(i%31)*CELL,speed/HZ);
      sample.push(t);
      stats.terrainRays++;
      if(t!==null)stats.terrainHits++;
      if(t>.5)stats.afterSeam++;
    }
    hash.update(JSON.stringify(sample));
  }
  requireCase(stats.afterSeam>0&&stats.terrainHits<stats.terrainRays,MAX_SPEED,'missing ray classes');
  return {...stats,observationsSha256:hash.digest('hex'),status:'PASS'};
}

if(import.meta.main)console.log(JSON.stringify(velocityCorpus(),null,2));
