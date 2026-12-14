import {remoteLayout} from './frontier.js';
import {region as regionAt} from './geography.js';
// Cinder Reach, metres. +X east, +Z south. The inner courses are authored,
// the hinterland repeats groups of related uses, never individual map tiles.
export const REGIONS = Object.freeze({
  rift: 'The Great Rift', ash: 'The Ashlands', iron: 'The Iron Plateau',
  verdant: 'The Verdant Basin', glass: 'The Glass Desert',
});
export const HUBS = {
  rift:[0,0], ash:[-14000,-14000], iron:[14000,-14000],
  verdant:[-14000,14000], glass:[14000,14000],
};
export const RIFT = [
  [0,-4700],[0,-5900],[-310,-7290],[-310,-8480],[230,-9780],
  [520,-10900],[175,-12320],[-305,-13500],[-305,-14750],[0,-16100],
];
export const CIRCUIT = [
  [14000,-9400],[14000,-10600],[13600,-11900],[13600,-13100],
  [14200,-14300],[14550,-15600],[14150,-16800],[13000,-17650],
  [11600,-17700],[10500,-16700],[10150,-15300],[10700,-14200],
];
const anchors = {
  rift:[
    ['span','Needle Arch','arch',-310,-7950],
    ['siphon','Siphon Aqueduct','bridge',-305,-14100],
    ['reach','Reach Observatory','radar',1270,-6360],
    ['seal','Sealed Bore 07','portal',-1580,-9940],
    ['spire','Dawn Spires','ancient',1510,-12040],
    ['delta','Delta Array','array',-1480,4850],
    ['crossing','South Crossing','bridge',0,6750],
  ],
  ash:[
    ['caldera','Ember Wells','vent',-14000,-14000],
    ['forge','Forge Nine','power',-15150,-15860],
    ['kiln','Kiln Extractor','mine',-12700,-16800],
    ['magma','Cinder Watch','station',-13900,-11200],
    ['vent','Pitch Vents','vent',-11600,-13400],
  ],
  iron:[
    ['pad','Courier Deck','pad',14540,-10700],
    ['refinery','Twelve Stacks','fuel',13030,-11900],
    ['viaduct','Freight Viaduct','bridge',13600,-12500],
    ['foundry','Helix Refinery','power',14820,-14140],
    ['dish','Longwave','array',13900,-15350],
    ['mine','North Cut','mine',14700,-17100],
    ['outpost','Meridian','settlement',12500,-17000],
    ['defence','Citadel Battery','defence',10900,-18000],
    ['relay','Beacon Hill','radar',9610,-15700],
    ['yard','Transfer Yard','station',11400,-14130],
  ],
  verdant:[
    ['falls','Veil Falls','falls',-14000,14000],
    ['fern','Lumen Grove','grove',-14800,15700],
    ['pool','Water Lab','station',-12700,11200],
    ['wood','Emerald Fan','grove',-11900,13700],
    ['canopy','Canopy Array','array',-15600,12800],
  ],
  glass:[
    ['quartz','Opal Teeth','crystal',14000,15300],
    ['hulk','Lost Surveyor','wreck',13350,13750],
    ['ruin','Vacant Works','mine',14500,12300],
    ['prism','Prism Needle','crystal',15200,10900],
    ['relic','Sun Dial','ancient',12200,11600],
  ],
};
const outliers = {
  ash:[['vent','Fumarole'],['mine','Bore'],['power','Thermal works']],
  glass:[['crystal','Quartz seam'],['ancient','Monolith'],['wreck','Lost courier']],
  iron:[['settlement','Colony'],['radar','Watch'],['fuel','Depot'],['pad','Landing site']],
  verdant:[['grove','Fernwood'],['station','Field station'],['grove','Bloom']],
  rift:[['arch','Gorge'],['array','Relay'],['portal','Sealed shaft']],
};

export function layout(seed, extent=64000, worldId='cinder') {
  if(worldId!=='cinder')return remoteLayout(seed,extent,worldId);
  const sites = Object.entries(anchors).flatMap(([region,rows])=>
    rows.map(([id,name,kind,x,z])=>({id,name,kind,x,z,region})));
  // One seeded site per outlying sector. IDs remain stable across map sizes.
  for(let i=-8;i<=8;i++) for(let j=-8;j<=8;j++){
    if(Math.max(Math.abs(i),Math.abs(j))<3) continue;
    let n=(seed ^ Math.imul(i,73856093) ^ Math.imul(j,19349663))>>>0;
    const roll=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
    roll(); roll();
    const x=i*7200+Math.floor(3600*roll())-1800;
    const z=j*7200+Math.floor(3600*roll())-1800;
    if(Math.max(Math.abs(x),Math.abs(z))>extent-1000)continue;
    const region=regionAt(x,z);
    const options=outliers[region];
    const [kind,label]=options[Math.floor(roll()*options.length)];
    const ref=String.fromCharCode(74+i)+(j+9);
    sites.push({id:'sector-'+ref,name:label+' '+ref,kind,x,z,region});
  }
  return sites;
}
