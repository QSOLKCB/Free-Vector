// Offline qualification pilot. Observes the state only while recording.
// Reproduction supplies only the recorded flight commands to the stock clock.
import {Quaternion, Vector3} from '../vendor/three/three.core.min.js';
import {createClock, createGame, step, HZ} from '../src/sim.js';
import {REFERENCE} from '../src/lab.js';
import {MISSIONS} from '../src/under-missions.js';

const hash=value=>new Bun.CryptoHasher('sha256').update(JSON.stringify(value)).digest('hex');
const limit=HZ*900;
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const mainLane=new Set(['run','glasswing','navigation','emergency','industry','reactor']);

function aim(g,p,cmd){
  const d=new Vector3(...p).sub(new Vector3(...g.pos)).applyQuaternion(new Quaternion(...g.q).invert());
  const mouse=x=>Math.round(x/.002)*.002;
  const dx=mouse(Math.atan2(d.x,-d.z)),dy=mouse(Math.atan2(d.y,Math.hypot(d.x,d.z)));
  if(dx)cmd.dx=dx;
  if(dy)cmd.dy=dy;
}

export function command(g){
  const u=g.under,c=g.combat,l=g.living;
  if(mainLane.has(u.scenario)){
    if(['industry','reactor','navigation'].includes(u.scenario))return {throttle:1,fire:true};
    return {throttle:1,boost:true};
  }
  if(l.phase==='guardian'&&u.goal==='arena')return {throttle:1};
  const raider=l.phase==='escort'&&c.objects.find(t=>t.hp&&t.air&&t.required);
  const mark=raider||l.mark;
  const target=mark?.hp&&!mark.ally;
  const goal=mark?.pos;
  const cmd={throttle:!goal||distance(g.pos,goal)>1200?1:-1};
  if(target){
    cmd.fire=true;
    if(c.primary!==3&&c.ammo[3])cmd.select=3;
    if(!c.ammo[3]&&c.primary!==1)cmd.select=1;
  }
  if(goal&&g.tick%20===0)aim(g,goal,cmd);
  return cmd;
}

function monitor(){
  const events=[],alarms=[],portals=[],phases=[],destructions=[];
  let kills=0,insideTicks=0;
  function update(g,input){
    step(g,input);
    const u=g.under;
    if(u.inside)insideTicks++;
    if(u.cross)portals.push([g.tick,u.cross.key,u.cross.entering]);
    if(!!u.alarm!==Boolean(alarms.length%2))alarms.push(g.tick);
    const phase=u.boss?.phase;
    if(phase!==undefined&&phase!==phases.at(-1)?.[1])phases.push([g.tick,phase]);
    for(const e of g.events){
      events.push([g.tick,e]);
      if(e.type==='destroy'&&!e.victim){
        destructions.push([g.tick,e.id,u.inside]);
        if(u.inside)kills++;
      }
    }
  }
  function result(g){
    // Terrain is a pure function of the seed. Include the actual facility
    // graph, remaining collision boxes and mission event ledger in the digest.
    const {terrain,under:u,...state}=g;
    const destroyed=new Set(destructions.map(([,id])=>id));
    if(destroyed.size!==destructions.length||u.assigned.some(id=>!destroyed.has(id))||
       new Set(u.log).size!==u.log.length||!u.log.at(-1)?.endsWith('/complete'))
      throw Error('Unearned or duplicate settlement in '+u.scenario);
    return {status:g.status,ticks:g.tick,score:g.living.score,ledger:g.under.log,
      insideTicks,interiorDestructions:kills,portals,alarms,phases,destructions,
      eventSha256:hash(events),finalSha256:hash([terrain.extent,state,u])};
  }
  return {update,result};
}

export function record(scenario,options={},seed=49619){
  const params={assist:'manual',atmosphere:{handling:'fv004'},...options,scenario};
  const g=createGame(seed,'underworld',params),watch=monitor(),runs=[];
  if(g.ruleset!==6||g.profile!==REFERENCE)throw Error('Expected standard FV-005 profile');
  let key;
  while(g.status==='flying'&&g.tick<limit){
    const cmd=command(g),next=JSON.stringify(cmd);
    if(key===next)runs.at(-1)[0]++;
    else runs.push([1,cmd]);
    key=next;
    watch.update(g,cmd);
  }
  if(g.status!=='won')throw Error(JSON.stringify([scenario,g.reason,g.living.objective,g.tick,g.pos]));
  const trace={ruleset:6,mode:g.mode,hz:HZ,profile:g.profile,seed:g.seed,options:params,runs};
  return {trace,traceSha256:hash(trace),result:watch.result(g)};
}

export function play(record,fps=60){
  const {trace:t,result:r}=record;
  if(t.ruleset!==6||t.mode!=='underworld'||t.hz!==HZ||t.seed!==(t.seed>>>0)||
    hash(t.profile)!==hash(REFERENCE)||!Object.hasOwn(MISSIONS,t.options.scenario)||
    !Number.isInteger(fps)||fps<4||fps>500||!Number.isInteger(r.ticks)||r.ticks<1||
    r.ticks>limit||!Array.isArray(t.runs)||hash(t)!==record.traceSha256)
    throw Error('Invalid Underworld replay');
  const g=createGame(t.seed,t.mode,t.options),clock=createClock(),watch=monitor();
  let index=0,left=0,cmd;
  while(g.tick<r.ticks)clock.advance(1/fps,()=>{
    if(g.tick===r.ticks)return;
    if(g.status!=='flying')throw Error('Input past settlement');
    if(!left){
      [left,cmd]=t.runs[index++]??[];
      if(!Number.isSafeInteger(left)||left<1||!cmd||typeof cmd!=='object')
        throw Error('Invalid command');
    }
    watch.update(g,cmd);
    left--;
  });
  if(index!==t.runs.length||left||g.status!=='won'||hash(watch.result(g))!==hash(r))
    throw Error('Divergent Underworld replay');
  return g;
}

if(import.meta.main){
  const schedules=[24,165],flights=[];
  for(const scenario of Object.keys(MISSIONS)){
    const flight=record(scenario);
    for(const fps of schedules)play(JSON.parse(JSON.stringify(flight)),fps);
    flights.push(flight);
  }
  console.log(JSON.stringify({format:'free-vector.replay.v6',runtime:Bun.version,
    platform:process.platform+'-'+process.arch,schedules,flights}));
}
