// SPDX-License-Identifier: Apache-2.0
// FV-009. Inputs to the ordinary flight rules. No wall clock, renderer,
// controller, save slot or active captain enters these isolated runs.
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {createGame,step} from './sim.js';
import {createBattle,battleTick} from './capital.js';
import {newV3} from './career.js';
import {command,execute} from './pilot-log.js';
import {SLOT} from './galactic-log.js';
import {createShowcase} from './showcase.js';

const referenceSeed=49619;
const boost={throttle:1,boost:true};
const rig={brake:true,scan:true,mine:true,collect:true};

// Each run covers [previous end, until), indexed by the state BEFORE stepping.
// Absence of a control means neutral. Single-tick orders have their own run.
function plan(id,title,brief,kind,runs){
  const trace=Object.freeze(runs.map(([until,input])=>{
    if(input.fleet)Object.freeze(input.fleet);
    return Object.freeze({until,input:Object.freeze(input)});
  }));
  return Object.freeze({id,title,brief,kind,version:1,seed:referenceSeed,ticks:trace.at(-1).until,trace});
}
const salvo=Array.from({length:6},(_,i)=>[
  [180*i+1,{fleet:i?[]:['target:raider1','assistFleet','wing:attack'],fire:true,secondary:true}],
  [180*(i+1),{fleet:[],fire:true,secondary:false}]
]).flat();

export const WORKLOADS=Object.freeze([
  plan('atmosphere','Atmospheric free flight','Great Rift · Frontier traffic, hands off.','surface',[
    [2400,{}]
  ]),
  plan('terrain','Low terrain pass','Great Rift · Full throttle under the sunrise.','surface',[
    [1680,{throttle:1}]
  ]),
  plan('speed','High-speed atmosphere','Ashlands · Afterburner in the storm deck.','surface',[
    [1500,boost]
  ]),
  plan('tunnel','Industrial passage','Underworld · Manual flight through the works.','surface',[
    [1960,{throttle:1,fire:true,boost:false}]
  ]),
  plan('fighter','Fighter intercept','Kestrel · Engage the screen, disable the drive and recover debris.','fleet',[
    [1,{fire:true}],[2,{fire:true,fleet:['wing','assistFleet']}],
    [219,{fire:true}],[220,{fire:true,fleet:['subsystem']}],
    [740,{fire:true}],[741,{fleet:['salvage']}],[1250,{}]
  ]),
  plan('fleet','Fleet engagement','Resolute · Standard battle with opposing carrier groups.','fleet',[
    [1,{fire:true,fleet:['wing:attack']}],[1440,{fire:true}]
  ]),
  plan('destruction','Battleship destruction','Resolute · Focus fire on the Dreadstar.','fleet',salvo),
  plan('carrier','Launch and recovery','Dawn Ark · Recall a wingman and fly a manual deck circuit.','fleet',[
    [1,{fleet:['wing']}],[525,{}],[526,{fleet:['wing:return']}],
    [1100,{}],[1160,{dx:Math.PI/60}],[2300,{}]
  ]),
  plan('station','Orbital trade lane','Beacon Nine · Fly with live traffic and sell at Meridian Exchange.','surface',[
    [5600,boost]
  ]),
  plan('surface-mining','Planetary mining','Cinder Reach · Cut a surface seam and collect by hand.','surface',[
    [1200,rig]
  ]),
  plan('mining','Asteroid mining','Knifepoint · Mine an orbital seam with a collector drone.','surface',[
    [960,rig]
  ]),
  plan('jump','Jump gate transit','Reach to Lyra · Guided approach, transit and arrival.','jump',[
    [2350,{}]
  ]),
  plan('campaign','Corporate Sovereignty','Archive · Follow the courier operation through extraction.','fleet',[
    [4800,{}]
  ]),
  plan('transitions','Station turnaround','Cinder Reach · Buy, launch, dock and sell at Meridian.','surface',[
    [1700,boost]
  ])
]);

// A disjoint in-memory v3 stream. Use the same receipt generator and exact
// command ordering as Independent Pilot. Only this fixture can be exported.
function ledger(seed,stream){
  const id='00000000000000000000009'+stream+seed.toString(16).padStart(8,'0');
  const log={format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)};
  function apply(order){
    const {player,receipt}=execute(log,command(order));
    log.entries.push(receipt);
    log.player=player;
  }
  apply({type:'charter'});
  return {log,apply};
}

function tradeFlight(seed,orbital){
  const {log,apply}=ledger(seed,orbital?'a':'b');
  const cargo={good:'machinery',qty:1};
  apply({type:'buy',...cargo});
  if(orbital){
    // Recorded Beacon Nine approach from this exact opening. The focused
    // test flies all 4,695 prior ticks and compares the full action. Replay
    // the receipt here so the timed segment starts with the orbital lane.
    apply({type:'flight',to:'pad',ticks:4695,hp:100,ammo:log.player.ammo.slice(),
      kills:0,proof:null,lost:false,outpost:'orbital:v1/cinder',
      events:[{kind:'survey',id:'v1/2/survey/space|cinder|survey'}]});
  }
  const player=log.player,to=orbital?'cinderWest':'outpost';
  const state=createGame(seed,'career',{player,to,density:orbital?'frontier':'peaceful',ascension:true});
  function settle(){
    if(state.status!=='won'||!state.career.action||state.career.action.to!==to)
      throw Error('Missing physical trade arrival');
    apply(state.career.action);
    apply({type:'sell',...cargo});
    const {station,credits,rev}=log.player;
    return Object.freeze({station,credits,rev,day:log.player.day,departureCredits:player.credits,
      purchase:log.entries[1].delta,arrival:log.entries.at(-2).delta,sale:log.entries.at(-1).delta,
      receipt:log.entries.at(-1).id});
  }
  return {state,settle,journal:()=>JSON.stringify(log)};
}

function surfaceRig(seed){
  const {log,apply}=ledger(seed,'c');
  apply({type:'industry'});
  apply({type:'equip',id:'cutter'});
  const state=createGame(seed,'career',{player:log.player,to:'cinderEast',ascension:true,density:'peaceful'});
  // A training pose 490 m off the first generated face. No initial scan,
  // progress, fragment or claimed lot. All recovery uses the fitted cutter.
  const site=state.prospect.sites[0];
  state.waypoint={pos:site.pos.slice(),deposit:site.id,name:site.name};
  state.pos=site.pos.map((v,i)=>v+490*site.normal[i]);
  const aim=new Vector3(...site.normal).negate();
  state.q=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),aim).toArray();
  state.speed=0;
  return {state};
}

function launch(id,seed){
  switch(id){
    case 'atmosphere':return {state:createGame(seed,'living',{start:'rift',density:'frontier',atmosphere:{}})};
    case 'terrain':return createShowcase('sunrise',seed);
    case 'speed':return createShowcase('storm',seed);
    case 'fighter':return {state:createBattle({seed,scenario:'assault',difficulty:'cadet'})};
    case 'fleet':return {state:createBattle({seed,scenario:'battle',difficulty:'standard'})};
    case 'carrier':return {state:createBattle({seed,scenario:'recovery',difficulty:'peaceful'})};
    case 'station':return tradeFlight(seed,true);
    case 'transitions':return tradeFlight(seed,false);
    case 'surface-mining':return surfaceRig(seed);
    default:return createShowcase(id,seed);
  }
}

// A small diagnostic checksum, not an authenticity mechanism. FNV-1a over
// ASCII JSON once per literal input, then over pairs of 32-bit little-endian
// words (zero-based tick, input checksum). No per-tick serialisation.
const offset=2166136261;
const mix=(h,v)=>Math.imul(h^v,16777619);
function fingerprint(input){
  const text=JSON.stringify(input);
  let h=offset;
  for(let i=0;i<text.length;i++)h=mix(h,text.charCodeAt(i));
  return h;
}
function word(h,v){
  for(let i=0;i<32;i+=8)h=mix(h,(v>>>i)&255);
  return h;
}

export function createWorkload(id,seed=referenceSeed){
  const scene=WORKLOADS.find(w=>w.id===id);
  if(!scene||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw RangeError('Invalid workload or seed');
  const {kind,ticks,trace}=scene;
  const {state,sortie,operation,step:script,settle,journal}=launch(id,seed);
  const advance=script??(kind==='surface'?input=>step(state,input):input=>battleTick(state,input));
  const ruleset=state.ruleset??(operation?'FV-007':kind==='jump'?'FV-006E':'FV-006D-HF1');
  const complete=()=>state.tick>=ticks||(sortie??state).status!=='flying';
  const keys=trace.map(run=>fingerprint(run.input));
  const events=Object.create(null);
  let cursor=0,hash=offset,settlement=null;
  return {
    id,seed,kind,state,scene,sortie,operation,
    get done(){return complete();},
    inputAt(tick){
      if(!Number.isInteger(tick)||tick<0||tick>=ticks)throw RangeError('Tick outside workload');
      return trace.find(run=>tick<run.until).input;
    },
    step(){
      if(complete())return state;
      const t=state.tick;
      if(t>=trace[cursor].until)cursor++;
      advance(trace[cursor].input);
      if(state.tick!==t+1)throw Error('Workload must advance exactly one tick');
      hash=word(word(hash,t),keys[cursor]);
      for(const {type} of state.events)events[type]=(events[type]??0)+1;
      if(settle&&state.status==='won')settlement=settle();
      return state;
    },
    journal:journal??(()=>null),
    report(){
      return {...scene,seed,simulationSeed:state.seed??seed,ruleset,tick:state.tick,done:complete(),
        status:(sortie??state).status,hash:(hash>>>0).toString(16).padStart(8,'0'),
        events:{...events},settlement};
    }
  };
}
