// SPDX-License-Identifier: Apache-2.0
import { expect, test } from 'bun:test';
import { newV2, transact } from '../src/career.js';
import { dealerPanel } from '../src/dealers.js';
import { FLEET, KITS } from '../src/fleet.js';
import { PORTS } from '../src/ports.js';

// Capture each enabled/refused control at the presentation boundary.
// Confirmation, controller focus and 3D drawing run in smoke_shipyard.py.
function inspect(p,prefs){
  const controls={};
  const tab=prefs.item?'outfit':'shipyard';
  const before=structuredClone(p);
  const html=dealerPanel({p,prefs,tab,text:String,button(id,label,action,why){
    if(Object.hasOwn(controls,id))throw Error('Duplicate dealer control '+id);
    controls[id]=why;
    return label;
  }});
  expect(p).toEqual(before);
  expect(html).not.toMatch(/undefined|NaN/);
  return {html,controls};
}

test('every port permits inspection before purchase, including remote and recovery-only stock',()=>{
  for(const station of Object.keys(PORTS)){
    const pilot={...newV2(49619),station};
    for(const hull of Object.values(FLEET)){
      const {html,controls}=inspect(pilot,{inspect:hull.id});
      expect(html).toContain('data-hull="'+hull.id+'"');
      expect(html).toContain(hull.maker);
      expect(controls['inspect-'+hull.id]).toBe('');
      if(!hull.ports.includes(station)){
        for(const id of hull.ports)expect(html).toContain(PORTS[id].name);
        expect(controls['buyShip-'+hull.id]).toContain('Available at');
      }
    }
    for(const kit of Object.values(KITS)){
      const {html,controls}=inspect(pilot,{item:kit.id});
      expect(html).toContain('data-kit="'+kit.id+'"');
      expect(html).toContain(kit.effect);
      expect(controls['item-'+kit.id]).toBe('');
      if(!kit.ports.length){
        expect(controls['equip-'+kit.id]).toContain('Recovery only');
        expect(html).toContain('rumours');
      }
    }
  }
});

test('Peregrine shows distinct total costs, refund and local boarding without duplicate purchase',()=>{
  const pilot={...newV2(49619),station:'ruin',credits:37180};
  const {html,controls}=inspect(pilot,{inspect:'peregrine'});
  for(const figure of ['23,000','3,850','19,150','18,030','14,180'])expect(html).toContain(figure+' cr');
  expect(controls['hull-peregrine']).toBe('');
  expect(controls['buyShip-peregrine']).toBe('');
  const exchanged=transact(pilot,{type:'hull',id:'peregrine'}).player;
  const down=inspect(exchanged,{inspect:'kestrel'});
  expect(down.html).toContain('Refund');
  expect(down.html).toContain('10,600 cr');
  const owner=transact(pilot,{type:'buyShip',id:'peregrine'}).player;
  const local=inspect(owner,{inspect:'kestrel'});
  expect(local.controls['switch-kestrel']).toBe('');
  expect(local.controls).not.toHaveProperty('buyShip-kestrel');
  const remote=inspect({...owner,station:'pad'},{inspect:'kestrel'});
  expect(remote.controls['switch-kestrel']).toContain('Vacant Works');
});

test('rejecting a transfer leaves the separate bare purchase available and shows remote fit requirements',()=>{
  const pilot={...newV2(49619),station:'ruin',credits:60000};
  const swift=transact(pilot,{type:'hull',id:'swift'}).player;
  const fitted=transact(swift,{type:'equip',id:'nova'}).player;
  const offer=inspect(fitted,{inspect:'peregrine'});
  expect(offer.controls['hull-peregrine']).toContain('tier 3');
  expect(offer.controls['buyShip-peregrine']).toBe('');
  expect(offer.html).toContain('Echo Prism needs tier 3');
  const refused=inspect({...pilot,station:'pad'},{item:'nova'});
  expect(refused.controls['equip-nova']).toContain('Vacant Works');
  expect(refused.html).toContain('Echo Prism needs tier 3');
});

test('ammunition loss is disclosed before sale and the local locker preserves spent magazines',()=>{
  const pilot=newV2(49619);
  pilot.ammo[4]=7;
  const fitted=inspect(pilot,{item:'fusion'});
  expect(fitted.html).toContain('Remaining rounds are discarded');
  expect(fitted.html).toContain('770 cr');
  const parked=transact(pilot,{type:'store',id:'fusion'}).player;
  const offer=inspect(parked,{item:'fusion'});
  expect(offer.controls['retrieve-fusion']).toBe('');
  expect(offer.controls).not.toHaveProperty('equip-fusion');
  expect(offer.html).toContain('with 7 rounds');
  const cache=inspect({...parked,recovered:['echo']},{item:'echo'});
  expect(cache.controls['equip-echo']).toBe('');
  expect(cache.html).toContain('Use your recovered kit');
});
