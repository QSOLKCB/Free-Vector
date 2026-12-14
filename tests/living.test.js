import { test,expect } from 'bun:test';
import { createGame,step } from '../src/sim.js';
import { nextStage,SCENARIOS } from '../src/living.js';
import { pilot,record,play } from '../scripts/living-replay.js';
import archive from '../evidence/fv-004/replay.json';

const seed=49619;
function fly(g,count,command=pilot){
  for(let i=0;i<count&&g.status==='flying';i++)step(g,command(g));
  return g;
}

test('five consecutive cleared stages carry exactly their own score, across two frame schedules',()=>{
  let next={stage:1,carry:0};
  for(let i=0;i<5;i++){
    const r=archive.flights[i];
    expect(r.trace.options).toEqual(next);
    const g=play(r,24);
    expect(g.living.score).toBeGreaterThan(next.carry);
    expect(play(r,165).living).toEqual(g.living);
    expect(g.living.phase).toBe('complete');
    next=nextStage(g);
    const settled=structuredClone(g.living);
    for(let j=0;j<200;j++)step(g,{secondary:true});
    expect(g.living).toEqual(settled);
    expect(g.events).toHaveLength(0);
    expect(g.combat.destroyed).toBe(g.combat.total);
    const retry=createGame(seed,'arcade',r.trace.options);
    expect(retry.living.score).toBe(r.trace.options.carry);
    expect(retry.living.destroyed).toBe(0);
    expect(nextStage(retry)).toBeNull();
  }
  expect(next).toBeNull();
},30000);

test('cleared practice and failed or abandoned Arcade flights cannot advance the run',()=>{
  for(const mode of ['story','training','lab','instant','arcade']){
    const g=createGame(seed,mode);
    fly(g,60,()=>({}));
    expect(nextStage(g)).toBeNull();
    if(mode==='arcade'){
      fly(g,3600,()=>({pitch:-1,boost:true}));
      expect(g.status).toBe('lost');
      expect(nextStage(g)).toBeNull();
    }
  }
  for(const r of archive.flights.slice(6)){
    const g=play(r,73);
    expect(nextStage(g)).toBeNull();
    expect(g.living.score).toBe(0);
  }
  expect(archive.flights.slice(6).map(r=>r.trace.options.scenario).sort()).toEqual(Object.keys(SCENARIOS).sort());
},30000);

test('a real escort and a surviving delivery precede Reach and the final revelation',()=>{
  // This test compares the full FV-004 Story state with its archived trace.
  const g=createGame(seed,'story',{ruleset:4}),phases=new Set(),events=[];
  while(g.status==='flying'&&g.tick<7000){
    phases.add(g.living.phase);
    if(!g.living.arrivals)expect(g.combat.objects.some(t=>t.site==='reach')).toBe(false);
    step(g,pilot(g));
    for(const e of g.events)events.push(e);
  }
  expect([...phases]).toEqual(['mail','rescue','escort','signal','assault']);
  expect(g.living.cover).toBeGreaterThanOrEqual(480);
  expect(g.living.arrivals).toBe(1);
  expect(events.filter(e=>e.type==='arrival')).toHaveLength(1);
  expect(events.filter(e=>e.type==='won')).toHaveLength(1);
  expect(g.combat.objects.find(t=>t.site==='reach').hp).toBe(0);
  expect(g.living.debrief).toContain('transponder');
  expect(play(archive.flights[5],25).living).toEqual(g.living);
  expect(nextStage(g)).toBeNull();
},20000);

test('ignoring distress costs both ships, and a restart creates an untouched cargo manifest',()=>{
  for(const mode of ['instant','story']){
    const fresh=()=>createGame(seed,mode,{scenario:'convoy'});
    const g=fly(fresh(),5400,()=>({throttle:-1}));
    expect(g.status).toBe('lost');
    expect(g.reason).toContain('lost with all cargo');
    expect(g.living.arrivals).toBe(0);
    expect(g.combat.allies.find(t=>t.kind==='cargo').hp).toBe(0);
    const restarted=fresh();
    expect(restarted.living.arrivals).toBe(0);
    expect(restarted.combat.incoming).toBeEmpty();
    expect(restarted.combat.allies.some(t=>!t.hp)).toBe(false);
  }
},20000);

test('custom bounds, inventory, team wins and timeout do not leak between flights',()=>{
  const launch=opts=>createGame(seed,'instant',{scenario:'custom',...opts});
  for(const opts of [{family:'cargo'},{friends:6},{foes:0},{foes:NaN},{seconds:1},
    {start:'orbit'},{victory:'free'},{loadout:'infinite'},{ammo:-1},{density:'peaceful'}])
    expect(()=>launch(opts)).toThrow();
  const limited=launch({family:'scout',friends:5,foes:8,start:'ash',density:'warzone',loadout:'pulse'});
  expect(limited.combat.allies).toHaveLength(5);
  expect(limited.combat.objects).toHaveLength(8);
  expect(limited.combat.ammo.every(v=>v===0)).toBe(true);
  expect(limited.combat.secondary).toBe(1);
  const small=fly(launch({victory:'score',family:'scout',friends:0,foes:1}),2000);
  expect(small.status).toBe('won');
  expect(small.combat.destroyed).toBe(1);
  const timeout=fly(launch({seconds:30,family:'scout',foes:1,friends:0}),3700,()=>({throttle:-1}));
  expect(timeout.reason).toBe('Time expired');
  const wave=fly(launch({victory:'survive',seconds:30,family:'scout',friends:1,foes:1}),3800);
  expect(wave.tick).toBe(3600);
  expect(wave.status).toBe('won');
  expect(wave.combat.total).toBeGreaterThan(1);
  expect(wave.combat.objects.length).toBe(1);
},20000);

test('v4 replay rejects altered inputs and divergent events and isolates previous rulesets',()=>{
  const r=record('instant');
  expect(()=>play({...r,eventSha256:''})).toThrow();
  r.trace.runs[0][1].fire=false;
  expect(()=>play(r)).toThrow();
  expect(createGame(seed,'legacy').ruleset??1).toBe(1);
  expect(createGame(seed,'free').ruleset).toBe(2);
  expect(createGame(seed,'free',{density:'frontier'}).ruleset).toBe(3);
  for(const quality of ['retro','classic','high','ultra']){
    const g=fly(createGame(seed,'instant',{quality}),2400);
    expect(g.living).toEqual(play(archive.flights[6]).living);
  }
},20000);

test('departure never restarts a flight or clears a surviving ground site’s damage',()=>{
  const g=createGame(seed,'living');
  const retired=g.combat.objects.filter(t=>t.air).map(t=>t.id);
  const site=g.combat.objects.find(t=>t.site);
  site.hp=1;
  const base=g.pos;
  g.pos=[18000,2500,8000];
  fly(g,120,()=>({}));
  g.pos=base;
  fly(g,2200,()=>({}));
  expect(g.living.wave).toBeGreaterThan(1);
  expect(g.combat.objects.some(t=>retired.includes(t.id))).toBe(false);
  expect(g.combat.objects.find(t=>t.id===site.id).hp).toBe(1);
  expect(g.combat.objects.some(t=>t.air&&t.hp)).toBe(true);
},20000);

test('low hull cannot permanently suppress encounters in an empty sector',()=>{
  const g=createGame(seed,'living');
  g.combat.hull=47;
  for(let i=0;i<2;i++){
    g.combat.objects=g.combat.objects.filter(t=>!t.air);
    g.living.next=g.tick+1;
    step(g);
    expect(g.combat.objects.filter(t=>t.air).length).toBe(i);
    expect(g.combat.pickups.filter(t=>t.relief)).toHaveLength(1);
  }
  expect(g.living.dispatch).toBe('probe');
});

test('Petrel waits for a distant pilot and parked time cannot earn escort cover',()=>{
  const g=createGame(seed,'story');
  while(g.tick<2400&&g.living.phase!=='escort')step(g,pilot(g));
  expect(g.living.phase).toBe('escort');
  const ship=g.combat.allies.find(t=>t.kind==='cargo');
  const cover=g.living.cover;
  g.pos=[0,1100,1800];
  fly(g,600,()=>({}));
  expect(ship.order).toBe('hold');
  expect(g.living.cover).toBe(cover);
  expect(ship.arrived).toBe(false);
  g.pos=[0,640,ship.pos[2]+350];
  fly(g,60,()=>({}));
  expect(ship.order).toBe('transit');
  expect(g.living.cover).toBeGreaterThan(cover);
});

function clearedWave(scenario='custom'){
  const g=createGame(seed,'instant',{scenario,victory:'survive',seconds:180,friends:0,foes:8,family:'guardian'});
  for(const t of g.combat.objects){
    t.hp=0;
    t.deadTick=0;
    g.encounters[t.id]=0;
  }
  g.combat.destroyed=g.combat.total;
  g.living.waveAt=1;
  return g;
}

test('eight Guardians can reinforce at the ceiling in every world corner',()=>{
  for(const x of [-63870,63870])for(const z of [-63870,63870]){
    const launch=()=>{
      const g=clearedWave();
      g.pos=[x,3700,z];
      if(z>0)g.q=[0,1,0,0];
      step(g);
      expect(g.status).toBe('flying');
      expect(g.combat.destroyed).toBe(8);
      expect(g.combat.total).toBe(16);
      expect(g.living.serial).toBe(3);
      expect(Object.keys(g.encounters)).toBeEmpty();
      const wing=g.combat.objects;
      expect(wing).toHaveLength(8);
      expect(new Set(wing.map(t=>t.id)).size).toBe(8);
      for(const [i,t] of wing.entries()){
        expect(t.id).toBe('flight:v1:49619/custom/3/'+i);
        expect(t.home[1]).toBeLessThanOrEqual(3850);
        expect(Math.max(Math.abs(t.home[0]),Math.abs(t.home[2]))+t.radius).toBeLessThan(g.terrain.extent);
        for(const other of wing.slice(0,i)){
          const d=Math.hypot(...t.home.map((v,j)=>v-other.home[j]));
          expect(d).toBeGreaterThanOrEqual(t.radius+other.radius+15);
        }
      }
      return wing;
    };
    expect(launch()).toEqual(launch());
  }
});

test('a blocked wave leaves no partial objectives or IDs and retries once clear',()=>{
  for(const scenario of ['custom','survival']){
    const g=clearedWave(scenario),c=g.combat,l=g.living;
    const {serial,wave}=l, original=c.objects.slice(), total=c.total;
    const boxes=g.boxes;
    g.pos=[0,2700,0];
    // Both possible approaches are outside the pilot's small, clear corridor.
    g.boxes=[{min:[-4000,0,-4000],max:[4000,4000,-300]},
      {min:[-4000,0,300],max:[4000,4000,4000]}];
    step(g);
    expect(g.status).toBe('flying');
    expect(c.objects).toEqual(original);
    expect(c.total).toBe(total);
    expect(c.destroyed).toBe(total);
    expect(Object.keys(g.encounters)).toHaveLength(total);
    expect(l.wave).toBe(wave);
    expect(l.serial).toBe(serial);
    expect(l.waveAt).toBe(121);
    expect(g.events.some(e=>e.type==='radio'&&['warning','break'].includes(e.code))).toBe(false);
    g.boxes=boxes;
    fly(g,119,()=>({}));
    expect(c.total).toBe(total);
    step(g);
    const size=scenario==='custom'?8:3;
    expect(c.total).toBe(total+size);
    expect(c.objects.filter(t=>t.hp)).toHaveLength(size);
    expect(l.serial).toBe(serial+1);
    expect(l.wave).toBe(scenario==='custom'?0:2);
    step(g);
    expect(c.total).toBe(total+size);
  }
});
