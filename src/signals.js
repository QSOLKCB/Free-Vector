// SPDX-License-Identifier: Apache-2.0
import { ALL_SITES } from './discoveries.js';
import { STATIONS,WORLDS } from './worlds.js';
import { FACILITIES } from './remote-facilities.js';

// Service-lane encounters introduce the signal scanner. Other finds need an
// altitude change or a detour. The same names may occur on different worlds.
const local={cinder:Object.freeze(Object.values(ALL_SITES).map(site=>Object.freeze({...site,world:'cinder'})))};
function survey(world,names,hardware,[rx,rz],bearing){
  const [a,b,c]=WORLDS[world].ports.map(id=>STATIONS[id]);
  const f=FACILITIES[world],sites=[];
  function mark(port,key,kind,pos,hint,gear=null){
    const name=names[sites.length],radius=kind==='survey'?180:kind==='cache'?90:110;
    sites.push(Object.freeze({world,id:world+'-'+key,name,kind,gear,radius,port:port.id,
      region:port.region,pos:Object.freeze(pos),hint}));
  }
  function lane(from,to,d){
    const direction=to.pos.map((v,i)=>v-from.pos[i]);
    const span=Math.hypot(...direction);
    return from.pos.map((v,i)=>v+direction[i]*d/span);
  }
  mark(a,'relay','survey',lane(a,b,1800),b.name+' bearing · 1.8 km at 2,700 m');
  mark(a,'test','cache',lane(a,c,3200),c.name+' bearing · 3.2 km at 2,700 m',hardware[0]);
  mark(b,'wreck','salvage',lane(b,c,2900),c.name+' bearing · 2.9 km at 2,700 m');
  mark(b,'orbit','survey',[b.pos[0]+1800,6200,b.pos[2]],'1.8 km east · high air at 6,200 m');
  mark(c,'pod','salvage',[c.pos[0],3540,c.pos[2]-2400],'2.4 km north · 3,540 m');
  mark(c,'field','survey',[rx,2460,rz],bearing+' · '+rx+' E / '+(-rz)+' N · 2,460 m');
  mark(a,'threshold','salvage',[f.x,560,f.z+5400],f.name+' · south approach at 560 m');
  mark(b,'vault','cache',[f.x,560,f.z+800],f.name+' · northbound inside, 560 m',hardware[1]);
  local[world]=Object.freeze(sites);
}
survey('iskra',['Ice lens station','Cryogenic relay','Ice trawler keel','Aurora filament',
  'Weather harpoon','Glacier retreat','Freezer train','Cold archive'],['ripple','echo'],[-16200,9540],'Meltwater front');
survey('vesper',['Refraction array','Crystal resonator','Lost chisel','Moon interference',
  'Quarry tender','Singing mesa','Carved arch','Prismatic core'],['arc','nova'],[17800,-8940],'Basalt massif');
survey('aurelia',['Sun farm annex','Twin conductor','Scorched tug','Solar wind vane',
  'Reflector spool','Copper dune crest','Broken collector','Induction coil'],['surge','ember'],[-14240,-4720],'West collectors');
survey('pelagos',['Spore laboratory','Brine condenser','Drowned ferry','Stratospheric bloom',
  'Drifting net','Coral spawning','Pump skiff','Nursery reserve'],['aegis','vortex'],[9800,-8360],'Atoll drift');
survey('brimstone',['Cone observatory','Basalt seal','Foundry tender','Sulphur plume',
  'Tethered slag','Pressure fissure','Shattered mantle','Annealed prototype'],['flare','shock'],[18160,15120],'Ember fault');
survey('noctis',['Dark matter dish','Silent receiver','Lost probe','Eclipse shadow',
  'Freighter core','Cobalt aurora','Salvage train','Null prototype'],['prism','singularity'],[-11760,12760],'Night garden');
export const SITES=Object.freeze(Object.fromEntries(Object.values(local).flat().map(site=>[site.id,site])));
export function sitesFor(worldId){
  return local[worldId];
}
