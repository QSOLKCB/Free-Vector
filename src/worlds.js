// SPDX-License-Identifier: Apache-2.0
// Local coordinates in metres. A port is a physical berth on just one world.
// Legacy palette keys remain rendering inputs, never ownership identifiers.
import { PORTS } from './ports.js';
import { PLANETS } from './planets.js';

const worlds={},stations={};
const freeze=Object.freeze;
function define(id,sky,seed,specialty,hazard,labels,berths){
  const regions=freeze(Object.fromEntries(['rift','ash','iron','verdant','glass'].map((key,i)=>[key,labels[i]])));
  const ports=freeze(berths?berths.map(([name,region,faction,x,z],index)=>{
    const key=id+(index+1);
    stations[key]=freeze({id:key,name,region,faction,pos:freeze([x,2700,z]),world:id});
    return key;
  }):Object.keys(PORTS));
  worlds[id]=freeze({id,name:PLANETS[sky].name,sky,seed,generation:'surface:v1/'+id,
    ports,hub:ports[0],specialty,hazard,regions});
}
for(const [id,p] of Object.entries(PORTS))stations[id]=freeze({...p,world:'cinder'});
define('cinder','pad',0,'Freight, machine parts and frontier refits','Rift walls and industrial towers',
  ['The Great Rift','The Ashlands','The Iron Plateau','The Verdant Basin','The Glass Desert']);
define('iskra','outpost',0x63ad04,'Water ice and cryogenic cooling','Crevasses and glacier faces',
  ['Icefall Trench','Blue Teeth','Boreal Shelf','White Sound','Rime Fields'],[
    ['Floe Exchange','rift','union',-1780,-4120],['Polar Array','ash','reach',-7910,-9430],
    ['Blue Ice Cut','iron','foundry',11540,-12680]]);
define('vesper','yard',0x97eb27,'Crystals and experimental optics','Basalt needles in the canyons',
  ['Echo Cut','Violet Table','Mirror Fault','Dusk Vale','Cathedral Waste'],[
    ['Vitreous Quay','rift','foundry',4270,2450],['Choir Mine','glass','reach',10980,7790],
    ['Lenticular','verdant','union',-14810,10340]]);
define('aurelia','reach',0x73a248,'Solar power, fuel cells and fabrication','Dust obscures sunward ridges',
  ['Copper Wash','Amber Divide','Heliostat Mesa','Lee Flats','Sun Dogs'],[
    ['Sundial','rift','foundry',4280,-5630],['Heliostat Six','iron','union',11670,-7100],
    ['Anvil Crossing','glass','reach',14680,12240]]);
define('pelagos','pool',0x2298ab,'Marine cultures and medical supplies','Sea level and coastal cliffs',
  ['Blue Strait','Reef Chain','Tidewall','Sea Gardens','Sunken Atolls'],[
    ['Tidemark','rift','union',-2400,2830],['Kelp Clinic','verdant','reach',-8910,9740],
    ['Deepwater Rig','glass','foundry',12850,13200]]);
define('brimstone','magma',0xa07e55,'Hull alloys and heavy equipment','Low passes over incandescent lava',
  ['Furnace Cut','Scoria Belt','Slag Table','Black Delta','Ember Slopes'],[
    ['Kiln Anchorage','rift','foundry',-5320,-2760],['Basalt Mill','ash','union',-12860,-6830],
    ['Vulcan Probe','verdant','reach',-14640,12250]]);
define('noctis','ruin',0x5e3921,'Recovered circuits and prototype systems','Twilight ridges and raider patrols',
  ['Long Shadow','Void Rim','Cobalt Rise','Quiet Sea','Radio Flats'],[
    ['Far Signal','rift','reach',2500,-3100],['Umbra Works','iron','foundry',9890,-10230],
    ['Blue Shift','ash','union',-12410,-14930]]);
export const WORLDS=freeze(worlds);
export const STATIONS=freeze(stations);
export function worldSeed(seed,id){
  return id==='cinder'?seed:(seed^WORLDS[id].seed)>>>0;
}
