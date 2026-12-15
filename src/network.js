// SPDX-License-Identifier: Apache-2.0
// FV-006 station network. Do not append to the v1 tables: their iteration
// order selects opening balances, prices and contract destinations.
import { GOODS, LANES, hash, quote, marketDraw, marketEvent as oldEvent, priceAt as oldPrice } from './career-data.js';
import { PORTS } from './ports.js';
import { WORLDS, STATIONS } from './worlds.js';
import { NETWORK_PORTS, orbitalBasis, advanceOrbit } from './orbital-economy.js';

// One lot of any good occupies one space in the personal hold.
export const COMMODITIES=Object.freeze({
  ...GOODS,
  crystals:Object.freeze({name:'Phase Crystals',price:315}),
  cultures:Object.freeze({name:'Reef Cultures',price:158}),
  circuits:Object.freeze({name:'Quantum Circuits',price:420}),
});
const goods=Object.keys(COMMODITIES);
const remote=Object.freeze({
  iskra:    ['water','fuel','rawore'],
  vesper:   ['crystals','rawore','provisions'],
  aurelia:  ['fuel','machinery','provisions'],
  pelagos:  ['cultures','medgel','provisions'],
  brimstone:['alloys','rawore','fuel'],
  noctis:   ['circuits','machinery','rawore'],
});
// Each station is a producer with one local consumer. The table also
// fixes the endowment indices independently of station UI ordering.
const lanes={cinder:LANES};
const stations=[];
for(const [world,products] of Object.entries(remote)){
  const ports=products.map((_,i)=>world+(i+1));
  stations.push(...ports);
  lanes[world]=Object.freeze(Object.fromEntries(products.map((good,i)=>
    [good,Object.freeze([ports[i],ports[(i+1)%ports.length]])])));
}
export const lanesFor=world=>lanes[world];

// Additional consumption of goods brought from other worlds. This is a
// demand signal, never a synthetic replenishment or cargo duplication.
export const IMPORTS=Object.freeze({
  yard:'circuits', iskra1:'machinery', iskra2:'machinery', vesper1:'alloys',
  aurelia1:'water', aurelia2:'circuits', pelagos1:'fuel', brimstone1:'cultures',
  noctis1:'crystals', noctis2:'medgel',
});

// Local titles leave the four existing physical contract checks in charge.
const jobs={
  iskra:    {courier:'Polar supply',survey:'Glacier survey',salvage:'Lost ice probe',patrol:'Guard the ice route'},
  vesper:   {courier:'Quarry freight',survey:'Prism alignment',salvage:'Recover the core log',patrol:'Clear the mine lane'},
  aurelia:  {courier:'Factory express',survey:'Solar calibration',salvage:'Dust beacon recovery',patrol:'Break the factory siege'},
  pelagos:  {courier:'Clinic dispatch',survey:'Reef census',salvage:'Recover the tide gauge',patrol:'Protect the rigs'},
  brimstone:{courier:'Foundry freight',survey:'Thermal survey',salvage:'Lost furnace recorder',patrol:'Defend the refinery'},
  noctis:   {courier:'Night freight',survey:'Twilight mapping',salvage:'Recover the cipher',patrol:'Raiders in the dark'},
};
export const jobName=(world,kind,fallback)=>jobs[world]?.[kind]??fallback;

// Extra dealers keep the earlier seven stations and recovery-only kits intact.
const dealers={
  iskra1:['nomad','scanner','radiator','fusion'],
  iskra2:['swift','spectre','radiator','screen','hunter'],
  iskra3:['atlas','rack','plate','ion'],
  vesper1:['peregrine','prism','flare','plasma'],
  vesper2:['wraith','vortex','nova','vector'],
  vesper3:['swift','burner','arc','dynamo'],
  aurelia1:['atlas','leviathan','rack','dynamo','screen'],
  aurelia2:['vindicator','vector','plate','plasma'],
  aurelia3:['swift','peregrine','ion','burner','hunter'],
  pelagos1:['nomad','scanner','rack','ion'],
  pelagos2:['atlas','swift','bulwark','radiator','screen'],
  pelagos3:['leviathan','dynamo','flare','fusion'],
  brimstone1:['vindicator','bulwark','shock','plate'],
  brimstone2:['sovereign','ripple','vortex','arc'],
  brimstone3:['leviathan','atlas','rack','plasma','dynamo'],
  noctis1:['spectre','chaff','scanner','flare'],
  noctis2:['wraith','nova','singularity','vortex'],
  noctis3:['nomad','peregrine','vector','prism','burner'],
};
export function dealerPorts(item){
  return item.ports.concat(stations.filter(id=>item.id==='kestrel'||dealers[id].includes(item.id)));
}

const orbitalIds=Object.keys(NETWORK_PORTS);
export function marketEvent(seed,station,day){
  if(Object.hasOwn(NETWORK_PORTS,station))
    return marketDraw(seed,25+orbitalIds.indexOf(station),day,goods);
  const index=stations.indexOf(station);
  return index<0?oldEvent(seed,station,day):marketDraw(seed,7+index,day,goods);
}
export function priceAt(p,station,good){
  if(p.network&&Object.hasOwn(NETWORK_PORTS,station))
    return quote(p,station,good,COMMODITIES[good].price,orbitalBasis(NETWORK_PORTS[station],good),
      marketEvent(p.seed,station,p.day));
  if(p.version!==3||Object.hasOwn(PORTS,station)&&Object.hasOwn(GOODS,good))
    return oldPrice(p,station,good);
  const [from,to]=lanes[STATIONS[station].world][good]??[];
  const basis=IMPORTS[station]===good?250:station===from?42:station===to?220:100;
  return quote(p,station,good,COMMODITIES[good].price,basis,marketEvent(p.seed,station,p.day));
}

// New inventories are granted once at the v3 boundary. Never initialise
// a second stock or treasury merely because a pilot arrives on a world.
export function promoteFleet(verified){
  if(verified.version!==2)throw TypeError('A verified Shipyard pilot is required.');
  const p=structuredClone(verified);
  p.version=3;
  p.world='cinder';
  for(const good of goods){
    if(Object.hasOwn(GOODS,good))continue;
    p.produced[good]=p.consumed[good]=0;
    for(const m of Object.values(p.markets))m.stock[good]=0;
  }
  stations.forEach((id,index)=>{
    const local=lanes[STATIONS[id].world], stock={};
    goods.forEach((good,i)=>{
      const [from,to]=local[good]??[];
      const draw=hash(p.seed,100+index*goods.length+i);
      stock[good]=id===from?36+draw%10:id===to?3+draw%4:
        IMPORTS[id]===good||!Object.hasOwn(GOODS,good)?0:8+draw%9;
    });
    p.markets[id]={credits:1000000,stock};
  });
  return p;
}

// Called after previous dispatches have arrived. Aggregate freight has no
// second account in the visual traffic simulation.
export function advanceNetwork(p,dispatch){
  for(const world of Object.keys(remote)){
    for(const [good,[from,to]] of Object.entries(lanes[world])){
      dispatch(good,from,to,['freight:v3',p.seed,p.day,from,to,good].join('/'));
    }
  }
  for(const [port,good] of Object.entries(IMPORTS)){
    const stock=p.markets[port].stock;
    const delivered=Math.min(4,stock[good]);
    stock[good]-=delivered;
    p.consumed[good]+=delivered;
  }
  if(p.network)advanceOrbit(p,dispatch);
}

// Bands describe scheduled carrier fares, not distances or orbital positions.
const bands={cinder:0, iskra:1, vesper:2, aurelia:3, pelagos:4, brimstone:5, noctis:6};
export function fare(p,world){
  const distance=Math.abs(bands[world]-bands[p.world]);
  const industry=p.industry?Object.values(p.industry.hold).reduce((n,q)=>n+q,0):0;
  return 100+10*Math.min(distance,7-distance)+2*(Object.values(p.cargo).reduce((n,q)=>n+q,0)+industry);
}
export function transfer(p,world,charge,check){
  check(p.version===3 && typeof world==='string' && Object.hasOwn(WORLDS,world) &&
    world!==p.world,'Choose another world.');
  check(!p.mission,'Finish or abandon the local contract first.');
  const cost=fare(p,world);
  charge(p,cost);
  p.world=world;
  p.station=WORLDS[world].hub;
  if(!p.visited.includes(p.station))p.visited.push(p.station);
  return 'Carrier arrival · '+STATIONS[p.station].name+' · '+cost+' cr.';
}
