import { expect, test } from 'bun:test';
import { CEILING, CLOUD_BASE, CLOUD_TOP, UPPER } from '../src/atmosphere.js';
import { createGame, step } from '../src/sim.js';
import { ahead } from '../src/director.js';
import { spawn } from '../src/squadron.js';

const seed=49619;
const start=(departure,handling='fv004',density='frontier')=>
  createGame(seed,'living',{density,atmosphere:{handling,departure}});

test('cloud ambushes and split high patrols can exchange fire with the pilot and Union',()=>{
  for(const handling of ['fv004','classic-v1'])for(const departure of ['cloud','upper']){
    const g=start(departure,handling);
    const deck=departure==='cloud';
    const y=g.pos[1];
    const [lead,wing]=g.combat.objects.filter(t=>t.air);
    expect(g.ruleset).toBe(5);
    expect(g.living.dispatch).toBe(deck?'ambush':'interception');
    expect(lead.kind).toBe(deck?'scout':'interceptor');
    expect(g.pos[2]-lead.pos[2]).toBe(deck?760:1250);
    expect(wing.pos[1]).toBeLessThan(y-(deck?130:340));
    const events=[];
    for(let i=0;i<900;i++){
      step(g,{fire:true});
      events.push(...g.events);
    }
    expect(g.status).toBe('flying');
    expect(g.combat.airKills).toBeGreaterThan(0);
    expect(events.some(e=>e.type==='hit'&&e.id===lead.id&&!e.ally)).toBe(true);
    const shots=events.filter(e=>e.type==='incoming'&&(deck?
      e.pos[1]>=CLOUD_BASE&&e.pos[1]<CLOUD_TOP:e.pos[1]>=UPPER));
    expect(shots.some(e=>e.target==='player')).toBe(true);
    expect(shots.some(e=>e.ally)).toBe(true);
  }
});

test('a continuous climb reaches live traffic over the deck without exceeding the flight ceiling',()=>{
  for(const handling of ['fv004','classic-v1']){
    const g=start('surface',handling,'hostile'), launches=[];
    while(g.tick<5000&&g.pos[1]<11000&&g.status==='flying'){
      const last=g.living.wave;
      step(g,{dy:g.tick===0?Math.PI/2:0,boost:true,throttle:1,fire:true});
      if(last!==g.living.wave){
        const traffic=g.combat.objects.filter(t=>t.air&&t.hp);
        const fresh=traffic.filter(t=>t.id.includes('/'+g.living.wave+'/D'));
        expect(traffic.length).toBeLessThanOrEqual(8);
        for(const t of traffic.concat(g.combat.allies)){
          expect(t.pos[1]+t.radius).toBeLessThanOrEqual(CEILING);
        }
        if(fresh.length)launches.push({tick:g.tick,y:g.pos[1],forward:fresh.some(t=>t.pos[1]>g.pos[1])});
      }
    }
    expect(g.status).toBe('flying');
    expect(g.pos[1]).toBeGreaterThanOrEqual(11000);
    expect(launches.some(f=>f.forward&&f.y>=CLOUD_BASE&&f.y<CLOUD_TOP)).toBe(true);
    expect(launches.some(f=>f.forward&&f.y>=UPPER)).toBe(true);
    for(let i=1;i<launches.length;i++)expect(launches[i].tick-launches[i-1].tick).toBeGreaterThanOrEqual(480);
  }
},15000);

test('fraction of line inside the deck changes fresh NPC sightings independently of rendering',()=>{
  function sight(y,targetY,range){
    const g=createGame(seed,'instant',{scenario:'custom',atmosphere:{departure:'cloud'},
      friends:0,foes:1,family:'scout'});
    g.pos=[0,y,3000];
    const t=g.combat.objects[0];
    t.pos=[0,targetY,3000-range];
    step(g);
    return t.target;
  }
  expect(sight(2900,2900,1800)).toBeNull();
  expect(sight(2900,2900,1350)).toBe('player');
  expect(sight(7600,7600,1800)).toBe('player');
  // 1200 of 2200 m crosses cloud. The same spacing in clear air is visible.
  expect(sight(1800,4000,0)).toBeNull();
  expect(sight(7000,9200,0)).toBe('player');
});

test('the ceiling limits atmospheric registration and leaves the old ceiling intact',()=>{
  const atmos=start('upper'), original=createGame(seed,'living');
  for(const g of [atmos,original]){
    const high=spawn(g,{id:'test:high',kind:'guardian',pos:[-5000,CEILING+30,3000]});
    expect(high.home[1]).toBe(g.atmosphere?CEILING-high.radius-50:3800);
  }
  atmos.pos=[0,CEILING-130,0];
  const up={x:0,y:1,z:0};
  const left=ahead(atmos,up,980,-250),right=ahead(atmos,up,980,250);
  expect(right[0]-left[0]).toBe(500);
  expect(Math.abs(right[2])).toBeGreaterThan(600);
  expect(right[1]).toBeLessThan(CEILING);
});

test('upper Custom Battle replenishes an entire formation near the upper boundary',()=>{
  const g=createGame(seed,'instant',{scenario:'custom',victory:'survive',friends:0,foes:8,
    family:'guardian',atmosphere:{departure:'upper'}});
  const c=g.combat;
  for(const t of c.objects){t.hp=0;t.deadTick=0;}
  c.destroyed=c.total;
  g.living.waveAt=1;
  g.pos=[-63870,CEILING-100,-63870];
  step(g);
  expect(c.objects).toHaveLength(8);
  expect(c.total-c.destroyed).toBe(8);
  for(const t of c.objects){
    expect(t.home[1]).toBeGreaterThan(UPPER);
    expect(t.pos[1]+t.radius).toBeLessThanOrEqual(CEILING);
  }
});
