import {test,expect} from 'bun:test';
import {intervals,traversal} from '../scripts/vertical-observatory.js';
import {HZ} from '../src/sim.js';
import {CEILING,MAX_SPEED} from '../src/atmosphere.js';

test('quiet routes contribute tails, never a spurious attack or a zero inter-episode gap',()=>{
  const quiet={forward:{first:null,gaps:[],tail:4800}};
  expect(intervals([quiet],'forward')).toEqual({
    onsets:0,latestFirst:null,gaps:0,median:null,longest:null,longestTail:4800});
  const active=[
    {forward:{first:20,gaps:[380,1200,480],tail:960}},
    {forward:{first:1,gaps:[640],tail:45}}
  ];
  expect(intervals([...active,quiet],'forward')).toEqual({
    onsets:2,latestFirst:20,gaps:4,median:560,longest:1200,longestTail:4800});
  expect(intervals(active.slice(0,1),'forward').median).toBe(480);
});

test('an input-only Warzone pilot can climb and dive through a live cloud deck in one sortie',()=>{
  const r=traversal(120);
  expect(r.ticks).toBe(120*HZ);
  const losses=Object.values(r.losses).reduce((n,v)=>n+v,0);
  expect(r.starts).toBeLessThanOrEqual(1+losses);
  expect(r.first.sortie).toBeLessThanOrEqual(r.starts);
  expect(r.first.returnTick).toBeGreaterThan(r.first.upperTick);
  expect(r.roundTrips).toBeGreaterThanOrEqual(1);
  expect(r.highest).toBeGreaterThan(10000);
  expect(r.highest).toBeLessThan(CEILING);
  expect(r.topSpeed).toBeLessThanOrEqual(MAX_SPEED);
  expect(r.bands.upper.fireAtPilot).toBeGreaterThan(0);
  expect(r.bands.cloud.forward).toBeGreaterThan(0);
  expect(r.bands.surface.ticks+r.bands.cloud.ticks+r.bands.above.ticks+r.bands.upper.ticks).toBe(r.ticks);
  expect(r).toEqual(traversal(120));
},60000);
