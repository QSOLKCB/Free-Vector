// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {SYSTEMS,gateFor,mapFrame,planRoute} from '../src/stellar.js';
import {WORLDS} from '../src/worlds.js';
const all=Object.values(SYSTEMS);
test('stable chart identities retain the seven worlds and pair each reciprocal aperture',()=>{
  expect(SYSTEMS.reach.bodies.map(b=>b.id)).toEqual(Object.keys(WORLDS));
  const ids=new Set();
  for(const s of all){
    for(const obj of [s,...s.bodies,...s.gates,...s.sites,...s.rocks,s.station]){
      expect(Object.isFrozen(obj)).toBe(true);
      expect(ids.has(obj.id)).toBe(false);
      ids.add(obj.id);
    }
    for(const g of s.gates){
      expect(gateFor(g.to,g.from).id).toBe(g.arrivalId);
      expect(Math.hypot(...g.normal)).toBeCloseTo(1,12);
    }
  }
});
test('each atlas route quotes actual gates and retains a free compatible route home',()=>{
  expect(planRoute('reach','veil').gates.map(g=>g.to)).toEqual(['lyra','veil']);
  expect(planRoute('reach','veil').cost).toBe(100);
  expect(planRoute('veil','reach').cost).toBe(0);
  expect(planRoute('lyra','reach',true).ok).toBe(true);
  for(const [a,b] of [['reach','veil'],['lyra','veil'],['veil','reach'],['constructor','reach'],['reach','?']]){
    const r=planRoute(a,b,true);
    expect(r.ok).toBe(false);
    expect(r.reason.length).toBeGreaterThan(5);
  }
});
test('overshoot stays on the exit side and does not snap to the centre',()=>{
  const g=gateFor('reach','lyra'),pose={pos:[50,25,-5002],vel:[0,0,-230],q:[0,0,0,1]};
  const out=mapFrame(g,pose);
  expect(out.pos[2]).toBeCloseTo(-4998,10);
  expect(out.pos[0]).toBeCloseTo(-50,10);
  expect(out.pos[1]).toBe(25);
  expect(out.vel[2]).toBeCloseTo(230,10);
  for(const bad of [{q:[0,0,0,0]},{pos:[1,2,NaN]},{vel:[0,Infinity,0]},{vel:Array(3)},{pos:[0,,0]}])
    expect(()=>mapFrame(g,{...pose,...bad})).toThrow();
  expect(()=>mapFrame({...g,id:'forged'},pose)).toThrow();
});
