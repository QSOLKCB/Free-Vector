// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {applyProfile,blankAxis,defaultDevice,getPads,normalized,PilotReader,readProfile,validateProfile} from '../src/pilot-devices.js';
import {defaults,inputs,padInput} from '../src/controls.js';

const pad=(index=0,id='stick',mapping='standard')=>({id,index,mapping,connected:true,axes:[0,0,0,0],
  buttons:Array.from({length:17},()=>({pressed:false,value:0}))});
const press=(d,index,pressed=true)=>d.buttons[index]={pressed,value:Number(pressed)};
const axis=(index,role,extras={})=>({...blankAxis(index),role,...extras});
const binding=(index,flight,menu='')=>({index,flight,menu});
const device=(d,axes=[],buttons=[])=>({index:d.index,id:d.id,axes,buttons});
const profile=(...devices)=>({version:1,devices});
const auto=profile();

function withInputs(run){
  const original=[globalThis.window,globalThis.document,globalThis.localStorage];
  const before=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
  const old=readProfile(),saved=new Map(),pads=[],events=[];
  try{
    globalThis.window=new EventTarget();
    globalThis.document=new EventTarget();
    globalThis.localStorage={setItem:(k,v)=>saved.set(k,v)};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>pads});
    applyProfile(auto);
    const canvas=new EventTarget();
    canvas.requestPointerLock=()=>{};
    const input=inputs(canvas,{keys:defaults,sensitivity:100},name=>events.push(name));
    input.setPlaying(true);
    run({input,pads,events,saved});
  }finally{
    applyProfile(old);
    if(before)Object.defineProperty(navigator,'getGamepads',before);
    else delete navigator.getGamepads;
    [globalThis.window,globalThis.document,globalThis.localStorage]=original;
  }
}

test('unconfigured raw devices are idle and standard mappings preserve the historical pad axes',()=>withInputs(({pads})=>{
  const c=new PilotReader();
  const raw=pad(0,'raw',''),d=pad(3,'standard');
  press(raw,0);pads.push(null,raw);
  expect(c.sample(getPads(),'flight').armed).toBe(false);
  pads.push(d);c.sample(getPads(),'flight');
  for(let i=0;i<=1000;i++){
    const a=(i-500)/500;
    d.axes=[a,-a,a,a];
    const original=padInput(d);
    const {held,axes}=c.sample(getPads(),'flight');
    expect(held.size).toBe(0);
    for(const k of ['pitch','yaw','roll','throttle'])expect(axes[k]).toBeCloseTo(original[k],13);
  }
}));

test('axis response is finite, clamped, asymmetric and invertible at calibrated stops',()=>{
  for(const role of ['yaw','lever','pedalLeft','pedalRight']){
    const a=axis(0,role,{min:-.6,center:-.1,max:.9,dead:.2,curve:2});
    expect(normalized(-2,a)).toBe(role==='yaw'?-1:0);
    expect(normalized(4,a)).toBe(1);
    expect(normalized(4,{...a,invert:true})).toBe(role==='yaw'?-1:0);
    for(const bad of [NaN,Infinity,-Infinity,undefined,null])expect(normalized(bad,a)).toBe(0);
    let prior=-1;
    for(let i=0;i<=1000;i++){
      const v=normalized(-1+i/500,a);
      expect(v).toBeGreaterThanOrEqual(prior);
      prior=v;
    }
  }
});

test('two endpoint pedals and a throttle can be parked independently of menu neutral',()=>withInputs(({pads,input})=>{
  const d=pad(2,'pedals',''),s=pad(1);
  d.axes=[-1,-1,1];pads.push(d,s);
  applyProfile(profile(defaultDevice(s),device(d,[axis(0,'pedalLeft'),axis(1,'pedalRight'),axis(2,'lever')])));
  input.poll();
  d.axes[1]=1;
  input.poll();
  expect(input.read(0)).toMatchObject({yaw:1,throttle:1});
  d.axes[0]=1;input.poll();
  expect(input.read(1)).toMatchObject({yaw:0,throttle:0});
  d.axes[1]=-1;input.poll();
  expect(input.read(1).yaw).toBe(-1);
  input.setPlaying(false);
  input.poll('port');
  press(s,0);
  expect(input.poll('port').pressed.has('use')).toBe(true);
}));

test('strict, detached profile and failed import never replace a live device map',()=>withInputs(({saved})=>{
  const stick=defaultDevice(pad());
  const valid=profile(stick);
  expect(applyProfile(valid)).toBe(true);
  const before=readProfile(),persisted=[...saved];
  for(const invalid of [
    {...valid,version:2},{...valid,pilot:{}},profile(stick,stick),profile(...Array.from({length:9},(_,index)=>({...stick,index}))),
    profile({...stick,axes:[axis(0,'yaw'),axis(0,'pitch')]}),
    profile({...stick,buttons:[binding(3,'fire'),binding(3,'pause')]}),
    profile({...stick,buttons:[binding(128,'fire')]}),profile({...stick,index:64}),
    profile({...stick,buttons:[binding(2,'fire','__proto__')]}),profile({...stick,buttons:[binding(0,'constructor')]}),
    ...[{dead:1},{min:0},{center:1},{max:NaN},{curve:0},{role:'constructor'},{index:32},{invert:1}]
      .map(bad=>profile({...stick,axes:[axis(0,'yaw',bad)]}))
  ]){
    expect(()=>applyProfile(invalid)).toThrow();
    expect(readProfile()).toEqual(before);
    expect([...saved]).toEqual(persisted);
  }
  stick.axes[0].role='roll';
  readProfile().devices[0].buttons.length=0;
  expect(readProfile()).toEqual(before);
  globalThis.localStorage.setItem=()=>{throw Error('quota');};
  expect(applyProfile(valid)).toBe(false);
  expect(readProfile()).toEqual(validateProfile(valid));
}));

test('a profile change, connection event or missed unplug cannot inherit held actions',()=>withInputs(({pads,input,events})=>{
  const d=pad();pads.push(d);
  input.poll();
  press(d,0);input.poll();
  expect(input.read().fire).toBe(true);
  pads[0]=pad(0,'replacement');
  const replacement=pads[0];
  press(replacement,0);press(replacement,9);
  input.poll();
  expect(input.read().fire).toBe(false);
  expect(events).toEqual([]);
  press(replacement,0,false);press(replacement,9,false);input.poll();
  press(replacement,0);input.poll();
  window.dispatchEvent(new Event('gamepaddisconnected'));
  expect(input.read().fire).toBe(false);
  window.dispatchEvent(new Event('gamepadconnected'));
  input.poll();expect(input.read().fire).toBe(false);
  press(replacement,0,false);input.poll();
  press(replacement,0);applyProfile(profile(defaultDevice(replacement)));input.poll();
  expect(input.read().fire).toBe(false);
  press(replacement,0,false);input.poll();
  press(replacement,0);input.poll();expect(input.read().fire).toBe(true);
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value(){throw Error('disabled');}});
  input.poll();expect(input.read().fire).toBe(false);
  expect(events).toEqual([]);
}));

test('1000 changed panels, connection changes and held stick gaps cannot repeat an order',()=>withInputs(()=>{
  const s=pad(),reader=new PilotReader();
  reader.sample([s],'flight');
  for(let i=0;i<1000;i++){
    const panel={page:i},poll=t=>reader.sample([s],panel,t);
    press(s,0);s.index=i%2;
    expect(poll(0).pressed.size).toBe(0);
    expect(poll(1500).pressed.size).toBe(0);
    press(s,0,false);poll(1510);
    press(s,13);expect(poll(1520).nav).toBe(1);
    press(s,0);expect(poll(1530).pressed.has('use')).toBe(false);
    press(s,13,false);expect(poll(1540).pressed.has('use')).toBe(false);
    press(s,0,false);poll(1550);
    press(s,0);expect(poll(1560).pressed.has('use')).toBe(true);
    expect(poll(2800).pressed.has('use')).toBe(false);
  }
}));

test('zero-tick frames retain ordered edges and focus loss clears pending slots',()=>withInputs(({input,pads,events})=>{
  const d=pad(2,'joystick','');pads.push(d);
  applyProfile(profile(device(d,[],[binding(3,'next'),binding(6,'secondary5'),binding(11,'slot4')])));
  input.poll();
  for(const k of [6,11,3]){
    press(d,k);input.poll();press(d,k,false);input.poll();
  }
  expect(input.read()).toMatchObject({selectSecondary:5,select:0,cycle:0});
  expect(input.read()).toMatchObject({selectSecondary:0,select:4,cycle:0});
  expect(input.read().cycle).toBe(1);
  press(d,11);input.poll();window.dispatchEvent(new Event('blur'));
  expect(input.read()).toMatchObject({select:0,cycle:0,selectSecondary:0});
  expect(events).toEqual(['pause']);
}));

test('queued fire and boost wait behind a cycle, then run once or continue while held',()=>withInputs(({input,pads})=>{
  const d=pad();pads.push(d);
  input.poll();
  for(const keep of [false,true]){
    press(d,15);input.poll();
    press(d,15,false);
    for(const k of [2,6,7])press(d,k);
    input.poll();
    expect(input.read()).toMatchObject({cycle:1,fire:false,secondary:false,boost:false});
    for(const k of [2,6,7])press(d,k,keep);
    input.poll();
    expect(input.read()).toMatchObject({cycle:0,fire:true,secondary:true,boost:true});
    expect(input.read()).toMatchObject({cycle:0,fire:keep,secondary:keep,boost:keep});
    for(const k of [2,6,7])press(d,k,false);
    input.poll();expect(input.read().fire).toBe(false);
  }
}));

test('quantised rest can arm a zero-dead-zone stick without erasing the live value',()=>withInputs(({input,pads})=>{
  const d=pad();pads.push(d);
  applyProfile(profile(device(d,[axis(0,'yaw',{dead:0})],[binding(0,'fire')])));
  d.axes[0]=.01;input.poll();press(d,0);input.poll();
  expect(input.read().fire).toBe(false);
  press(d,0,false);d.axes[0]=1/32767;input.poll();press(d,0);input.poll();
  expect(input.read()).toMatchObject({fire:true,yaw:1/32767});
}));
