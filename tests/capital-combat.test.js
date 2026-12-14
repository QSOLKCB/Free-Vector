// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {arm,BATTERIES,combatTick,impact,shieldSector,visible} from '../src/capital-combat.js';
import {point} from '../src/carrier.js';
import {segmentHit} from '../src/capital-hulls.js';

function ship(id,hull,pos,side,gear=[]){
  return arm({id,hull,pos,q:[0,0,0,1],vel:[0,0,0],side},gear);
}
function pair(hull='shrike',pos=[0,0,-600],other='fighter',gear=[]){
  const p=ship('pilot',hull,[0,0,0],'union',gear);
  const t=ship('raider',other,pos,'hostile');
  t.holdFire=true;
  const b={tick:0,ships:[p,t],player:p,target:t.id,shots:[],events:[],effects:[],difficulty:'standard'};
  return {b,p,t};
}
function advance(b,n,input={}){
  for(let i=0;i<n;i++){++b.tick;combatTick(b,input);}
}
function bolt(owner,id=1,damage=80){
  return {id,owner,damage,weapon:'Pulse',vel:[0,0,-2200],pos:[0,0,-1],remaining:100,side:'union'};
}

test('shield direction includes bank, dorsal, ventral and documented priority',()=>{
  const q=[0,0,0,1];
  const axes=[[0,0,-1],[0,0,1],[-1,0,0],[1,0,0],[0,1,0],[0,-1,0]];
  expect(axes.map(v=>shieldSector(q,v))).toEqual([0,1,2,3,4,5]);
  expect(shieldSector(q,[1,1,-1])).toBe(0);
  expect(shieldSector(q,[-1,-1,0])).toBe(2);
  expect(shieldSector([0,0,1,0],[0,1,0])).toBe(5);
  expect(shieldSector([0,1,0,0],[0,0,-1])).toBe(1);
  expect(()=>shieldSector(q,[0,0,0])).toThrow();
  expect(()=>shieldSector(q,[Infinity,0,0])).toThrow();
});

test('one shot, one screen, one overflow and one module loss',()=>{
  const {p,t,b}=pair('fighter',[0,0,-600],'shrike');
  const shot=bolt(p.id,1,103);
  expect(impact(b,t,shot,'missing',t.pos)).toBe(false);
  expect(impact(b,t,shot,'constructor',t.pos)).toBe(false);
  expect(t.hp).toBe(t.maxHp);
  expect(impact(b,t,shot,'engine',t.pos)).toBe(true);
  expect(impact(b,t,shot,'engine',t.pos)).toBe(false);
  expect(t.hp).toBe(352);
  expect(t.shields).toEqual([65,0,65,65,65,65]);
  expect(t.systems.engine.hp).toBe(0);
  expect(t.playerHit).toBe(true);
  expect(impact(b,t,bolt(p.id,2,9),'engine',t.pos)).toBe(true);
  expect(t.hp).toBe(343);
  expect(b.events.filter(e=>e.type==='disabled')).toHaveLength(1);
});

test('two simultaneous physical hits debit two shots and produce one destruction',()=>{
  const {b,p,t}=pair('fighter',[0,0,-20]);
  b.shots=[bolt(p.id),bolt(p.id,2)];
  advance(b,1);
  expect(t.hp).toBe(0);
  expect(t.killedBy).toBe(p.id);
  expect(b.shots).toHaveLength(0);
  expect(b.events.map(e=>e.type)).toEqual(['hit','hit','destroyed']);
  expect(b.events.filter(e=>e.type==='hit').map(e=>e.shot)).toEqual([1,2]);
});

test('bearing is a request only, a lock cannot damage a hidden module through the bow',()=>{
  const {b,t}=pair('fighter',[0,0,-1200],'shrike');
  t.q=[0,1,0,0];
  b.subsystem='engine';
  advance(b,155,{fire:true});
  expect(t.hp).toBeLessThan(t.maxHp);
  expect(t.systems.engine.hp).toBe(t.systems.engine.max);
  expect(t.shields[0]).toBe(0);
  const bad=pair('fighter',[0,0,-700],'shrike');
  bad.b.subsystem='constructor';
  advance(bad.b,20,{fire:true});
  expect(bad.b.combatStats.fired).toBe(0);
});

test('aimed fighter fire disables a physically exposed drive',()=>{
  const {b,t,p}=pair('fighter',[0,0,-1200],'shrike');
  b.subsystem='engine';
  advance(b,210,{fire:true});
  const hit=b.events.find(e=>e.type==='disabled');
  expect(hit.system).toBe('engine');
  expect(hit.source).toBe(p.id);
  expect(t.systems.engine.hp).toBe(0);
  expect(t.hp).toBeGreaterThan(0);
  expect(t.shields[1]).toBe(0);
  expect(p.shields).toHaveLength(1);
});

test('a rotating mount cannot fire through the firing ship or another hull',()=>{
  const {b,p,t}=pair('shrike',[0,0,1000]);
  p.systems.turret1.hp=0;
  const start=point(p,p.turrets[0].pos);
  expect(segmentHit(p,start,t.pos).box.role).toBe('mast');
  expect(visible(b,p,t,start,t.pos)).toBe(false);
  advance(b,260);
  expect(b.combatStats.obstructed).toBeGreaterThan(0);
  expect(b.combatStats.fired).toBe(0);
  expect(p.energy).toBe(p.maxEnergy);
  const clear=pair('shrike',[0,0,-1300]);
  clear.b.ships.push(ship('block','longhaul',[0,0,-500],'union'));
  clear.b.ships[2].holdFire=true;
  advance(clear.b,130,{fire:true});
  expect(clear.b.combatStats.fired).toBe(0);
  expect(clear.p.energy).toBe(clear.p.maxEnergy);
});

test('destroyed mounts and held orders cannot fire, mode selection is deterministic',()=>{
  const {b,p,t}=pair('shrike',[0,150,-850]);
  const other=ship('a','fighter',[0,150,-850],'hostile');
  other.holdFire=true;
  b.ships.push(other);
  combatTick(b);
  expect(p.turrets[0].target).toBe(other.id);
  advance(b,1,{fleet:['turret']});
  expect(p.turrets[0].target).toBe(t.id);
  p.mode='Hold';
  advance(b,120);
  expect(p.turrets.every(m=>m.target===null)).toBe(true);
  p.mode='Auto';
  p.systems.turret0.hp=0;
  advance(b,120);
  expect(b.combatStats.fired).toBe(0);
});

test('one shared hull search and a three-track cap even with eight turrets',()=>{
  const {b,p}=pair('dreadstar');
  for(let i=0;i<10;i++){
    const t=ship('e'+i,'fighter',[i*100,350,-1100],'hostile');
    t.holdFire=true;b.ships.push(t);
  }
  advance(b,36);
  expect(p.turrets).toHaveLength(8);
  expect(p.tracks).toHaveLength(3);
  expect(b.combatStats.scans).toBe(1);
  expect(b.combatStats.visits).toBe(12);
  advance(b,1);
  expect(b.combatStats.scans).toBe(2);
});

test('power plant and shield fittings change real recovery, sensors affect acquisition range',()=>{
  const {p,b}=pair('shrike',[0,0,-1800],'fighter',['shield','reactor','turret']);
  const plain=pair('shrike');
  expect(p.shieldMax).toBe(98);
  expect(p.regen).toBe(33);
  expect(p.turrets[0].delay).toBe(.75*plain.p.turrets[0].delay);
  p.systems.sensor.hp=0;
  advance(b,30);
  expect(b.combatStats.fired).toBe(0);
  p.systems.sensor.hp=20;
  advance(b,1);
  expect(b.combatStats.fired).toBeGreaterThan(0);
  p.mode='Hold';p.energy=0;
  p.systems.reactor.hp=0;
  p.systems.shield.hp=0;
  p.shields.fill(0);
  advance(b,120);
  expect(p.energy).toBeCloseTo(8.25);
  expect(p.shields).toEqual([0,0,0,0,0,0]);
});

test('screen recharge has a directional delay and charge cannot be raised twice',()=>{
  const {b,p,t}=pair();
  p.mode='Hold';p.shields.fill(0);
  advance(b,1,{fleet:['shield']});
  expect(p.shieldMode).toBe('Fore');
  expect(p.shields[0]).toBeCloseTo(5*p.shields[1]);
  expect(p.deflectUntil).toBe(241);
  expect(impact(b,p,bolt(t.id),'engine',p.pos)).toBe(true);
  expect(p.hp).toBeCloseTo(p.maxHp-(20-.6*65/2400));
  const charge=p.energy;
  advance(b,1,{fleet:['shield']});
  expect(p.deflectUntil).toBe(241);
  expect(p.energy).toBeGreaterThan(charge);
  advance(b,598);
  expect(p.shields[1]).toBe(0);
  advance(b,1);
  expect(p.shields[1]).toBeGreaterThan(0);
});

test('torpedo and primary triggers share a mount, repeated ticks and a full pool spend nothing extra',()=>{
  const {b,p}=pair();
  p.mode='Hold';
  combatTick(b,{fire:true,secondary:true});
  combatTick(b,{fire:true,secondary:true});
  expect(p.ammo).toBe(5);
  expect(p.energy).toBe(145);
  expect(b.shots).toHaveLength(1);
  expect(b.shots[0].weapon).toBe('Torpedo');
  advance(b,1,{fire:true});
  expect(b.combatStats.fired).toBe(1);
  const f=pair('fighter');
  const full=Array.from({length:192},(_,i)=>({...bolt(f.p.id,i+1),pos:[1000,i,-100]}));
  f.b.shots=full;
  combatTick(f.b,{secondary:true});
  expect(f.p.ammo).toBe(2);
  expect(f.p.energy).toBe(f.p.maxEnergy);
  expect(f.b.combatStats.fired).toBe(0);
});

test('a broadside uses all three facing sockets and no opposite ports',()=>{
  const {p,b}=pair('resolute',[-1200,0,0],'vanguard');
  p.mode='Hold';
  combatTick(b,{fleet:['battery'],fire:true});
  expect(p.battery).toBe('Broadside');
  expect(b.shots).toHaveLength(3);
  for(const shot of b.shots){
    const m=p.fixed.find(x=>x.id===shot.mount);
    expect(m.normal).toEqual([-1,0,0]);
    expect(shot.pos).toEqual(point(p,m.pos));
    expect(Math.hypot(...shot.vel)).toBeCloseTo(BATTERIES.Broadside.speed);
  }
  expect(p.fixed.filter(m=>m.ready>0)).toHaveLength(3);
  expect(p.energy).toBe(132);
});

test('fighter and capital priorities, protect mode and tactical tie handling change assignments',()=>{
  const {b,p,t}=pair('shrike',[0,0,-620]);
  const heavy=ship('raider2','longhaul',[710,40,-1040],'hostile');
  const ward=ship('packet','longhaul',[800,0,-700],'union');
  ward.holdFire=heavy.holdFire=true;
  b.ships.push(ward,heavy);
  b.protect=ward.id;
  heavy.target=ward.id;
  p.mode='Fighters';advance(b,1);
  expect(p.tracks[0]).toBe(t.id);
  advance(b,1,{fleet:['turret']});
  expect(p.mode).toBe('Capitals');
  expect(p.tracks[0]).toBe(heavy.id);
  advance(b,1,{fleet:['turret']});
  expect(p.mode).toBe('Protect');
  expect(p.tracks[0]).toBe(heavy.id);
  expect(b.target).toBe(t.id);
});

test('manual forward profiles keep distinct cycles, costs and real trajectories',()=>{
  for(const [name,steps,cycle,energy,speed] of [
    ['Cannon',0,40,5,2000],['Beam',2,30,9,3600],['Plasma',3,66,14,1100],['Torpedo',4,150,5,920]
  ]){
    const {p,b,t}=pair('resolute',[0,0,-650],'shrike');
    p.mode='Hold';
    for(let i=0;i<steps;i++)advance(b,1,{fleet:['battery']});
    advance(b,1,{fire:true});
    expect(b.shots).toHaveLength(1);
    const a=b.shots[0];
    expect(a.weapon).toBe(name);
    expect(Math.hypot(...a.vel)).toBeCloseTo(speed);
    expect(p.energy).toBe(p.maxEnergy-energy);
    expect(p.fixed.find(x=>x.id===a.mount).ready).toBe(b.tick+cycle);
    advance(b,90);
    expect(t.shields[1]).toBeLessThan(t.shieldMax);
  }
});

test('translation is swept across the bolt path and a nearer ally absorbs without a second impact',()=>{
  const {b,p,t}=pair('fighter',[0,0,-20]);
  const ally=ship('moving','fighter',[20,0,-10],'union');
  ally.previous=[-20,0,-10];
  ally.holdFire=true;
  b.ships.push(ally);
  b.shots=[bolt(p.id)];
  advance(b,1);
  expect(b.shots).toHaveLength(0);
  expect(ally.shields[0]).toBe(20);
  expect(t.shields[0]).toBe(20);
  expect(b.events).toHaveLength(0);
});
