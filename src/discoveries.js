// SPDX-License-Identifier: Apache-2.0
// Fixed subjects for the career ledger. IDs survive label changes and
// reordering. Geographic hints go to the named port, never a global map pin.
import { sphereEntry } from './contact.js';

const sites=[];
function district(region,port){
  return (id,name,kind,pos,hint,gear=null)=>{
    const radius=kind==='survey'?180:kind==='cache'?90:110;
    sites.push(Object.freeze({id,name,region,port,hint,kind,gear,radius,pos:Object.freeze(pos)}));
  };
}

// The first reading lies 29% along the direct Courier Deck → Reach route.
// Other bearings reward leaving the traffic lanes and dropping below them.
const deck=district('iron','pad'),meridian=district('iron','outpost'),yard=district('iron','yard');
deck('western-shelf','Shelf wind shear','survey',[10691.7,2270,-9441.4],
  'Reach heading · 4 km out at 2,270 m');
meridian('north-cut','Tailings plume','survey',[14700,1250,-17100],
  'North Cut · sample the plume at 1,250 m');
deck('freight-pod','Breakaway pod','salvage',[13600,1200,-12500],
  'Freight Viaduct · above the span at 1,200 m');
yard('dead-channel','Relay coil','salvage',[9610,1130,-15700],
  'Beacon Hill · lost signal at 1,130 m');
yard('assembly-crate','Assembly crate','cache',[7600,560,-12440],
  'Helix north mouth · incoming lane at 560 m','ion');

const rift=district('rift','reach');
rift('arch-wind','Needle updraft','survey',[-310,810,-7950],
  'Needle Arch · cross the crown at 810 m');
rift('south-flow','Aquifer scan','survey',[0,880,6750],
  'South Crossing · look down from 880 m');
rift('lost-mirror','Optical bench','salvage',[1510,660,-12040],
  'Dawn Spires · above the tips at 660 m');
rift('delta-array','Delta repeater','salvage',[-1480,690,4850],
  'Delta Array · silent antenna at 690 m');
rift('freight-locker','Freight locker','cache',[-2920,560,14080],
  'Glasswing west mouth · approach at 560 m','hunter');

const ash=district('ash','magma');
ash('heat-rise','Caldera drift','survey',[-14000,920,-14000],
  'Ember Wells · thermal column at 920 m');
ash('ore-trace','Ore spectrum','survey',[-12700,970,-16800],
  'Kiln Extractor · assay flight at 970 m');
ash('nine-slag','Ceramic shroud','salvage',[-15150,790,-15860],
  'Forge Nine · waste heat vent at 790 m');
ash('pitch-trawl','Pressure gauge','salvage',[-11600,760,-13400],
  'Pitch Vents · tether snapped at 760 m');
ash('hot-spare','Heatproof case','cache',[-7440,560,-5400],
  'Inferno south mouth · approach at 560 m','shock');

const glass=district('glass','ruin');
glass('opal-echo','Lattice echo','survey',[14000,840,15300],
  'Opal Teeth · listen at 840 m');
glass('needle-shadow','Refraction scan','survey',[15200,840,10900],
  'Prism Needle · trace the beam at 840 m');
glass('keel-plate','Surveyor plate','salvage',[13350,640,13750],
  'Lost Surveyor · debris at 640 m');
glass('sundial','Clockwork vane','salvage',[12200,780,11600],
  'Sun Dial · above the dial at 780 m');
glass('buried-light','Sealed prototype','cache',[7800,560,14360],
  'Blackglass south mouth · approach at 560 m','singularity');

const basin=district('verdant','pool');
basin('mist-front','Spray chemistry','survey',[-14000,710,14000],
  'Veil Falls · mist front at 710 m');
basin('glow-cycle','Spore density','survey',[-14800,650,15700],
  'Lumen Grove · bioluminescence at 650 m');
basin('lost-aerostat','Weather balloon','salvage',[-11900,510,13700],
  'Emerald Fan · probe stalled at 510 m');
basin('rain-catcher','Condensing mesh','salvage',[-15600,680,12800],
  'Canopy Array · drifting net at 680 m');
basin('pressure-tube','Lockkeeper’s case','cache',[-7800,560,6040],
  'Reservoir north mouth · approach at 560 m','plasma');

export const DISCOVERIES=Object.freeze(Object.fromEntries(sites.map(s=>[s.id,s])));

function knownSite(known,id){
  return known instanceof Set?known.has(id):known.includes(id);
}

// The crew sees one local signal. Only a physical swept crossing earns it.
export function nearestDiscovery(pos,known=[],range=2500){
  let limit=range*range,nearest=null;
  for(const site of sites){
    const p=site.pos,d=(p[0]-pos[0])**2+(p[1]-pos[1])**2+(p[2]-pos[2])**2;
    if(d>limit||knownSite(known,site.id))continue;
    nearest=site;
    limit=d;
  }
  return nearest;
}

export function sweepDiscoveries(a,b,known=[]){
  const hits=[];
  const left=Math.min(a[0],b[0]),right=Math.max(a[0],b[0]);
  const front=Math.min(a[2],b[2]),back=Math.max(a[2],b[2]);
  for(const site of sites){
    const {pos,radius}=site;
    if(pos[0]<left-radius||pos[0]>right+radius||pos[2]<front-radius||pos[2]>back+radius||
       knownSite(known,site.id))continue;
    const time=sphereEntry(a,b,pos,radius);
    if(time!==null)hits.push({site,time});
  }
  return hits.length?hits.sort((u,v)=>u.time-v.time).map(hit=>hit.site):hits;
}
