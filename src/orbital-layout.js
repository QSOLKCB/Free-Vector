// SPDX-License-Identifier: Apache-2.0
// Metres in the authoritative patch. No survey-coordinate reconstruction.
// Station identities, lanes and salvage points are fixed. Only the belt varies.
import {WORLDS,STATIONS} from './worlds.js';
import {stationFor,unit} from './orbit.js';
import {toPlanet} from './frames.js';

const names={
  cinder:['Meridian Exchange','Sawtooth Yards','Knifepoint'],
  iskra:['Frostline Exchange','Glacier Works','Blue Moraine'],
  vesper:['Iris Exchange','Quartz Docks','Prism Drift'],
  aurelia:['Solstice Exchange','Corona Forge','Daybreak Shoals'],
  pelagos:['Atoll Exchange','Reef Shipworks','Tidal Reach'],
  brimstone:['Cinderblock Exchange','Mantle Foundry','Ashfall'],
  noctis:['Eclipse Exchange','Umbra Yards','Black Mirror']
};
const freeze=Object.freeze;
const offset=(origin,x,y,z)=>freeze([origin[0]+x,origin[1]+y,origin[2]+z]);
function builder(pos,site,boxes){
  return (role,x,y,z,w,h,d)=>{
    const min=offset(pos,x-w/2,y-h/2,z-d/2);
    const max=offset(min,w,h,d);
    boxes.push(freeze({site,facility:'orbit',role,min,max}));
  };
}

// The supports sit behind the gates. The entire southern fan and the lateral
// transfer chord pass beneath the roof, including off-centre gate entries.
function terminal(world,side){
  const west=side===-1, id=world+(west?'West':'East');
  const pos=offset(stationFor(world).pos,side*5600,5000,-34000);
  const normal=freeze(unit([0,0,0],[side*.55,.38,-1]));
  const boxes=[],block=builder(pos,id,boxes);
  const shape=Object.keys(names).indexOf(world);
  if(west){
    // Passenger concourse over two descending terraced stacks.
    block('spine',0,935,-850,3300,174,360);
    block('habitat',0,1105,-800,2490,188,420);
    block('reactor',0,1275,-820,622,164,340);
    for(const s of [-1,1]){
      block('mast',s*302,1480,-810,34,510+shape*52,48);
      block('gantry',s*1230,24,-850,314,1900,364);
      for(let i=0;i<5+(shape%3);i++){
        block('habitat',s*1230,680-i*285,-814,858-i*80,202,514);
        block('fin',s*1230,582-i*285,-814,880-i*80,26,542);
      }
      block('spine',s*1940,665,-854,1100,64,126);
      for(let i=0;i<3;i++)block('array',s*(1790+i*305),644,-861,271,960-i*115,42);
      block('mast',s*1230,-825,-822,52,970,48);
    }
  }else{
    // Drydock. A crane overhang and mobile-looking ribs brace twin slips.
    block('spine',0,1360,-1040,4430,218,300);
    block('gantry',0,1340,-294,338,226,1660);
    block('reactor',0,1110,455,282,322,156);
    for(const s of [-1,1]){
      block('fin',s*1380,920,-244,180,175,2090);
      block('gantry',s*1380,415,-1032,262,3020,294);
      block('habitat',s*1380,1680,-1020,526,344,384);
      block('mast',s*1530,1920,-1020,43,601+shape*44,42);
      for(let i=0;i<5;i++){
        block('spine',s*1490,670-i*395,-982,1080,167,362);
        block('reactor',s*1870,670-i*395,-760,240,124,82);
      }
      block('gantry',s*1990,282,-1092,190,2110,174);
      block('spine',s*2220,1230,-1020,450,114,160);
      for(let i=0;i<3+(shape%2);i++)block('array',s*2470,1100-i*334,-1030,430,288,56);
    }
  }
  return freeze({id,world,name:names[world][west?0:1],family:west?'exchange':'yard',
    pos,normal,fix:freeze(toPlanet(world,pos)),radius:240,boxes:freeze(boxes)});
}

function route(world,a,b){
  const from=a===stationFor(world)?'orbit':a.id,to=b.id,normal=freeze(unit(a.pos,b.pos));
  const trim=(p,t)=>freeze(p.map((x,i)=>x+normal[i]*t));
  const start=trim(a.pos,2500),end=trim(b.pos,-2500);
  const length=Math.hypot(...end.map((x,i)=>x-start[i]));
  return freeze({id:'lane:v1/'+world+'/'+from+'/'+to,from,to,start,end,normal,length,radius:180});
}

// The lane has one physical identity in both directions. Its two apertures
// use the very same numbers in reverse, so endpoint tests share one plane.
export function directedLane(layout,from,to){
  for(const lane of layout.lanes){
    if(lane.from===from&&lane.to===to)return lane;
    if(lane.from===to&&lane.to===from)return freeze({...lane,from,to,start:lane.end,
      end:lane.start,normal:freeze(lane.normal.map(v=>-v))});
  }
  return null;
}

function sitesFor(world,field){
  const port=WORLDS[world].hub,region=STATIONS[port].region;
  const signal=(key,kind,name,pos,hint)=>freeze({id:'space|'+world+'|'+key,
    world,kind,name,port,region,pos,hint,radius:240,gear:null});
  return freeze([
    signal('ark','salvage',field.name+' · lost hauler',field.pos,
      'Follow the gap between the two rock banks · 23.5 km'),
    signal('lens','survey',WORLDS[world].name+' · dark telescope',
      offset(field.pos,8420,-1100,-2820),'East of the belt · 22.4 km')
  ]);
}

function ruins([ark,lens]){
  const boxes=[],part=builder(ark.pos,ark.id,boxes);
  // The recorder lies below the ruined hull. Both the broken ribs and
  // detached cargo are solid, while the beacon itself is just a signal.
  part('wreck',0,910,-64,250,194,1088);
  part('habitat',0,1010,468,376,256,304);
  for(const side of [-1,1]){
    part('wreck',side*170,910,204,128,200,492);
    part('fin',side*203,826,-432,198,122,190);
    for(let i=0;i<4;i++)part('spine',side*90,809,-106-i*107,30,245,44);
  }
  part('wreck',148,855,-841,164,172,258);
  part('reactor',-159,887,-716,108,160,118);
  const telescope=builder(lens.pos,lens.id,boxes);
  telescope('habitat',0,714,0,114,200,170);
  telescope('reactor',0,600,0,140,34,128);
  telescope('mast',0,923,0,33,283,39);
  telescope('spine',0,732,0,680,31,62);
  for(const side of [-1,1])telescope('array',side*264,734,0,290,362,17);
  return freeze(boxes);
}

// A stratified belt. Each stratum has one body per cell, with a vacant
// central passage and generous separation from the lanes on either flank.
// Overlapping strata within a body are intentional, they form stepped faces.
function belt(world,seed,field){
  let state=(seed^WORLDS[world].seed^0x31779d4b)>>>0;
  function random(){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  }
  const rocks=[];
  for(let i=0;i<16;i++)for(const s of [-1,1])for(const t of [-1,1]){
    const x=s*(925+Math.floor(890*random())),y=t*(540+Math.floor(1140*random()));
    const z=(i-7.5)*966+Math.floor(205*random())-102;
    const pos=offset(field.pos,x,y,z),radius=134+Math.floor(258*random());
    const id='rock:v1/'+world+'/'+seed+'/'+i+'/'+s+'/'+t;
    const boxes=[],rock=builder(pos,id,boxes);
    const role=(i%5===1?'mineral':'basalt');
    function facet(cx,cy,cz,w,h,d){
      rock(role,...[cx,cy,cz,w,h,d].map(v=>Math.round(v*radius)));
    }
    facet(0,0,0,1.05,1.02,1.04);
    facet(.05*s,.04*t,0,.81,1.56,.76);
    facet(0,-.07*t,.07*s,1.54,.69,.65);
    facet(-.08*t,.09*s,0,.71,.64,1.58);
    facet(.24*s,.25*t,.11,.58,.67,.87);
    const bound=Math.ceil(Math.max(...boxes.map(({min,max})=>
      Math.hypot(...pos.map((v,k)=>Math.max(max[k]-v,v-min[k]))))));
    rocks.push(freeze({id,pos,radius:bound,boxes:freeze(boxes)}));
  }
  return freeze(rocks);
}

const geography=new Map(),latest=new Map();
export function networkChart(world){
  if(!Object.hasOwn(names,world))throw RangeError('Unknown orbital network');
  if(!geography.has(world)){
    const relay=stationFor(world),west=terminal(world,-1),east=terminal(world,1);
    const stations=freeze([west,east]);
    const lanes=freeze([route(world,relay,west),route(world,relay,east),route(world,west,east)]);
    const field=freeze({name:names[world][2],pos:offset(relay.pos,0,5000,-19400),half:freeze([2300,2400,8100])});
    const sites=sitesFor(world,field),remnants=ruins(sites);
    geography.set(world,freeze({world,stations,lanes,field,sites,remnants}));
  }
  return geography.get(world);
}

// Fixed chart per planet. Cache at most one immutable seeded layout per world,
// independent of which active flight still holds a reference to its layout.
export function networkFor(world,seed=49619){
  if(!Number.isSafeInteger(seed)||seed<0||seed>4294967295)throw RangeError('Invalid field seed');
  const chart=networkChart(world);
  if(latest.get(world)?.seed!==seed){
    const rocks=belt(world,seed,chart.field);
    const boxes=freeze([...chart.stations.flatMap(s=>s.boxes),...chart.remnants,...rocks.flatMap(r=>r.boxes)]);
    latest.set(world,freeze({...chart,seed,rocks,boxes}));
  }
  return latest.get(world);
}
