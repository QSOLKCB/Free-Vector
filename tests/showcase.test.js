// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {createShowcase,SCENES,EXTRA_SCENES,CAPTURES} from '../src/showcase.js';
import {WORLDS} from '../src/worlds.js';
import {checkComplement} from '../src/carrier.js';
import {sortieProof} from '../src/sovereign-flight.js';

function run(id,check=()=>{}){
  const h=createShowcase(id),s=h.state,events=[];
  const captain=JSON.stringify(s.captain);
  const shots=CAPTURES.filter(c=>c.id===id).map(c=>c.tick);
  while(!h.done){
    const tick=s.tick;
    h.step();
    if(s.tick!==tick+1)throw Error('Expected one 120 Hz tick');
    for(const e of s.events)events.push({...e,tick:s.tick});
    if(shots.includes(s.tick))expect(s.status).toBe('flying');
    if(s.tick===h.scene.shot)check(s,h);
  }
  expect(s.tick).toBeGreaterThanOrEqual(Math.max(...shots));
  expect(s.status).not.toBe('lost');
  expect(JSON.stringify(s.captain)).toBe(captain);
  const end=s.tick;
  expect(h.step().tick).toBe(end);
  return {h,s,events};
}

test('Ten public plans, all capture names unique, no implicit fallback or arbitrary scene',()=>{
  expect(SCENES.length).toBe(10);
  const plans=[...SCENES,...EXTRA_SCENES];
  expect(new Set(plans.map(s=>s.id)).size).toBe(plans.length);
  expect(new Set(CAPTURES.map(c=>c.name)).size).toBe(CAPTURES.length);
  for(const shot of CAPTURES){
    expect(plans.some(p=>p.id===shot.id&&shot.tick>0&&shot.tick<=p.ticks)).toBe(true);
  }
  expect(()=>createShowcase('__proto__')).toThrow();
  expect(()=>createShowcase('career')).toThrow();
});

test('Atmospheric plans travel through free flight and a real industry portal',()=>{
  for(const [id,height] of [['sunrise',215],['storm',2900]]){
    const {s}=run(id);
    expect(s.mode).toBe('free');
    expect(s.pos[1]).toBe(height);
    expect(s.speed).toBeGreaterThan(300);
  }
  const {events}=run('tunnel',s=>expect(s.under.inside).toBe(true));
  expect(events.find(e=>e.type==='portal').tick).toBe(687);
});

test('Knifepoint consumes a finite seam and recovers the same batches without a career write',()=>{
  const {s,events}=run('mining',s=>{
    expect(s.prospect.drone).toBeTruthy();
    expect(s.prospect.fragment.qty).toBe(3);
    expect(s.prospect.collected).toBe(0);
  });
  const lots=events.filter(e=>e.type==='oreCut');
  expect(lots.map(e=>e.tick)).toEqual([304,536,768]);
  expect(events.filter(e=>e.type==='oreCollect').map(e=>e.id)).toEqual(lots.map(e=>e.id));
  expect(s.prospect.collected).toBe(s.prospect.target.initial);
  expect(s.prospect.target.remaining).toBe(0);
  expect(s.captain.industry.spent).toEqual({});
  expect(s.career.action).toBeNull();
});

test('The simulated deck issues one fighter and preserves complement identity',()=>{
  const {s,events}=run('launch');
  const launches=events.filter(e=>e.type==='launch');
  expect(launches.map(e=>[e.tick,e.source,e.wingman])).toEqual([[977,'watch/ark',true]]);
  expect(s.ships.filter(a=>a.id===launches[0].id)).toHaveLength(1);
  expect(checkComplement(s.carrier.hangar)).toBe(true);
  expect(s.career).toBeNull();
});

test('Actual shield, fighter kill and Dreadstar break-up precede their exposures',()=>{
  for(const [id,enemy,hull,tick] of [['combat','raider0','fighter',126],['destruction','raider1','dreadstar',858]]){
    const {events,s}=run(id,s=>expect(s.wrecks.some(w=>w.source===enemy&&w.hull===hull)).toBe(true));
    if(id==='combat')expect(events.find(e=>e.type==='hit'&&e.absorb>0&&e.id===enemy).tick).toBe(55);
    expect(events.filter(e=>e.type==='destroyed'&&e.id===enemy&&e.source==='pilot').map(e=>e.tick)).toEqual([tick]);
    expect(s.career).toBeNull();
  }
});

test('Guidance flies the gate, arrival and local survey without publishing rewards',()=>{
  for(const [id,from,to] of [['jump','reach','lyra'],['frontier','lyra','veil']]){
    const {events,s}=run(id,s=>expect(s.phase).toBe(id==='jump'?'transit':'arrival'));
    expect([s.from,s.system]).toEqual([from,to]);
    expect(events.map(e=>[e.tick,e.type])).toEqual([[1938,'jump'],[2118,'arrive'],
      ...(id==='jump'?[]:[[3113,'discover'],[4958,'dock']])]);
    expect(s.known).toEqual([]);
    expect(createShowcase(id).state.discoveries).toEqual([]);
  }
});

test('Both station approaches complete an orbital practice docking',()=>{
  for(const [id,name] of [['station','Beacon Nine'],['shadow','Midnight Watch']]){
    const {s}=run(id,s=>expect(s.orbit.domain).toBe('orbit'));
    expect(s.orbit.practice).toBe(true);
    expect(s.status).toBe('won');
    expect(s.reason).toContain(name);
  }
});

test('Seven distinct world palettes and the real first archive sortie remain isolated',()=>{
  for(const world of Object.values(WORLDS)){
    const {s}=run(world.id);
    expect([s.worldId,s.career.planet]).toEqual([world.id,world.sky]);
  }
  const {h}=run('campaign',(s,h)=>expect(h.sortie.hold).toBeGreaterThan(0));
  expect(h.sortie.practice).toBe(true);
  expect(h.sortie.status).toBe('won');
  expect(h.sortie.events.at(-1).kind).toBe('extract');
  expect(sortieProof(h.sortie)).toBeNull();
});

test('A restart reconstructs the same tick inputs and accepts an explicit override',()=>{
  const a=createShowcase('combat',1234),b=createShowcase('combat',1234);
  expect(a.state.player).not.toBe(b.state.player);
  for(let n=0;n<190;n++){
    const x=a.step(),y=b.step();
    expect([x.tick,x.player.pos,x.player.q,x.events]).toEqual([y.tick,y.player.pos,y.player.q,y.events]);
  }
  const other=createShowcase('combat',1234);
  expect(other.step({}).events.some(e=>e.type==='command')).toBe(false);
  expect(a.state.tick).toBe(190);
});
