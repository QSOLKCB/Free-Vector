// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {command,independent,survey} from '../scripts/release-professions.js';

test('New pilot earns equipment, protects a funded convoy and returns with paid freight without the case',async()=>{
  const jobs=await independent();
  expect(jobs.map(job=>job.name)).toEqual(['freight','bounties','mining','production','convoy','interstellar']);
  const [trade,combat,mine,refine,convoy,delivery]=jobs;
  expect(trade.before).toMatchObject({rev:0,station:'pad',credits:2500});
  expect(trade.observation).toEqual({sealed:4,freight:1880,margin:784});
  expect(combat.observation).toMatchObject({kills:2,paid:900});
  expect(new Set(combat.observation.bounties).size).toBe(2);
  expect(mine.observation.lot).toEqual({id:'rock:v1/cinder/49619/11/-1/-1',cut:9,taken:9});
  expect(mine.receipts.at(-1).action).toMatchObject({type:'flight',ticks:13629,to:'cinderEast'});
  expect(refine.observation).toEqual({used:{iron:2},made:{steel:1},hold:{iron:7},sale:578});
  expect(convoy.observation).toMatchObject({shipment:{from:'reach',to:'lyra',good:'alloys',qty:2,value:260},
    contacts:3,fee:40,discoveries:['survey:v1/lyra/wreck'],escort:460,net:530});
  expect(delivery.receipts.map(r=>r.action.type)).toEqual(['jumpBook','jumpCancel','jumpBook','jumpFlight']);
  expect(delivery.observation).toEqual({good:'fuel',units:4,reward:1480});
  expect(delivery.after).toMatchObject({rev:21,system:'reach',credits:4898,vessel:trade.before.vessel});
  for(let i=1;i<jobs.length;i++)expect(jobs[i].before).toEqual(jobs[i-1].after);
  const receipts=jobs.flatMap(j=>j.receipts);
  expect(receipts.every(r=>!r.action.type.startsWith('campaign'))).toBe(true);
  expect(new Set(receipts.map(r=>r.id)).size).toBe(21);
});

test('Survey proof belongs to the accepted beacon and settles at the destination',async()=>{
  const {before,observation,receipts,after}=await survey();
  expect(before.rev).toBe(0);
  expect(observation.beacon).toBe(receipts[0].action.id);
  expect(receipts[1].action).toMatchObject({proof:observation.beacon,ticks:7731,kills:0,to:'magma'});
  expect(after.credits-before.credits).toBe(2150);
});

test('The funded test pilot purchases one Longhaul, recovers at the slip and reboards the retained ship',async()=>{
  const {before,observation,receipts,after}=await command();
  expect(observation).toMatchObject({serial:'capital:v1/374',dock:'slip/cinderEast',ticks:1608});
  expect(receipts.map(r=>r.delta)).toEqual([-200000,0,0]);
  expect(receipts[0].action).toEqual({type:'capitalBuy',id:'longhaul'});
  expect(receipts[1].action.vessel).toBe(observation.serial);
  expect(receipts[2].action.id).toBe(before.vessel);
  expect(after).toMatchObject({station:before.station,vessel:before.vessel,credits:203725});
});
