// Offline Bun witness. Fly by pointing the ship, never edit the live pose.
import {createClock,createGame,HZ,step} from '../src/sim.js';
import {pilot} from '../src/replay.js';
import {Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {REFERENCE} from '../src/lab.js';

const hash=x=>new Bun.CryptoHasher('sha256').update(JSON.stringify(x)).digest('hex');
const modes=['training','rift','circuit','impact','survey'];
export const digest=g=>{
  const {terrain,sites,boxes,waypoint,...flight}=g;
  return hash({...flight,extent:terrain.extent});
};

function point(g,goal){
  const d=new Vector3().fromArray(goal).sub(new Vector3().fromArray(g.pos));
  d.applyQuaternion(new Quaternion().fromArray(g.q).invert());
  return {throttle:1,boost:true,dx:Math.atan2(d.x,-d.z),dy:Math.atan2(d.y,Math.hypot(d.z,d.x))};
}

export function record(mode, seed=49619,extent=64000){
  const g=createGame(seed,mode,{extent});
  const runs=[],crossings=[];
  let last=-1, leg=0;
  while(g.status==='flying'&&g.tick<36000){
    let input;
    if(mode==='training')input=pilot(g);
    else {
      input={throttle:1,boost:true};
      const target=g.route[g.progress].pos;
      if(last!==g.progress){
        last=g.progress;
        leg=g.mode==='survey'&&last===2?1:0;
        input=point(g,leg?[g.pos[0],2400,g.pos[2]]:target);
      } else if(leg===1&&g.pos[1]>=2400){
        leg=2;
        input=point(g,[target[0],2400,target[2]]);
      } else if(leg===2&&Math.hypot(target[0]-g.pos[0],target[2]-g.pos[2])<6){
        leg=0;
        input=point(g,target);
      }
    }
    if(runs.length&&JSON.stringify(runs.at(-1)[1])===JSON.stringify(input))runs.at(-1)[0]++;
    else runs.push([1,input]);
    step(g,input);
    for(const e of g.events)if(e.type==='checkpoint'||e.type==='destroy')crossings.push(g.tick);
  }
  if(g.status!=='won')throw Error(mode+' '+g.progress+' '+g.reason+' '+g.pos);
  const trace={ruleset:2,hz:HZ,seed,extent,profile:REFERENCE,mode,runs};
  return {trace,traceSha256:hash(trace),ticks:g.tick,crossings,finalSha256:digest(g),status:g.status};
}

export function play(receipt,fps=60){
  const {trace:t}=receipt;
  if(t.ruleset!==2||t.hz!==HZ||!modes.includes(t.mode)||hash(t)!==receipt.traceSha256||
    !Number.isInteger(t.seed)||t.seed!==(t.seed>>>0)||!Number.isInteger(fps)||fps<4||fps>500||
    !Number.isInteger(receipt.ticks)||receipt.ticks<=0||receipt.ticks>36000)throw Error('Invalid trace');
  const g=createGame(t.seed,t.mode,t),clock=createClock();
  let n=0,left=0,cmd;
  const crossings=[];
  while(g.tick<receipt.ticks){
    clock.advance(1/fps,()=>{
      if(g.tick===receipt.ticks)return;
      if(g.status!=='flying')throw Error('Input after settlement');
      if(!left){
        [left,cmd]=t.runs[n++]??[];
        if(!Number.isSafeInteger(left)||left<1)throw Error('Invalid command length');
      }
      step(g,cmd);
      left--;
      for(const e of g.events)if(e.type==='checkpoint'||e.type==='destroy')crossings.push(g.tick);
    });
  }
  if(n!==t.runs.length||left||g.status!=='won'||receipt.status!==g.status||
    hash(crossings)!==hash(receipt.crossings)||digest(g)!==receipt.finalSha256)throw Error('Replay mismatch');
  return g;
}
if(import.meta.main){
  const flights=modes.map(mode=>record(mode));
  for(const flight of flights)play(flight);
  console.log(JSON.stringify({format:'free-vector.replay.v2',runtime:Bun.version,
    platform:process.platform+'-'+process.arch,flights},null,2));
}
