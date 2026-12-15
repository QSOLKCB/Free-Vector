// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {defaults,inputs} from '../src/controls.js';
import {defaultDevice,applyProfile,readProfile} from '../src/pilot-devices.js';
import {industrialTraffic} from '../src/industry-traffic.js';
import {industryTrafficView} from '../src/industry-traffic-view.js';
import {Scene} from '../vendor/three/three.module.min.js';
import {depositsFor} from '../src/deposits.js';

function pilot(run){
  const original=[globalThis.window,globalThis.document,globalThis.localStorage];
  const pads=Object.getOwnPropertyDescriptor(navigator,'getGamepads'),profile=readProfile();
  try{
    const win=globalThis.window=new EventTarget();
    globalThis.document=new EventTarget();
    globalThis.localStorage={setItem(){}};
    const pad={index:0,id:'rig',mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:16},()=>({pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    applyProfile({version:1,devices:[]});
    const actions=[],opts={keys:defaults,sensitivity:100};
    const canvas=new EventTarget();
    canvas.requestPointerLock=()=>{};
    const stick=inputs(canvas,opts,action=>actions.push(action));
    const hold=(...buttons)=>{
      pad.buttons.forEach((b,i)=>b.pressed=buttons.includes(i));
      stick.poll();
      return stick.read();
    };
    stick.setPlaying(true,false,true);
    hold();
    run({stick,hold,actions,pad,win});
  }finally{
    applyProfile(profile);
    if(pads)Object.defineProperty(navigator,'getGamepads',pads);
    else delete navigator.getGamepads;
    [globalThis.window,globalThis.document,globalThis.localStorage]=original;
  }
}
test('four mining controls map to keyboard, standard pad and custom rig only on industrial legs',()=>pilot(
  ({win,stick,hold,actions,pad})=>{
    const names=['scan','mine','collect','brake'],rig=defaultDevice(pad);
    for(const [i,name] of names.entries()){
      const key=type=>win.dispatchEvent(Object.assign(new Event(type),{code:defaults[name]}));
      key('keydown');
      const input=stick.read();
      key('keyup');
      expect(stick.read()[name]).toBe(false);
      expect(hold(11,[12,15,14,6][i])).toEqual(input);
      hold();
      rig.buttons[i].flight=name;
    }
    expect(actions).toEqual([]);
    applyProfile({version:1,devices:[rig]});
    hold();hold();
    for(const [i,name] of names.entries()){
      expect(hold(i)[name]).toBe(true);
      expect(hold()[name]).toBe(false);
    }
    stick.setPlaying(true,false,false);
    hold();
    expect(hold(1).mine).toBeUndefined();
    stick.setPlaying(true,true,true);
    hold();
    expect(hold(1).mine).toBeUndefined();
  }));
test('releasing R3 cannot boost, cycle weapons or take photos after mining',()=>pilot(
  ({hold,actions,stick,win})=>{
    for(const n of [12,14,15]){
      expect(hold(11,6,n)).toMatchObject({brake:true,boost:false,cycle:0,cycleSecondary:0});
      expect(hold(6,n)).toMatchObject({brake:false,boost:false,cycle:0,cycleSecondary:0});
      hold();
    }
    expect(hold(6).boost).toBe(true);
    hold();hold(11);hold();
    expect(actions).toEqual(['photo']);
    hold(11,15);
    win.dispatchEvent(new Event('gamepaddisconnected'));
    expect(hold(11,15).mine).toBe(false);
    hold();
    expect(hold(11,15).mine).toBe(true);
    win.dispatchEvent(new Event('blur'));
    expect(stick.read().mine).toBe(false);
    expect(actions).toEqual(['photo','pause']);
  }));
test('a freight contact follows its single local dispatch and never moves inventory',()=>{
  const transit=[{id:'first',from:'pad',to:'outpost',good:'iron',qty:3},
    {id:'remote',from:'iskra1',to:'iskra2',good:'cobalt',qty:1}];
  const g={tick:0,pos:[14540,2270,-10700],captain:{industry:{transit},world:'cinder'}};
  expect(industrialTraffic(g)).toEqual([]);
  g.prospect={sites:depositsFor('cinder',49619).map(s=>({...s,remaining:s.initial}))};
  const original=JSON.stringify(g.captain);
  const loads=()=>industrialTraffic(g).filter(t=>t.role==='freighter');
  expect(loads()).toMatchObject([{...transit[0],pos:[14540,2760,-10700]}]);
  const scene=new Scene(),view=industryTrafficView(scene);
  view.update(g);
  expect(scene.children[0].count).toBeGreaterThanOrEqual(9);
  g.tick=120;
  expect(loads()[0].pos[2]).toBe(-10865);
  g.tick=120*100;
  expect(loads()).toEqual([]);
  view.dispose();
  expect(scene.children).toHaveLength(0);
  expect(JSON.stringify(g.captain)).toBe(original);
});

import {newV3,transact} from '../src/career.js';
import {createGame,step} from '../src/sim.js';
import {directedLane} from '../src/orbital-layout.js';

test('industrial hold breaks external lane thrust and vetoes simultaneous boost at capture',()=>{
  let player=newV3(49619);
  for(const action of [{type:'charter'},{type:'industry'},{type:'equip',id:'cutter'}]){
    const result=transact(player,action);
    expect(result.ok,result.text).toBe(true);
    player=result.player;
  }
  player.station='cinderWest';
  player.berth={id:player.station,domain:'orbit'};
  const start=()=>createGame(player.seed,'career',{player,ascension:true,to:'cinderEast',density:'peaceful'});
  const g=start();
  while(!g.lane&&g.tick<600)step(g,{throttle:1,boost:true});
  expect(g.tick).toBe(469);
  expect(g.speed).toBe(740);
  for(let i=0;i<120;i++)step(g,{brake:true});
  expect(g.speed).toBeCloseTo(505,6);
  expect(g.lane).toBeNull();
  const arrival=start(),lane=directedLane(arrival.network,player.station,'cinderEast');
  arrival.pos=lane.start.slice();
  arrival.pos[0]-=2;
  arrival.speed=740;
  step(arrival,{boost:true,brake:true});
  expect(arrival.pos[0]).toBeGreaterThan(lane.start[0]);
  expect(arrival.lane).toBeUndefined();
  expect(arrival.boosting).toBeFalse();
});
