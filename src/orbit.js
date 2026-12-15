// SPDX-License-Identifier: Apache-2.0
// The patch always owns motion. Survey coordinates describe the same objects
// even while the pilot is crossing the chart's layer boundaries.
import { WORLDS, STATIONS } from './worlds.js';
import { toPlanet, toPatch } from './frames.js';
import { band, CEILING } from './atmosphere.js';

export const ORBIT_CEILING=30000, ORBIT_FLOOR=16000;
export const domainAt=y=>y>=ORBIT_FLOOR?'orbit':y>=CEILING?'near':band(y);
export const SPACE_NAMES=Object.freeze({
  surface:'Surface',cloud:'Cloud deck',above:'Above deck',upper:'Upper air',near:'Near space',orbit:'Local orbit'
});
const names={
  cinder:'Beacon Nine',iskra:'Polar Halo',vesper:'Amethyst Crown',aurelia:'Daybreak',
  pelagos:'High Tide',brimstone:'Kiln Halo',noctis:'Midnight Watch'
};
const caches={cinder:'echo',iskra:'ripple',vesper:'nova',aurelia:'surge',pelagos:'aegis',brimstone:'ember',noctis:'vortex'};
const stations=new Map(),sites=new Map();
const freeze=Object.freeze;
export function unit(a,b){
  const d=b.map((x,i)=>x-a[i]),length=Math.hypot(...d);
  if(!Number.isFinite(length)||length===0)throw RangeError('Invalid flight bearing');
  return d.map(x=>x/length);
}
function chart(w){
  const hub=STATIONS[w.hub],a=hub.pos,world=w.id,id='orbital:v1/'+world;
  const fix=freeze(toPlanet(world,[a[0],18500,a[2]-9500]));
  // Resolve the survey fix once and snap to its authored metre grid.
  const pos=freeze(toPatch(world,fix).map(Math.round)),normal=freeze(unit(a,pos));
  const boxes=[];
  // Twin docking arms flank a clear 710 m slot. Main bridge and solar
  // trusses stand above the aperture, clear of the inboard approach fan.
  function box(role,x,y,z,dx,dy,dz){
    const centre=[x,y,z].map((v,i)=>pos[i]+v),size=[dx,dy,dz];
    boxes.push(freeze({site:id,facility:'orbit',role,
      min:freeze(centre.map((v,i)=>v-size[i]/2)),max:freeze(centre.map((v,i)=>v+size[i]/2))}));
  }
  box('spine',0,570,185,1240,92,110);
  box('reactor',0,650,185,205,190,188);
  box('mast',0,900,185,32,360,32);
  for(const s of [-1,1]){
    box('gantry',s*460,300,185,112,530,94);
    box('habitat',s*460,92,0,210,168,560);
    box('fin',s*460,-58,-133,85,148,135);
    box('spine',s*850,570,185,590,40,46);
    for(const k of [-1,1])box('array',s*918,570+k*145,185,460,255,24);
    box('mast',s*540,760,185,20,310,20);
  }
  stations.set(world,freeze({id,world,fix,hub:w.hub,name:names[world],pos,normal,radius:240,boxes:freeze(boxes)}));
  const f=(14000-a[1])/(pos[1]-a[1]);
  function mark(kind,name,x,y,z,radius,hint,gear=null){
    return freeze({world,id:'space|'+world+'|'+kind,kind,port:w.hub,region:hub.region,
      name,hint,radius,gear,pos:freeze([pos[0]+x,y,pos[2]+z])});
  }
  sites.set(world,freeze([
    mark('survey',w.name+' · limb probe',0,14000,9500*(1-f),440,hub.name+' ascent path · 14 km'),
    mark('salvage',names[world]+' · derelict',-2350,17800,1600,240,'West of the outpost · 17.8 km'),
    mark('cache',names[world]+' · research pod',3180,20300,-680,195,'East of the outpost · 20.3 km',caches[world])
  ]));
}
for(const w of Object.values(WORLDS))chart(w);
export const stationFor=id=>stations.get(id);
export const orbitalSites=id=>sites.get(id);

// Admission is explicit. Future hulls require their own route qualification.
const local=freeze({atmospheric:true,transatmospheric:true,nearSpace:true,
  orbital:true,reentry:true,deepSpace:false,interstellar:false});
export const ADMISSION=freeze(Object.fromEntries([
  'kestrel','swift','atlas','peregrine','nomad','vindicator','spectre','leviathan','wraith','sovereign'
].map(id=>[id,local])));

export const CHARTER_ADMISSION=freeze({...ADMISSION,starhawk:local,pathfinder:local,corsair:local,titan:local});
export const INDUSTRIAL_ADMISSION=freeze({...CHARTER_ADMISSION,seeker:local,excavator:local,mule:local,harvester:local});
export function installOrbit(g,practice=false,hull='kestrel',charter=!!g.network,industry=false){
  const craft=charter&&industry?INDUSTRIAL_ADMISSION:charter?CHARTER_ADMISSION:ADMISSION;
  if(!Object.hasOwn(craft,hull))throw RangeError('Unqualified orbital airframe');
  const station=stationFor(g.worldId);
  g.orbit={version:1,domain:domainAt(g.pos[1]),ceiling:ORBIT_CEILING,station,practice,capabilities:craft[hull],crossings:0};
  g.boxes=freeze([...g.boxes,...station.boxes,...(g.network?.boxes??[])]);
}

export function updateDomain(g){
  const o=g.orbit,from=o.domain,to=domainAt(g.pos[1]);
  if(from===to)return;
  o.domain=to;
  o.crossings++;
  g.events.push({type:'domain',from,to,pos:g.pos.slice()});
}
