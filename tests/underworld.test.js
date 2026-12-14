// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {createGame,step} from '../src/sim.js';
import {advanceMachines} from '../src/machines.js';
import {assistFlight} from '../src/bore-assist.js';
import {beginRecord,recordInput,recording,replayRecord,journal} from '../src/flight-log.js';

const free=(options={})=>createGame(49619,'underworld',{scenario:'free',density:'peaceful',...options});
const pose=g=>[g.tick,g.q,g.axes,g.pos,g.speed,g.throttle,g.fuel,g.boosting,g.overheat];
test('ruleset 6 refuses invalid courses, unsupported departures and incompatible worlds',()=>{
  for(const options of [{scenario:'none'},{assist:'rails'},{extent:32000},{carry:-1},
    {atmosphere:{departure:'upper'}}])expect(()=>free(options)).toThrow();
  expect(free().ruleset).toBe(6);
});
test('manual surface flight follows the FV-004B trajectory exactly on both profiles',()=>{
  for(const handling of ['fv004','classic-v1']){
    const atmosphere={handling,departure:'upper'};
    const old=createGame(49619,'free',{atmosphere}),g=free({approach:false,atmosphere});
    for(let i=0;i<800;i++){
      const input={pitch:.4*Math.sin(i*.027),yaw:Math.cos(i*.012),roll:Math.sin(i*.006),
        boost:i>100&&i<360,throttle:i<400?1:-1};
      step(old,input);
      step(g,input);
      expect(pose(g)).toEqual(pose(old));
    }
    expect(g.status).toBe('flying');
  }
});
test('Classic and Guided centre a displaced hull through both apertures, with bounded correction and pilot override',()=>{
  for(const assist of ['classic','guided']){
    const g=free({assist});
    const x=g.pos[0];
    g.pos[0]+=108;
    let steering=0;
    while(g.tick<4100&&g.status==='flying'&&g.under.visits<2){
      const pilot={yaw:1};
      expect(assistFlight(g,pilot)).toBe(pilot);
      const input=assistFlight(g,{});
      steering=Math.max(steering,Math.abs(input.dx??0),Math.abs(input.dy??0));
      step(g,{throttle:1});
    }
    expect(steering).toBeGreaterThan(.0001);
    expect(120*steering).toBeLessThanOrEqual(assist==='guided'?1.050001:.400001);
    expect(g.under.visits).toBe(2);
    expect(g.under.inside).toBe(false);
    expect(Math.abs(g.pos[0]-x)).toBeLessThan(15);
  }
});
test('moving machinery stays on its track and clears a central window even on alarm',()=>{
  const g=free({start:'ash'}),u=g.under;
  expect(u.hazards.length).toBe(20);
  for(g.tick=1;g.tick<=1260;g.tick++){
    if(g.tick===990)u.alarm=true;
    advanceMachines(g);
    for(const b of u.hazards){
      const i=b.axis,x=u.facilities[b.facility].nodes[b.key][i];
      if(b.min[i]<b.envelope.min[i]-1e-8||b.max[i]>b.envelope.max[i]+1e-8||
         (b.sign>0?b.min[i]-x:x-b.max[i])<81.99999||Math.abs(b.delta[i])>1.200001)
        throw Error('Outside machine contract '+b.site+' @ '+g.tick);
    }
  }
  const escape=u.hazards.find(b=>b.facility==='ash'&&b.key==='escape'&&b.sign===1);
  expect(escape.max[escape.axis]).toBeCloseTo(escape.envelope.max[escape.axis]);
});
test('closed shutter physically stops an unarmed transit',()=>{
  const g=free({scenario:'industry'});
  while(g.tick<1700&&g.status==='flying')step(g,{throttle:1});
  expect(g.reason).toBe('Structure impact');
  expect(g.under.visits).toBe(1);
  expect(g.combat.objects.find(t=>t.site==='shutter:iron').hp).toBeGreaterThan(0);
});
test('free flight replay reconstructs map orders, a continuous live portal crossing and fire',()=>{
  const options={scenario:'free',assist:'guided',density:'peaceful'};
  const g=free(options),t=beginRecord(g,options);
  const n=g.under.facilities.rift.nodes;
  let shot=null;
  for(let i=0;i<1100&&!g.under.visits;i++){
    if(i===10)g.waypoint={facility:'rift',node:'gate',pos:n.gate,name:'Gate'};
    const input={throttle:1,fire:true};
    recordInput(t,g,input);
    shot=g.shots.at(-1);
    const prev=g.pos,shield=g.shield;
    step(g,input);
    if(g.under.visits){
      expect(g.shield).toBe(shield);
      expect(g.shots.includes(shot)).toBe(true);
      expect(Math.hypot(...g.pos.map((v,i)=>v-prev[i]))).toBeCloseTo(g.speed/120,8);
    }
  }
  expect(g.under.inside).toBe(true);
  const source=recording(g,t);
  const copy=replayRecord(source);
  expect(copy.game.waypoint).toEqual(g.waypoint);
  expect(copy.game.shots).toEqual(g.shots);
  expect(copy.game.under.visits).toBe(1);
  expect(()=>replayRecord(source,true)).toThrow();
  const edited=JSON.parse(source);
  edited.runs[0][1][0]=1;
  expect(()=>replayRecord(JSON.stringify(edited))).toThrow();
});
test('an abandoned, unrelated or practice win cannot settle a chapter or episode',()=>{
  const j=journal(()=>{throw Error('storage disabled');});
  const g=free({scenario:'run'});
  g.living.score=540;
  j.record(g);
  expect(j.state().best).toBe(0);
  while(g.status==='flying'&&g.tick<4800)step(g,{throttle:1});
  expect(g.status).toBe('won');
  j.record(g,true);
  expect(j.state().best).toBe(0);
  j.record(g);
  expect(j.record(g)).toBeUndefined();
  expect(j.state().best).toBe(g.living.score);
  expect(j.state().complete).toEqual([]);
});
