// Deterministic pilot and independent fixed-clock playback for v3.
import { Quaternion,Vector3 } from '../vendor/three/three.core.min.js';
import { createClock,createGame,step,HZ } from '../src/sim.js';
import { nextObjective } from '../src/sorties.js';
import { REFERENCE } from '../src/lab.js';

const hash=data=>new Bun.CryptoHasher('sha256').update(JSON.stringify(data)).digest('hex');
export const operations=['lab','hammer','strike','assault'];
function fingerprint(g){
  const {terrain,boxes,sites,waypoint,...flight}=g;
  return hash({...flight,extent:terrain.extent,sites:sites.map(s=>s.id),solids:boxes.length});
}

function point(g,pos){
  const d=new Vector3().fromArray(pos).sub(new Vector3().fromArray(g.pos));
  d.applyQuaternion(new Quaternion().fromArray(g.q).invert());
  return {dx:Math.atan2(d.x,-d.z),dy:Math.atan2(d.y,Math.hypot(d.z,d.x))};
}

export function record(mode,seed=49619,density='peaceful'){
  const g=createGame(seed,mode,{density});
  const runs=[],events=[];
  let last;
  while(g.status==='flying'&&g.tick<18000){
    const next=nextObjective(g);
    const cmd={fire:!!next,throttle:1};
    if(next?.id!==last){
      if(next)Object.assign(cmd,point(g,next.pos));
      last=next?.id;
    }
    if(g.tick===1&&mode!=='assault')cmd.select=4;
    if(g.tick===325&&mode==='hammer')cmd.select=1;
    if(g.tick===320&&mode==='strike')cmd.select=5;
    if(g.tick===265&&mode==='assault')cmd.select=5;
    if(g.tick===570&&mode==='lab')cmd.select=7;
    if(runs.length&&JSON.stringify(runs.at(-1)[1])===JSON.stringify(cmd))runs.at(-1)[0]++;
    else runs.push([1,cmd]);
    step(g,cmd);
    for(const e of g.events)events.push([g.tick,e]);
  }
  if(g.status!=='won')throw Error(JSON.stringify([mode,g.tick,g.reason,g.pos,g.progress,g.combat.objects.map(t=>t.hp),g.combat.ammo]));
  const trace={ruleset:3,mode,seed,density,hz:HZ,extent:g.terrain.extent,profile:REFERENCE,rangeHP:12,runs};
  return {trace,traceSha256:hash(trace),ticks:g.tick,eventSha256:hash(events),finalSha256:fingerprint(g),
    destroyed:g.combat.destroyed,gateCount:g.progress,events:events.length,shield:g.shield};
}

export function play(receipt,fps=60){
  const t=receipt.trace;
  if(t.ruleset!==3||t.hz!==HZ||!operations.includes(t.mode)||hash(t)!==receipt.traceSha256||
    !Number.isInteger(t.seed)||t.seed!==(t.seed>>>0)||!Number.isInteger(fps)||fps<4||fps>500||
    !Number.isInteger(receipt.ticks)||receipt.ticks<=0||receipt.ticks>18000)throw Error('Invalid combat trace');
  const g=createGame(t.seed,t.mode,t),clock=createClock(),events=[];
  let index=0,left=0,cmd;
  while(g.tick<receipt.ticks){
    clock.advance(1/fps,()=>{
      if(g.tick===receipt.ticks)return;
      if(g.status!=='flying')throw Error('Input after settlement');
      if(!left){
        [left,cmd]=t.runs[index++]??[];
        if(!Number.isSafeInteger(left)||left<1)throw Error('Invalid command length');
      }
      step(g,cmd);
      left--;
      for(const e of g.events)events.push([g.tick,e]);
    });
  }
  if(index!==t.runs.length||left||g.status!=='won'||hash(events)!==receipt.eventSha256||
      fingerprint(g)!==receipt.finalSha256||events.length!==receipt.events||g.shield!==receipt.shield||
      g.combat.destroyed!==receipt.destroyed||g.progress!==receipt.gateCount)throw Error('Combat replay mismatch');
  return g;
}
if(import.meta.main){
  const flights=operations.map(mode=>record(mode));
  for(const mode of operations.slice(1))flights.push(record(mode,49619,'frontier'));
  for(const flight of flights)play(flight);
  console.log(JSON.stringify({format:'free-vector.replay.v3',runtime:Bun.version,
    platform:process.platform+'-'+process.arch,flights},null,2));
}
