import { test,expect } from 'bun:test';
import { createGame,step } from '../src/sim.js';
import { nextStage } from '../src/living.js';
import { pilot } from '../scripts/living-replay.js';
import archive from '../evidence/fv-004/replay.json';

const active=t=>t.hp>0&&(t.air||t.role);
const survivors=g=>g.combat.objects.filter(active);

// Feed both versions the same archived controls through the old win tick.
// The old traces deliberately leave these armed actors alive.
for(const [mode,key,expected,remaining] of [
  ['arcade',2,5,2],['arcade',3,3,1],['arcade',5,5,4],
  ['instant','ground',5,2],['instant','guardian',5,4],['story','story',4,1]
]){
  test(mode+' '+key+' requires every deployed hostile before clearance',()=>{
    const {trace,ticks}=archive.flights.find(({trace:t})=>t.mode===mode&&
      (t.options.stage??t.options.scenario??t.mode)===key);
    const archived=createGame(trace.seed,mode,{...trace.options,ruleset:4});
    const g=createGame(trace.seed,mode,trace.options), c=g.combat;
    expect([archived.ruleset,g.ruleset]).toEqual([4,5]);
    if(g.living.scenario==='ground'){
      const cells=c.objects.filter(t=>t.name==='Flux cell');
      expect(cells).toHaveLength(2);
      expect(cells.every(t=>!t.required&&!t.role)).toBe(true);
      expect(c.objects.find(t=>t.site==='mine').required).toBe(true);
    }
    if(g.living.scenario==='guardian'){
      expect(c.total).toBe(3);
      expect(survivors(g).every(t=>t.required)).toBe(true);
    }
    for(const [n,cmd] of trace.runs)for(let i=0;i<n;i++){
      step(archived,cmd);
      step(g,cmd);
    }
    expect([archived.tick,archived.status,survivors(archived).length]).toEqual([ticks,'won',remaining]);
    expect([g.tick,g.status,c.settleAt]).toEqual([ticks,'flying',null]);
    expect(c.total).toBe(expected);
    expect(survivors(g)).toHaveLength(remaining);
    expect(survivors(g).every(t=>t.required)).toBe(true);
    expect(survivors(g).map(t=>t.id)).toContain(g.living.mark);
    expect(c.destroyed).toBe(expected-remaining);
    expect(nextStage(g)).toBeNull();
    if(g.living.scenario==='guardian'){
      expect(g.living.reinforced).toBe(true);
      expect(new Set(survivors(g).map(t=>t.squad)).size).toBe(2);
    }
    if(mode==='story'){
      expect(g.living.arrivals).toBe(1);
      expect(g.living.mark).toBe('wing:v1:reach-guard');
    }
    // Resume the flight through ordinary controls. No HP or progress edits.
    while(g.status==='flying'&&g.tick<ticks+8000)step(g,pilot(g));
    expect([g.status,c.destroyed,c.total]).toEqual(['won',expected,expected]);
    expect(survivors(g)).toBeEmpty();
    expect(g.events.filter(e=>e.type==='won')).toHaveLength(1);
    const score=g.living.score;
    step(g);
    expect(g.events).toBeEmpty();
    expect(g.living.score).toBe(score);
  },15000);
}

// Isolate the end condition. The convoy starts inside its destination sphere,
// and the timed match starts on its final tick.
test('convoy arrival and timed or team-score victory allow survivors',()=>{
  const launch=o=>createGame(49619,'instant',o);
  const convoy=launch({scenario:'convoy'});
  const cargo=convoy.combat.allies.find(t=>t.kind==='cargo');
  cargo.pos=cargo.destination.slice();
  const timed=launch({scenario:'custom',foes:4,friends:0,victory:'survive',seconds:30});
  timed.tick=timed.living.deadline-1;
  const score=launch({scenario:'custom',foes:5,friends:0,family:'scout',victory:'score'});
  for(const g of [convoy,timed,score]){
    while(g.status==='flying'&&g.tick<5000)step(g,g===score?pilot(g):{});
    expect(g.status).toBe('won');
    expect(survivors(g).length).toBeGreaterThan(0);
  }
  expect(cargo.arrived).toBe(true);
  expect(timed.tick).toBe(3600);
  expect(score.combat.destroyed).toBeGreaterThanOrEqual(3);
});

test('a late live defender invalidates an in-progress countdown even if the tally is stale',()=>{
  const g=createGame(49619,'arcade',{stage:3});
  while(g.status==='flying'&&g.tick<5000&&!g.combat.settleAt)step(g,pilot(g));
  expect(g.combat.settleAt).toBeGreaterThan(g.tick);
  const scout=g.combat.objects.find(t=>t.kind==='scout');
  // Deliberately inconsistent counters must fail closed. The historical
  // reproduction tests above reach all actual victories through player input.
  Object.assign(scout,{hp:1,required:false,deadTick:null,state:'patrol'});
  step(g);
  expect(g.combat.settleAt).toBeNull();
  expect(g.status).toBe('flying');
  expect(nextStage(g)).toBeNull();
});
