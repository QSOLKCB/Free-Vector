// Cinder Reach encounters. All timers are 120 Hz simulation ticks.
// Neighbouring patrols are a function of seed, sector and formation slot.
// Only nearby craft steer or fire. Leaving a sector cannot restore a kill.
import { CELL } from './terrain.js';
import { boxSweep } from './hull.js';
import { obstacle } from './expedition.js';
import { sphereEntry } from './contact.js';
import { freight } from './freight.js';

export const DENSITY=Object.freeze({
  peaceful:null,
  frontier:{active:5,wing:1,spacing:4200,notice:2450,period:224},
  hostile:{active:9,wing:2,spacing:3650,notice:3070,period:159},
  warzone:{active:12,wing:3,spacing:3250,notice:3680,period:118}
});
const hulls={
  scout:['Wisp',24,3,1,191], interceptor:['Razor',32,5,3,364],
  heavy:['Anvil',43,10,6,212], guardian:['Warden',60,17,10,256]
};
const roles={defence:'silo',mine:'sentry',fuel:'sentry',power:'battery',array:'battery',
  radar:'silo',station:'battery'};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const advance=(p,v,t)=>[p[0]+v[0]*t,p[1]+v[1]*t,p[2]+v[2]*t];
function unit(v,s=1){
  const k=s/(Math.hypot(...v)||1);
  return [v[0]*k,v[1]*k,v[2]*k];
}

// Enclose every terrain triangle beneath the swept, axis-aligned body.
// A conservative knot bound can trigger an early climb on sharp ridges.
function crest(g,a,b,r){
  const x0=Math.floor((Math.min(a[0],b[0])-r)/CELL);
  const x1=Math.floor((Math.max(a[0],b[0])+r)/CELL)+1;
  const z0=Math.floor((Math.min(a[2],b[2])-r)/CELL);
  const z1=Math.floor((Math.max(a[2],b[2])+r)/CELL)+1;
  let top=0;
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++)
    top=Math.max(top,g.terrain.knot(x,z));
  return top+r;
}
export function blocked(g,a,b,r){
  return Math.min(a[1],b[1])<=crest(g,a,b,r)||boxSweep(g.boxes,a,b,r)!==null;
}
function sectorHash(seed,i,j){
  let v=(seed^Math.imul(i,73856093)^Math.imul(j,19349663))>>>0;
  v=Math.imul(v^(v>>>16),0x7feb352d);
  return Math.imul(v^(v>>>15),0x846ca68b)>>>0;
}
function patrol(craft,tick){
  const [x,y,z]=craft.home,phase=craft.phase+tick/640;
  return [x+580*Math.sin(phase),y+54*Math.sin(phase*2),z+455*Math.cos(phase)];
}
function refresh(g,config){
  const c=g.combat,ledger=g.encounters;
  c.objects=c.objects.filter(t=>{
    if(!t.air)return true;
    if(t.hp&&distance(g.pos,t.pos)<6600)return true;
    ledger[t.id]=t.hp;
    if(c.focus===t.id){c.focus=null;c.lock=0;}
    if(g.waypoint?.object===t.id)g.waypoint=null;
    return false;
  });
  const active=c.objects.filter(t=>t.air);
  const at=new Set(active.map(t=>t.id));
  const cells=[];
  const pitch=config.spacing,x=Math.round(g.pos[0]/pitch),z=Math.round((g.pos[2]-1400)/pitch);
  for(let i=x-2;i<=x+2;i++) for(let j=z-2;j<=z+2;j++){
    const hash=sectorHash(g.seed,i,j);
    const u=i*pitch+(i||j?(hash&511)-256:50);
    const v=j*pitch+1400+(i||j?((hash>>>9)&511)-256:0);
    const d=Math.hypot(u-g.pos[0],v-g.pos[2]);
    if(d>4900||Math.max(Math.abs(u),Math.abs(v))>g.terrain.extent-980)continue;
    cells.push({i,j,u,v,d,hash});
  }
  cells.sort((a,b)=>a.d-b.d);
  for(const {i,j,u,v,hash} of cells){
    const region=g.terrain.region(u,v);
    const guardian=(Math.abs(i)===Math.round(14000/pitch)&&
      (j===Math.round(12600/pitch)||j===Math.round(-15400/pitch)))||
      (!i&&j===Math.round(-9800/pitch));
    const lead=guardian?'guardian':i===0&&j===0?'scout':hash%9===0?'guardian':
      region==='iron'||region==='ash'?'heavy':region==='glass'||hash&1?'interceptor':'scout';
    for(let k=0;k<config.wing;k++){
      if(at.size>=config.active)return;
      const id='patrol:v1:'+c.density+'/'+i+'/'+j+'/'+k;
      if(at.has(id)||ledger[id]===0)continue;
      const kind=[lead,'interceptor','heavy'][k];
      const [name,radius,hull,maxShield,speed]=hulls[kind];
      const maxHp=hull+maxShield,hp=ledger[id]??maxHp;
      const home=[u+[0,-184,184][k],0,v-k*150];
      const phase=i||j?hash/4294967296*Math.PI*2:0;
      let pos=patrol({home,phase},g.tick);
      const y=crest(g,pos,pos,radius)+145+k*90;
      pos[1]=Math.max(y,285+k*90);
      while(pos[1]<3680&&boxSweep(g.boxes,pos,pos,radius)!==null)pos[1]+=100;
      if(pos[1]>=3680||distance(g.pos,pos)<550)continue;
      home[1]=pos[1];
      const vel=unit([Math.cos(phase+g.tick/640),0,-Math.sin(phase+g.tick/640)],speed*.65);
      c.objects.push({id,name,kind,air:true,region,home,phase,pos,vel,speed,radius,hp,maxHp,
        shield:Math.max(0,hp-hull),maxShield,faction:'faction:v1:dominion',slot:k,
        state:'patrol',required:false,site:null,deadTick:null,seen:null,avoid:0,until:0,
        ready:g.tick+108+k*45+hash%48});
      at.add(id);
    }
  }
}

export function activate(g,density){
  const c=g.combat;
  g.encounters={};
  Object.assign(c,{density,hull:100,maxHull:100,incoming:[],airKills:0});
  c.freighters=freight(g);
  for(const t of c.objects)if(t.site&&roles[t.kind]){
    t.role=roles[t.kind];t.state='watch';t.ready=112;
  }
  refresh(g,DENSITY[density]);
}

function cast(g,t,cfg,previous){
  const c=g.combat;
  if(t.ready>g.tick||c.incoming.length>=32||obstacle(g,t.pos,g.pos)!==null)return;
  const seeker=t.role==='silo'||t.kind==='guardian'||t.kind==='heavy';
  const kind=seeker?'seeker':'bolt';
  const lead=seeker?0:Math.min(.95,distance(t.pos,g.pos)/815);
  const aim=advance(g.pos,sub(g.pos,previous),lead*120);
  const vel=unit(sub(aim,t.pos),seeker?525:815);
  c.incoming.push({kind,source:t.id,pos:t.pos.slice(),vel,life:seeker?580:375});
  g.events.push({type:'incoming',pos:t.pos.slice(),kind,weapon:1,source:t.id});
  t.ready=g.tick+cfg.period+(seeker?62:0);
}

function pilot(g,t,cfg,previous){
  const p=t.pos,d=distance(p,g.pos),home=distance(p,t.home);
  if(g.tick%12===1){
    const visible=d<cfg.notice&&home<3400&&obstacle(g,p,g.pos)===null;
    if(visible){
      t.seen=g.pos.slice();t.until=g.tick+198;
    }
    if(home>=3400||!visible&&g.tick>t.until)t.seen=null;
    if(t.evadeUntil>g.tick)t.state='evade';
    else if(!t.seen)t.state=home>950?'return':'patrol';
    else if(visible&&d<310){
      t.state='evade';
      t.evadeUntil=g.tick+205;
      const away=unit(sub(p,g.pos));
      const hand=t.slot%2?1:-1;
      t.escape=advance(p,unit([away[0]+hand*away[2],.44,away[2]-hand*away[0]]),970);
    }else if(visible&&d<1920)t.state='attack';
    else t.state='pursuit';
    if(t.state==='attack')cast(g,t,cfg,previous);
    const ahead=advance(p,t.vel,.76);
    if(blocked(g,p,ahead,t.radius+22))t.avoid=g.tick+85;
  }
  let target=t.state==='evade'?t.escape:t.state==='return'?t.home:t.seen??patrol(t,g.tick+210);
  const cap=t.speed*(t.state==='patrol'?.64:1);
  let desired=unit(sub(target,p),cap);
  if(t.avoid>g.tick)desired=[desired[0]*.4,cap*.88,desired[2]*.4];
  const v=t.vel.map((n,i)=>n+.046*(desired[i]-n));
  let end=advance(p,v,1/120);
  const bound=g.terrain.extent-100;
  if(Math.abs(end[0])>=bound||Math.abs(end[2])>=bound||end[1]>3850){
    t.seen=null;t.state='return';t.vel=unit(sub(t.home,p),cap);t.previous=p;return;
  }
  if(blocked(g,p,end,t.radius)){
    t.avoid=g.tick+82;
    v[0]=v[2]=0;v[1]=cap;
    end=advance(p,v,1/120);
    if(blocked(g,p,end,t.radius))end=p;
  }
  t.previous=p;t.pos=end;t.vel=v;
}

// The player and each bolt both move during a tick. In the player's frame
// the moving contact is a segment against a fixed 12 m field.
export function inbound(g,previous){
  const c=g.combat;
  let keep=0;
  for(const bolt of c.incoming){
    const p=bolt.pos;
    if(bolt.kind==='seeker'&&obstacle(g,p,g.pos)===null){
      const turn=unit(sub(g.pos,p),525);
      bolt.vel=unit(bolt.vel.map((v,i)=>v+.019*(turn[i]-v)),525);
    }
    const end=advance(p,bolt.vel,1/120);
    const wall=obstacle(g,p,end);
    const hit=sphereEntry(sub(p,previous),sub(end,g.pos),[0,0,0],12);
    if(hit!==null&&(wall===null||hit<wall-1e-10)){
      if(g.tick>=c.guardUntil){
        const dmg=bolt.kind==='seeker'?17:9;
        c.hull=Math.max(0,c.hull-Math.max(0,dmg-g.shield));
        g.shield=Math.max(0,g.shield-dmg);
        g.events.push({type:'impact',pos:g.pos.slice(),weapon:1,source:bolt.source});
      }
    }else if(wall===null&&--bolt.life>0){
      bolt.pos=end;c.incoming[keep++]=bolt;
    }
  }
  c.incoming.length=keep;
}
export function encounters(g,previous){
  const c=g.combat,cfg=DENSITY[c.density];
  if(g.tick%60===0)refresh(g,cfg);
  c.freighters=freight(g);
  for(const t of c.objects)if(t.hp){
    if(t.air)pilot(g,t,cfg,previous);
    else if(t.role&&g.tick%12===1){
      const visible=distance(t.pos,g.pos)<Math.min(cfg.notice,2700)&&obstacle(g,t.pos,g.pos)===null;
      t.state=visible?'attack':'watch';
      if(visible)cast(g,t,cfg,previous);
    }
  }
  const id=g.waypoint?.object;
  if(id){
    const t=c.objects.find(o=>o.id===id&&o.hp)??c.freighters.find(o=>o.id===id);
    if(t)g.waypoint.pos=t.pos.slice();
    else g.waypoint=null;
  }
  inbound(g,previous);
}
