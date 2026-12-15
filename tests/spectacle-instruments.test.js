// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {readGlass,instruments} from '../src/spectacle-instruments.js';
const fleet={player:{shieldMax:70,shields:[34,41,68,56,7,18],systems:{reactor:{max:60,hp:30}}}};
test('A weak dorsal arc and half reactor come from the ship in view',()=>{
  const g=readGlass(fleet,'fleet');
  expect(g.sector).toBe('Dorsal');
  expect(g.shield).toBe(.1);
  expect(g.core).toBe(.5);
  expect(g.bus).toBe('CORE');
});
test('Glass leaves gate admission to navigation, including strict rim contact',()=>{
  const jump={player:{fuel:0,overheat:true},info:{clearance:0,offset:35,limit:35}};
  expect(readGlass(jump,'jump')).toMatchObject({hot:true,approach:'OFFSET'});
  jump.info.clearance=2;
  expect(readGlass(jump,'jump').approach).toBe('CLEAR');
  jump.phase='transit';
  expect(readGlass(jump,'jump').approach).toBeNull();
});
test('Accessibility switches eliminate motion and leave simulation unchanged',()=>{
  const g={tick:4,boosting:true,shield:20,fuel:40};
  const initial=structuredClone(g),positions=[];
  const ctx=new Proxy({translate:(x,y)=>positions.push(y),createLinearGradient:()=>({addColorStop(){}})},
    {get:(obj,k)=>obj[k]??(()=>{})});
  const canvas={width:960,height:540,getContext:()=>ctx};
  for(const prefs of [{feedback:false},{reducedMotion:true},{shake:false},{motion:false},{}])
    instruments(canvas,g,'surface',prefs,true);
  expect(positions.length).toBe(8);
  for(const pos of positions.slice(0,6))expect(pos).toBeCloseTo(297);
  expect(positions[6]).toBeLessThan(297);
  expect(positions[6]).toBeGreaterThan(296);
  expect(g).toEqual(initial);
});
