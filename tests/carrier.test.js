// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {point,localPoint,velocity,localVelocity,rotate,unrotate,crossing,
  createHangar,checkComplement,transfer,destroyHangar} from '../src/carrier.js';
import {HULLS,segmentHit} from '../src/capital-hulls.js';
import {createBattle,battleTick,battleOrder} from '../src/capital.js';

const zero=[0,0,0],q=[0,0,0,1],bay=HULLS.ark.gate;
const ark={id:'watch/ark',pos:[15,21930,33],q,hp:1,hull:'ark'};

test('Carrier origin velocity alone leaves an off-axis fighter sliding six m/s',()=>{
  const s={...ark,omega:[0,0,2],vel:[5,0,0]};
  const r=[3,0,0],v=velocity(s,r);
  expect(v).toEqual([5,6,0]);
  expect(point(s,r)).toEqual([18,21930,33]);
  expect(localVelocity(s,[18,21930,33],v)).toEqual(zero);
  expect(localVelocity(s,[18,21930,33],s.vel)).toEqual([0,-6,0]);
  expect(velocity(s,[0,0,12])).toEqual(s.vel);
});

test('Nonidentity attitude uses world angular velocity and a proper rotation',()=>{
  const s={...ark,q:[.5,.5,.5,.5],omega:[1,0,0],vel:[2,-1,0]};
  const r=[5,10,20],world=[35,21935,43];
  expect(point(s,r)).toEqual(world);
  expect(localPoint(s,world)).toEqual(r);
  expect(rotate(s.q,r)).toEqual([20,5,10]);
  expect(unrotate(s.q,[20,5,10])).toEqual(r);
  expect(velocity(s,r,[3,2,1])).toEqual([3,-8,7]);
  expect(localVelocity(s,world,[3,-8,7])).toEqual([3,2,1]);
  expect(()=>rotate([1,1,0,1],r)).toThrow();
  expect(()=>velocity({...s,omega:[NaN,1,0]},r)).toThrow();
});

test('Dawn Ark admits inward crossings at the mouth with guaranteed clearance only',()=>{
  const at=(dx,dz)=>point(ark,[dx,0,bay.pos[2]+dz]);
  const near=at(0,-2),far=at(0,1),r=HULLS.fighter.radius;
  expect(crossing(ark,bay,near,far,r)).toBe(true);
  expect(crossing(ark,bay,far,near,r)).toBe(false);
  expect(crossing(ark,bay,near,at(0,-.01),r)).toBe(false);
  expect(crossing(ark,bay,at(0,0),far,r)).toBe(false);
  expect(crossing(ark,bay,at(55,-1),at(55,1),10)).toBe(false);
  expect(crossing(ark,bay,at(64,-1),at(0,1),r)).toBe(true);
  expect(crossing(ark,bay,at(70,-1),at(48,1),r)).toBe(false);
  expect(crossing({...ark,hp:0},bay,near,far,r)).toBe(false);
  expect(crossing({...ark,vel:[0,0,.01]},bay,near,far,r)).toBe(false);
  expect(crossing({...ark,omega:[0,0,.01]},bay,near,far,r)).toBe(false);
  expect(crossing({...ark,id:'other',pos:[160,21930,33]},bay,near,far,r)).toBe(false);
  expect(crossing(ark,bay,near,far,HULLS.shrike.radius)).toBe(false);
  expect(segmentHit(ark,at(0,-50),at(0,800),r)).toBeNull();
  expect(segmentHit(ark,at(90,-50),at(90,80),r)).toBeTruthy();
});

test('A recovered serial cannot replay a stale sortie request under either revision',()=>{
  const h=createHangar('alpha',2);
  const [one,two]=h.initial;
  expect(transfer(h,two,'launch','sortie',0,true)).toBe(false);
  expect(transfer(h,two,'launch','sortie',0)).toBe(true);
  expect(h.available).toEqual([one]);
  expect(h.airborne).toEqual([two]);
  expect(transfer(h,two,'recover','landed',1)).toBe(false);
  expect(transfer(h,two,'return','approach',1)).toBe(true);
  expect(transfer(h,two,'recover','landed',2)).toBe(true);
  const prior=JSON.stringify(h);
  for(const id of [one,two]){
    expect(transfer(h,id,'launch','sortie',0)).toBe(false);
    expect(transfer(h,id,'launch','sortie',3)).toBe(false);
    expect(transfer(h,id,'launch','changed',0)).toBe(false);
  }
  expect(transfer(h,two,'recover','second',3)).toBe(false);
  expect(JSON.stringify(h)).toEqual(prior);
  expect(transfer(h,two,'launch','next',3)).toBe(true);
  expect(checkComplement(h)).toBe(true);
});

test('Carrier loss retires the queue and parked complement exactly once',()=>{
  const h=createHangar('lost',3,['reserve']);
  const [one,two,three]=h.initial;
  expect(transfer(h,one,'launch','carrier-loss/0',0)).toBe(true);
  expect(transfer(h,two,'launch','b',1)).toBe(true);
  expect(transfer(h,two,'return','c',2)).toBe(true);
  expect(destroyHangar(h)).toBe(true);
  expect(destroyHangar(h)).toBe(false);
  expect(h.destroyed.sort()).toEqual([two,three].sort());
  expect(h.airborne).toEqual([one]);
  expect(transfer(h,one,'return','d',h.revision)).toBe(false);
  expect(transfer(h,'reserve','reinforce','e',h.revision)).toBe(false);
  expect(transfer(h,one,'loss','f',h.revision)).toBe(true);
  expect(transfer(h,one,'loss','g',h.revision)).toBe(false);
  expect(h.destroyed.length).toBe(3);
  expect(checkComplement(h)).toBe(true);
});

test('A correct scalar count does not authorize the wrong account or replenishment',()=>{
  const h=createHangar('watch',2,['reserve']);
  const [one]=h.initial;
  expect(checkComplement({...h,available:[one],airborne:[one]})).toBe(false);
  expect(checkComplement({...h,available:[one,'unknown']})).toBe(false);
  expect(transfer(h,one,'loss','fatal',0)).toBe(true);
  expect(transfer(h,one,'reinforce','erased',1)).toBe(false);
  expect(transfer(h,'new','reinforce','unissued',1)).toBe(false);
  expect(transfer(h,'reserve','reinforce','form',1)).toBe(true);
  expect(transfer(h,'reserve','reinforce','repeat',2)).toBe(false);
  expect(h.reinforcements).toEqual(['reserve']);
  expect(h.destroyed).toEqual([one]);
  expect(checkComplement(h)).toBe(true);
  expect(()=>createHangar('bad',2,['bad/fighter/1'])).toThrow();
  expect(()=>createHangar('bad',0,['same','same'])).toThrow();
  expect(()=>createHangar('bad',-1)).toThrow();
});

test('Pilot inside the launch path blocks wing dispatch without debiting the deck',()=>{
  const b=createBattle({scenario:'recovery',difficulty:'peaceful'});
  const h=b.carrier.hangar;
  battleTick(b,{fleet:['wing:follow']});
  while(b.tick<180)battleTick(b);
  expect(b.player.pos[2]).toBeGreaterThan(b.gate[2]-300);
  expect(h.available).toEqual(h.initial);
  expect(h.revision).toBe(0);
  while(b.tick<600)battleTick(b);
  expect(h.airborne).toEqual([h.initial[0]]);
  expect(b.ships.filter(s=>s.parent===b.carrier.id).map(s=>s.id)).toEqual(h.airborne);
  battleTick(b,{fleet:['wing:return']});
  while(!b.carrier.queue.length&&b.tick<2200)battleTick(b);
  expect(h.recovery).toEqual([h.initial[0]]);
  expect(b.ships.some(s=>s.id===h.initial[0])).toBe(false);
  const due=b.tick+240;
  while(b.tick<due-1)battleTick(b);
  expect(h.available.length).toBe(3);
  battleTick(b);
  expect(h.recovery).toEqual([]);
  expect(h.available.length).toBe(4);
  expect(b.recoveries).toBe(1);
});

test('A disabled flight deck diverts to a real crossing at the rescue slip',()=>{
  const b=createBattle({scenario:'recovery',difficulty:'peaceful'});
  b.carrier.systems.launch.hp=0;
  battleTick(b,{fleet:['wing:follow']});
  expect(b.home).toBe(b.berth);
  expect(b.carrier.hangar.revision).toBe(0);
  battleTick(b,{fleet:['dock']});
  while(b.tick<4800&&b.status==='flying')battleTick(b);
  expect(b.status).toBe('won');
  expect(b.player.previous[2]).toBeLessThan(b.gate[2]);
  expect(b.player.pos[2]).toBeGreaterThanOrEqual(b.gate[2]);
  expect(b.log.find(e=>e.type==='dock').dock).toBe(b.berth.id);
  expect(b.carrier.hangar.revision).toBe(0);
  expect(battleOrder(b)).toBeNull();
});

test('Final approach fixtures reject the wrong berth and excess speed on the actual tick',()=>{
  for(const [slip,speed,accepted] of [[true,120,false],[false,220,false],[false,120,true]]){
    const b=createBattle({scenario:'recovery',difficulty:'peaceful'});
    while(b.tick<600)battleTick(b);
    expect(b.cleared).toBe(true);
    const base=slip?b.berth:b.carrier;
    const pos=point(base,base.bay.pos);
    pos[2]-=.25;
    Object.assign(b.player,{pos,q:[0,1,0,0],speed,vel:[0,0,speed]});
    battleTick(b);
    expect(b.status).toBe(accepted?'won':'flying');
    expect(b.events.some(e=>e.type==='dock')).toBe(accepted);
    expect(battleOrder(b)).toBeNull();
  }
});
