import { test, expect } from 'bun:test';
import { spawn, squadTick, settleArrivals } from '../src/squadron.js';
import { blocked } from '../src/hostile.js';
import { RIFT } from '../src/atlas.js';
import { obstacle } from '../src/expedition.js';
import { createGame, step } from '../src/sim.js';

// A quiet sortie supplies real terrain and physical boxes. Install only the
// units under test. Player flight and the director have separate tests.
function sector(){
  const g=createGame(49619,'roam');
  g.mode='living';
  g.encounters={};
  g.living={request:false};
  g.pos=[0,1700,3200];
  g.speed=0;
  Object.assign(g.combat,{objects:[],allies:[],incoming:[],hull:100,density:'frontier'});
  return g;
}
const craft=(g,id,x,z,opts={})=>spawn(g,{id,pos:[x,1700,z],kind:'scout',...opts});
function run(g,count=1,damage=()=>{throw Error('Unexpected strike on Dominion');}){
  const events=[];
  for(let i=0;i<count;i++){
    g.events=[];
    g.tick++;
    const traffic=squadTick(g,g.pos,damage);
    settleArrivals(g,traffic);
    events.push(...g.events);
  }
  return events;
}
const beam=(pos,vel,target)=>({source:'test',kind:'bolt',target,pos,vel,life:1,ally:false});
const wall={site:'screen',min:[-125,1650,2600],max:[125,1800,2600.01]};

test('command transfers to the next live wingman and the group reforms',()=>{
  const g=sector(), squad='lance';
  const b=craft(g,'b',180,-2100,{squad,slot:1});
  const a=craft(g,'a',0,-2100,{squad});
  const c=craft(g,'c',-180,-2100,{squad,slot:2});
  run(g);
  expect([a.state,b.state,c.state]).toEqual(['patrol','formation','formation']);
  expect([b.leader,c.leader]).toEqual([a.id,a.id]);
  expect(b.goal[0]-a.pos[0]).toBeCloseTo(-(c.goal[0]-a.pos[0]),0);
  expect(Math.abs(b.goal[0]-c.goal[0])).toBeGreaterThan(320);
  const saved=a.pos.slice();
  a.hp=0;
  a.ready=0;
  g.pos=[0,1700,-900];
  expect(run(g,270).some(e=>e.source===a.id)).toBe(false);
  expect([b.leader,c.leader]).toEqual([b.id,b.id]);
  expect(a.pos).toEqual(saved);
  expect(g.living.request).toBe(true);
});

test('one-hop squad reports expire, do not chain or permit blind shots',()=>{
  const g=sector();
  g.boxes=[wall];
  const a=craft(g,'a',520,2000,{squad:'east'});
  const b=craft(g,'b',0,2000,{squad:'east',slot:1});
  const c=craft(g,'c',0,710,{squad:'east',slot:2});
  a.ready=b.ready=c.ready=0;
  const shots=run(g).filter(e=>e.type==='incoming');
  expect(shots.map(e=>e.source)).toEqual([a.id]);
  expect([a.state,b.state,c.state]).toEqual(['attack','pursuit','regroup']);
  expect(b.seen).toEqual(g.pos);
  g.pos[2]+=5100;
  g.tick=120;
  run(g);
  expect(b.seen).toEqual([0,1700,3200]);
  g.tick=192;
  run(g);
  expect(b.seen).toBeNull();
});

test('family personalities affect movement, attack pattern and recovery',()=>{
  const results=[];
  for(const kind of ['scout','interceptor','heavy','guardian']){
    const g=sector(), t=craft(g,'leader',0,2850,{kind});
    t.ready=0;
    const fire=run(g).find(e=>e.type==='incoming');
    results.push([t.speed,t.state,fire.kind]);
    t.hp=1;
    g.tick=120;
    t.ready=0;
    const events=run(g);
    if(kind==='guardian'){
      expect(events.some(e=>e.kind==='bolt')).toBe(true);
      expect(t.ready-g.tick).toBeLessThan(100);
    }else expect(t.state).toBe('retreat');
  }
  expect(results).toEqual([[191,'evade','bolt'],[364,'attack','bolt'],
    [212,'attack','seeker'],[256,'attack','seeker']]);
});

test('an independent raid attacks cargo and a Union escort can shoot back',()=>{
  const g=sector();
  g.pos=[5100,1700,3200];
  const cargo=craft(g,'consignment',0,3000,{kind:'cargo',order:'hold'});
  const wing=craft(g,'escort',-350,3050,{ally:true,kind:'interceptor',order:'escort'});
  const raider=craft(g,'raider',0,2100,{order:'raid'});
  const hits=[];
  const events=run(g,420,(_,t,n,p,weapon,ally)=>{
    hits.push([t.id,n,weapon,ally]);
    t.hp=Math.max(0,t.hp-n);
  });
  const launch=events.filter(e=>e.type==='incoming');
  expect(launch.some(e=>e.source===raider.id&&e.target===cargo.id)).toBe(true);
  expect(launch.some(e=>e.source===wing.id&&e.target===raider.id)).toBe(true);
  expect(launch.every(e=>e.target!=='player')).toBe(true);
  expect(hits[0]).toEqual([raider.id,2,1,true]);
  expect(cargo.shield).toBeLessThan(cargo.maxShield);
  expect(cargo.hp-cargo.shield).toBe(cargo.maxHp-cargo.maxShield);
  expect(g.shield).toBe(100);
});

test('only a living transport can settle at a visible destination, exactly once',()=>{
  const g=sector();
  const cargo=craft(g,'union',0,2800,{kind:'cargo',order:'hold',destination:[0,1700,2450],
    originId:'site:v1:pad',destinationId:'site:v1:town'});
  run(g,120);
  expect(cargo.pos).toEqual([0,1700,2800]);
  cargo.order='transit';
  const arrivals=run(g,650).filter(e=>e.type==='arrival');
  expect(arrivals.map(e=>e.destinationId)).toEqual([cargo.destinationId]);
  expect(cargo.arrived).toBe(true);
  expect(cargo.cargoId).toContain(cargo.id);
  expect(cargo.pos[2]).toBeLessThanOrEqual(2600);
  expect(run(g,120).length).toBe(0);

  const victim=craft(g,'last-mile',-250,2700,{kind:'cargo',order:'transit',
    destination:[-250,1700,2690],hp:1});
  g.combat.incoming.push(beam([-250,1700,2648],[0,0,840],victim.id));
  const events=run(g,100);
  expect(events.filter(e=>e.type==='destroy')).toHaveLength(1);
  expect(events.some(e=>e.type==='arrival')).toBe(false);
  expect([victim.state,victim.hp,victim.arrived]).toEqual(['dead',0,false]);
});

test('an obscured route endpoint does not settle and a returning wingman cannot pass through a beam',()=>{
  const g=sector();
  g.boxes=[wall];
  const cargo=craft(g,'blocked',0,2680,{kind:'cargo',destination:[0,1700,2550]});
  run(g);
  expect(cargo.arrived).toBe(false);
  const t=craft(g,'razor',100,2567,{kind:'interceptor',vel:[0,0,364]});
  run(g);
  expect(t.pos[2]).toBe(2567);
  expect(t.pos[1]).toBeGreaterThan(1700);
  expect(blocked(g,t.previous,t.pos,t.radius)).toBe(false);
});

test('both Union and Dominion bolts respect thin solid geometry',()=>{
  const g=sector();
  g.boxes=[wall];
  const target=craft(g,'scout',0,2625);
  const ally=craft(g,'ally',0,2575,{ally:true});
  g.combat.incoming.push({...beam([0,1700,2597],[0,0,840],target.id),ally:true},
    beam([0,1700,2603],[0,0,-840],ally.id));
  expect(run(g).length).toBe(0);
  expect(ally.hp).toBe(ally.maxHp);
  expect(g.combat.incoming.length).toBe(0);
});

test('registration rejects blocked, duplicate, dead and over-cap units without inflating objectives',()=>{
  const g=sector();
  expect(craft(g,'too-far',65000,0,{required:true})).toBeNull();
  g.encounters.down=0;
  expect(craft(g,'down',0,2000,{required:true})).toBeNull();
  for(let i=0;i<20;i++){
    const ally=i>=12;
    const t=craft(g,'unit'+i,i*190,1800,{ally,required:true});
    expect(t).not.toBeNull();
    expect(craft(g,t.id,-i*190,1800,{required:true})).toBeNull();
    t.ready=0;
  }
  expect(craft(g,'extra',0,1000,{required:true})).toBeNull();
  expect(craft(g,'extra',0,1000,{ally:true})).toBeNull();
  expect(g.combat.total).toBe(12);
  for(let i=0;i<50;i++)g.combat.objects.push({id:'post'+i,role:'sentry',hp:10,pos:[0,1700,1860],ready:0});
  run(g);
  expect(g.combat.incoming).toHaveLength(32);
});

test('pursuit visits each leg in order before escape',()=>{
  const g=sector();
  const t=craft(g,'runner',0,2100,{order:'flee',kind:'interceptor',
    route:[[180,1700,1700],[180,1700,1200]]});
  run(g,180);
  expect(t.leg).toBe(1);
  expect(t.arrived).toBe(false);
  const events=run(g,420);
  expect(t.arrived).toBe(true);
  expect(events.filter(e=>e.type==='arrival')).toHaveLength(1);
});

test('opposing fighters open space and the escort returns to its charge',()=>{
  const g=sector();
  g.pos=[4400,1700,4500];
  const lead=craft(g,'red',0,1920,{vel:[0,0,185]});
  const wing=craft(g,'blue',0,2000,{ally:true,vel:[0,0,-185],order:'escort'});
  const cargo=craft(g,'cargo',0,3800,{kind:'cargo',order:'hold'});
  const distances=[];
  for(let k=0;k<60;k++){
    run(g);
    distances.push(Math.abs(wing.pos[2]-lead.pos[2]));
  }
  expect(Math.min(...distances)).toBeGreaterThan(lead.radius+wing.radius);
  expect(distances.at(-1)).toBeGreaterThan(distances[0]);
  expect(wing.state).toBe('regroup');
  lead.hp=0;
  run(g,1600);
  expect(wing.state).toBe('escort');
  expect(Math.hypot(...wing.pos.map((x,i)=>x-cargo.pos[i]))).toBeLessThan(360);
});

test('a nearer escort intercepts a hostile bolt on the final tick of its life',()=>{
  const g=sector();
  const guard=craft(g,'defender',0,2010,{ally:true});
  const cargo=craft(g,'cargo',0,2200,{kind:'cargo',order:'hold'});
  g.combat.incoming.push(beam([0,1700,1980],[0,0,840],cargo.id));
  const events=run(g);
  expect(events.filter(e=>e.type==='hit').map(e=>e.id)).toEqual([guard.id]);
  expect([guard.shield,guard.hp,cargo.hp]).toEqual([0,2,cargo.maxHp]);
  expect(g.combat.incoming).toHaveLength(0);
});

const seeds=[0,1,2,100,1111,8832,90219,49619,98761231,123456789,2147483648,4294967295];
// Recheck the moving centre independently against the exact triangle sweep
// with a vertical body clearance and padded structure bounds.
const intersects=(g,t)=>t.previous&&obstacle(g,t.previous,t.pos,t.radius)!==null;
const atExit=t=>Math.hypot(...t.pos.map((x,i)=>x-t.route.at(-1)[i]))<=150;

test('both unopposed runners can clear every physical leg on twelve worlds',()=>{
  // Test the movement layer separately so the first escape cannot terminate
  // simulation before the slower Wisp reaches the exit.
  for(const seed of seeds){
    const g=createGame(seed,'instant',{scenario:'pursuit'});
    const runners=g.combat.objects.filter(t=>t.required);
    expect(runners).toHaveLength(2);
    let obstruction=false;
    const arrivals=[];
    for(let k=0;k<9000&&!runners.every(t=>t.arrived);k++){
      const events=run(g);
      for(const t of runners)if(!arrivals.includes(t.id)&&intersects(g,t))obstruction=true;
      for(const e of events)if(e.type==='arrival'){
        const t=runners.find(t=>t.id===e.id);
        expect(t.leg).toBe(t.route.length);
        expect(atExit(t)).toBe(true);
        arrivals.push(t.id);
      }
    }
    expect(new Set(arrivals).size).toBe(2);
    expect(obstruction).toBe(false);
  }
},60000);

test('a pilot following the actual Rift without firing loses to the escaping runner',()=>{
  const g=createGame(49619,'instant',{scenario:'pursuit'});
  let yaw=0,leg=1;
  while(g.status==='flying'&&g.tick<8000){
    const [x,z]=RIFT[leg];
    const next=Math.atan2(x-g.pos[0],g.pos[2]-z);
    if(Math.hypot(g.pos[0]-x,g.pos[2]-z)<25)leg++;
    step(g,{dx:next-yaw});
    yaw=next;
  }
  expect(g.status).toBe('lost');
  expect(g.reason).toContain('escaped');
  expect(g.combat.objects.some(t=>t.arrived&&atExit(t))).toBe(true);
},10000);

test('twelve seeded deliveries per route reach the destination under the real flight clock',()=>{
  for(const seed of seeds)for(const story of [false,true]){
    const g=createGame(seed,story?'story':'instant',story?{}:{scenario:'convoy'});
    let obstructed=false;
    while(g.status==='flying'&&g.tick<4800&&!(story&&g.living.phase==='signal')){
      step(g,{secondary:true});
      const cargo=g.combat.allies.find(t=>t.id===g.living.cargo);
      if(cargo&&intersects(g,cargo))obstructed=true;
    }
    const ship=g.combat.allies.find(t=>t.id===g.living.cargo);
    expect(obstructed).toBe(false);
    expect(ship.hp).toBeGreaterThan(0);
    expect([ship.arrived,atExit(ship),g.living.arrivals]).toEqual([true,true,1]);
    expect(story?g.living.phase:g.status).toBe(story?'signal':'won');
  }
},60000);

function lastRunner(){
  const g=createGame(49619,'instant',{scenario:'pursuit'});
  const [runner,other]=g.combat.objects;
  Object.assign(other,{hp:0,shield:0,state:'dead',deadTick:0});
  g.combat.destroyed=1;
  Object.assign(runner,{hp:1,shield:0,pos:[0,1700,2151],vel:[0,0,-186],
    route:[[0,1700,2000]],leg:0});
  return {g,runner};
}

test('a final-tick pulse destroys the last runner before it can escape',()=>{
  const {g,runner}=lastRunner();
  g.shots.push({weapon:1,pos:[0,1700,2180],vel:[0,0,-1250],life:1,power:1});
  step(g);
  expect(g.events.filter(e=>e.type==='destroy').map(e=>e.id)).toEqual([runner.id]);
  expect(g.combat.destroyed).toBe(g.combat.total);
  expect(g.events.some(e=>e.type==='arrival'||e.type==='lost')).toBe(false);
  expect([runner.arrived,runner.leg]).toEqual([false,0]);
  const results=[];
  for(let i=0;i<120;i++){
    step(g);
    results.push(...g.events.filter(e=>e.type==='won'||e.type==='lost').map(e=>e.type));
  }
  expect(results).toEqual(['won']);
});

test('the same crossing with a surviving runner records one escape and fails the chase',()=>{
  const {g,runner}=lastRunner();
  step(g);
  expect(g.events.filter(e=>e.type==='arrival').map(e=>e.id)).toEqual([runner.id]);
  expect([runner.arrived,g.status,g.reason]).toEqual([true,'lost','A runner escaped']);
  step(g);
  expect(g.events).toHaveLength(0);
});

test('Union fire and a due detonation can each stop a runner on its last tick',()=>{
  for(const source of ['union','blast']){
    const {g,runner}=lastRunner();
    if(source==='union'){
      g.combat.incoming.push({...beam([0,1700,2178],[0,0,-840],runner.id),ally:true});
    }else{
      g.combat.queue.push({due:1,kind:'fuel',pos:[0,1700,2180],weapon:1});
    }
    step(g);
    expect(g.events.some(e=>e.type==='arrival')).toBe(false);
    expect([runner.hp,runner.arrived,g.combat.destroyed]).toEqual([0,false,2]);
    expect(g.status).toBe('flying');
  }
});
