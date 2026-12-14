// Reproduce the six premature wins with the archived controls. The revised
// playthroughs are fresh recordings, including the scores between stages.
import historical from '../evidence/fv-004/replay.json';
import { createGame,step } from '../src/sim.js';
import { nextStage } from '../src/living.js';
import { record,play } from './living-replay.js';

const live=g=>g.combat.objects.filter(t=>t.hp&&(t.air||t.role)).map(t=>t.id).sort();
function compare(r) {
  const old=play(r);
  const {seed,mode,options,runs}=r.trace;
  const current=createGame(seed,mode,options);
  for(const [n,input] of runs)for(let i=0;i<n;i++)step(current,input);
  const survivors=live(old);
  if(!survivors.length||current.ruleset!==5||current.status!=='flying'||current.tick!==old.tick||
     current.combat.settleAt!==null||nextStage(current)||
     JSON.stringify(live(current))!==JSON.stringify(survivors)||!survivors.includes(current.living.mark))
    throw Error('Missed regression in '+old.living.scenario);
  return {mode,scenario:old.living.scenario,stage:old.living.stage,tick:old.tick,
    originalTrace:r.traceSha256,original:old.status,current:current.status,survivors,mark:current.living.mark};
}

const regressions=historical.flights.filter(({trace:t})=>[2,3,5].includes(t.options.stage)||
    t.mode==='story'||['ground','guardian'].includes(t.options.scenario)).map(compare);
if(regressions.length!==6)throw Error('Expected six historical counterexamples');

const flights=[];
function capture(mode,options){
  const r=record(mode,options,49619,5);
  const g=play(r,24);
  play(JSON.parse(JSON.stringify(r)),165);
  const c=g.combat;
  if(live(g).length||c.destroyed!==c.total||!c.total||c.queue.length||g.living.phase!=='complete')
    throw Error('Unsettled mission '+mode);
  flights.push({...r,cleared:c.destroyed});
  return nextStage(g);
}

let launch={stage:1,carry:0};
while(launch)launch=capture('arcade',launch);
capture('story',{});
for(const scenario of ['ground','guardian'])capture('instant',{scenario});
if(flights.length!==8)throw Error('Missing clearance route');
console.log(JSON.stringify({format:'free-vector.clearance.v5',runtime:Bun.version,regressions,flights}));
