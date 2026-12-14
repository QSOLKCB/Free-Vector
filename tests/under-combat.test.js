import {test,expect} from 'bun:test';
import {Vector3} from '../vendor/three/three.core.min.js';
import {createGame,step} from '../src/sim.js';
import {defence,guardian,undergroundTick} from '../src/under-combat.js';
import {combatTick,WEAPONS} from '../src/armoury.js';
import {advanceMachines} from '../src/machines.js';
import {nearestNode,crossing} from '../src/depths.js';
import {blocked} from '../src/hostile.js';
import {reserved} from '../src/interior-pilot.js';
import {spawn} from '../src/squadron.js';

const north=new Vector3(0,0,-1);
const game=(scenario,options={})=>createGame(49619,'underworld',{scenario,...options});
const facility=g=>g.under.facilities[g.under.region];
const add=([x,y,z],a,b,c)=>[x+a,y+b,z+c];
const actor=(g,id)=>g.combat.objects.find(t=>t.id===id);

// Isolate a fixed firing platform from mission steering, progress and
// pilot movement. Run the real 120 Hz combat and machinery integrators.
function combat(g,input={}){
  g.events=[];
  g.tick++;
  advanceMachines(g);
  combatTick(g,g.pos,north,input);
  undergroundTick(g);
}
function shot(g,t,weapon=4){
  g.shots.push({weapon,pos:add(t.pos,0,0,t.radius+1),vel:[0,0,-WEAPONS[weapon].speed],
    life:1,power:1,follow:null});
}

test('all seven loadouts fire across a portal with real lock, supply and impact accounting',()=>{
  for(const w of WEAPONS.slice(1)){
    const g=game('run'),c=g.combat,f=facility(g);
    g.pos=add(f.nodes.entry,0,0,240);
    const t=defence(g,'press','machine','entry',[0,0,-330],{hp:60});
    expect(t).toBeTruthy();
    for(let i=0;i<54;i++)combat(g);
    expect([c.focus,c.lock]).toEqual([t.id,1]);
    const before=c.ammo[w.id];
    combat(g,{select:w.id,fire:true});
    expect(g.shots[0]?.weapon).toBe(w.id);
    const events=[];
    for(let i=0;i<130;i++){combat(g);events.push(...g.events);}
    const count=w.id===2?3:1;
    expect(events.filter(e=>e.type==='hit'&&e.id===t.id&&e.weapon===w.id)).toHaveLength(count);
    expect(t.maxHp-t.hp).toBe(w.damage*count);
    expect(c.ammo[w.id]).toBe(before-(w.id===1?0:count));
  }
});

test('the shutter blocks detection, hostile fire and splash on its own destruction tick',()=>{
  const g=game('industry'),f=facility(g),c=g.combat;
  g.pos=add(f.nodes.gate,0,0,870);
  const barrier=actor(g,'shutter:iron');
  const t=defence(g,'rig','platform','gate',[0,0,93]);
  for(let i=0;i<300;i++)combat(g);
  expect(t.runs).toBe(0);
  expect(c.focus).toBe(barrier.id);
  c.incoming.push({kind:'bolt',source:t.id,ally:false,target:'player',pos:t.pos.slice(),vel:[0,0,840],life:100});
  for(let i=0;i<45;i++)combat(g);
  expect(c.incoming).toHaveLength(0);
  expect(g.shield).toBe(100);
  shot(g,barrier,7);
  combat(g);
  expect(barrier.hp).toBe(0);
  expect(t.hp).toBe(t.maxHp);
  expect(g.boxes.some(b=>b.site===barrier.id)).toBe(false);
  for(let i=0;i<220;i++)combat(g);
  expect(t.runs).toBeGreaterThan(0);
  expect(c.focus).toBe(t.id);
  expect(g.shield).toBeLessThan(100);
  shot(g,t);
  combat(g);
  const runs=t.runs;
  for(let i=0;i<900;i++)combat(g);
  expect(t.runs).toBe(runs);
  expect(t.state).toBe('dead');
});

for(const kind of ['helix','inferno']){
  test(kind+' field consumes overkill and only its own live support identities gate reactivation',()=>{
    const g=game(kind==='helix'?'guardian':'escape'),c=g.combat,b=g.under.boss;
    const boss=actor(g,b.id),nodes=b.nodes.map(id=>actor(g,id));
    expect(b.kind).toBe(kind);
    expect(guardian(g,kind)).toBeNull();
    expect(boss.shielded).toBe(true);
    shot(g,boss,7);
    combat(g);
    expect(boss.hp).toBe(boss.maxHp);
    expect(g.events.some(e=>e.type==='hit')).toBe(false);
    expect(g.events.some(e=>e.type==='deflect')).toBe(true);
    const pad=nodes[0].site;
    expect(g.boxes.some(b=>b.site===pad)).toBe(true);
    shot(g,nodes[0]);shot(g,nodes[0]);
    combat(g);
    expect(g.boxes.some(b=>b.site===pad)).toBe(false);
    expect(g.boxes.some(b=>b.site===nodes[1].site)).toBe(true);
    expect(c.destroyed).toBe(1);
    expect(b.phase).toBe('shielded');
    shot(g,nodes[1]);
    combat(g);
    expect(b.phase).toBe('exposed');
    expect(boss.shielded).toBe(false);
    const old=boss.pos.slice();
    for(let i=0;i<145;i++)combat(g);
    expect(boss.pos.some((x,i)=>x!==old[i])).toBe(kind==='helix');
    shot(g,boss,7);shot(g,boss,7);
    combat(g);
    expect(b.phase).toBe('critical');
    expect(boss.hp).toBe(boss.maxHp/2);
    expect(boss.shielded).toBe(true);
    expect(b.guards).toHaveLength(2);
    const [left,right]=b.guards.map(id=>actor(g,id));
    shot(g,left);
    combat(g);
    expect(left.state).toBe('dead');
    expect(boss.shielded).toBe(true);
    expect(defence(g,left.id,'drone','hub')).toBeNull();
    shot(g,right);
    combat(g);
    expect(boss.shielded).toBe(false);
    shot(g,boss,7);shot(g,boss,7);
    combat(g);
    expect(b.phase).toBe('dead');
    expect(g.events.filter(e=>e.type==='destroy'&&e.id===b.id)).toHaveLength(1);
    expect(c.destroyed).toBe(5);
    expect(c.total).toBe(5);
    for(let i=0;i<180;i++)combat(g);
    expect(c.objects.filter(t=>t.hp)).toHaveLength(0);
    expect(new Set(c.pickups.map(t=>t.id)).size).toBe(c.pickups.length);
    expect(g.under.surge).toBeNull();
  });
}

test('Inferno pulses on a 720 tick cadence only in the low chamber and respect protection',()=>{
  const g=game('escape'),f=facility(g),b=g.under.boss;
  const boss=actor(g,b.id);
  for(const id of b.nodes)shot(g,actor(g,id));
  combat(g);
  shot(g,boss,7);combat(g);
  expect(g.under.surge).toBe(720);
  for(const [i,low,guarded,loss] of [[1,true,false,7],[2,false,false,0],[3,true,true,0]]){
    g.pos=add(f.nodes.arena,0,low?-190:110,40);
    g.tick=b.criticalAt+720*i-2;
    g.combat.guardUntil=guarded?g.tick+240:0;
    const before=g.shield;
    combat(g);
    expect(g.under.surge).toBe(1);
    expect(g.shield).toBe(before);
    combat(g);
    expect(before-g.shield).toBe(loss);
    expect(g.events.filter(e=>e.id===b.id+'/surge/'+g.tick)).toHaveLength(1);
  }
});

test('runners and shaft patrols use clear chords and pass the north mouth in all districts',()=>{
  for(const id of ['rift','iron','ash','glass','verdant']){
    const g=game('run'),u=g.under;
    u.region=u.near=id;
    const f=facility(g);
    g.pos=f.nodes.approach.slice();
    const route=['spur','shaft','secret','bypass','arena','hub'];
    const fighter=defence(g,'patrol','interceptor','hub',[0,0,0],{route});
    const runner=defence(g,'runner','scout','gate',[0,0,-145],{
      flee:true,route:['bend','hub','arena','escape','exit','outside'],speed:160});
    const seen=new Set(),mouths=[];
    let contact=null;
    for(let i=0;i<8800;i++){
      const start=runner.pos;
      combat(g);
      if(i%100===0)seen.add(nearestNode(f,fighter.pos));
      const hit=crossing(f,start,runner.pos);
      if(hit)mouths.push(hit);
      for(const t of [fighter,runner]){
        if(blocked(g,t.previous,t.pos,t.radius)||reserved(g,t.previous,t.pos,t.radius))contact??=[id,i,t.id];
      }
    }
    expect(contact).toBeNull();
    expect(mouths).toEqual([{key:'exit',entering:false}]);
    expect(runner.arrived).toBe(true);
    expect(route.every(k=>seen.has(k))).toBe(true);
  }
},20000);

test('surface pilots retain identity and damage while steering through a mouth',()=>{
  const g=game('run'),f=facility(g);
  g.pos=add(f.nodes.entry,0,0,-910);
  const t=spawn(g,{id:'outside',kind:'interceptor',pos:add(f.nodes.entry,0,0,110),hp:2});
  for(let i=0;i<140;i++)combat(g);
  expect(t.visiting).toBe(f.id);
  expect(t.target).toBe('player');
  expect(actor(g,t.id)).toBe(t);
  expect(t.hp).toBe(2);
  expect(t.depth).toBeUndefined();
});

test('peaceful and combat Free Flight rosters are separate, bounded and cannot resurrect',()=>{
  const quiet=game('free',{density:'peaceful'});
  step(quiet,{});
  expect(quiet.combat.objects.some(t=>t.air||t.role||t.depth)).toBe(false);
  expect(quiet.combat.pickups.some(p=>p.id.includes('facility:v1'))).toBe(true);
  const g=game('free',{density:'warzone'}),c=g.combat,f=facility(g);
  step(g,{});
  const patrol=c.objects.find(t=>t.depth&&t.design==='scout');
  expect(patrol).toBeTruthy();
  shot(g,patrol,1);
  combat(g);
  expect(patrol.hp).toBe(patrol.maxHp-1);
  const count=c.pickups.length;
  for(let i=0;i<100;i++){
    g.pos=add(f.nodes.approach,0,0,7400);
    g.tick+=60;
    g.tick-=g.tick%60-1;
    undergroundTick(g);
    expect(actor(g,patrol.id)).toBeUndefined();
    g.pos=f.nodes.approach.slice();
    g.tick+=60;
    undergroundTick(g);
    expect(actor(g,patrol.id)).toBe(patrol);
    expect(patrol.hp).toBe(patrol.maxHp-1);
  }
  expect(c.pickups).toHaveLength(count);
  shot(g,patrol);
  combat(g);
  expect(patrol.hp).toBe(0);
  g.tick+=59;
  undergroundTick(g);
  expect(c.objects.filter(t=>t.id===patrol.id)).toHaveLength(1);
  expect(c.objects.filter(t=>t.hp&&t.air).length).toBeLessThanOrEqual(12);
});

test('both sides clear a retracting leaf once the physical face moves past the ray',()=>{
  const g=game('run'),u=g.under,c=g.combat;
  const b=u.hazards.find(h=>h.facility===u.region&&h.sign===1&&h.key==='gate');
  for(let i=0;i<b.period&&b.delta[b.axis]<=.2;i++){
    g.tick++;
    advanceMachines(g);
  }
  expect(b.delta[b.axis]).toBeGreaterThan(.2);
  const p=b.min.map((x,i)=>(x+b.max[i])/2);
  p[b.axis]=b.min[b.axis]-b.delta[b.axis]*.5;
  // Both rays enter the z slab at t=.9, well after the edge clears
  // this coordinate at t=.5. Sweeping against a frozen old box would fail.
  const source=speed=>add(p,0,0,25+.9*speed/120);
  c.incoming.push({kind:'bolt',source:'probe',ally:false,target:'player',
    pos:source(840),vel:[0,0,-840],life:2});
  g.shots.push({weapon:1,pos:source(1250),vel:[0,0,-1250],life:2,power:1});
  combatTick(g,g.pos,north,{});
  expect(c.incoming[0]?.life).toBe(1);
  expect(g.shots[0]?.life).toBe(1);
});

test('blocked guardian deployment and partial reserve placement do not commit phantom objectives',()=>{
  const g=game('run'),f=facility(g),c=g.combat;
  const boxes=g.boxes;
  const obstacle=(x,y,z)=>Object.freeze([...boxes,{min:add(f.nodes.arena,x-240,y-240,z-240),
    max:add(f.nodes.arena,x+240,y+240,z+240),site:'test-obstacle'}]);
  g.boxes=obstacle(450,120,260);
  expect(guardian(g,'helix')).toBeNull();
  expect([c.total,c.objects.length,g.under.boss]).toEqual([0,0,undefined]);
  expect(g.boxes.some(b=>b.role==='pedestal')).toBe(false);
  g.boxes=boxes;
  const t=guardian(g,'helix'),b=g.under.boss;
  for(const id of b.nodes)shot(g,actor(g,id));
  combat(g);
  g.boxes=obstacle(540,-140,-415);
  shot(g,t,7);
  combat(g);
  expect(b.guards).toHaveLength(1);
  shot(g,actor(g,b.guards[0]));
  for(let i=0;i<5;i++)combat(g);
  expect(t.shielded).toBe(true);
  expect(c.total).toBe(4);
  g.boxes=boxes;
  combat(g);
  expect(new Set(b.guards).size).toBe(2);
  expect(c.total).toBe(5);
  expect(t.shielded).toBe(true);
  shot(g,actor(g,b.guards[1]));
  combat(g);
  expect(t.shielded).toBe(false);
});

test('three simulated minutes of cavern combat keep live actors clear and incoming volleys bounded',()=>{
  const g=game('dogfight'),c=g.combat;
  g.pos=facility(g).nodes.arena.slice();
  c.guardUntil=22000;
  let peak=0,volley=0,overlap=null;
  for(let i=0;i<21600;i++){
    combat(g);
    peak=Math.max(c.incoming.length,peak);
    volley+=g.events.filter(e=>e.type==='incoming').length;
    for(const t of c.objects){
      if(blocked(g,t.previous,t.pos,t.radius)||reserved(g,t.previous,t.pos,t.radius))
        overlap??=[g.tick,t.id];
    }
  }
  expect(overlap).toBeNull();
  expect(c.objects).toHaveLength(2);
  expect(peak).toBeLessThanOrEqual(32);
  expect(volley).toBeGreaterThan(50);
  expect(c.queue).toHaveLength(0);
},20000);
