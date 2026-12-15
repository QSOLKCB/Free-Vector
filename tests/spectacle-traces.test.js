// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {runHistories,snapshot,stateHash} from '../scripts/spectacle-traces.js';

test('a transient change, broken alias, lost field or flipped signed zero changes a replay digest',()=>{
  const player={hp:91,yaw:-0,next:undefined},b={player,ships:[player]};
  const initial=stateHash(b);
  const seen=[initial];
  player.hp--;
  seen.push(stateHash(b));
  player.hp++;
  expect(stateHash(b)).toBe(initial);
  b.ships=[{...player}];
  seen.push(stateHash(b));
  b.ships=[player];
  player.yaw=0;
  seen.push(stateHash(b));
  player.yaw=-0;
  delete player.next;
  seen.push(stateHash(b));
  expect(new Set(seen).size).toBe(5);
  expect(()=>stateHash({unhandled:new Set()})).toThrow();
});

test('a frozen box list still contains moving leaves shared with the machinery controller',()=>{
  const leaf={min:[1,2,3],delta:[0,0,0]};
  const wall={min:[4,5,6]};
  const s=snapshot({
    terrain:{seed:42,height:()=>0},
    boxes:Object.freeze([wall,leaf]),
    under:{hazards:[leaf]}
  });
  const a=s.copy(),b=s.copy();
  expect(s.read(a)).toBe(s.read(b));
  expect(a.boxes[1]).toBe(a.under.hazards[0]);
  expect(a.boxes[0]).toBe(b.boxes[0]);
  expect(()=>{a.boxes[0].min[0]++;}).toThrow();
  const before=s.read(b);
  a.under.hazards[0].min[0]++;
  expect(s.read(a)).not.toBe(before);
  expect(s.read(b)).toBe(before);
  a.under.hazards[0].min[0]--;
  expect(s.read(a)).toBe(before);
  a.boxes[0]=structuredClone(wall);
  expect(s.read(a)).not.toBe(before);
});

test('production observers see the same atmospheric, combat, docking and transit ticks as a bare replay',()=>{
  const old=globalThis.AudioContext;
  const r=runHistories(8);
  expect(globalThis.AudioContext).toBe(old);
  expect(r.unique).toBe(8);
  expect(r.hz).toBe(120);
  expect(r.comparisons).toBe(7*r.ticks);
  expect(r.events).toMatchObject({dock:2,destroy:1,launch:1,jump:1,arrive:1});
  expect(r.events.hit).toBeGreaterThan(0);
  expect(r.events.wreck).toBeGreaterThan(0);
  const {high,ultra,retro,switching,noParticles,muted}=r.arms;
  for(const arm of Object.values(r.arms))expect(arm.digest).toBe(r.digest);
  expect(high.voices).toBeGreaterThan(0);
  expect(muted.voices).toBe(0);
  expect(ultra.particles).toBeGreaterThan(retro.particles);
  expect(noParticles.particles).toBe(0);
  expect(ultra.plates).toBeGreaterThan(retro.plates);
  expect(switching.switches).toBe(r.ticks-r.histories);
  expect(Object.keys(switching.tiers)).toEqual(['retro','classic','high','ultra']);
});
