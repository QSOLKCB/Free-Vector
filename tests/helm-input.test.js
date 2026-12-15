// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {createBattle,battleTick} from '../src/capital.js';
import {inputs,defaults} from '../src/controls.js';
import {defaultDevice,applyProfile,readProfile} from '../src/pilot-devices.js';
import {steer,engines,HZ} from '../src/sim.js';
import {Quaternion} from '../vendor/three/three.core.min.js';

const craft=['shrike','resolute','longhaul'];
const launch=hull=>createBattle({scenario:'recovery',difficulty:'peaceful',hull});
const yaw=q=>-2*Math.atan2(q[1],q[3]);
const pitch=q=>2*Math.atan2(q[0],q[3]);

test('one mouse packet survives catch-up, saturates for at most one frame and reverses immediately',()=>{
  for(const hull of craft)for(const sign of [-1,1]){
    for(const [key,rate,angle] of [['dx','helmRate',yaw],['dy','pitchRate',pitch]]){
      const b=launch(hull),p=b.player,step=p.profile[rate]/HZ;
      // A single 60-pixel drag at sensitivity 100 costs several ticks.
      battleTick(b,{[key]:.12*sign});
      expect(sign*angle(p.q)).toBeCloseTo(step,12);
      for(let t=1;t<30;t++)battleTick(b);
      expect(sign*angle(p.q)).toBeCloseTo(.12,12);
      battleTick(b,{[key]:sign*1e8});
      for(let t=1;t<40;t++)battleTick(b);
      expect(sign*angle(p.q)).toBeCloseTo(.12+step*30,12);
      battleTick(b,{[key]:sign*.3});
      const before=angle(p.q);
      battleTick(b,{[key]:-sign*step});
      expect(sign*(before-angle(p.q))).toBeCloseTo(step,12);
      battleTick(b);
      expect(sign*(before-angle(p.q))).toBeCloseTo(step,12);
      expect(b.status).toBe('flying');
    }
  }
});

test('a sustained saturated sweep stops within its measured packet interval',()=>{
  for(const hull of craft)for(const period of [1,2,4,8,12,30]){
    const b=launch(hull),p=b.player;
    for(let t=0;t<120;t++)battleTick(b,{dx:t%period?0:.02*period});
    expect(yaw(p.q)).toBeCloseTo(p.profile.helmRate,10);
    for(let t=0;t<32;t++)battleTick(b);
    expect(yaw(p.q)).toBeCloseTo(p.profile.helmRate,10);
    expect(b.status).toBe('flying');
  }
});

test('calibrated axis drift does not recreate the one-packet clamp at 30 Hz',()=>{
  for(const hull of craft)for(const noise of [-.1,.0001,.1]){
    const b=launch(hull);
    for(let t=0;t<120;t++)battleTick(b,{dx:t%4?0:.08,yaw:noise});
    // A small opposing correction can subtract at most its own travel.
    const {yawRate,helmRate}=b.player.profile;
    expect(yaw(b.player.q)).toBeGreaterThanOrEqual(helmRate+Math.min(0,noise)*yawRate-1e-10);
    expect(yaw(b.player.q)).toBeLessThanOrEqual(helmRate+1e-10);
    expect(b.status).toBe('flying');
  }
});

test('mouse, keys and controller share the per-axis ceiling even on mixed, opposing and inverted input',()=>{
  for(const hull of craft){
    const b=launch(hull),p=b.player;
    // Clear the launch corridor before swinging the hull through both axes.
    for(let t=0;t<600;t++)battleTick(b);
    for(let t=0;t<180;t++)battleTick(b,{throttle:-1});
    expect(b.cleared).toBe(true);
    expect(p.speed).toBe(0);
    for(let t=0;t<360;t++){
      const q=new Quaternion().fromArray(p.q).conjugate();
      const axis=t<120?2:t<240?-1:0;
      battleTick(b,{dx:t%5===0?-.08:.13,dy:t%3?.05:-.12,yaw:axis,pitch:-axis});
      q.multiply(new Quaternion().fromArray(p.q));
      // A local Y rotation followed by X leaves their half-angle ratios
      // readable independently from y/w and x/w even with the ship rolled.
      expect(Math.abs(yaw(q.toArray()))*HZ).toBeLessThanOrEqual(p.profile.helmRate+1e-10);
      expect(Math.abs(pitch(q.toArray()))*HZ).toBeLessThanOrEqual(p.profile.pitchRate+1e-10);
    }
    expect(b.status).toBe('flying');
  }
});

test('low stick deflections retain native precision. Full yaw is hull-specific and faster than fine mode',()=>{
  const limits=[];
  for(const hull of craft){
    const b=launch(hull),p=b.player,original=structuredClone(p);
    for(let t=0;t<100;t++){
      const input={yaw:t<50?.24:-.24,pitch:.125,roll:.04};
      steer(original,input);
      battleTick(b,input);
      expect(p.q).toEqual(original.q);
    }
    const turn=brake=>{
      const test=launch(hull);
      for(let i=0;i<60;i++)battleTick(test,{yaw:1,brake});
      const angle=yaw(test.player.q);
      battleTick(test,{yaw:1,brake});
      return (yaw(test.player.q)-angle)*HZ;
    };
    const peak=turn(false);
    expect(peak).toBeCloseTo(p.profile.helmRate,10);
    expect(turn(true)).toBeCloseTo(p.profile.yawRate,10);
    expect(peak).toBeGreaterThan(p.profile.yawRate);
    limits.push(peak);
  }
  expect(limits[0]).toBeGreaterThan(limits[1]);
  expect(limits[1]).toBeGreaterThan(limits[2]);
});

test('precision limits throttle without snapping velocity, consuming boost or resuming full power on release',()=>{
  for(const hull of craft){
    const b=launch(hull),p=b.player;
    for(let t=0;t<240;t++)battleTick(b,{throttle:1,boost:true});
    expect(p.speed).toBeGreaterThan(200);
    for(let t=0;t<480;t++){
      const v=p.speed,f=p.fuel;
      battleTick(b,{brake:true,boost:true,throttle:1});
      expect(p.speed).toBeCloseTo(Math.max(100,v-p.profile.braking/HZ),9);
      expect(p.fuel).toBeGreaterThanOrEqual(f);
      expect(p.boosting).toBe(false);
    }
    expect(p.precision).toBe(true);
    battleTick(b);
    expect(p.precision).toBe(false);
    expect(p.speed).toBeCloseTo(100,9);
    for(let t=0;t<200;t++)battleTick(b,{brake:true,throttle:-1});
    expect(p.speed).toBe(0);
    expect(b.status).toBe('flying');
  }
});

function cockpit(run){
  const original=[globalThis.window,globalThis.document,globalThis.localStorage];
  const previous=Object.getOwnPropertyDescriptor(navigator,'getGamepads'),profile=readProfile();
  try{
    const win=globalThis.window=new EventTarget();
    const doc=globalThis.document=new EventTarget();
    globalThis.localStorage={setItem(){}};
    const canvas=new EventTarget(),lock=target=>{
      doc.pointerLockElement=target;
      doc.dispatchEvent(new Event('pointerlockchange'));
    };
    canvas.requestPointerLock=()=>lock(canvas);
    doc.exitPointerLock=()=>lock(null);
    const pad={index:0,id:'helm rig',mapping:'standard',axes:[0,0,0,0],
      buttons:Array.from({length:16},()=>({pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad]});
    applyProfile({version:1,devices:[]});
    const keys={...defaults};
    const events=[],stick=inputs(canvas,{keys,sensitivity:100},name=>{
      events.push(name);
      if(name==='pause')stick.setPlaying(false);
    });
    const read=()=>{stick.poll();return stick.read();};
    const move=(x,y)=>doc.dispatchEvent(Object.assign(new Event('mousemove'),{movementX:x,movementY:y}));
    const press=(code,down=true)=>win.dispatchEvent(Object.assign(new Event(down?'keydown':'keyup'),{code}));
    stick.setPlaying(true,true);
    read();
    run({stick,win,doc,read,pad,keys,press,move,events});
  }finally{
    applyProfile(profile);
    if(previous)Object.defineProperty(navigator,'getGamepads',previous);
    else delete navigator.getGamepads;
    [globalThis.window,globalThis.document,globalThis.localStorage]=original;
  }
}

test('resume, pointer loss, blur, disconnection and guidance cannot replay an old turn',()=>cockpit(
  ({stick,win,doc,read,move,events})=>{
    const b=launch('longhaul'),p=b.player;
    for(const reset of [()=>stick.setPlaying(false),()=>doc.exitPointerLock(),
      ()=>win.dispatchEvent(new Event('blur')),()=>win.dispatchEvent(new Event('gamepaddisconnected'))]){
      move(100,100);
      const packet=read();
      expect(packet.dx).toBeCloseTo(.2,12);
      expect(read().dx).toBe(0);
      battleTick(b,packet);
      expect(p.pendingYaw).toBeGreaterThan(0);
      expect(p.pendingPitch).toBeLessThan(0);
      const q=p.q.slice();
      reset();
      if(!doc.pointerLockElement)stick.setPlaying(true,true);
      for(let t=0;t<32;t++)battleTick(b,read());
      for(const [i,v] of p.q.entries())expect(v).toBeCloseTo(q[i],12);
    }
    expect(events).toEqual(['pause','pause']);
    move(80,40);
    battleTick(b,read());
    battleTick(b,{fleet:['dock']});
    expect(b.assist).toBe('dock');
    expect([p.pendingPitch,p.pendingYaw]).toEqual([0,0]);
  }
));

test('remapped brake, both shoulders and a custom rig enter precision. Releasing either shoulder does not roll a heavy',()=>cockpit(
  ({read,pad,press,keys})=>{
    keys.brake='KeyP';
    press('KeyU');expect(read().brake).toBeUndefined();press('KeyU',false);
    press('KeyP');expect(read().brake).toBe(true);press('KeyP',false);
    for(const release of [4,5]){
      const heavy=launch('shrike'),fighter=launch('fighter');
      pad.buttons[4].pressed=pad.buttons[5].pressed=true;
      const down=read();
      battleTick(heavy,down);
      expect(heavy.player.precision).toBe(true);
      pad.buttons[release].pressed=false;
      const one=read();
      battleTick(heavy,one);
      battleTick(fighter,one);
      expect(heavy.player.precision).toBe(false);
      expect(heavy.player.axes[2]).toBe(0);
      expect(fighter.player.axes[2]).not.toBe(0);
      pad.buttons[4].pressed=pad.buttons[5].pressed=false;
      read();
      pad.buttons[5].pressed=true;
      battleTick(heavy,read());
      expect(heavy.player.axes[2]).toBeGreaterThan(0);
      pad.buttons[5].pressed=false;
      read();
    }
    const rig=defaultDevice(pad);
    rig.buttons[3].flight='brake';
    applyProfile({version:1,devices:[rig]});
    read();read();
    pad.buttons[3].pressed=true;
    expect(read().brake).toBe(true);
  }
));

test('precision, mixed input and mouse saturation leave manual fighter physics intact',()=>{
  const b=launch('fighter'),p=structuredClone(b.player);
  for(let t=0;t<200;t++){
    const input={dx:t%6?.035:-.16,dy:t%6?.008:-.046,brake:true,boost:true,throttle:1,yaw:.15};
    steer(p,input);engines(p,input);battleTick(b,input);
    for(const field of ['q','axes','speed','fuel','throttle'])expect(b.player[field]).toEqual(p[field]);
  }
  expect(b.status).toBe('flying');
});

test('a calibrated lever reports its absolute position independently of throttle slew during docking',()=>cockpit(
  ({read,pad,press,keys})=>{
    const rig=defaultDevice(pad);
    Object.assign(rig.axes[3],{role:'lever',dead:0,invert:false});
    pad.axes[3]=.2;
    applyProfile({version:1,devices:[rig]});
    read();read();
    const b=launch('longhaul');
    press(keys.dock);
    const start=read();
    press(keys.dock,false);
    expect(start.lever).toBeCloseTo(.6,10);
    expect(start.throttle).toBe(1);
    battleTick(b,start);
    for(let t=0;t<80;t++){
      pad.axes[3]=t%2?.204:.196;
      const sample=read();
      expect(Math.abs(sample.lever-.6)).toBeCloseTo(.002,10);
      battleTick(b,sample);
      expect(b.assist).toBe('dock');
    }
    pad.axes[3]=.6;
    battleTick(b,read());
    expect(b.assist).toBeNull();
    press(keys.slower);
    const command=read();
    expect(command.lever).toBeUndefined();
    expect(command.throttle).toBe(-1);
  }
));
