// SPDX-License-Identifier: Apache-2.0
import {beforeAll,expect,test} from 'bun:test';

// The fixture owns browser globals for the duration of its Bun process.
// Keeping it isolated also catches accidental dependence on other test state.
let report;
beforeAll(()=>{
  const path=import.meta.dir+'/../scripts/input-equivalence.js';
  const result=Bun.spawnSync([process.execPath,path]);
  if(result.exitCode)throw Error(result.stderr.toString());
  report=JSON.parse(result.stdout.toString());
},60000);

test('six synthetic rigs match independent commands and per-tick career traces on both profiles',()=>{
  expect(report.status).toBe('PASS');
  expect(report.hz).toBe(120);
  expect(report.ticks).toBe(192);
  expect(report.rigs).toHaveLength(6);
  expect(Object.keys(report.schedules)).toEqual(['hz30','hz120','hz240','uneven']);
  expect(report.flights.map(f=>f.handling)).toEqual(['fv004','classic-v1']);
  for(const f of report.flights)expect(f.comparisons).toBe(24);
  const [a,b]=report.flights.map(f=>f.reference);
  expect(a.commands).toBe(b.commands);
  // Same commands alone do not establish equivalence across changed profiles.
  expect(a.initial).not.toBe(b.initial);
  expect(a.trajectory).not.toBe(b.trajectory);
});

test('an observed between-tick tap survives one read and a missed sample changes the outcome',()=>{
  const {seen,missed}=report.sampling;
  expect(seen.fire).toEqual([true,false]);
  expect(missed.fire).toEqual([false,false]);
  expect(seen.final).not.toBe(missed.final);
});

test('asymmetric calibration, magnitude and tie arbitration, absolute throttle and manual override',()=>{
  expect(report.arbitration).toEqual([0,-.25,-.25,.25,-1]);
  expect(report.lever.ticks).toBe(640);
  expect(report.lever.ticksPerSample).toEqual([1,4]);
});

test('a HOTAS recording plays through the historical reader without a connected device',()=>{
  expect(report.replay.device).toBe('HOTAS + pedals');
  expect(report.replay.ticks).toBe(report.ticks);
  expect(report.replay.tapeSha256).toMatch(/^[0-9a-f]{64}$/);
});
