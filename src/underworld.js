// Ruleset 6 extends the live flight envelope. No portal code writes a pose,
// resets a timer or owns a second simulation.
import { stationFor } from './orbit.js';
import { STATIONS } from './worlds.js';
import { launch } from './living.js';
import { distance, freeSky } from './director.js';
import { freight } from './freight.js';
import { installDepths, nearestNode, inside, crossing } from './depths.js';
import { advanceMachines, installMachinery } from './machines.js';
import { assistFlight, updateGuide } from './bore-assist.js';
import { MISSIONS, beginMission, missionTick } from './under-missions.js';
import { undergroundTick } from './under-combat.js';

function locate(g,previous){
  const u=g.under;
  let closest=Infinity,f;
  for(const site of Object.values(u.facilities)){
    const d=distance(site.centre,g.pos);
    if(d<closest){f=site;closest=d;}
  }
  u.near=f.id;
  if(u.scenario==='free')u.region=f.id;
  u.node=nearestNode(f,g.pos);
  u.inside=inside(f,g.pos);
  u.cross=previous&&f.id===u.region?crossing(f,previous,g.pos):null;
  if(u.cross){
    u.visits++;
    g.events.push({type:'portal',id:f.id+'/'+u.cross.key,entering:u.cross.entering,pos:g.pos.slice()});
  }
  const key=f.id+'/'+u.node;
  if(u.inside&&!u.visited.includes(key)&&distance(g.pos,f.nodes[u.node])<240){
    u.visited.push(key);
    if(u.node==='secret')g.events.push({type:'discover',name:f.rooms[u.node].name,pos:g.pos.slice()});
  }
}

export function startDepths(g,extent,options){
  const {scenario='run',assist='manual',density='frontier',carry=0}=options;
  const free=scenario==='free';
  if(!free&&!Object.hasOwn(MISSIONS,scenario))throw RangeError('Unknown underground flight');
  if(!['manual','classic','guided'].includes(assist))throw RangeError('Unknown tunnel assistance');
  if(!Number.isSafeInteger(carry)||carry<0||carry>9999999)throw RangeError('Invalid carry');
  const def=MISSIONS[scenario],region=free?(options.start??'rift'):def.region;
  const approach=!free||options.approach!==false;
  if(extent!==64000||approach&&g.atmosphere.departure!=='surface')
    throw RangeError('Underground routes require the full world and a surface approach');
  launch(g,extent,{start:region,scenario,density:free?density:'frontier'},true);
  const c=g.combat,l=g.living;
  g.ruleset=6;
  if(!free){c.objects=[];c.pickups=[];}
  c.mission='depths:v1/'+scenario;
  l.title=def?.name??'Free flight';
  l.scenario=scenario;
  l.score=def?.group==='arcade'?carry:0;
  const facilities=installDepths(g);
  const u=g.under={scenario,assist,region,near:region,facilities,approach,
    node:null,inside:false,cross:null,visits:0,visited:[],hazards:[],alarm:false,
    log:[],warning:'',goal:null,guide:null};
  if(approach)g.pos=facilities[region].nodes.approach.slice();
  if(g.mode==='career')g.pos=(options.networkOrigin??(options.player.berth?stationFor(g.worldId):STATIONS[options.player.station])).pos.slice();
  g.visited=[g.terrain.region(g.pos[0],g.pos[2])];
  installMachinery(g);
  locate(g);
  beginMission(g);
  locate(g);
  updateGuide(g);
  if(free&&g.mode!=='career'&&density!=='peaceful')freeSky(g,{x:0,y:0,z:-1});
}

export function beforeFlight(g,input){
  advanceMachines(g);
  return assistFlight(g,input);
}
export function afterMove(g,previous,nose){
  locate(g,previous);
  const u=g.under,l=g.living;
  if(l.radio?.until<=g.tick)l.radio=null;
  if(u.scenario==='free'){
    if(!u.inside&&g.combat.density!=='peaceful')freeSky(g,nose);
    else g.combat.freighters=freight(g);
  }
}
export function settleDepths(g,previous,finish){
  undergroundTick(g);
  if(g.combat.hull<=0)return finish(g,'lost','Hull breached');
  missionTick(g,previous,finish);
  updateGuide(g);
}
