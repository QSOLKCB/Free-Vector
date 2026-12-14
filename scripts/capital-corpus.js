// SPDX-License-Identifier: Apache-2.0
// Deterministic combat, contact and endurance evidence. Optional --metrics
// records CPU observations separately; no timer value affects a battle tick.
import assert from 'node:assert/strict';
import {cpus} from 'node:os';
import {createBattle,battleTick,battleOrder,contactCandidate,SCENARIOS} from '../src/capital.js';
import {HULLS,shipsContact} from '../src/capital-hulls.js';
import {WORLDS} from '../src/worlds.js';

const worlds=Object.keys(WORLDS),heavy=['shrike','longhaul','resolute'];
const encounter=SCENARIOS.filter(x=>x.enemies.length);
const digest=new Bun.CryptoHasher('sha256');
const history=value=>digest.update(JSON.stringify(value)+'\n');
const totals={scenarios:0,ticks:0,fired:0,losses:0,launches:0,peakShips:0,peakShots:0,peakEffects:0,peakWrecks:0,
  scans:0,visits:0,obstructed:0,contactComparisons:0,broadRejections:0,contactHits:0};
const result={format:'free-vector.capital-corpus.v1',scope:'120 Hz simulation. Seeded combat samples, complete heavy returns and a fixed-duration endurance workload.',
  totals,distribution:{},dockings:[],endurance:{ticks:0,episodes:0,losses:0,launches:0,shots:0,npcKills:0}};
const costs={format:'free-vector.capital-cost.v1',scope:'CPU simulation only. Includes instrumentation. No rendering or physical endurance claim.',
  bun:Bun.version,cpu:cpus()[0]?.model,runs:[]};
const norm=v=>Math.hypot(...v);
const live=s=>s.hp>0&&!s.retired;
const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
function audit(b){
  const all=b.ships.map(s=>s.id);
  assert.equal(all.length,new Set(all).size);
  assert(b.ships.length<=20&&b.log.length<=128&&b.wrecks.length<=6&&b.shots.length<=192&&b.effects.length<=64);
  for(const s of b.ships){
    assert(Math.abs(norm(s.q)-1)<1e-10&&s.pos.every(Number.isFinite)&&s.vel.every(Number.isFinite));
    assert(s.hp>=0&&s.hp<=s.maxHp&&s.shields.every(x=>x>=0&&x<=s.shieldMax));
    if(!s.hangar)continue;
    const h=s.hangar;
    const account=[...h.available,...h.airborne,...h.recovery,...h.destroyed];
    assert.deepEqual(account.sort(),[...h.initial].sort());
    assert.deepEqual(b.ships.filter(t=>live(t)&&t.parent===s.id).map(t=>t.id).sort(),[...h.airborne].sort());
    assert.deepEqual(s.queue.map(x=>x.id).sort(),[...h.recovery].sort());
  }
  assert.equal(new Set([...b.wrecks.map(x=>x.id),...b.salvage]).size,b.wrecks.length+b.salvage.length);
  assert.equal(battleOrder(b),null);
  const stats=b.combatStats;
  totals.peakShips=Math.max(totals.peakShips,all.length);
  totals.peakWrecks=Math.max(totals.peakWrecks,b.wrecks.length);
  totals.peakShots=Math.max(totals.peakShots,stats.peak);
  totals.peakEffects=Math.max(totals.peakEffects,b.effects.length);
  history([b.seed,b.tick,b.status,b.ships.map(s=>[s.id,s.hp,s.pos.map(x=>Math.round(x*1e5)),s.target]),stats,b.salvage]);
}
function compare(a,b){
  const margin=(HULLS[a.hull].radius*norm(a.omega)+HULLS[b.hull].radius*norm(b.omega))/120;
  const direct=shipsContact(a,b,a.previous,b.previous,margin);
  const keep=contactCandidate(a,b,margin);
  if(!keep)totals.broadRejections++;
  if(direct)totals.contactHits++;
  assert(!direct||keep,'Broad phase dropped a compound contact');
  totals.contactComparisons++;
}

for(let i=0;i<1000;i++){
  const seed=Math.imul(0x9e3779b1,i+1)>>>0;
  const {id:scenario,hull}=encounter[i%encounter.length];
  const world=worlds[i%worlds.length];
  const difficulty=['cadet','standard','ace'][i%3];
  const b=createBattle({scenario,seed,world,difficulty,hull});
  result.distribution[scenario]=(result.distribution[scenario]??0)+1;
  const stop=180+(seed%121);
  while(b.tick<stop&&b.status==='flying'){
    const input={fire:!!(seed&4),throttle:(seed%9-4)/4,pitch:((seed>>>8)%17-8)/64,yaw:((seed>>>13)%19-9)/60};
    if(b.tick===1)input.fleet=['wing'];
    if(b.tick===152)input.fleet=[i%5?'target':'subsystem','shield','turret'];
    battleTick(b,input);
    if(b.tick%120===0)audit(b);
  }
  audit(b);
  const active=b.ships.filter(live);
  for(let j=0;j<active.length;j++)for(let k=0;k<j;k++)compare(active[j],active[k]);
  // Additional deliberate intersections and near misses through the same
  // orientation, never altering the live encounter.
  const a=b.player,d=HULLS[hull].radius;
  const t=active.find(s=>s.side==='hostile'&&s.hull!=='fighter')??b.berth;
  const end=t.pos.map((x,k)=>k===0?x+(i%2?0:d*2):x);
  compare({...a,pos:end,previous:[end[0],end[1],end[2]+6]},t);
  totals.scenarios++;
  totals.ticks+=b.tick;
  totals.losses+=b.losses;
  totals.launches+=b.launches;
  for(const tag of ['fired','visits','scans','obstructed'])totals[tag]+=b.combatStats[tag];
}
assert(totals.contactHits&&totals.broadRejections&&totals.fired&&totals.launches&&totals.losses);

for(const world of worlds)for(const hull of heavy){
  const b=createBattle({world,hull,scenario:'recovery',difficulty:'peaceful'});
  battleTick(b,{fleet:['dock']});
  while(b.status==='flying'&&b.tick<3000)battleTick(b);
  assert.equal(b.status,'won');
  const e=b.log.find(x=>x.type==='dock');
  assert.equal(e.dock,'slip/'+world+'East');
  // Independent crossing oracle for the identity-attitude stationary slip.
  const [x,y,z]=e.gate;
  assert(e.previous[2]<z&&e.pos[2]>=z&&e.vel[2]>0&&e.vel[2]<=200);
  const f=(z-e.previous[2])/(e.pos[2]-e.previous[2]);
  const radial=Math.hypot(e.previous[0]+f*(e.pos[0]-e.previous[0])-x,e.previous[1]+f*(e.pos[1]-e.previous[1])-y);
  const radius=Math.max(...HULLS[hull].boxes.flatMap(({min,max})=>[
    Math.hypot(...min.map((v,k)=>Math.max(Math.abs(v),Math.abs(max[k]))))]));
  assert(radial+radius<275&&e.radius===275&&distance(b.player.pos,b.gate)<2);
  result.dockings.push({world,hull,tick:b.tick,clearanceMM:Math.floor(1000*(275-radial-radius))});
}

// Measure a consistent number of real ticks. Start another sortie after
// a terminal result or 6,000 ticks, each with a new seed.
function workload(scenario,ticks,extended=false){
  const start=performance.now(),before=process.memoryUsage().rss;
  const r={scenario,ticks:0,episodes:0,losses:0,launches:0,shots:0,npcKills:0};
  let largest=0;
  while(r.ticks<ticks){
    const b=createBattle({scenario,difficulty:'cadet',seed:49619+r.episodes});
    r.episodes++;
    while(b.status==='flying'&&r.ticks<ticks&&b.tick<6000){
      const input={throttle:-1};
      if(!b.tick)input.fleet=['wing','turret'];
      battleTick(b,input);
      for(const e of b.events)if(e.type==='destroyed'&&e.id!==b.player.id&&e.source!==b.player.id)r.npcKills++;
      r.ticks++;
      largest=Math.max(largest,b.ships.length);
      if(b.tick%360===0)audit(b);
    }
    audit(b);
    r.losses+=b.losses;
    r.launches+=b.launches;
    r.shots+=b.combatStats.fired;
  }
  const elapsedMs=performance.now()-start;
  costs.runs.push({...r,largest,elapsedMs,usPerTick:elapsedMs*1000/r.ticks,rssBefore:before,rssAfter:process.memoryUsage().rss});
  history(r);
  if(extended)result.endurance=r;
}
for(const scenario of ['intercept','corvette','broadside','recovery','escort','duel','battle'])workload(scenario,1200);
workload('battle',72000,true);
assert(result.endurance.npcKills>0&&result.endurance.shots>0&&result.endurance.launches>0);
result.trace=digest.digest('hex');
result.status='PASS';
if(process.argv[2]==='--metrics')await Bun.write(process.argv[3],JSON.stringify(costs,null,2)+'\n');
console.log(JSON.stringify(result,null,2));
