// SPDX-License-Identifier: Apache-2.0
// Network charter 1. Each market is a distinct account. The seven historical
// relays remain sponsored by their hubs and never own a second inventory.
import { networkChart } from './orbital-layout.js';
import { STATIONS } from './worlds.js';
import { hash } from './career-data.js';

// West makes the first good and needs the second. East does the reverse.
// The last two goods are imports consumed by West and East respectively.
const supply={
  cinder:    ['fuel','alloys','machinery','rawore'],
  iskra:     ['medgel','machinery','water','fuel'],
  vesper:    ['circuits','fuel','crystals','rawore'],
  aurelia:   ['alloys','provisions','fuel','machinery'],
  pelagos:   ['water','circuits','cultures','medgel'],
  brimstone: ['machinery','medgel','alloys','rawore'],
  noctis:    ['crystals','fuel','circuits','machinery'],
};
const berths={};
for(const [world,goods] of Object.entries(supply)){
  const stations=networkChart(world).stations;
  stations.forEach((gate,i)=>{
    const faction=i?'foundry':world==='iskra'||world==='noctis'?'reach':'union';
    berths[gate.id]=Object.freeze({...gate,region:i?'iron':'rift',faction,
      product:goods[i],demand:goods[1-i],importGood:goods[2+i],partner:stations[1-i].id});
  });
}
export const NETWORK_PORTS=Object.freeze(berths);
export const ALL_PORTS=Object.freeze({...STATIONS,...NETWORK_PORTS});
const ports=Object.values(NETWORK_PORTS);

// The enclosing journal receipt supplies the captain, revision and action.
// Preserve all pre-existing accounts and their pending shipments byte for byte.
export function charter(p,commodities,check){
  check(p.version===3&&!p.network,'A network charter requires an unchartered v3 captain.');
  p.network={version:1,through:p.rev};
  ports.forEach(({id,product,demand,importGood},index)=>{
    check(!Object.hasOwn(p.markets,id),'Orbital market already exists.');
    const stock={};
    commodities.forEach((good,i)=>{
      const n=hash(p.seed,400+index*commodities.length+i);
      stock[good]=good===product?36+n%10:good===demand?3+n%4:good===importGood?0:8+n%9;
    });
    p.markets[id]={credits:750000,stock};
  });
  return 'Orbital network charter v1 · 14 commercial berths connected.';
}

export function orbitalBasis(port,good){
  return good===port.product?42:good===port.demand?220:good===port.importGood?250:100;
}

// Inbound stock has already arrived to exactly one sink before this pass.
// Dispatch uses the same production and use limits as surface freight.
// Player-delivered imports are always distinct from the lane product.
export function advanceOrbit(p,dispatch){
  for(const {id,partner,product,importGood} of ports){
    dispatch(product,id,partner,['freight:orbit1',p.seed,p.day,id,partner,product].join('/'));
    const stock=p.markets[id].stock;
    const used=Math.min(4,stock[importGood]);
    stock[importGood]-=used;
    p.consumed[importGood]+=used;
  }
}

// A shared, deterministic flight objective. Preserve the exact computation
// on historic surface legs. Orbital beacons sit 620 m off the lane axis.
export function assignment(mission,a,b,normal,length){
  if(!mission||!['survey','salvage'].includes(mission.kind))return null;
  const survey=mission.kind==='survey',offset=(survey?1:-1)*Math.min(620,length*.085);
  const pos=a.map((v,i)=>v+(b[i]-v)*.44);
  const scale=Object.hasOwn(NETWORK_PORTS,mission.from)?Math.hypot(normal[0],normal[2]):1;
  pos[0]-=normal[2]*offset/scale;
  pos[2]+=normal[0]*offset/scale;
  return {id:mission.id+'/field',name:survey?'Survey beacon':'Lost recorder',
    pos,radius:survey?150:100};
}
