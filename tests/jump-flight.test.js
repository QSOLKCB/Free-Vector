// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {SYSTEMS,gateFor} from '../src/stellar.js';
import {TRANSIT,evaluateCrossing,rimHit} from '../src/jump-verify.js';
import {createPassage,passageTick,passageReceipt,verifyPassage} from '../src/jump-flight.js';
import {inputs,defaults} from '../src/controls.js';
import {applyProfile,readProfile} from '../src/pilot-devices.js';

function captain(heavy=null,system='reach'){
  return {version:3,rev:71,jump:{version:1,system,discoveries:[],contract:{id:'freight/41'}},
    network:{version:1},vessel:'airframe/3',hull:'kestrel',hp:82,equipment:[],
    capital:heavy?{active:'yard/7',ships:[{id:'yard/7',hull:heavy,hp:204}]}:null};
}
function run(b,until=()=>b.status!=='flying',input=()=>({})){
  const events=[];
  while(b.status==='flying'&&!until()&&b.tick<14000){
    passageTick(b,input());
    for(const e of b.events)events.push(e.type);
  }
  expect(until()).toBe(true);
  return events;
}

test('manual axial departures and physical moorings preserve the booked serial and checkpoint',()=>{
  for(const heavy of [null,'longhaul','shrike','resolute']){
    const p=captain(heavy),source=structuredClone(p);
    const b=createPassage(p,{to:'lyra',site:null,assist:false});
    const events=run(b,undefined,()=>({brake:!heavy&&b.phase==='arrival'}));
    expect(events).toEqual(['jump','arrive','dock']);
    expect(b.assist).toBe(false);
    const r=passageReceipt(b);
    expect(r.vessel).toBe(heavy?p.capital.active:p.vessel);
    expect(r.samples.dock.vel[2]).toBeCloseTo(heavy?130:100,8);
    expect(r.contract).toBe(p.jump.contract.id);
    expect(r.discoveries).toEqual([]);
    expect(verifyPassage(p,r)).toBe(true);
    for(let i=0;i<20;i++)passageTick(b,{dock:true,fire:true,boost:true});
    expect(passageReceipt(b)).toEqual(r);
    expect(p).toEqual(source);
  }
});

test('selection validates both gates and the ship before leaving the station',()=>{
  const p=captain();
  expect(()=>createPassage({...p,jump:null},{to:'lyra'})).toThrow('charter');
  expect(()=>createPassage(p,{to:'veil'})).toThrow('connected');
  expect(()=>createPassage(p,{to:'unlisted'})).toThrow('connected');
  expect(()=>createPassage(p,{to:'lyra',site:SYSTEMS.reach.sites[0].id})).toThrow('outside');
  expect(()=>createPassage(p,{to:'lyra',difficulty:'invalid'})).toThrow('security');
  for(const heavy of ['shrike','longhaul','resolute']){
    expect(()=>createPassage(captain(heavy,'lyra'),{to:'veil'})).toThrow('regular');
  }
});

test('a pilot can abandon before and during admission without committing a destination',()=>{
  const p=captain(),initial=structuredClone(p);
  const b=createPassage(p,{to:'lyra'});
  passageTick(b,{dx:.02,yaw:.04,lever:.4});
  passageTick(b,{dx:-.02,yaw:-.04,lever:.44});
  expect(b.assist).toBe(true);
  passageTick(b,{cancel:true});
  expect(b.assist).toBe(false);
  expect(b.info.reason).toBe('cancel');
  expect(()=>passageReceipt(b)).toThrow('physical');
  expect(p).toEqual(initial);
  passageTick(b,{dock:true});
  run(b,()=>b.phase==='transit');
  const v=b.player,pose=structuredClone(v);
  for(let t=1;t<TRANSIT;t++)passageTick(b,{dock:true,yaw:1,boost:true,fire:true});
  expect(b.phase).toBe('transit');
  expect(b.player).toEqual(pose);
  expect(b.system).toBe('reach');
  expect(()=>passageReceipt(b)).toThrow('physical');
  expect(p).toEqual(initial);
  passageTick(b,{dock:true});
  expect(b.phase).toBe('arrival');
  expect(b.system).toBe('lyra');
  expect(b.assist).toBe(true);
  expect(b.player).toBe(v);
  expect(v.pos[2]-b.exit.pos[2]).toBeCloseTo(b.gate.pos[2]-pose.pos[2],10);
  expect(v.vel[2]).toBeCloseTo(-pose.vel[2],10);
  expect(Math.hypot(...v.q)).toBeCloseTo(1,12);
  expect(v.fuel).toBe(pose.fuel);
  expect(b.info.ready).toBe(false);
  expect(()=>passageReceipt(b)).toThrow('physical');
  expect(p).toEqual(initial);
});

test('overspeed refusal produces visible guidance and a physical repeat approach from the correct side',()=>{
  const p=captain(),b=createPassage(p,{to:'lyra',assist:false});
  run(b,()=>b.info.reason==='speed'&&b.events.some(e=>e.type==='reject'),()=>({throttle:1,boost:b.tick>1300}));
  expect(b.info.message).toContain('Reduce speed');
  expect(b.player.pos[2]).toBeLessThan(b.gate.pos[2]);
  expect(b.phase).toBe('departure');
  expect(b.samples.gate).toBeUndefined();
  for(let i=0;i<20;i++)passageTick(b);
  passageTick(b,{dock:true});
  run(b,()=>b.info.reason==='direction'&&b.events.some(e=>e.type==='reject'));
  expect(b.info.message).toContain('approach side');
  expect(b.phase).toBe('departure');
  const events=run(b);
  expect(events).toEqual(['jump','arrive','discover','dock']);
  expect(verifyPassage(p,passageReceipt(b))).toBe(true);
});

test('a rejected approach, a touching rim and a stationary point are distinct from an authorised crossing',()=>{
  const gate=gateFor('reach','lyra');
  const s={previous:[0,0,-4999],pos:[0,0,-5001],vel:[0,0,-240],q:[0,0,0,1]};
  const check=(fields={},cleared=true,used=false)=>evaluateCrossing(gate,{...s,...fields},10,cleared,false,used);
  expect(check()).toBe('accepted');
  expect(check({previous:gate.pos,pos:gate.pos,vel:[0,0,0]})).toBe('miss');
  expect(check({pos:[0,0,-4999.9]})).toBe('miss');
  expect(check({previous:s.pos,pos:s.previous})).toBe('direction');
  expect(check({vel:[0,0,0]})).toBe('direction');
  expect(check({vel:[0,0,-350.001]})).toBe('speed');
  expect(check({vel:[125,0,-240]})).toBe('angle');
  expect(check({q:[0,1,0,0]})).toBe('heading');
  expect(check({q:[0,0,0,1.1]})).toBe('invalid');
  expect(check({vel:[0,NaN,0]})).toBe('invalid');
  expect(check({previous:[350,0,-4999],pos:[350,0,-5001]})).toBe('alignment');
  expect(check({},false)).toBe('clearance');
  expect(check({},true,true)).toBe('duplicate');
  for(const moving of [{omega:[0,1,0]},{vel:[1,0,0]}])
    expect(evaluateCrossing({...gate,...moving},s,10,true)).toBe('invalid');
  expect(rimHit(gate,[350,0,-4900],[350,0,-5100],10)).toBe(true);
  expect(rimHit(gate,[349.999,0,-4900],[349.999,0,-5100],10)).toBe(false);
  expect(rimHit(gate,[-480,0,-5000],[480,0,-5000],10)).toBe(true);
  expect(rimHit(gate,[-480,0,-4954],[480,0,-4954],10)).toBe(false);
});

test('actual solid contacts fail closed, including a blocked arrival',()=>{
  const p=captain(),source=structuredClone(p);
  for(const [pos,label] of [[[360,0,-5000],'Gate rim'],[[275,0,0],'Station rim'],
    [SYSTEMS.reach.rocks[0].pos,'Asteroid'],[[12001,0,0],'volume']]){
    const b=createPassage(p,{to:'lyra',assist:false});
    b.player.pos=pos.slice();
    passageTick(b);
    expect(b.status).toBe('lost');
    expect(b.reason).toContain(label);
    expect(()=>passageReceipt(b)).toThrow('physical');
  }
  const b=createPassage(p,{to:'lyra'});
  run(b,()=>b.phase==='transit');
  // Inject a corrupt sample in the transition to exercise the exit interlock.
  b.samples.gate.pos[0]=b.exit.radius;
  run(b);
  expect(b.status).toBe('lost');
  expect(b.reason).toContain('Arrival obstructed');
  expect(b.system).toBe('reach');
  expect(b.samples.exit).toBeUndefined();
  expect(()=>passageReceipt(b)).toThrow('physical');
  expect(p).toEqual(source);
});

test('retargeting a survey never issues a second first-discovery claim',()=>{
  const p=captain(),b=createPassage(p,{to:'lyra'});
  const [a,c]=SYSTEMS.lyra.sites;
  run(b,()=>b.discoveries.length===1);
  passageTick(b,{site:a.id});
  expect(b.info.message).toContain('Already logged');
  passageTick(b,{site:c.id});
  run(b);
  const r=passageReceipt(b);
  expect(r.discoveries).toEqual([a.id,c.id]);
  expect(verifyPassage(p,r)).toBe(true);
  p.jump.discoveries=[a.id];
  expect(()=>verifyPassage(p,r)).toThrow('repeated');
  const again=createPassage(p,{to:'lyra'});
  run(again);
  expect(passageReceipt(again).discoveries).toEqual([]);
});

test('changes to the identity, crossing, velocity, discovery, fuel or berth invalidate receipts',()=>{
  const p=captain(null,'lyra'),b=createPassage(p,{to:'veil'});
  run(b);
  const good=passageReceipt(b);
  expect(verifyPassage(p,good)).toBe(true);
  expect(()=>verifyPassage({...p,rev:p.rev+1},good)).toThrow();
  for(const corrupt of [
    r=>r.rev++,r=>r.hp++,r=>r.from='reach',r=>r.vessel='airframe/4',r=>r.contract=null,r=>r.escort=true,
    r=>r.convoyLost=true,r=>r.berth='cinderEast',r=>r.exit=r.gate,r=>r.samples.unexpected=true,
    r=>r.samples.launch.pos[0]++,r=>r.samples.clear.pos=[0,0,0],r=>r.samples.gate.previous[2]++,
    r=>r.samples.exit.tick++,r=>r.samples.exit.vel[0]++,r=>r.samples.exit.q[0]++,
    r=>r.samples.exit.vel=new Array(3),r=>delete r.samples.exit.pos[1],r=>r.samples.exit.q=new Array(4),
    r=>r.samples.exit.pos[0]++,r=>r.samples.exit.fuel--,r=>r.samples.released.pos=r.samples.exit.pos,
    r=>r.discoveries[0]='unknown',r=>r.samples.discoveries[0].pos=[0,0,0],r=>r.samples.dock.q[0]++,
    r=>r.samples.dock.tick=r.samples.exit.tick
  ]){
    const altered=passageReceipt(b);
    corrupt(altered);
    expect(()=>verifyPassage(p,altered)).toThrow();
  }
  expect(passageReceipt(b)).toEqual(good);
  const blocked=passageReceipt(b);
  blocked.samples.clear={tick:700,pos:SYSTEMS.lyra.rocks[0].pos.slice()};
  expect(()=>verifyPassage(p,blocked)).toThrow('Blocked departure');
});

test('optional Frontier protection requires three timed contacts and is absent in Peaceful',()=>{
  const site=SYSTEMS.lyra.sites.find(d=>d.kind==='wreck').id;
  const p=captain();
  p.jump.transit=[{id:'lot/81',from:'reach',to:'lyra'}];
  function flight(difficulty,fire){
    const b=createPassage(p,{to:'lyra',site,difficulty});
    run(b,undefined,()=>({fire}));
    const r=passageReceipt(b);
    expect(verifyPassage(p,r)).toBe(true);
    expect(r.discoveries).toEqual([site]);
    expect(b.convoy.id).toBe('lot/81');
    if(difficulty==='peaceful')expect(b.raider).toBeNull();
    return r;
  }
  const safe=flight('peaceful',true);
  expect(safe.escort||safe.convoyLost).toBe(false);
  const unguarded=flight('frontier',false);
  expect(unguarded.convoyLost).toBe(true);
  unguarded.convoyLost=false;
  unguarded.escort=true;
  expect(()=>verifyPassage(p,unguarded)).toThrow('outcome');
  const guarded=flight('frontier',true);
  expect(guarded.escort).toBe(true);
  expect(guarded.samples.guard).toHaveLength(3);
  expect(guarded).toEqual(flight('frontier',true));
  const crossed=structuredClone(guarded);
  crossed.samples.released.tick=crossed.samples.guard[0].tick;
  expect(()=>verifyPassage(p,crossed)).toThrow();
  p.jump.transit=[{id:'lot/80',from:'lyra',to:'reach'}];
  expect(()=>verifyPassage(p,guarded)).toThrow('outcome');
  const empty=createPassage(p,{to:'lyra',site,difficulty:'frontier'});
  run(empty,undefined,()=>({fire:true}));
  expect(empty.convoy).toBeNull();
  expect(empty.raider).toBeNull();
  const solo=passageReceipt(empty);
  expect(solo.convoyLost||solo.escort).toBe(false);
  expect(verifyPassage(p,solo)).toBe(true);
  p.jump.transit=[{id:'lot/81',from:'reach',to:'lyra'}];
  guarded.samples.guard[1].tick=guarded.samples.guard[0].tick+1;
  expect(()=>verifyPassage(p,guarded)).toThrow();
});

test('standard synthetic pad reconnect, repeated keydown and a single mouse packet replay deterministically',()=>{
  const original=[globalThis.window,globalThis.document,globalThis.localStorage];
  const previous=Object.getOwnPropertyDescriptor(navigator,'getGamepads'),profile=readProfile();
  try{
    const win=globalThis.window=new EventTarget();
    const doc=globalThis.document=new EventTarget();
    globalThis.localStorage={setItem(){}};
    const canvas=new EventTarget();
    canvas.requestPointerLock=()=>{
      doc.pointerLockElement=canvas;
      doc.dispatchEvent(new Event('pointerlockchange'));
    };
    const pad={index:0,id:'mock bridge',mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:16},()=>({pressed:false}))};
    let connected=true;
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>connected?[pad]:[]});
    applyProfile({version:1,devices:[]});
    const controls=inputs(canvas,{keys:defaults,sensitivity:100},()=>{});
    controls.setPlaying(true,true);
    const p=captain('resolute'),b=createPassage(p,{to:'lyra'}),commands=[];
    function sample(){
      controls.poll();
      const c=controls.read(b.player.throttle);
      commands.push(structuredClone(c));
      passageTick(b,c);
    }
    function key(type,repeat=false){
      win.dispatchEvent(Object.assign(new Event(type),{code:defaults.dock,repeat}));
      sample();
    }
    sample();
    pad.buttons[10].pressed=true;
    sample();
    expect(b.assist).toBe(false);
    for(let t=0;t<30;t++)sample();
    expect(b.assist).toBe(false);
    doc.dispatchEvent(Object.assign(new Event('mousemove'),{movementX:90,movementY:-24}));
    sample();
    expect(b.player.pendingYaw).toBeGreaterThan(0);
    connected=false;
    win.dispatchEvent(new Event('gamepaddisconnected'));
    sample();
    expect(b.player.pendingYaw).toBe(0);
    connected=true;
    win.dispatchEvent(new Event('gamepadconnected'));
    sample();
    expect(b.assist).toBe(false);
    pad.buttons[10].pressed=false;
    sample();
    pad.buttons[10].pressed=true;
    sample();
    expect(b.assist).toBe(true);
    pad.buttons[10].pressed=false;
    sample();
    pad.axes[0]=.09;
    sample();
    expect(b.assist).toBe(true);
    pad.axes[0]=.85;
    sample();
    expect(b.assist).toBe(false);
    pad.axes[0]=0;
    key('keydown');
    key('keydown',true);
    key('keyup');
    expect(b.assist).toBe(true);
    const replay=createPassage(p,{to:'lyra'});
    for(const c of commands)passageTick(replay,c);
    expect(replay.player).toEqual(b.player);
    expect(replay.assist).toBe(true);
    run(b);
    run(replay);
    expect(passageReceipt(replay)).toEqual(passageReceipt(b));
    expect(verifyPassage(p,passageReceipt(replay))).toBe(true);
  }finally{
    applyProfile(profile);
    if(previous)Object.defineProperty(navigator,'getGamepads',previous);
    else delete navigator.getGamepads;
    [globalThis.window,globalThis.document,globalThis.localStorage]=original;
  }
});
