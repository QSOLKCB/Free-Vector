// Underworld installs use the original damage, shot and supply ledgers.
// Positions are world metres. A named unit belongs to one facility and
// one sortie. Switching render chambers never creates or retires a unit.
import { spawn } from './squadron.js';
import { blocked } from './hostile.js';
import { reserved } from './interior-pilot.js';
import { obstacle } from './expedition.js';
import { cache } from './sorties.js';
import { distance, call } from './director.js';

const frames={
  scout:['Wisp surveyor','scout',24,4,165],
  drone:['Latch drone','scout',24,5,125],
  interceptor:['Razor security','interceptor',32,8,225],
  prototype:['Vesper X','interceptor',32,12,255],
  heavy:['Anvil custodian','heavy',43,15,137],
  helix:['Helix Sentinel','guardian',60,52,200],
  inferno:['Inferno Core','guardian',60,64,0]
};
const works={
  turret:['Watch turret','relay',37,4,'sentry'],
  platform:['Security rig','relay',49,7,'silo'],
  generator:['Generator','power',52,7],
  security:['Security node','relay',39,5],
  reactor:['Reactor','power',74,14],
  machine:['Press drive','mine',42,6],
  conduit:['Heat conduit','power',52,7]
};
const add=(p,v)=>p.map((x,i)=>x+v[i]);
const offsets=[[0,0,0],[0,125,0],[0,-125,0],[140,0,0],[-140,0,0],[0,0,170],[0,0,-170]];
const tunnel=['hub','bend','gate','entry','approach','entry','gate','bend'];
const gallery=['hub','arena','bypass','secret','shaft','spur'];

// Do not climb through rock looking for an empty slot. A node whose
// neighbourhood is occupied remains unavailable until a later dispatch.
export function defence(g,id,design,node,offset=[0,0,0],options={}){
  const u=g.under,c=g.combat,f=u.facilities[options.region??u.region];
  const frame=frames[design],spec=frame??works[design];
  if(!f||!spec||!f.nodes[node]||!id||Object.hasOwn(g.encounters,id)||
      c.objects.some(t=>t.id===id)||c.allies.some(t=>t.id===id))return null;
  const [label,kind,radius,life,param]=spec;
  const {name=label,hp=life,speed=param,required=true,slot=0,flee=false,route=[]}=options;
  const origin=add(f.nodes[node],offset);
  const occupied=c.objects.concat(c.allies).filter(t=>t.hp);
  const pos=offsets.map(v=>add(origin,v)).find(p=>
    distance(g.pos,p)>radius+26&&
    !occupied.some(t=>distance(p,t.pos)<=radius+t.radius+16)&&
    !blocked(g,p,p,radius+2)&&!reserved(g,p,p,radius+2));
  if(!pos)return null;
  let t;
  if(frame){
    const nodes=route.map(k=>f.nodes[k]);
    if(nodes.some(p=>!p)||flee&&!nodes.length)return null;
    t=spawn(g,{id,kind,pos,slot,name,hp,speed,required,order:flee?'flee':'guard',
      route:flee?nodes:[],vel:[0,0,0]});
    if(!t)return null;
    t.patrol=flee||kind==='guardian'?[]:route.length?route.slice():
      node==='arena'?['arena','hub']:['hub','bend','gate','bend'];
    t.index=0;
  }else{
    t={id,kind,name,radius,pos,hp,maxHp:hp,required,site:null,deadTick:null,
      faction:'faction:v1:dominion',state:'watch'};
    if(param)Object.assign(t,{role:param,runs:0,ready:g.tick+140});
    if(required)c.total++;
    c.objects.push(t);
  }
  return Object.assign(t,{design,depth:f.id});
}

function pedestal(g,f,t){
  const [x,y,z]=t.pos;
  const min=[x-34,f.rooms.arena.min[1],z-34],max=[x+34,y-t.radius,z+34];
  const occupied=([a,b,c],r)=>a+r>=min[0]&&a-r<=max[0]&&b+r>=min[1]&&
    b-r<=max[1]&&c+r>=min[2]&&c-r<=max[2];
  if(occupied(g.pos,12)||g.combat.objects.concat(g.combat.allies)
      .some(v=>v!==t&&v.hp&&occupied(v.pos,v.radius)))return false;
  t.site=t.id+'/socket';
  const box=Object.freeze({role:'pedestal',site:t.site,facility:f.id,min,max});
  g.boxes=Object.freeze([...g.boxes,box]);
  return true;
}

// Atomic admission. Neither the shield nor any of its supporting sites
// is committed until all parts of the encounter have somewhere to stand.
export function guardian(g,kind){
  const u=g.under,c=g.combat,f=u.facilities[u.region];
  if(u.boss||!['helix','inferno'].includes(kind))return null;
  const trial={...g,combat:{...c,objects:c.objects.slice()}};
  const id='guardian:v1/'+g.seed+'/'+u.scenario+'/'+kind;
  const unit=defence(trial,id,kind,'arena',[0,70,-310]);
  if(!unit)return null;
  unit.shielded=true;
  const nodes=[];
  for(const sign of [-1,1]){
    const node=id+'/node/'+sign;
    const design=kind==='helix'?'generator':'conduit';
    const t=defence(trial,node,design,'arena',[sign*450,sign*120,260]);
    if(!t)return null;
    // If a pilot is already beneath a late-arriving node it remains a
    // floating power cell. Never materialise structure through a player.
    pedestal(trial,f,t);
    nodes.push(t.id);
  }
  g.boxes=trial.boxes;
  c.objects=trial.combat.objects;
  c.total=trial.combat.total;
  u.boss={id,kind,phase:'shielded',nodes,guards:[]};
  return unit;
}

function surge(g,unit,b){
  const u=g.under,centre=u.facilities[unit.depth].nodes.arena;
  u.surge=720-(g.tick-b.criticalAt)%720;
  if(g.tick===b.criticalAt||u.surge!==720)return;
  const source=add(centre,[0,-390,0]);
  g.events.push({type:'blast',kind:'power',pos:source,radius:120,id:b.id+'/surge/'+g.tick,weapon:3});
  if(g.tick<g.combat.guardUntil||g.pos[1]>=centre[1]-80||
      distance(g.pos,source)>770||obstacle(g,source,g.pos)!==null)return;
  g.combat.hull=Math.max(0,g.combat.hull-Math.max(0,7-g.shield));
  g.shield=Math.max(0,g.shield-7);
  g.events.push({type:'impact',pos:g.pos.slice(),source:b.id,weapon:3});
}

function phases(g,b){
  const u=g.under,c=g.combat;
  const find=id=>c.objects.find(t=>t.id===id);
  const cleared=ids=>ids.every(id=>find(id)?.deadTick!=null&&find(id).hp===0);
  const unit=find(b.id);
  if(!unit||b.phase==='dead')return;
  if(!unit.hp){
    b.phase='dead';
    u.surge=null;
    return;
  }
  const helix=b.kind==='helix';
  if(b.phase==='shielded'&&cleared(b.nodes)){
    b.phase='exposed';
    b.exposedAt=g.tick;
    unit.shielded=false;
    call(g,'Vale','contact',helix?'Field down. The Sentinel is moving!':'Conduits offline. Strike the core!');
  }else if(b.phase==='exposed'&&unit.hp<=unit.maxHp/2){
    b.phase='critical';
    b.criticalAt=g.tick;
    unit.shielded=true;
    call(g,'Vale','warning',helix?'Reserve field online. Break both drones!':
      'Clear the rigs. Stay above the thermal surge!');
  }
  if(b.phase==='critical'&&unit.shielded){
    // Retry missing slots only. A destroyed reinforcement remains a paid
    // cost, even if its partner was still waiting for a free berth.
    for(const sign of [-1,1]){
      const id=b.id+'/guard/'+sign;
      if(b.guards.includes(id))continue;
      const guard=defence(g,id,helix?'drone':'platform','arena',[sign*540,sign*-140,-415],
        {slot:sign<0?0:1,route:['arena','hub']});
      if(guard)b.guards.push(id);
    }
    if(b.guards.length===2&&cleared(b.guards)){
      unit.shielded=false;
      call(g,'Vale','contact','Reserve field down. Finish it!');
    }
  }
  if(!helix&&b.phase==='critical')surge(g,unit,b);
}

const specialties={rift:'scout',ash:'heavy',glass:'drone',iron:'prototype',verdant:'interceptor'};

// In free flight each network has a fixed complement. Nearby services
// pause out of range and later resume with the same body, health and orders.
// The sky director's active aircraft ceiling is shared with these patrols.
function district(g){
  const u=g.under,c=g.combat;
  const roster=u.roster??={};
  for(const t of c.objects){
    if(!t.depth||!t.air||!t.hp||distance(g.pos,t.pos)<=7900)continue;
    roster[t.id]=t;
    if(t.id===c.focus){c.focus=null;c.lock=0;}
  }
  c.objects=c.objects.filter(t=>!roster[t.id]);
  for(const t of Object.values(roster)){
    if(!t||distance(t.pos,g.pos)>=6500||c.objects.filter(o=>o.hp&&o.air).length>=12)continue;
    if(c.objects.some(o=>o.hp&&o.air&&distance(t.pos,o.pos)<o.radius+t.radius+16))continue;
    c.objects.push(t);
    roster[t.id]=null;
  }
  const f=u.facilities[u.near];
  if(!f||distance(g.pos,f.centre)>6000)return;
  const base='facility:v1/'+g.seed+'/'+f.id+'/';
  if(!Object.hasOwn(roster,base)){
    roster[base]=null;
    cache(c,base+'surface','shield',f.nodes.hub.slice());
    cache(c,base+'archive','power',f.nodes.secret.slice());
    cache(c,base+'supplies','ammo',f.nodes.bypass.slice());
  }
  if(c.density==='peaceful')return;
  function post(label,design,node,offset,route){
    const id=base+label;
    if(Object.hasOwn(roster,id))return;
    const t=defence(g,id,design,node,offset,{route,required:false,region:f.id});
    if(t)roster[id]=null;
  }
  post('watch',f.id==='ash'?'platform':'turret','arena',[290,-128,55]);
  post('patrol',specialties[f.id],'hub',[110,64,80],tunnel);
  if(c.density!=='frontier'){
    post('line','security','spur',[0,-100,0]);
    post('response','interceptor','arena',[-315,152,-360],gallery);
  }
  if(c.density==='warzone')post('vault','heavy','secret',[60,0,0],gallery);
}

export function undergroundTick(g){
  const u=g.under;
  if(u.scenario==='free'&&g.tick%60===1)district(g);
  if(u.boss)phases(g,u.boss);
}
