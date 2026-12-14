// SPDX-License-Identifier: Apache-2.0
import { expect, test } from 'bun:test';
import { newV3 } from '../src/career.js';
import { CEILING } from '../src/atmosphere.js';
import { ORBIT_FLOOR, domainAt } from '../src/orbit.js';
import { spawn, identifyShot } from '../src/squadron.js';
import { createGame, step } from '../src/sim.js';

const seed=49619;
const launch=()=>createGame(seed,'career',{player:newV3(seed),to:'orbit',ascension:true,density:'peaceful'});
// Isolate real squadron decisions and moving bolts from ambient dispatch.
function trial(){
  const g=launch();
  g.combat.density='frontier';
  Object.assign(g.living,{orbitSeen:true,next:1e9,dispatchTick:1e9});
  return g;
}

test('both projectile pools and a pursuing fighter retain physical identity on both sides of each boundary',()=>{
  for(const y of [CEILING,ORBIT_FLOOR])for(const sign of [-1,1]){
    const g=trial(), c=g.combat;
    g.pos=[0,y-sign*20,0];
    g.orbit.domain=domainAt(g.pos[1]);
    g.speed=620;
    g.q=[Math.SQRT1_2*sign,0,0,Math.SQRT1_2];
    const foe=spawn(g,{id:'trial/scout',pos:[0,y+sign*900,0],kind:'scout'});
    foe.ready=0;
    const input={fire:true,boost:true};
    step(g,input);
    const pulse=g.shots[0],bolt=c.incoming[0];
    expect(pulse.id).not.toBe(bolt.id);
    expect(bolt.source).toBe(foe.id);
    const before=[pulse.id,bolt.id,g.cooldown,pulse.life,bolt.life,pulse.pos[1],bolt.pos[1]];
    expect((pulse.pos[1]-y)*sign).toBeLessThan(0);
    for(let i=0;i<4;i++)step(g,input);
    expect(g.orbit.crossings).toBe(1);
    expect(g.orbit.domain).toBe(domainAt(y+sign));
    expect(c.objects.find(t=>t.id===foe.id)).toBe(foe);
    expect(g.shots[0]).toBe(pulse);
    expect(c.incoming[0]).toBe(bolt);
    expect([pulse.id,bolt.id,g.cooldown,pulse.life,bolt.life])
      .toEqual([before[0],before[1],before[2]-4,before[3]-4,before[4]-4]);
    expect(pulse.pos[1]).toBeCloseTo(before[5]+4*1250*sign/120,8);
    expect(bolt.pos[1]).toBeCloseTo(before[6]-4*840*sign/120,8);
    const events=[];
    while(g.tick<400){step(g,input);events.push(...g.events);}
    expect(events.filter(e=>e.type==='impact'&&e.source===foe.id)).toHaveLength(1);
    expect(events.filter(e=>e.type==='destroy'&&e.id===foe.id)).toHaveLength(1);
    expect(events.filter(e=>e.type==='pickup'&&e.wreck==='wreck:'+foe.id)).toHaveLength(1);
    expect(c.airKills).toBe(1);
    expect(g.career.events.map(e=>e.kind)).toEqual(['bounty','salvage']);
    expect(g.captain.credits).toBe(2500);
    expect(g.status).toBe('flying');
  }
});

test('outpost habitation hull blocks acquisition, bolts from both sides and boosted flight',()=>{
  const g=trial(), c=g.combat;
  const station=g.orbit.station,box=station.boxes.find(b=>b.role==='habitat');
  const [x,y,z]=box.min.map((v,i)=>(v+box.max[i])/2);
  g.pos=[x,y,z+500];
  g.q=[0,0,0,1];
  g.orbit.domain=domainAt(y);
  const foe=spawn(g,{id:'trial/scout',pos:[x,y,z-500],kind:'scout'});
  foe.ready=0;
  // Simulate a previously launched hostile round approaching the far wall.
  c.incoming.push(identifyShot(g,{kind:'bolt',source:foe.id,ally:false,target:'player',
    pos:foe.pos.slice(),vel:[0,0,840],life:380}));
  step(g,{fire:true});
  expect(g.shots).toHaveLength(1);
  expect(c.incoming).toHaveLength(1);
  expect(foe.target).toBeNull();
  expect(c.focus).toBeNull();
  const events=[];
  while(g.tick<45){step(g);events.push(...g.events);}
  expect(events.find(e=>e.type==='miss').pos[2]).toBeCloseTo(box.max[2],9);
  expect(g.shots).toHaveLength(0);
  expect(c.incoming).toHaveLength(0);
  expect(foe.hp).toBe(foe.maxHp);
  expect(g.shield).toBe(g.fit.shield);
  while(g.tick<300&&g.status==='flying')step(g,{boost:true});
  expect(g.reason).toBe('Structure impact');
  expect(g.pos[2]).toBeGreaterThanOrEqual(box.max[2]);
});

test('orbit dispatch is one-shot across an immediate reversal and remains disabled for Peaceful',()=>{
  for(const calm of [true,false]){
    const g=launch();
    if(!calm)g.combat.density='frontier';
    g.pos=[0,ORBIT_FLOOR-1,0];
    g.orbit.domain=domainAt(g.pos[1]);
    g.speed=620;
    for(let i=0;i<10;i++){
      const sign=i%2?-1:1;
      g.q=[Math.SQRT1_2*sign,0,0,Math.SQRT1_2];
      step(g,{boost:true});
    }
    expect(g.orbit.crossings).toBe(10);
    expect(g.living.wave).toBe(calm?0:1);
    expect(g.combat.objects.filter(t=>t.id.startsWith('apex:'))).toHaveLength(calm?0:1);
    expect(g.career.events).toHaveLength(0);
  }
});

test('an interceptor and its live bolt can chase the departing pilot through either boundary',()=>{
  for(const y of [CEILING,ORBIT_FLOOR])for(const sign of [-1,1]){
    const g=trial(),c=g.combat;
    g.pos=[0,y-sign*1050,0];
    g.orbit.domain=domainAt(g.pos[1]);
    g.q=[-sign*Math.SQRT1_2,0,0,Math.SQRT1_2];
    const foe=spawn(g,{kind:'interceptor',id:'trial/pursuit',pos:[0,y+sign*120,0]});
    foe.ready=0;
    step(g);
    const shot=c.incoming[0];
    expect((shot.pos[1]-y)*sign).toBeGreaterThan(0);
    let hits=0;
    while(g.tick<80)step(g);
    expect(c.incoming[0]).toBe(shot);
    expect((shot.pos[1]-y)*sign).toBeLessThan(0);
    expect((foe.pos[1]-y)*sign).toBeLessThan(0);
    while(g.tick<300){
      step(g);
      hits+=g.events.filter(e=>e.type==='impact'&&e.source===foe.id).length;
    }
    expect(hits).toBe(1);
    expect(g.shield).toBe(g.fit.shield-8);
    expect(c.incoming.includes(shot)).toBe(false);
  }
});
