import { test, expect } from 'bun:test';
import * as api from '../src/sim.js';
import { controls, corpus, episodes, route, sight } from '../scripts/living-observatory.js';

test('FV-003 control trajectory includes every tick on five starting lanes',()=>{
  const archived=controls(api,'free');
  expect(archived.sha256).toBe('84d442652a6ef2476ac2b673d00ebac71d0183360c0814317665dbb2b24b7f1d');
  expect(controls(api,'living')).toEqual(archived);
},30000);

test('a burst counts once, ends do not invent engagements, no contacts have a null onset',()=>{
  expect(episodes([],500,360)).toEqual({first:null,count:0,gaps:[],tail:500});
  expect(episodes([1,1,360,720,730,1200],1800,360))
    .toEqual({first:1,count:3,gaps:[360,470],tail:600});
});

test('forward sampling uses body axes, nominal distance and real occlusion',()=>{
  const g={pos:[0,100,0],q:[0,0,0,1],terrain:{sweep:(_a,b)=>b[1]>105?.5:null}};
  const craft=[[0,100,-1500],[0,100,950],[400,100,-950],[0,100,-2301],
    [0,110,-140],[0,100,-1501],[900,100,-450]].map(pos=>({pos}));
  expect(sight(g,craft)).toEqual({forward:3,near:1});
  g.q=[0,1,0,0];
  expect(sight(g,craft)).toEqual({forward:1,near:1});
});

test('a default Instant launch presents a clear hostile and hostile fire inside ten seconds',()=>{
  const r=route(api,'instant','rift','frontier',10);
  expect(r.aim).not.toBeNull();
  expect(r.fire.first).not.toBeNull();
  expect(r.aim).toBeLessThanOrEqual(1200);
  expect(r.fire.first).toBeLessThanOrEqual(1200);
});

test('fresh encounters reproduce dirty one-second starts including projectiles and AI',()=>{
  const report=corpus(12);
  expect(report.restarts).toBe(12);
  expect(report.shooting).toBeGreaterThan(0);
  expect(report.peak.playerShots).toBeGreaterThan(0);
},30000);
