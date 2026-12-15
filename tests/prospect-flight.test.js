// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {Vector3,Quaternion} from '../vendor/three/three.core.min.js';
import {transact,newV3,offers} from '../src/career.js';
import {createGame,step} from '../src/sim.js';
import {depositsFor} from '../src/deposits.js';
import {miningReturn,prospectTick,visibleFace} from '../src/prospect-flight.js';

const seed=49619;
function pilot(){
  let p=newV3(seed);
  for(const action of [{type:'charter'},{type:'industry'},{type:'equip',id:'cutter'}]){
    const result=transact(p,action);
    expect(result.ok).toBe(true);
    p=result.player;
  }
  return p;
}
const launch=(player,options)=>createGame(seed,'career',{
  player,to:player.mission?.to??'cinderEast',ascension:true,density:'peaceful',...options});
const offset=(site,d)=>site.pos.map((v,i)=>v+site.normal[i]*d);
function position(g,index,metres=490){
  const s=g.prospect.sites[index];
  g.waypoint={pos:s.pos.slice(),deposit:s.id,name:s.name};
  g.pos=offset(s,metres);
  const nose=new Vector3(...s.normal).negate();
  g.q=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),nose).toArray();
  g.speed=0;
  return {s,nose};
}
function run(g,n,controls){
  for(let i=0;i<n;i++)step(g,{brake:true,...controls});
  expect(g.status).toBe('flying');
}

test('physical site identity survives eviction · world, seed and rock identity stay disjoint',()=>{
  const sites=depositsFor('cinder',seed),rock=sites[12];
  expect(rock.id).toBe('rock:v1/cinder/49619/11/-1/-1');
  expect(rock.pos).toEqual([13802.5,22747,-36145]);
  expect(rock.initial).toBe(24);
  expect(sites[0].initial).toBe(30);
  expect(Object.isFrozen(rock.pos)).toBe(true);
  for(const s of sites)expect(Number.isInteger(s.grade)&&s.grade>=1&&s.grade<=3).toBe(true);
  const ids=new Set([sites,depositsFor('iskra',seed),depositsFor('cinder',seed+1)].flat().map(s=>s.id));
  expect(ids.size).toBe(sites.length*3);
  expect(depositsFor('cinder',seed)).toEqual(sites);
  for(const invalid of [-1,1.5,NaN,2**32,undefined])expect(()=>depositsFor('cinder',invalid)).toThrow();
  expect(()=>depositsFor('constructor',1)).toThrow();
});

test('drift brake requires a fitted survey rig on an open departure, preserves throttle and releases',()=>{
  const p=pilot();
  const request=offers(p).find(o=>o.kind==='courier');
  const booked=transact(p,{type:'accept',id:request.id});
  expect(booked.ok).toBe(true);
  for(const user of [booked.player,{...p,equipment:['fusion']}]){
    const g=launch(user);
    expect(g.prospect).toBeUndefined();
    run(g,144,{scan:true,mine:true,collect:true});
    expect(g.speed).toBeGreaterThan(0);
  }
  const g=launch(p),start=g.pos.slice(),speed=g.speed,throttle=g.throttle;
  step(g,{brake:true,boost:true});
  expect(g.speed).toBeCloseTo(speed-235/120,10);
  expect(g.boosting).toBe(false);
  run(g,120);
  expect(g.pos).not.toEqual(start);
  const rest=g.pos.slice();
  expect(g.speed).toBe(0);
  run(g,30);
  expect(g.pos).toEqual(rest);
  expect(g.throttle).toBe(throttle);
  step(g,{});
  expect(g.speed).toBeCloseTo(175/120,10);
});

test('a real face must pass range, aim, speed, orientation and occlusion on every tick',()=>{
  const g=launch(pilot()),m=g.prospect;
  const {s,nose}=position(g,12,2500.001);
  const scan={scan:true},cut={mine:true};
  const fire=cmd=>prospectTick(g,nose,cmd);
  fire(scan);
  expect(m.progress).toBe(0);
  g.pos=offset(s,2500);
  fire(scan);
  expect(m.progress).toBeGreaterThan(0);
  prospectTick(g,nose.clone().negate(),scan);
  expect(m.progress).toBe(0);
  g.pos=offset(s,-490);
  expect(visibleFace(g,s)).toBe(false);
  g.pos=offset(s,490);
  fire(cut);
  expect(m.mode).toBeNull();
  run(g,144,scan);
  expect(s.scanned).toBe(true);
  g.speed=90.001;
  fire(cut);
  expect(m.progress).toBe(0);
  g.speed=90;
  g.pos=offset(s,900.001);
  fire(cut);
  expect(m.progress).toBe(0);
  g.pos=offset(s,900);
  fire(cut);
  expect(m.progress).toBeGreaterThan(0);
  const original=g.boxes;
  const centre=offset(s,400);
  g.boxes=[{min:centre.map(v=>v-1),max:centre.map(v=>v+1)}];
  fire(cut);
  expect(m.progress).toBe(0);
  g.boxes=original;
  m.heat=99;
  fire(cut);
  expect(m.mode).toBeNull();
  m.heat=0;
  g.combat.energy=0;
  fire(cut);
  expect(m.mode).toBeNull();
  expect(s.remaining).toBe(s.initial);
  expect(m.fragment).toBeNull();
});

test('target change, interrupted cuts, loss and failed recovery cannot mint a fragment or debit the pilot',()=>{
  const p=pilot(),before=structuredClone(p),g=launch(p),m=g.prospect;
  const {s}=position(g,0);
  run(g,143,{scan:true});
  position(g,12);
  run(g,1,{scan:true});
  expect(m.target.scanned).toBe(false);
  expect(m.progress).toBeCloseTo(1/144,9);
  position(g,0);
  run(g,144,{scan:true});
  run(g,239,{mine:true});
  run(g,1,{});
  expect(m.progress).toBe(0);
  expect(m.lots).toEqual([]);
  expect(s.remaining).toBe(s.initial);
  run(g,240,{mine:true});
  expect(s.remaining).toBe(s.initial-3);
  const fragment=structuredClone(m.fragment);
  run(g,71,{collect:true});
  run(g,1,{});
  expect(m.fragment).toEqual(fragment);
  expect(m.collected).toBe(0);
  g.combat.hull=0;
  step(g,{brake:true,collect:true});
  expect(g.status).toBe('lost');
  expect(g.career.action).toBeNull();
  expect(p).toEqual(before);
  expect(launch(p).prospect.sites[0].remaining).toBe(s.initial);
});

test('drone disconnect returns the intact batch, repeated pickup retains a two-unit remainder',()=>{
  const p=pilot();
  p.equipment.push('collector');
  p.cargo.rawore=13;
  const g=launch(p),m=g.prospect;
  const {s}=position(g,12);
  run(g,144,{scan:true});
  run(g,240,{mine:true});
  run(g,36);
  expect(m.drone.pos).toEqual(m.fragment.pos);
  g.pos=offset(s,930);
  run(g,1);
  expect(m.drone).toBeNull();
  expect(m.fragment.qty).toBe(3);
  position(g,12);
  run(g,72);
  const f=m.fragment;
  expect(f.qty).toBe(2);
  expect(m.free).toBe(0);
  run(g,400,{collect:true,mine:true});
  expect(m.fragment).toBe(f);
  expect(m.collected).toBe(1);
  expect(m.lots).toEqual([{id:s.id,cut:3,taken:1}]);
  expect(s.remaining+m.fragment.qty+m.collected).toBe(s.initial);
});

test('revisit merges the right lot, reserve exhaustion and same-tick braking cannot duplicate units',()=>{
  const p=pilot();
  p.industry.spent[depositsFor('cinder',seed)[0].id]=26;
  const g=launch(p),m=g.prospect;
  const a=position(g,0).s;
  run(g,456,{scan:true,mine:true,collect:true});
  const b=position(g,12).s;
  run(g,456,{scan:true,mine:true,collect:true});
  position(g,0);
  run(g,640,{mine:true,collect:true});
  expect(a.remaining).toBe(0);
  expect(m.collected).toBe(7);
  expect(m.lots).toEqual([{id:b.id,cut:3,taken:3},{id:a.id,cut:4,taken:4}]);
  const receipt=miningReturn(m);
  expect(receipt.lots).toEqual(m.lots);
  receipt.lots[0].cut++;
  expect(m.lots[0].cut).toBe(3);
});
