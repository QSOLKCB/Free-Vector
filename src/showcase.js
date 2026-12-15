// SPDX-License-Identifier: Apache-2.0
// FV-008. Flight plans only. The live captain, save store and settlement
// callbacks are intentionally absent from the entire interface.
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {createGame,step} from './sim.js';
import {newV3} from './career.js';
import {WORLDS} from './worlds.js';
import {CAPTAIN_HULLS} from './fleet.js';
import {depositsFor} from './deposits.js';
import {createBattle,battleTick} from './capital.js';
import {createPassage,passageTick} from './jump-flight.js';
import {OPERATIONS} from './sovereign-story.js';
import {createSortie,sortieTick} from './sovereign-flight.js';

const scene=(id,title,brief,shot,ticks)=>Object.freeze({id,title,brief,shot,ticks});
export const SCENES=Object.freeze([
  scene('sunrise','First light','Skim the Great Rift on Cinder Reach.',540,1680),
  scene('storm','The storm front','Fly above the Ashlands cloud deck.',1216,1500),
  scene('tunnel','Night shift','Thread the industrial works under fire.',1260,1960),
  scene('mining','Knifepoint','Survey a vein and watch the collector return.',332,960),
  scene('launch','Deck watch','Turn the Shrike to face Dawn Ark as a wingman launches.',1140,1490),
  scene('combat','First contact','Engage a fighter screen aboard the Shrike.',150,1200),
  scene('destruction','The outer line','Track a battleship through the crossfire from the Resolute.',884,1080),
  scene('station','Beacon Nine','Follow the climb from the surface into the orbital ring.',4530,4800),
  scene('jump','Between stars','Approach the Reach gate and emerge at Lyra.',2028,2350),
  scene('frontier','A signal in Veil','Follow a signal beyond the Lyra gate and recover at port.',2960,5100)
]);

// Capture-only plans reuse existing career launch geometry and the official
// campaign archive. Names distinguish multiple exposures of the same flight.
export const EXTRA_SCENES=Object.freeze([
  ...Object.values(WORLDS).map(w=>scene(w.id,w.name,w.hazard,300,1200)),
  scene('shadow','Midnight Watch','Noctis orbital approach.',4405,4800),
  scene('campaign',OPERATIONS[0].title,'Archive flight over the shift office.',690,4800)
]);
const plans=[...SCENES,...EXTRA_SCENES];
export const CAPTURES=Object.freeze([
  ...plans.map(({id,shot})=>Object.freeze({id,tick:shot,name:id})),
  Object.freeze({id:'combat',tick:65,name:'shield'}),
  Object.freeze({id:'destruction',tick:615,name:'capital'}),
  Object.freeze({id:'jump',tick:1450,name:'aperture'})
]);

function miningFlight(seed){
  const player=newV3(seed),station='cinderEast';
  Object.assign(player,{station,berth:{domain:'orbit',id:station},network:{version:1},
    industry:{version:1,spent:{},hold:{},transit:[]},
    hull:'excavator',equipment:['collector'],hp:CAPTAIN_HULLS.excavator.hp});
  const site=depositsFor(player.world,seed).filter(d=>d.domain==='orbit')[2];
  const g=createGame(seed,'career',{player,to:'orbit',density:'peaceful',
    ascension:true,orbitPractice:true,deposit:site.id});
  // A stationary training start, 350 m off the generated face. No pre-scan,
  // stock override or authored cut. All subsequent work uses the real rig.
  g.pos=site.pos.map((x,i)=>x+site.normal[i]*350);
  g.q=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),new Vector3(...site.normal).negate()).toArray();
  g.speed=g.throttle=0;
  return g;
}

function localFlight(id,seed){
  if(id==='sunrise')return createGame(seed,'free',{start:'rift',atmosphere:{}});
  if(id==='storm')return createGame(seed,'free',{start:'ash',atmosphere:{departure:'cloud'}});
  if(id==='tunnel')return createGame(seed,'underworld',{scenario:'industry',assist:'manual',
    atmosphere:{handling:'fv004'}});
  if(id==='mining')return miningFlight(seed);
  const orbital=id==='station'||id==='shadow';
  const world=WORLDS[orbital?(id==='station'?'cinder':'noctis'):id];
  const player=newV3(seed);
  player.world=world.id;
  player.station=world.hub;
  return createGame(seed,'career',{player,to:orbital?'orbit':world.ports[1],density:'peaceful',
    ascension:orbital,orbitPractice:orbital});
}

function flightPlan(id,seed){
  if(id==='campaign'){
    const operation=OPERATIONS[0];
    const sortie=createSortie(newV3(seed),operation,{practice:true,wing:true,assist:true,peaceful:true});
    return {kind:'fleet',state:sortie.battle,sortie,operation,advance:input=>sortieTick(sortie,input)};
  }
  if(id==='jump'||id==='frontier'){
    const player=newV3(seed);
    player.network={version:1};
    player.jump={version:1,system:id==='jump'?'reach':'lyra',discoveries:[],transit:[]};
    const state=createPassage(player,{to:id==='jump'?'lyra':'veil'});
    return {kind:'jump',state,advance:(input={})=>passageTick(state,input)};
  }
  if(id==='launch'||id==='combat'||id==='destruction'){
    const state=createBattle(id==='launch'?
      {seed,scenario:'recovery',difficulty:'peaceful',hull:'shrike'}:
      {seed,scenario:id==='combat'?'corvette':'battle',difficulty:'cadet'});
    return {kind:'fleet',state,advance:input=>battleTick(state,input??fleetOrders(id,state))};
  }
  const state=localFlight(id,seed);
  const orders=id==='mining'?{brake:true,scan:true,mine:true,collect:true}:
    {throttle:1,fire:id==='tunnel',boost:id==='station'||id==='shadow'};
  return {kind:'surface',state,advance:input=>step(state,input??orders)};
}

function fleetOrders(id,{tick,player}){
  if(id==='launch')return {
    throttle:tick<350?.5:0,brake:tick>=350,yaw:tick>=400&&tick<655?-1:0,
    fleet:tick===976?['wing:attack']:[]
  };
  const target=id==='combat'?'raider0':'raider1';
  return {fleet:tick===0?['target:'+target,'assistFleet','wing:attack']:[],
    fire:true,secondary:player.ammo>0&&tick%180===0};
}

// One call advances exactly one 120 Hz tick. Consumers can submit a real
// input in place of that tick's scripted command. Consume state.events
// before the next call, just as for a normal flight.
export function createShowcase(id,seed=49619){
  const scene=plans.find(s=>s.id===id);
  if(!scene)throw RangeError('Unknown showcase scene');
  const {kind,state,sortie,operation,advance}=flightPlan(id,seed);
  state.showcase=id;
  const done=()=>state.tick>=scene.ticks||(sortie??state).status!=='flying';
  return {id,seed,scene,kind,state,sortie,operation,
    get done(){return done();},
    step(input){
      if(!done())advance(input);
      return state;
    }
  };
}
