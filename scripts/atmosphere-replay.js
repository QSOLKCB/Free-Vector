// Record guidance once. Playback consumes only the recorded 120 Hz commands.
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import { createGame, step, createClock, HZ } from '../src/sim.js';
import { REFERENCE } from '../src/lab.js';
import { band } from '../src/atmosphere.js';
import { pilot } from './living-replay.js';

const digest=x=>new Bun.CryptoHasher('sha256').update(JSON.stringify(x)).digest('hex');
function outcome(g,events,bands){
  const {terrain,boxes,sites,...state}=g;
  return {ticks:g.tick,status:g.status,gates:g.progress,bands,
    eventSha256:digest(events),finalSha256:digest([state,terrain.extent,sites.map(s=>s.id),boxes.length])};
}

function command(g){
  if(g.mode==='instant')return pilot(g);
  const input={throttle:1,boost:true};
  if(g.mode==='free'){
    if(g.tick===0)input.dy=Math.PI/2;
    if(g.tick===1950)input.dy=-Math.PI;
  }else if(g.mode==='cloudbreak'&&g.tick%12===0){
    const next=g.route[g.progress];
    const d=new Vector3(...next.pos).sub(new Vector3(...g.pos)).applyQuaternion(new Quaternion(...g.q).invert());
    input.dx=Math.atan2(d.x,-d.z);
    input.dy=Math.atan2(d.y,Math.hypot(d.x,d.z));
  }
  return input;
}

function fly(g,input,events,bands){
  step(g,input);
  const layer=band(g.pos[1]);
  if(layer!==bands.at(-1))bands.push(layer);
  for(const e of g.events)events.push([g.tick,e]);
}

export function record(mode,options,seed=49619){
  const g=createGame(seed,mode,options);
  if(g.ruleset!==5||g.profile!==REFERENCE)throw Error('Expected atmospheric reference tuning');
  const runs=[],events=[],bands=[];
  let key;
  while(g.status==='flying'&&g.tick<(mode==='free'?3600:18000)){
    const input=command(g),next=JSON.stringify(input);
    if(next===key)runs.at(-1)[0]++;
    else runs.push([1,input]);
    key=next;
    fly(g,input,events,bands);
  }
  if(g.status!==(mode==='free'?'flying':'won'))throw Error([mode,g.reason,g.tick,g.progress,g.pos].join(' '));
  const trace={ruleset:5,hz:HZ,mode,seed,profile:REFERENCE,options:{...options,atmosphere:g.atmosphere},runs};
  return {trace,traceSha256:digest(trace),result:outcome(g,events,bands)};
}

export function play(r,fps=60){
  const {trace:t,result}=r;
  if(t.ruleset!==5||t.hz!==HZ||!['free','instant','cloudbreak','cavern'].includes(t.mode)||
     t.seed!==(t.seed>>>0)||digest(t.profile)!==digest(REFERENCE)||!t.options.atmosphere||
     !Number.isInteger(fps)||fps<4||fps>500||!Number.isInteger(result.ticks)||
     result.ticks<1||result.ticks>18000||digest(t)!==r.traceSha256)throw Error('Invalid atmospheric replay');
  const g=createGame(t.seed,t.mode,t.options),clock=createClock(),events=[],bands=[];
  let index=0,left=0,input;
  while(g.tick<result.ticks)clock.advance(1/fps,()=>{
    if(g.tick===result.ticks)return;
    if(g.status!=='flying')throw Error('Input after terminal tick');
    if(!left){
      [left,input]=t.runs[index++]??[];
      if(!Number.isSafeInteger(left)||left<1)throw Error('Invalid duration');
    }
    fly(g,input,events,bands);
    left--;
  });
  if(index!==t.runs.length||left||digest(outcome(g,events,bands))!==digest(result))
    throw Error('Divergent atmospheric replay');
  return g;
}

if(import.meta.main){
  const flights=[];
  for(const handling of ['fv004','classic-v1']){
    for(const mode of ['free','cloudbreak','cavern'])flights.push(record(mode,{atmosphere:{handling}}));
    for(const departure of ['cloud','upper'])flights.push(record('instant',{
      scenario:'custom',friends:0,foes:2,family:'scout',loadout:'full',atmosphere:{handling,departure}}));
  }
  for(const r of flights)for(const fps of [24,165])play(JSON.parse(JSON.stringify(r)),fps);
  console.log(JSON.stringify({format:'free-vector.replay.v5',runtime:Bun.version,flights},null,2));
}
