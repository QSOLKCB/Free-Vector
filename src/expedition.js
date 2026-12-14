// The atlas is immutable for one world. A restart replaces the entire logbook.
import { createWorld } from './terrain.js';
import { layout, REGIONS, RIFT, CIRCUIT } from './atlas.js';
import { buildStructures } from './structures.js';
import { boxSweep } from './hull.js';

export const ACTIVITIES = {
  rift:['The Great Rift Run','Follow the river north. Cross nine amber gates in order, flying below the stone arch and aqueduct. Cut throttle before a bend, then boost on the straights.'],
  circuit:['The Industrial Circuit','Bank through eleven gates along the plateau freight line. Turn west beyond the mine, then follow the return leg past the radar station.'],
  survey:['The Surveyor','Scan five sites from Veil Falls to the Ashlands. Enter each cyan scan sphere. Climb above the ridges on the long crossing, then descend toward the marker.'],
  impact:['The Impact Basin','Trace the history of an impact at four survey points. Fly into each cyan sphere to scan crystals, a stranded ship and abandoned works.'],
};
const approach = {ash:'caldera',iron:'pad',verdant:'falls',glass:'quartz'};
const scans = {
  impact:['quartz','hulk','ruin','prism'],
  survey:['falls','pool','magma','caldera','forge'],
};
let database;
export function world(seed,extent=64000,worldId='cinder'){
  if(database?.terrain.seed===seed && database.terrain.extent===extent && database.terrain.worldId===worldId) return database;
  const terrain=createWorld(seed,extent,worldId);
  const sites=layout(seed,extent,worldId).map(s=>{
    const ground=terrain.height(s.x,s.z);
    return Object.freeze({...s,ground,pos:Object.freeze([s.x,ground+(['bridge','arch'].includes(s.kind)?180:350),s.z])});
  });
  const boxes=buildStructures(terrain,sites);
  for(const b of boxes){
    Object.freeze(b.min);
    Object.freeze(b.max);
    Object.freeze(b);
  }
  database={terrain:Object.freeze(terrain),sites:Object.freeze(sites),boxes:Object.freeze(boxes)};
  return database;
}

export function prepare(g,extent,start){
  if(!Object.hasOwn(REGIONS,start)) throw new RangeError('Unknown departure');
  Object.assign(g,world(g.seed,extent,g.worldId),{
    ruleset:2, start, route:[], progress:0, waypoint:null, discovered:[], visited:[],
  });
  const site=id=>g.sites.find(s=>s.id===id);
  const course=g.mode==='rift'?RIFT:g.mode==='circuit'?CIRCUIT:null;
  if(course){
    const y=g.mode==='rift'?205:690;
    g.pos=[course[0][0],y,course[0][1]];
    g.route=course.slice(1).map(([x,z],i)=>{
      const dx=x-course[i][0], dz=z-course[i][1];
      const length=Math.hypot(dx,dz);
      return {id:g.mode+'-'+i,name:'Gate '+(i+1),pos:[x,y,z],radius:120,
        normal:[dx/length,0,dz/length]};
    });
  } else if(scans[g.mode]){
    g.route=scans[g.mode].map(id=>{
      const s=site(id);
      return {id,name:s.name,pos:[s.x,s.ground+450,s.z+370],radius:200};
    });
    g.pos=g.route[0].pos.slice();
    g.pos[2]+=1100;
  } else if(g.mode==='free' && start!=='rift'){
    const s=site(approach[start]);
    g.pos=[s.x+80,s.ground+275,s.z+1250];
  }
  g.visited.push(g.terrain.region(g.pos[0],g.pos[2]));
}

export function obstacle(g,a,b,padding=0){
  const t=g.terrain.sweep(a,b,padding);
  const wall=g.boxes ? boxSweep(g.boxes,a,b,padding) : null;
  if(wall===null) return t;
  return t===null?wall:Math.min(t,wall);
}

// Positive crossing of the oriented disk, not proximity to its centre.
export function crossesGate(gate,a,b){
  const {pos,normal:n,radius}=gate;
  const side=p=>(p[0]-pos[0])*n[0]+(p[2]-pos[2])*n[2];
  const before=side(a), after=side(b);
  if(before>=0||after<0) return false;
  const t=before/(before-after);
  return pos.reduce((sum,v,i)=>sum+(a[i]+(b[i]-a[i])*t-v)**2,0)<=radius*radius;
}

function mark(g,s){
  if(g.discovered.includes(s.id))return;
  g.discovered.push(s.id);
  g.events.push({type:'discover',name:s.name,pos:s.pos});
}
export function explore(g,previous){
  const [x,y,z]=g.pos;
  const region=g.terrain.region(x,z);
  if(!g.visited.includes(region))g.visited.push(region);
  // Discovery checks run at 10 Hz. Gates and scans use every simulation step.
  if(g.tick%12===1)for(const s of g.sites){
    if((s.x-x)**2+(s.z-z)**2+(s.pos[1]-y)**2 < 950**2 &&
       !g.discovered.includes(s.id) && obstacle(g,g.pos,s.pos)===null)mark(g,s);
  }
  const next=g.route[g.progress];
  if(!next)return false;
  if(next.normal){
    if(!crossesGate(next,previous,g.pos))return false;
  } else {
    const s=g.sites.find(s=>s.id===next.id);
    if(Math.hypot(x-next.pos[0],y-next.pos[1],z-next.pos[2])>next.radius ||
        obstacle(g,g.pos,s.pos)!==null) return false;
    mark(g,s);
  }
  g.progress++;
  g.events.push({type:'checkpoint',name:next.name,pos:next.pos});
  return g.progress===g.route.length;
}
