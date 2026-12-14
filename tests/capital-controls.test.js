// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {defaults,labels,inputs} from '../src/controls.js';
import {applyProfile,defaultDevice,FLEET_ACTIONS,readProfile} from '../src/pilot-devices.js';

const orders=Object.keys(FLEET_ACTIONS);
function withFlight(work){
  const previous=[globalThis.window,globalThis.document,globalThis.localStorage];
  const profile=readProfile(),before=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
  try{
    const win=globalThis.window=new EventTarget();
    globalThis.document=new EventTarget();
    globalThis.localStorage={setItem(){}};
    const canvas=new EventTarget();canvas.requestPointerLock=()=>{};
    const device={id:'synthetic',index:0,mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:16},()=>({pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[device]});
    applyProfile({version:1,devices:[]});
    const actions=[],opts={keys:{...defaults},sensitivity:100};
    const controls=inputs(canvas,opts,a=>actions.push(a));
    controls.setPlaying(true,true);
    controls.poll();
    const press=(index,pressed=true)=>{device.buttons[index].pressed=pressed;return controls.poll();};
    const send=(type,extra)=>win.dispatchEvent(Object.assign(new Event(type),extra));
    const tap=(code,repeat=false)=>{send('keydown',{code,repeat});send('keyup',{code});};
    work({controls,press,tap,device,actions,opts,send});
  }finally{
    applyProfile(profile);
    if(before)Object.defineProperty(navigator,'getGamepads',before);
    else delete navigator.getGamepads;
    [globalThis.window,globalThis.document,globalThis.localStorage]=previous;
  }
}

test('fleet commands keep the keyboard, calibrated buttons and paused chart on the same tick contract',()=>withFlight(
  ({controls,press,tap,device,opts})=>{
    expect(Object.keys(labels).sort()).toEqual(Object.keys(defaults).sort());
    expect(new Set(Object.values(defaults)).size).toBe(Object.keys(defaults).length);
    const script=orders.map(order=>[order]);
    for(const order of orders){tap(defaults[order]);tap(defaults[order],true);}
    const history=()=>orders.map(()=>controls.read().fleet);
    expect(history()).toEqual(script);
    expect(controls.read().fleet).toBeUndefined();
    opts.keys.wing='KeyK';
    tap(defaults.wing);
    expect(controls.read().fleet).toBeUndefined();
    tap('KeyK');
    expect(controls.read().fleet).toEqual(['wing']);
    const stick=defaultDevice(device);
    orders.forEach((name,i)=>{stick.buttons[i].flight=name;});
    applyProfile({version:1,devices:[stick]});
    controls.poll();
    orders.forEach((_,i)=>{press(i);controls.poll();press(i,false);});
    expect(history()).toEqual(script);
    expect(controls.read().fleet).toBeUndefined();
    orders.forEach(controls.enqueueFleet);
    expect(history()).toEqual(script);
    expect(controls.read().fleet).toBeUndefined();
  }
));

test('a standard pad uses its existing layout in both contexts without queuing an old flight action',()=>withFlight(
  ({controls,press,tap,actions})=>{
    for(const [i,order] of [[15,'target'],[14,'battery'],[12,'subsystem'],[13,'wing'],[10,'dock'],[11,'assistFleet']]){
      press(i);
      expect(controls.read()).toMatchObject({cycle:0,cycleSecondary:0,fleet:[order]});
      press(i);expect(controls.read().fleet).toBeUndefined();
      press(i,false);
    }
    expect(actions).toEqual([]);
    press(13);tap(defaults.dock);
    controls.setPlaying(true);
    controls.poll();
    expect(controls.read().fleet).toBeUndefined();
    press(13,false);press(13);
    expect(controls.read().cycleSecondary).toBe(-1);
    for(const name of orders)tap(defaults[name]);
    controls.enqueueFleet('dock');
    expect(controls.read().fleet).toBeUndefined();
    press(10);press(11);
    expect(actions).toEqual(['port','photo']);
  }
));

test('reconnecting, changing panel or losing focus cannot authorise squadron orders, docking or purchases',()=>withFlight(
  ({controls,press,device,send,tap})=>{
    const stick=defaultDevice(device);
    stick.buttons[0].flight='wing';
    applyProfile({version:1,devices:[stick]});
    controls.poll();press(0);
    send('gamepaddisconnected');send('gamepadconnected');controls.poll();
    expect(controls.read().fleet).toBeUndefined();
    const panel={};
    controls.setPlaying(false);
    expect(controls.poll(panel)).toBeNull();
    expect(controls.poll(panel)).toBeNull();
    controls.setPlaying(true,true);
    controls.poll();controls.poll();
    expect(controls.read().fleet).toBeUndefined();
    press(0,false);press(0);
    expect(controls.read().fleet).toEqual(['wing']);
    press(0,false);press(10);tap(defaults.wing);send('blur');
    expect(controls.read().fleet).toBeUndefined();
  }
));

import {PerspectiveCamera} from '../vendor/three/three.core.min.js';
import {SCENARIOS,WING_ORDERS,createBattle,battleTick} from '../src/capital.js';
import {capitalHud} from '../src/capital-hud.js';

function withChart(work){
  const screen=[globalThis.innerWidth,globalThis.innerHeight,globalThis.devicePixelRatio];
  try{
    const w=globalThis.innerWidth=1220,h=globalThis.innerHeight=710;
    globalThis.devicePixelRatio=1;
    const canvas=new EventTarget(),words=[];
    const noop=()=>{};
    const context=new Proxy({clearRect(){words.length=0;},fillText(text,x,y){words.push({text,x,y});}},
      {get:(obj,key)=>obj[key]??noop});
    Object.assign(canvas,{style:{},getContext:()=>context,setAttribute:noop,
      getBoundingClientRect:()=>({left:0,top:0,width:w,height:h})});
    const camera=new PerspectiveCamera(60,w/h,.1,5000);
    const pointer=(type,{x,y})=>canvas.dispatchEvent(Object.assign(new Event(type),
      {clientX:x,clientY:y,button:0,pointerId:1}));
    const select=text=>{
      const label=words.find(word=>word.text===text);
      expect(label).toBeDefined();
      return label;
    };
    work({canvas,camera,words,select,pointer});
  }finally{
    [globalThis.innerWidth,globalThis.innerHeight,globalThis.devicePixelRatio]=screen;
  }
}

test('every Fleet Academy instrument and paused chart reads a single authoritative frame without stepping it',()=>
  withFlight(({opts})=>withChart(({canvas,camera,words,select})=>{
    const hud=capitalHud(canvas,opts,()=>{throw Error('unexpected order');});
    for(const plan of SCENARIOS){
      const b=createBattle({scenario:plan.id});
      battleTick(b,{fleet:['subsystem']});
      const snapshot=JSON.stringify(b);
      camera.position.fromArray(b.player.pos);
      camera.updateMatrixWorld();
      hud.draw(b,camera);
      expect(words.some(w=>/undefined|NaN/.test(w.text))).toBeFalse();
      select('ACADEMY');
      select(b.objective);
      if(plan.hull!=='fighter'){
        select('SHIELDS   EVEN');
        select('TURRETS   AUTO');
      }
      hud.map(b);
      select('FLEET   /   TACTICAL');
      for(const order of WING_ORDERS)select(order.toUpperCase());
      expect(words.some(w=>/undefined|NaN/.test(w.text))).toBeFalse();
      hud.closeMap();
      expect(JSON.stringify(b)).toBe(snapshot);
    }
  }))
);

test('a chart order is a single fresh action even after accidental drags, keyboard repeats and menu changes',()=>
  withFlight(({controls,opts})=>withChart(({canvas,pointer,select})=>{
    const b=createBattle({scenario:'battle'});
    const orders=[];
    const hud=capitalHud(canvas,opts,cmd=>{
      orders.push(cmd);
      hud.closeMap();
      controls.setPlaying(true,true);
      controls.enqueueFleet(cmd);
    });
    const open=()=>{controls.setPlaying(false);hud.map(b);};
    const key=(code,repeat=false)=>document.dispatchEvent(Object.assign(new Event('keydown'),{code,repeat}));
    open();
    const target=select('Next hostile'),wing=select('FOLLOW');
    pointer('pointerdown',wing);pointer('pointerup',target);
    pointer('pointerdown',wing);pointer('pointercancel',wing);
    pointer('pointerup',wing);
    key('Enter',true);
    expect(orders).toEqual([]);
    pointer('pointerdown',wing);pointer('pointerup',wing);pointer('pointerup',wing);
    expect(orders).toEqual(['wing:follow']);
    expect(b.tick).toBe(0);
    expect(b.wing).toBe('solo');
    battleTick(b,controls.read());
    expect(b.wing).toBe('follow');
    expect(controls.read().fleet).toBeUndefined();
    open();
    hud.padMap({horizontal:1,pressed:new Set(['use'])});
    expect(orders).toHaveLength(1);
    hud.padMap({pressed:new Set(['use'])});
    expect(controls.read().fleet).toEqual(['target']);
    open();
    key('ArrowDown');key('Enter');key('Enter');
    expect(orders).toEqual(['wing:follow','target','subsystem']);
    expect(controls.read().fleet).toEqual(['subsystem']);
    expect(b.tick).toBe(1);
  }))
);
