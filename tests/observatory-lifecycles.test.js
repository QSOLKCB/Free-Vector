// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {lifecycles} from '../scripts/observatory-lifecycles.js';
import {stateHash} from '../scripts/spectacle-traces.js';

test('interrupted recordings release each observer, mixer and GL query and preserve the admitted trace',()=>{
  const environment=()=>['window','document','AudioContext','PerformanceObserver']
    .map(key=>Object.getOwnPropertyDescriptor(globalThis,key))
    .concat(Object.getOwnPropertyDescriptor(navigator,'getGamepads'));
  const before=environment();
  // Include all stop reasons, each with and without timer support.
  const result=lifecycles(6);
  expect(environment()).toEqual(before);
  expect(result).toMatchObject({
    status:'PASS',histories:6,unique:6,hz:120,comparisons:48,paused:6,
    reconnections:6,rearmed:6,suspensions:6,muted:6,audioOff:24,particlesOff:24,
    tiers:{retro:12,classic:12,high:12,ultra:12},switches:42,
    contexts:1,peakVoices:24,disposals:6,releases:90,queriesReleased:24,incomplete:6
  });
  expect(result.digest).toBe(stateHash(result.chains));
  expect(result.chains.map(row=>row[1])).toEqual([
    'shrike','longhaul','resolute','shrike','longhaul','resolute'
  ]);
},15000);
