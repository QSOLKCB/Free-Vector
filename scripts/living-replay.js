// Inputs only. Runtime state is read to steer while recording, never in playback.
import { Quaternion, Vector3 } from '../vendor/three/three.core.min.js';
import { createGame, step, createClock, HZ } from '../src/sim.js';
import { nextStage } from '../src/living.js';
import { REFERENCE } from '../src/lab.js';

const digest=x=>new Bun.CryptoHasher('sha256').update(JSON.stringify(x)).digest('hex');
function snapshot(g){
  const {terrain,boxes,sites,...state}=g;
  return digest([state,terrain.extent,sites.map(s=>s.id),boxes.length]);
}

export function pilot(g){
  const c=g.combat,l=g.living;
  const target=c.objects.find(t=>t.id===l.mark&&t.hp);
  const ship=c.allies.find(t=>t.id===l.cargo&&!t.arrived);
  if(!target&&!ship)return {};
  const offset=new Vector3(...(target??ship).pos).sub(new Vector3(...g.pos));
  if(!target)offset.y+=65;
  const range=offset.length(), speed=target?(range>1800?280:65):Math.min(240,ship.speed+(range-440)/3);
  const cmd={throttle:Math.abs(speed-g.speed)<5?0:Math.sign(speed-g.speed),fire:!!target,select:c.ammo[3]?3:c.ammo[4]?4:1};
  if(g.tick%20===0){
    const d=offset.applyQuaternion(new Quaternion(...g.q).invert());
    cmd.dx=Math.atan2(d.x,-d.z);
    cmd.dy=Math.atan2(d.y,Math.hypot(d.x,d.z));
  }
  return cmd;
}

export function record(mode,options={},seed=49619,ruleset=4){
  const g=createGame(seed,mode,{...options,ruleset});
  if(g.ruleset!==ruleset)throw Error('Mismatched mission rules');
  const runs=[],events=[];
  let key;
  while(g.status==='flying'&&g.tick<18000){
    const cmd=pilot(g), next=JSON.stringify(cmd);
    if(next===key)runs.at(-1)[0]++;
    else runs.push([1,cmd]);
    key=next;
    step(g,cmd);
    for(const e of g.events)events.push([g.tick,e]);
  }
  if(g.status!=='won')throw Error(JSON.stringify([mode,options,g.tick,g.reason,g.living.phase,g.pos]));
  const trace={ruleset,mode,seed,hz:HZ,profile:REFERENCE,options,runs};
  return {trace,traceSha256:digest(trace),ticks:g.tick,eventSha256:digest(events),
    finalSha256:snapshot(g),score:g.living.score,arrivals:g.living.arrivals,
    continuation:nextStage(g),phases:[...new Set(events.filter(([,e])=>e.type==='radio').map(([,e])=>e.code))]};
}

export function play(r,fps=60){
  const t=r.trace;
  if(![4,5].includes(t.ruleset)||t.hz!==HZ||!['story','arcade','instant'].includes(t.mode)||
      !Number.isInteger(t.seed)||t.seed!==(t.seed>>>0)||digest(t.profile)!==digest(REFERENCE)||
      !Number.isInteger(fps)||fps<4||fps>500||!Number.isInteger(r.ticks)||r.ticks<1||r.ticks>18000||
      digest(t)!==r.traceSha256)throw Error('Invalid Living World replay');
  const g=createGame(t.seed,t.mode,{...t.options,ruleset:t.ruleset}),clock=createClock(),events=[];
  if(g.ruleset!==t.ruleset)throw Error('Mismatched mission rules');
  let index=0,remaining=0,cmd;
  while(g.tick<r.ticks)clock.advance(1/fps,()=>{
    if(g.tick===r.ticks)return;
    if(g.status!=='flying')throw Error('Input after terminal tick');
    if(!remaining){
      [remaining,cmd]=t.runs[index++]??[];
      if(!Number.isSafeInteger(remaining)||remaining<1)throw Error('Invalid duration');
    }
    step(g,cmd);remaining--;
    for(const e of g.events)events.push([g.tick,e]);
  });
  if(index!==t.runs.length||remaining||g.status!=='won'||snapshot(g)!==r.finalSha256||
    digest(events)!==r.eventSha256||r.score!==g.living.score||r.arrivals!==g.living.arrivals||
    digest(nextStage(g))!==digest(r.continuation))throw Error('Divergent Living World replay');
  return g;
}

if(import.meta.main){
  const flights=[];
  let options={stage:1,carry:0};
  while(options){
    const r=record('arcade',options);
    flights.push(r);
    options=nextStage(play(r,37));
  }
  flights.push(record('story'));
  for(const scenario of ['dogfight','fleet','ground','guardian','custom','survival','pursuit','convoy'])
    flights.push(record('instant',{scenario}));
  for(const r of flights)play(JSON.parse(JSON.stringify(r)),144);
  console.log(JSON.stringify({format:'free-vector.replay.v4',runtime:Bun.version,
    platform:process.platform+'-'+process.arch,flights}));
}
