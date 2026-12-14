// Mission data uses atlas identities. Coordinates stay in metres on Cinder Reach.
import { CELL } from './terrain.js';
import { RIFT } from './atlas.js';
import { prepare } from './expedition.js';

export const OPERATIONS = Object.freeze({
  hammer:['Operation Iron Hammer','Break the three amber cores on the Iron Plateau. Fly through the supply stream to unlock weapons. Clear the blast before the fuel cells cascade.'],
  strike:['Ashlands Strike','Follow the volcanic valley north. Break Cinder Watch, the airborne geothermal generator and Forge Nine. Hold a target in the reticle to lock the Hunter.'],
  assault:['The Great Rift Assault','Cross five gates in order and extinguish three airborne relays. Hold fire on the straight sections. Loop back if a relay survives.'],
  lab:['The Weapons Laboratory','All seven weapons unlocked. Destroy three practice shields at the chosen durability. The violet overdrive ring doubles projectile damage for 12 seconds.'],
  roam:['Armed free flight','Launch with all seven slots unlocked. Hunt patrols, break installations and recover supplies in any region. No timer or persistent rewards.']
});
const destructible=new Set(['fuel','power','mine','station','array','radar','defence','crystal','wreck']);
const strength={fuel:9,power:16,mine:20,station:12,array:8,radar:9,defence:24,crystal:6,wreck:10};
const titles={weapon:'Weapon online',ammo:'Ammunition',shield:'Shield repair',fuel:'Burner fuel',guard:'Shield field',power:'Overdrive'};
// Career fitting is dock-only. Convert both pre-placed and newly spawned
// caches before the map, HUD, weapon selector or collection can see them.
export function supplyForFit(pickup, fitted){
  if(pickup.kind==='weapon'&&!fitted.includes(pickup.weapon)){
    pickup.kind='ammo';
    pickup.name=titles.ammo;
    pickup.weapon=0;
  }
}
export function cache(c,id,kind,pos,weapon=0) {
  // One slot per placed cache or dead object, never a recurring spawn.
  const pickup={id:'cache:v1:'+id,kind,name:titles[kind],pos,radius:48,weapon,taken:false};
  if(c.fitted)supplyForFit(pickup,c.fitted);
  c.pickups.push(pickup);
}

export function deploy(g,extent,start,rangeHP,mode=g.mode){
  if(![4,12,40,200].includes(rangeHP)) throw new RangeError('Unknown range durability');
  const lab=mode==='lab',roam=mode==='roam'||mode==='free';
  const region=({strike:'ash',hammer:'iron',lab:'rift',assault:'rift'})[mode]??start;
  prepare(g,extent,region);
  g.ruleset=3;
  // Leave the shared FV-002 atlas untouched. Stable identities are scoped
  // by world version and seed, regardless of the selected encounter level.
  g.sites=Object.freeze(g.sites.map(s=>Object.freeze({...s,identity:'site:v1:'+s.id,
    faction:['pad','settlement'].includes(s.kind)?'faction:v1:union':
      destructible.has(s.kind)?'faction:v1:dominion':'faction:v1:unaligned'})));
  const outfitted=lab||mode==='roam';
  const c=g.combat={
    mission:'sortie:v1:'+mode,airframe:'ship:v1:kestrel-07',rangeHP,
    density:'peaceful',primary:1,secondary:4,ammo:outfitted?[0,0,120,50,30,24,18,9]:[0,0,0,0,8,0,0,0],
    unlocked:Array.from({length:8},(_,n)=>n===1||n===4||outfitted&&n>0),
    focus:null,lock:0,guardUntil:0,powerUntil:0,objects:[],pickups:[],
    kills:0,destroyed:0,total:0,queue:[],burst:0,nextIon:0,settleAt:null,
  };
  const add=(id,name,kind,pos,hp,radius,required=true,site=null)=>{
    if(required)c.total++;
    const obj={faction:kind==='drone'?'faction:v1:range':'faction:v1:dominion',id:'arm:v1:'+id,name,kind,pos,hp,maxHp:hp,radius,required,site,deadTick:null};
    c.objects.push(obj);
    return obj;
  };
  const tops=new Map();
  for(const b of g.boxes) tops.set(b.site,Math.max(b.max[1],tops.get(b.site)??-Infinity));
  function installation(id,altitude){
    const s=g.sites.find(s=>s.id===id);
    const y=Math.max(tops.get(id)+88,altitude??0);
    return add('site/'+id,s.name,s.kind,[s.x,y,s.z],strength[s.kind],65,!roam,id);
  }
  function cells(t){
    for(const sign of [-1,1]){
      const [x,y,z]=t.pos;
      add(t.id+'-cell-'+sign,'Flux cell','fuel',[x+sign*182,y,z-25],4,34,false);
    }
  }
  function stream(items){
    items.forEach((kind,i)=>cache(c,'inbound-'+i,typeof kind==='number'?'weapon':kind,
      [g.pos[0],g.pos[1],g.pos[2]-250-i*245],typeof kind==='number'?kind:0));
  }
  // Keep the opening supply line and the final volcanic ridge flyable even
  // on tall seeds. Bound the triangles by their vertices, with one extra
  // cell around the line. This moves only the launch and airborne cores.
  function lane(x,z,endX,endZ,floor){
    const steps=Math.ceil(Math.hypot(endX-x,endZ-z)/(CELL/2));
    for(let k=0;k<=steps;k++){
      const i=Math.floor((x+(endX-x)*k/steps)/CELL);
      const j=Math.floor((z+(endZ-z)*k/steps)/CELL);
      for(let a=i-1;a<=i+2;a++)for(let b=j-1;b<=j+2;b++)
        floor=Math.max(floor,Math.ceil(g.terrain.knot(a,b))+125);
    }
    return floor;
  }
  if(lab){
    g.pos=[0,425,3100];
    [[0,425,1850],[-380,530,350],[320,360,-1200]].forEach((p,i)=>
      add('lab-'+(i+1),'Projector 0'+(i+1),'drone',p,rangeHP,64));
    cache(c,'lab','power',[0,425,2600]);
    cache(c,'restock','ammo',[-225,485,950]);
  }else if(mode==='hammer'){
    const y=lane(13030,-10300,13030,-11900,1060);
    g.pos=[13030,y,-10300];
    cells(installation('refinery',y));
    installation('foundry',1050);
    installation('mine',1000);
    stream([2,3,6,'guard']);
    cache(c,'hammer','ammo',[13925,1055,-13020]);
  }else if(mode==='strike'){
    const y=lane(-13900,-9550,-13900,-11200,730);
    const ridge=lane(-14000,-13900,-15150,-15860,810);
    g.pos=[-13900,y,-9550];
    installation('magma',y);
    const gen=add('ash','Geothermal spindle','power',[-14000,ridge,-13900],18,87);
    cells(gen);
    installation('forge',ridge);
    stream([5,7,'power','fuel']);
    cache(c,'strike','shield',[-13950,(y+ridge)/2,-12550]);
  }else if(mode==='assault'){
    g.pos=[0,205,RIFT[0][1]];
    g.route=RIFT.slice(1,6).map(([x,z],i)=>{
      const dx=x-RIFT[i][0],dz=z-RIFT[i][1],n=Math.hypot(dx,dz);
      return {id:'rift:v1:'+i,name:'Gate '+(i+1),pos:[x,205,z],radius:120,normal:[dx/n,0,dz/n]};
    });
    for(const [i,k] of [1,3,5].entries()){
      const [x,z]=RIFT[k], [a,b]=RIFT[k+1];
      add('relay-'+i,'Relay 0'+(i+1),'relay',[(x+a)/2,205,(z+b)/2],7,55);
    }
    stream([5,2,'fuel']);
  }else if(roam){
    if(start!=='rift'&&g.terrain.worldId==='cinder'){
      const s=g.sites.find(s=>s.id===({ash:'caldera',iron:'pad',verdant:'falls',glass:'quartz'})[start]);
      g.pos=[s.x+80,s.ground+430,s.z+1250];
    }
    // Supply locations do not depend on object iteration or collection order.
    for(const s of g.sites)if(destructible.has(s.kind)){
      const target=installation(s.id);
      let n=g.seed;
      for(const letter of s.id)n=(Math.imul(n,31)+letter.charCodeAt(0))>>>0;
      const [x,y,z]=target.pos;
      cache(c,s.id,'weapon',[x,y+170,z],2+n%6);
    }
    if(!outfitted)stream([2,5,'guard']);
  }
  g.visited=[g.terrain.region(g.pos[0],g.pos[2])];
}

export function nextObjective(g){
  if(g.route?.[g.progress])return g.route[g.progress];
  let best=null,d=Infinity;
  for(const t of g.combat?.objects??[]){
    if(!t.hp||!t.required)continue;
    const r=(t.pos[0]-g.pos[0])**2+(t.pos[1]-g.pos[1])**2+(t.pos[2]-g.pos[2])**2;
    if(r<d){d=r;best=t;}
  }
  return best;
}
