import {expect,test} from 'bun:test';
import {createGame,step} from '../src/sim.js';
import {crossesGate,explore} from '../src/expedition.js';
import {record,play,digest} from '../scripts/expedition-replay.js';
import ledger from '../evidence/fv-002/replay.json';

test('both editions fly the original drone approach with identical stick response',()=>{
  const classic=createGame(49619,'legacy'), wide=createGame(49619);
  expect(classic.terrain.extent).toBeUndefined();
  for(let i=0;i<600;i++){
    const cmd={roll:i<100?.7:0,yaw:.009,pitch:-.004,throttle:i<200?1:-.6,boost:i>300};
    step(classic,cmd);step(wide,cmd);
    for(const field of ['pos','q','axes','fuel','throttle','speed','boosting'])expect(wide[field]).toEqual(classic[field]);
  }
  expect(wide.status).toBe('flying');
});

test('all five mission receipts regenerate and replay through four render schedules',()=>{
  for(const receipt of ledger.flights){
    const {mode,seed}=receipt.trace;
    expect(record(mode,seed)).toEqual(receipt);
    for(const fps of [30,60,144,165]){
      const g=play(receipt,fps);
      expect(g.status).toBe('won');
      expect(g.progress).toBe(g.route.length);
      expect(g.events.filter(e=>e.type==='won')).toHaveLength(1);
      if(mode==='survey')expect(g.visited).toContain('ash');
      if(mode==='impact'||mode==='survey')for(const s of g.route)expect(g.discovered).toContain(s.id);
      const tick=g.tick;
      step(g,{fire:true,boost:true});
      expect(g.tick).toBe(tick);
      expect(g.events).toEqual([]);
    }
  }
},30000);

test('stale configuration, rules, inputs and settlement are rejected',()=>{
  const valid=ledger.flights[1];
  for(const name of ['seed','extent','ruleset','hz']){
    const r=structuredClone(valid);
    r.trace[name]++;
    expect(()=>play(r)).toThrow();
  }
  const r=structuredClone(valid);
  r.trace.runs[0][1].roll=1;
  expect(()=>play(r)).toThrow();
  expect(()=>play({...valid,finalSha256:'0'})).toThrow();
  expect(()=>play({...valid,ticks:valid.ticks+1})).toThrow();
});

test('one-way gate crossings, exact rim, misses, wrong order and duplicate visits',()=>{
  const g=createGame(49619,'rift');
  const [one,two]=g.route;
  const [x,y,z]=one.pos,a=[x,y,z+2],b=[x,y,z-2];
  expect(crossesGate(one,a,b)).toBe(true);
  expect(crossesGate(one,b,a)).toBe(false);
  expect(crossesGate(one,a,a)).toBe(false);
  expect(crossesGate(one,[x+120,y,z+2],[x+120,y,z-2])).toBe(true);
  expect(crossesGate(one,[x+120.01,y,z+2],[x+120.01,y,z-2])).toBe(false);
  g.pos=two.pos.slice();
  explore(g,[g.pos[0],g.pos[1],g.pos[2]+3]);
  expect(g.progress).toBe(0);
  g.pos=b;
  explore(g,a);explore(g,a);
  expect(g.progress).toBe(1);
  expect(g.events.filter(e=>e.type==='checkpoint')).toHaveLength(1);
});

test('a chart mark cannot complete a scan, and an occluded approach is rejected',()=>{
  const g=createGame(49619,'impact');
  g.waypoint=g.route[0];
  const prior=g.pos;
  g.pos=g.route[1].pos.slice();
  explore(g,prior);
  expect(g.progress).toBe(0);
  g.pos=g.route[0].pos.slice();
  const [x,y,z]=g.pos;
  g.boxes=[{min:[x-200,y-300,z-100],max:[x+200,y+300,z-99]}];
  explore(g,g.pos);
  expect(g.progress).toBe(0);
  g.boxes=[];
  explore(g,g.pos);
  explore(g,g.pos);
  expect(g.progress).toBe(1);
  expect(g.discovered).toEqual([g.route[0].id]);
});

test('1000 restarts discard the flight log, command queue, waypoint and mutable route state',()=>{
  const baseline=digest(createGame(91,'circuit'));
  let previous;
  for(let i=0;i<1000;i++){
    const g=createGame(91,'circuit');
    expect(digest(g)).toBe(baseline);
    expect(g.waypoint).toBeNull();
    if(previous){
      expect(g.boxes).toBe(previous.boxes);
      expect(g.route).not.toBe(previous.route);
      expect(g.discovered).toEqual([]);
    }
    step(g,{boost:true,fire:true});
    g.route[0].pos[1]=0;g.progress=6;g.waypoint=g.route[1];
    g.discovered.push('mine');g.visited.push('ash');
    previous=g;
  }
  const other=createGame(92,'circuit');
  expect(other.boxes).not.toBe(previous.boxes);
  expect(createGame(91,'circuit',{extent:32000}).sites.length).toBeLessThan(other.sites.length);
  expect(digest(createGame(91,'circuit'))).toBe(baseline);
});

test('exploration and course geometry support both sizes and fresh seeds',()=>{
  for(const extent of [32000,64000])for(const seed of [0,1,49619,4294967295]){
    for(const mode of ['free','rift','circuit','survey','impact']){
      const g=createGame(seed,mode,{extent});
      expect(g.targets).toHaveLength(0);
      for(const o of g.route)expect(o.pos[1]-g.terrain.height(o.pos[0],o.pos[2])).toBeGreaterThan(80);
      if(mode==='rift'||mode==='circuit')expect(record(mode,seed,extent).status).toBe('won');
    }
  }
},15000);
