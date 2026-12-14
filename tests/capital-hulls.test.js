// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {HULLS,segmentHit,shipsContact} from '../src/capital-hulls.js';
import {capitalSkin} from '../src/capital-view.js';

const origin=[0,0,0];
const ship=(hull,pos=origin,q=[0,0,0,1])=>({hull,pos,q});
const caps=['shrike','longhaul','resolute','ironclad','vanguard','dreadstar','ark'];

test('seven immutable plans cover the exact metal bounds of both liveries',()=>{
  for(const id of caps){
    const h=HULLS[id];
    expect(Object.isFrozen(h.boxes[0].min)).toBe(true);
    expect(new Set(h.systems.map(p=>p.id)).size).toBe(h.systems.length);
    expect(new Set(h.mounts.map(m=>m.id)).size).toBe(h.mounts.length);
    const a=capitalSkin(h),b=capitalSkin(h,true);
    const buffer=a.metal.geometry;
    buffer.computeBoundingBox();
    expect(buffer.attributes.position.array).toEqual(b.metal.geometry.attributes.position.array);
    for(const side of ['min','max']){
      const reduce=side==='min'?Math.min:Math.max;
      expect(buffer.boundingBox[side].toArray()).toEqual(
        origin.map((_,k)=>Math.fround(reduce(...h.boxes.map(box=>box[side][k])))));
    }
    for(const system of h.systems)expect(a.metal.modules.has(system.id)).toBe(true);
    for(const skin of [a,b]){
      skin.metal.geometry.dispose();
      skin.light.geometry.dispose();
    }
  }
});

test('every capital mount backs onto a solid and clears its own firing axis',()=>{
  for(const id of caps){
    const s=ship(id);
    for(const {normal,pos,kind,id:socket} of HULLS[id].mounts){
      const project=n=>pos.map((x,k)=>x+n*normal[k]);
      expect(segmentHit(s,pos,project(2000))).toBeNull();
      const base=segmentHit(s,pos,project(-5));
      expect(base).toBeTruthy();
      if(kind==='turret'){
        expect(base.system).toBe(socket);
        // A first Dreadstar draft buried the lateral mounts in raised ribs.
        expect(segmentHit(s,pos,[pos[0],pos[1],-2000])).toBeNull();
      }
    }
  }
});

test('the aperture is hollow, the side rail is solid, and the launch bay is exposed',()=>{
  const carrier=ship('ark');
  expect(segmentHit(carrier,[0,0,-410],[0,0,410])).toBeNull();
  expect(segmentHit(carrier,[67,0,-410],[67,0,410]).t).toBeCloseTo(60/820,12);
  expect(segmentHit(carrier,[0,75,-410],[0,75,-295]).system).toBe('launch');
  expect(segmentHit(carrier,[0,67,-300],[0,67,-300]).t).toBe(0);
  expect(segmentHit(carrier,[0,66,-300],[0,66,-300])).toBeNull();
  expect(segmentHit(carrier,[0,66,-300],[0,66,-300],1).system).toBe('launch');
  expect(shipsContact(carrier,ship('longhaul',[0,0,600]),origin,[0,0,-600])).toBe(false);
  expect(shipsContact(carrier,ship('resolute',[0,0,600]),origin,[0,0,-600])).toBe(true);
  expect(shipsContact(ship('berth'),ship('resolute',[0,0,600]),origin,[0,0,-600])).toBe(false);
});

test('carrier passage uses each retained fighter envelope, including the wider Sovereign',()=>{
  const carrier=ship('ark'),fighter=ship('fighter',[59,0,500]),start=[59,0,-500];
  expect(shipsContact(carrier,fighter,origin,start)).toBe(false);
  expect(shipsContact(carrier,{...fighter,airframe:'sovereign'},origin,start)).toBe(true);
});

test('a translated, oblique engine is hit at its face before its socket',()=>{
  const angle=.725;
  const s=ship('resolute',[28400,-400,9000],[0,Math.sin(angle/2),0,Math.cos(angle/2)]);
  const previous=[28399,-401,9003];
  const at=(pos,z)=>[pos[0]+z*Math.sin(angle),pos[1],pos[2]+z*Math.cos(angle)];
  const hit=segmentHit(s,at(previous,200),at(s.pos,100),0,previous);
  expect(hit.system).toBe('engine');
  expect(hit.t).toBeCloseTo(.49,10);
});

test('compound sweeps catch mid-tick crossings under a common oblique rotation',()=>{
  const a=.618,b=.377;
  const q=[Math.sin(a)*Math.cos(b),Math.cos(a)*Math.sin(b),Math.sin(a)*Math.sin(b),Math.cos(a)*Math.cos(b)];
  // Rx(2a) Ry(2b). The flight is along the rotated local Z axis.
  const lift=(x,z)=>{
    const h=x*Math.cos(2*b)+z*Math.sin(2*b);
    const d=z*Math.cos(2*b)-x*Math.sin(2*b);
    return [h,-d*Math.sin(2*a),d*Math.cos(2*a)];
  };
  const host=ship('ark',origin,q);
  for(const x of [0,74]){
    const craft=ship('fighter',lift(x,600),q);
    expect(shipsContact(host,craft)).toBe(false);
    expect(shipsContact(host,craft,origin,lift(x,-600))).toBe(x===74);
  }
});
