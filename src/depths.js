// Cinder Reach, metres. The graded heightfield is the foundation of each
// mountain. Its closed rock solids are the complement of the passage boxes.
import { FACILITIES } from './remote-facilities.js';
import { worldSeed } from './worlds.js';
import { CELL, surface } from './terrain.js';
import { boxSweep } from './hull.js';
import { girders } from './girders.js';

const works={
  rift:['Glasswing Network',0,13280,1,'Freight exchange','Transfer vault','Signal loft','Return siding'],
  iron:['Helix Deepworks',7600,-8320,-1,'Security intake','Sentinel hall','Classified archive','Assembly line'],
  ash:['Inferno Complex',-7440,-9520,1,'Heat exchangers','Caldera heart','Vent control','Conduit bank'],
  glass:['Blackglass Excavation',7800,10240,1,'Ore separator','Crystal geode','Buried survey','Prospector lift'],
  verdant:['The Silent Reservoir',-7800,10160,-1,'Flood control','Turbine lake','Sealed laboratory','Overflow weir']
};
const halfX=2400, halfZ=3600, summit=2240;
const within=({min,max},p)=>p[0]>=min[0]&&p[0]<=max[0]&&p[1]>=min[1]&&p[1]<=max[1]&&p[2]>=min[2]&&p[2]<=max[2];
const squareDistance=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2;

export function inside(f,p){
  return within(f.bounds,p)&&f.voids.some(v=>within(v,p));
}

export function nearestNode(f,p){
  let name, best=Infinity;
  for(const key in f.nodes){
    const d=squareDistance(f.nodes[key],p);
    if(d<best){name=key;best=d;}
  }
  return name;
}

export function path(f,from,to){
  if(!Object.hasOwn(f.nodes,from)||!Object.hasOwn(f.nodes,to))return [];
  const queue=[[from]], seen=new Set([from]);
  for(const route of queue){
    const end=route.at(-1);
    if(end===to)return route;
    for(const [a,b] of f.edges){
      const key=a===end?b:b===end?a:null;
      if(key&&!seen.has(key)){seen.add(key);queue.push([...route,key]);}
    }
  }
  return [];
}

// A point on the plane belongs to the tunnel. Both crossing directions
// consume an exact endpoint once. Simply touching a jamb is not an entry.
export function crossing(f,a,b){
  for(const p of f.portals){
    const axis=p.normal[0]?0:2,side=2-axis;
    const before=(a[axis]-p.pos[axis])*p.normal[axis],after=(b[axis]-p.pos[axis])*p.normal[axis];
    if((before>0)===(after>0))continue;
    const t=before/(before-after);
    const offset=i=>Math.abs(a[i]+t*(b[i]-a[i])-p.pos[i]);
    if(offset(1)<p.height/2&&offset(side)<p.width/2)return {key:p.key,entering:before>0};
  }
  return null;
}

export function depthClearance(g,p=g.pos){
  const [x,y,z]=p;
  const gap=y-g.terrain.height(x,z);
  if(!g.under||gap<=0)return gap;
  const t=boxSweep(g.boxes,p,[x,y-gap,z]);
  return t===null?gap:t*gap;
}

function floorPlan(id,seed,remote){
  const [name,x,z,side,hub,arena,secret,bypass]=remote?
    [remote.name,remote.x,remote.z,works[id][3],remote.hub,remote.arena,remote.secret,remote.bypass]:works[id];
  let state=(seed^Math.imul(x,347)^Math.imul(z,983))>>>0;
  const roll=n=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return Math.floor(state*n/4294967296);};
  const at=(dx,y,dz)=>[x+dx,y,z+dz];
  const nodes={},rooms={},edges=[],portals=[],voids=[];
  const f={id,name,centre:at(0,560,0),nodes,rooms,edges,portals,voids,boxes:[],
    bounds:{min:at(-halfX,0,-halfZ),max:at(halfX,summit,halfZ)}};
  const cell=(key,min,max)=>{
    const v={key,min,max};
    if(key!=='approach'&&key!=='outside'&&key!=='siding'){
      min[0]=Math.max(min[0],x-halfX); max[0]=Math.min(max[0],x+halfX);
      min[2]=Math.max(min[2],z-halfZ); max[2]=Math.min(max[2],z+halfZ);
      voids.push(v);
    }
    return v;
  };
  function room(key,label,dx,y,dz,w,h,d){
    nodes[key]=at(dx,y,dz);
    rooms[key]={...cell(key,at(dx-w,y-h,dz-d),at(dx+w,y+h,dz+d)),name:label};
  }
  function portal(key,label,axis,sign,outer,inner){
    const dx=axis===0?-halfX:0,dz=axis===0?800:sign*halfZ;
    room(key,label,dx,560,dz,240,200,240);
    const normal=[0,0,0];
    normal[axis]=sign;
    portals.push({id:'mouth:v1/'+id+'/'+key,key,normal,width:480,height:400,pos:nodes[key],
      approach:nodes[outer],inside:nodes[inner]});
    edges.push([outer,key],[key,inner]);
  }
  room('approach','South approach',0,560,5400,480,220,420);
  room('outside','North approach',0,560,-5400,480,220,420);
  room('gate','Intake lock',0,560,2640,240,200,220);
  room('escape','Outflow lock',0,560,-2500,240,200,220);
  portal('entry','South portal',2,1,'approach','gate');
  portal('exit','North portal',2,-1,'outside','escape');
  room('bend','The dogleg',-side*(85+roll(36)),525+roll(81),1750,240,200,100);
  room('hub',hub,0,560,800,500,325,450);
  room('arena',arena,0,560,-1000,880,450,820);
  const offset=side*(1320+roll(121)),lift=1200+roll(81);
  room('spur','Lower lift',offset,560,800,340,310,330);
  room('shaft','Shaft crown',offset,lift,800,320,320,330);
  room('secret',secret,side*(1730+roll(181)),lift,0,350,320,340);
  room('bypass',bypass,side*1530,560,-1000,380,325,380);
  edges.push(['gate','bend'],['bend','hub'],['hub','spur'],['hub','arena'],['arena','escape'],
    ['spur','shaft'],['shaft','secret'],['secret','bypass'],['bypass','arena']);

  // A second route with a different industrial use at each site.
  switch(id){
    case 'rift':
      room('siding','West approach',-4200,560,800,420,220,480);
      room('depot','Freight sidings',-1360,560,800,420,300,380);
      portal('relief','West portal',0,-1,'siding','depot');
      edges.push(['depot','hub'],['depot','arena']);
      break;
    case 'iron':
      room('lab','Prototype bays',1300,630,1560,700,410,580);
      room('archive','Registry stack',1460,980,-210,540,480,620);
      edges.push(['gate','lab'],['lab','archive'],['archive','arena']);
      break;
    case 'ash':
      room('flue','Steam well',-1460,540,-1120,620,430,760);
      room('stack','Upper condenser',-1460,1260,-1120,420,320,400);
      edges.push(['hub','stack'],['stack','flue'],['flue','escape']);
      break;
    case 'glass':
      room('mine','Sunken mine',-1580,410,2020,480,350,600);
      room('drift','Amethyst drift',-1480,900,120,580,520,780);
      edges.push(['gate','mine'],['mine','drift'],['drift','hub']);
      break;
    case 'verdant':
      room('cistern','Flood basin',1230,440,-1900,920,360,810);
      room('weir','Service weir',1520,570,-3000,460,310,340);
      edges.push(['arena','cistern'],['cistern','weir'],['weir','escape']);
      break;
  }
  for(const [a,b] of edges){
    if(['approach','siding','outside'].includes(a))continue;
    const start=nodes[a],end=nodes[b];
    const main=a==='gate'&&b==='bend'||a==='bend';
    const wide=main||['entry','exit','relief','depot'].includes(a)||b==='arena'&&a==='hub'||a==='arena'&&b==='escape';
    const steps=main?10:start.filter((n,i)=>n!==end[i]).length>1?8:1;
    // A curved centreline is enclosed by a series of overlapping, stepped
    // excavations. Include both ends of each sub-chord plus the tube radius.
    const point=t=>start.map((n,i)=>Math.round(n+(end[i]-n)*(main&&i!==2?t*t*(3-2*t):t)));
    const r=wide?[240,200,240]:[185,175,185];
    for(let j=0;j<steps;j++){
      const u=point(j/steps),v=point((j+1)/steps);
      // Along a curved northbound passage step the walls at regular Z cuts.
      const pad=i=>main&&i===2?0:r[i];
      cell('tunnel',u.map((p,i)=>Math.min(p,v[i])-pad(i)),u.map((p,i)=>Math.max(p,v[i])+pad(i)));
    }
  }
  fill(f,roll);
  girders(f);
  return f;
}

// Sweep Z slices. Split only along active X faces. Merge vertical air
// intervals before emitting their complement. No overlapping solids.
function fill(f,roll){
  const {id,boxes,bounds,voids}=f,[x,,z]=f.centre;
  const add=(role,min,max)=>boxes.push({site:'mount:v1/'+id,facility:id,role,min,max});
  function cuts(rows,axis){
    const ends=new Set([bounds.min[axis],bounds.max[axis]]);
    for(const v of rows){ends.add(v.min[axis]);ends.add(v.max[axis]);}
    return [...ends].sort((a,b)=>a-b);
  }
  const zs=cuts(voids,2);
  let last=new Map();
  for(let i=1;i<zs.length;i++){
    const lo=zs[i-1],hi=zs[i],next=new Map();
    const rows=voids.filter(v=>v.min[2]<hi&&v.max[2]>lo).sort((a,b)=>a.min[1]-b.min[1]);
    const xs=cuts(rows,0), bands=[], rightEdge=new Map();
    for(let j=1;j<xs.length;j++){
      const l=xs[j-1],r=xs[j];
      let y=-80;
      function span(top,role){
        if(y>=top)return;
        const key=y*2048+top;
        const band=rightEdge.get(key);
        if(band?.right===l)band.right=r;
        else{
          const nextBand={role,left:l,right:r,y,top};
          rightEdge.set(key,nextBand);
          bands.push(nextBand);
        }
      }
      for(const v of rows){
        if(v.min[0]>=r||v.max[0]<=l)continue;
        span(v.min[1],'floor');
        y=Math.max(y,v.max[1]);
      }
      span(1640,y<0?'wall':'ceiling');
    }
    for(const {role,left,right,y,top} of bands){
      const key=[left,right,y,top].join('/');
      let box=last.get(key);
      if(box)box.max[2]=hi;
      else{
        add(role,[left,y,lo],[right,top,hi]);
        box=boxes.at(-1);
      }
      next.set(key,box);
    }
    last=next;
  }
  // Seeded summit terraces. The outer slopes come from the shared heightfield.
  for(let a=-6;a<6;a++)for(let b=-9;b<9;b++){
    const mass=1-Math.hypot((a+.5)/6,(b+.5)/9);
    const h=Math.round(400*mass)+roll(205);
    if(h>0)add('rock',[x+a*400,1640,z+b*400],[x+(a+1)*400,1640+h,z+(b+1)*400]);
  }
}

// Only lower terrain that reaches a carved footprint or its apron. The collar
// surrounding the solid cap blends into the unmodified hills. The opening
// allowance includes the 80 m span of the distant terrain mesh.
function grade(f,x,z,h){
  const u=x-f.centre[0],v=z-f.centre[2],dx=Math.abs(u),dz=Math.abs(v);
  const dxWall=dx-halfX,dzWall=dz-halfZ;
  const west=f.id==='rift'&&u<0;
  const edge=Math.max(dxWall,dzWall);
  if(edge<=-80)return Math.min(30,h);
  const side=west?Math.abs(v-800):Infinity;
  const lane=Math.min(dx,side);
  if(lane<960){
    const reach=dx<960?dzWall:dxWall;
    const station=dx<960?2220:2000;
    const end=Math.max(0,Math.min(1,(reach-station)/280));
    const skirt=Math.max(0,(lane-600)/360);
    const cut=(1-end)*Math.min(1,1-skirt);
    h-=Math.max(0,h-260)*cut;
  }
  if(edge>960)return h;
  const shoulder=Math.max(0,Math.min(1,(lane-600)/360));
  const blend=edge<0?1+edge/80:1-edge/960;
  const cliff=1450+138*Math.sin(u*.005+v*.002)+47*Math.sin(v*.011-u*.013);
  return Math.max(shoulder*blend*cliff,h);
}

function excavate(base,facilities){
  const zones=Object.values(facilities);
  function graded(i,j,h){
    const x=i*CELL,z=j*CELL;
    for(const f of zones){
      const dx=Math.abs(x-f.centre[0]),dz=Math.abs(z-f.centre[2]);
      if((dx<=3360&&dz<=4560)||(dx<=960&&dz<=6100)||
         (f.id==='rift'&&x<f.centre[0]&&dx<=4680&&Math.abs(z-f.centre[2]-800)<960))
        return Math.fround(grade(f,x,z,h));
    }
    return h;
  }
  const knot=(i,j)=>graded(i,j,base.knot(i,j));
  function mapHeight(x,z){
    for(const f of zones){
      const dx=Math.abs(x-f.centre[0]),dz=Math.abs(z-f.centre[2]);
      if(dx<=halfX&&dz<=halfZ)return summit;
      // Reserve the approach pylons for high-level freight routing too.
      if(dx<=400&&dz<=halfZ+200||f.id==='rift'&&x<f.centre[0]&&
         dx<=halfX+200&&Math.abs(z-f.centre[2]-800)<=400)return summit;
    }
    // Read the uncached map sample so opening a chart cannot evict live
    // simulation terrain. Grading commutes with the map's sea-level clamp.
    return graded(Math.round(x/CELL),Math.round(z/CELL),base.mapHeight(x,z));
  }
  return Object.freeze({...base,...surface(knot),mapHeight});
}

export function facilitiesFor(seed,worldId='cinder'){
  const catalog={},remote=FACILITIES[worldId];
  if(!remote&&worldId!=='cinder')throw RangeError('Unknown excavation');
  for(const id of remote?[remote.region]:Object.keys(works)){
    const f=floorPlan(id,worldSeed(seed,worldId),remote);
    // Fail closed before admitting a disconnected or obstructed variant.
    for(const cell of f.voids){
      if(cell.min[1]<=30||cell.max[1]>=1640)throw Error('Open cap '+id+' '+cell.key+' seed '+seed);
      for(const axis of [0,2])for(const sign of [-1,1]){
        const face=sign>0?'max':'min';
        if(cell[face][axis]!==f.bounds[face][axis])continue;
        const portal=f.portals.find(p=>p.normal[axis]===sign);
        const fits=(i,width)=>cell.min[i]>=portal.pos[i]-width/2&&cell.max[i]<=portal.pos[i]+width/2;
        if(!portal||!fits(1,portal.height)||!fits(2-axis,portal.width))
          throw Error('Open flank '+id+' '+cell.key+' seed '+seed);
      }
    }
    for(const key in f.nodes){
      if(!path(f,'approach',key).length)throw Error('Disconnected '+id+' '+key+' seed '+seed);
    }
    for(const [a,b] of f.edges){
      if(boxSweep(f.boxes,f.nodes[a],f.nodes[b],90)!==null)throw Error('Blocked link '+id+' '+a+' '+b+' seed '+seed);
    }
    catalog[id]=f;
  }
  return catalog;
}

// Memoise only immutable geology for the current atlas. Machines, losses,
// shipments and observations always belong to the individual sortie.
function seal(tree){
  if(tree&&typeof tree==='object'&&!Object.isFrozen(tree)){
    for(const child of Object.values(tree))seal(child);
    Object.freeze(tree);
  }
  return tree;
}

let cached;
export function installDepths(g){
  if(cached?.base!==g.terrain||cached.seed!==g.seed){
    const facilities=seal(facilitiesFor(g.seed,g.terrain.worldId));
    cached={base:g.terrain,seed:g.seed,facilities,terrain:excavate(g.terrain,facilities)};
  }
  const {facilities,terrain}=cached;
  g.terrain=terrain;
  g.boxes=Object.freeze([...g.boxes,...Object.values(facilities).flatMap(f=>f.boxes)]);
  return facilities;
}
