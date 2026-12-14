// SPDX-License-Identifier: Apache-2.0
// Fixed station districts, then independently seeded hinterland sectors.
// No mutable PRNG stream shared between worlds, terrain or encounters.
import { STATIONS, WORLDS, worldSeed } from './worlds.js';
import { FACILITIES } from './remote-facilities.js';
import { region } from './geography.js';

const districts={
  iskra:[['station','Climate dome'],['mine','Ice cutter'],['radar','Snow watch'],['crystal','Ice needles'],['array','Polar relay']],
  vesper:[['ancient','Witness stones'],['crystal','Amethyst forest'],['mine','Geode works'],['arch','Sky bridge'],['wreck','Fallen surveyor']],
  aurelia:[['power','Sun farm'],['fuel','Heat store'],['bridge','Rail crossing'],['settlement','Factory town'],['array','Heliostat']],
  pelagos:[['station','Reef lab'],['grove','Mangroves'],['falls','Salt cascade'],['pad','Ocean tender'],['power','Tidal works']],
  brimstone:[['mine','Basalt quarry'],['power','Alloy furnace'],['vent','Caldera'],['defence','Foundry guard'],['fuel','Refinery']],
  noctis:[['wreck','Silent convoy'],['station','Black site'],['radar','Night station'],['ancient','Void columns'],['defence','Lost redoubt']]
};

export function remoteLayout(seed,extent,worldId){
  if(!Object.hasOwn(FACILITIES,worldId))throw RangeError('Unknown planetary atlas');
  const salt=worldSeed(seed,worldId);
  const facility=FACILITIES[worldId],kinds=districts[worldId];
  const sites=[];
  let fixed=sites;
  function add(id,name,kind,x,z){
    // The western relief tunnel needs a longer apron on the Dawn Line.
    if(Math.abs(x-facility.x)<5700&&Math.abs(z-facility.z)<7200)return false;
    if(fixed.some(s=>(s.x-x)**2+(s.z-z)**2<1980**2))return false;
    sites.push({id,name,kind,x,z,region:region(x,z)});
    return true;
  }
  const ports=WORLDS[worldId].ports.map(id=>STATIONS[id]);
  for(const [i,p] of ports.entries()){
    if(!add(p.id,p.name,i===1?'pad':'settlement',p.pos[0],p.pos[2]))throw RangeError('Obstructed port '+p.id);
  }
  // These local industries are close enough to see from the launch lane.
  for(const [i,p] of ports.entries()){
    const [kind,label]=kinds[i];
    for(let k=0;k<6;k++){
      const a=(i+k)*Math.PI/3;
      if(add(p.id+'-works',label+' · '+p.name,kind,
        p.pos[0]+Math.round(2360*Math.cos(a)),p.pos[2]+Math.round(2360*Math.sin(a))))break;
    }
  }
  // Sector centres remain at least 3200 m apart. Only fixed stations
  // and works can encroach on a generated site.
  fixed=sites.slice();
  for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
    let n=(salt^Math.imul(i,73856093)^Math.imul(j,19349663))>>>0;
    const roll=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
    roll();roll();
    const x=i*7200+Math.floor(4000*roll())-2000,z=j*7200+Math.floor(4000*roll())-2000;
    if(Math.max(Math.abs(x),Math.abs(z))>extent-1000)continue;
    const [kind,label]=kinds[Math.floor(roll()*kinds.length)];
    const ref=String.fromCharCode(74+i)+(j+9);
    add(worldId+'-'+ref,label+' '+ref,kind,x,z);
  }
  return sites;
}
