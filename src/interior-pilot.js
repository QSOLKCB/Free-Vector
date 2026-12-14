// 120 Hz motion, 10 Hz decisions. Portals are ordinary graph edges. Route
// planning reserves each machine's travel volume, so stopping for a turn
// cannot leave a pilot inside a piston on the next simulation step.
import { nearestNode, path } from './depths.js';
import { obstacle } from './expedition.js';
import { boxSweep } from './hull.js';
import { blocked } from './hostile.js';

const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const add=(a,b,k=1)=>a.map((x,i)=>x+k*b[i]);
const delta=(a,b)=>a.map((x,i)=>x-b[i]);
const scaled=(v,n)=>v.map(x=>x*n/(Math.hypot(...v)||1));
const envelopes=new WeakMap();
export function reserved(g,a,b,r){
  if(!g.under?.hazards?.length)return false;
  const boxes=g.under.hazards;
  if(!envelopes.has(boxes))envelopes.set(boxes,boxes.map(b=>b.envelope));
  return boxSweep(envelopes.get(boxes),a,b,r)!==null;
}

// A steering hint can use a centre ray padded by the frame radius. The
// final motor checks the larger terrain knot bound on every physical step.
function clear(g,t,p){
  return obstacle(g,t.pos,p,t.radius+3)===null&&!reserved(g,t.pos,p,t.radius+3);
}
function navigate(g,f,t,dest){
  if(clear(g,t,dest))return dest;
  const from=nearestNode(f,t.pos),to=nearestNode(f,dest);
  const trail=path(f,from,to);
  // Skip a corner only if a full-width chord is clear. Target coordinates
  // come from patrol orders or the last public sighting, never through rock.
  for(let i=trail.length-1;i>=0;i--){
    const p=f.nodes[trail[i]];
    if(distance(t.pos,p)>12&&clear(g,t,p))return p;
  }
  // A craft off the network can be on the other side of an obstacle from
  // the nearest vertex. Pick the cheapest reachable junction instead.
  let cost=Infinity,goal=t.pos;
  for(const p of Object.values(f.nodes)){
    const d=distance(p,t.pos);
    const value=d+distance(p,dest);
    if(d>12&&value<cost&&clear(g,t,p)){goal=p;cost=value;}
  }
  return goal;
}

function patrol(t,f){
  if(t.visiting){
    const dist=p=>distance(p.pos,t.pos);
    return f.portals.reduce((a,b)=>dist(a)<dist(b)?a:b).approach;
  }
  const route=t.patrol;
  if(!route.length)return t.home;
  if(distance(t.pos,f.nodes[route[t.index]])<75)t.index=(t.index+1)%route.length;
  return f.nodes[route[t.index]];
}

function evade(g,t,away){
  const hand=t.slot%2?-1:1;
  const lateral=[-away[2],.3,away[0]];
  for(const dir of [hand,-hand]){
    for(const span of [350,125,48]){
      const p=add(add(t.pos,lateral,span*dir),away,span*.23);
      if(clear(g,t,p))return p;
    }
  }
  return t.home;
}

export function interiorOrders(g,t,seen,period,fire){
  const f=g.under.facilities[t.depth??t.visiting],p=t.pos;
  if(seen){
    t.target=seen.id;
    t.seen=seen.pos.slice();
    t.until=g.tick+300;
  }else if(t.until<g.tick)t.target=t.seen=null;
  const d=t.seen?distance(p,t.seen):Infinity;
  const canShoot=seen&&d<1850;
  function head(state,dest){
    t.state=state;
    t.goal=navigate(g,f,t,dest);
  }
  if(t.order==='flee'){
    if(canShoot)fire(g,t,seen,period);
    return head('flee',t.route[t.leg]??t.home);
  }
  if(t.kind==='guardian'&&t.depth){
    const boss=g.under.boss;
    const critical=boss.phase==='critical';
    if(canShoot&&boss.phase!=='shielded')fire(g,t,seen,period*(critical?1.25:1.65));
    if(t.design==='inferno'||t.shielded)return head('watch',t.home);
    const phase=(g.tick-boss.exposedAt)/(critical?150:260);
    const centre=f.nodes.arena;
    // Keep the mobile platform inside its own arena even if a contact
    // leaves through the side shaft. Alternate vertical and crossing passes.
    const track=t.seen&&distance(t.seen,centre)<650?t.seen:centre;
    const pivot=add(centre,delta(track,centre),critical?.45:.28);
    const orbit=[210*Math.cos(phase),120*Math.sin(2*phase),290*Math.sin(phase)];
    return head(seen?'attack':'patrol',add(pivot,orbit));
  }
  if(!t.retreat&&t.hp<=t.maxHp/4&&d<800)t.retreat=g.tick+205;
  if(t.retreat>g.tick)return head('retreat',t.home);
  if(!t.seen||distance(t.seen,f.centre)>5950)return head('patrol',patrol(t,f));
  if(!seen)return head('pursuit',t.seen);
  if(canShoot)fire(g,t,seen,period*(t.design==='prototype'?.85:1.15));
  const away=scaled(delta(p,t.seen),1);
  if(t.evadeUntil>g.tick&&t.breakTo)return head('evade',t.breakTo);
  const range=t.kind==='heavy'?630:t.kind==='interceptor'?270:390;
  if(d<range){
    t.breakTo=evade(g,t,away);
    t.evadeUntil=g.tick+(t.kind==='heavy'?195:128);
    return head('evade',t.breakTo);
  }
  // Keep a heavy on station. A scout or interceptor commits to a pass.
  const offset=t.kind==='heavy'?510:0;
  head(canShoot?'attack':'pursuit',add(t.seen,away,offset));
}

export function interiorFly(g,t,traffic){
  if(t.arrived)return;
  const p=t.pos,goal=t.goal??t.home;
  const speed=t.speed*(t.state==='patrol'?.7:1);
  let desired=scaled(delta(goal,p),Math.min(speed,distance(p,goal)*2.5));
  if(t.order!=='flee'&&speed&&t.kind!=='guardian'){
    for(const peer of traffic){
      if(peer===t)continue;
      const d=distance(p,peer.previous),sep=t.radius+peer.radius+42;
      if(d>=sep)continue;
      const offset=d?delta(p,peer.previous):[0,t.id>peer.id?1:-1,0];
      desired=add(desired,scaled(offset,1.7*speed*(1-d/sep)));
    }
    desired=scaled(desired,Math.min(speed,Math.hypot(...desired)));
  }
  const smooth=t.vel.map((x,i)=>x+.085*(desired[i]-x));
  for(const v of [smooth,desired]){
    const end=add(p,v,1/120);
    if(blocked(g,p,end,t.radius)||reserved(g,p,end,t.radius))continue;
    t.pos=end;
    t.vel=v;
    return;
  }
  t.state='hold';
  t.vel=[0,0,0];
}
