import {expect,test} from 'bun:test';
import {defaults,inputs} from '../src/controls.js';
import {orbit,photoDefaults} from '../src/photo.js';

test('independent photo rigs wrap yaw and protect the poles and lens',()=>{
  const p=photoDefaults(250), other=photoDefaults(-10);
  orbit(p,-1085,320);
  expect(p).toEqual({yaw:355,pitch:89,distance:40,fov:100,hidden:false});
  orbit(p,730,-200);
  expect([p.yaw,p.pitch]).toEqual([5,-89]);
  expect(other).toEqual({yaw:0,pitch:12,distance:40,fov:22,hidden:false});
});

const send=(target,type,props={})=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),props));

function harness(check){
  const oldWindow=globalThis.window, oldDocument=globalThis.document;
  const prior=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
  try {
    const win=globalThis.window=new EventTarget(),doc=globalThis.document=new EventTarget();
    const canvas=new EventTarget(),actions=[];
    const device={mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[device]});
    let requests=0;
    canvas.requestPointerLock=()=>{requests++;};
    doc.exitPointerLock=()=>{doc.pointerLockElement=null;send(doc,'pointerlockchange');};
    const input=inputs(canvas,{keys:defaults,sensitivity:100},name=>{
      actions.push(name);
      if(name==='photo'||name==='pause')input.setPlaying(false);
    });
    input.setPlaying(true);
    check({input,canvas,win,doc,actions,device,requests:()=>requests});
  }finally{
    if(prior)Object.defineProperty(navigator,'getGamepads',prior);
    else delete navigator.getGamepads;
    globalThis.window=oldWindow;
    globalThis.document=oldDocument;
  }
}

test('secondary acquisition never fires and a short tap is consumed once',()=>harness(({input,canvas,win,doc,requests})=>{
  send(canvas,'mousedown',{button:2});
  expect(requests()).toBe(2);
  doc.pointerLockElement=canvas;
  send(doc,'pointerlockchange');
  send(win,'mouseup',{button:2});
  expect(input.read().secondary).toBe(false);
  send(canvas,'mousedown',{button:2});
  send(win,'mouseup',{button:2});
  expect(input.read()).toMatchObject({fire:false,secondary:true});
  expect(input.read().secondary).toBe(false);
}));

test('slot commands are separate one-shot inputs and clear on photo and blur',()=>harness(({input,canvas,win,actions})=>{
  const key=code=>send(win,'keydown',{code});
  key('Digit3');
  send(canvas,'wheel',{deltaY:-32});
  key('KeyX');
  key('Digit7');
  send(canvas,'wheel',{deltaY:70});
  expect(input.read()).toMatchObject({select:3,selectSecondary:7,cycle:-1,cycleSecondary:1});
  const neutral={select:0,selectSecondary:0,cycle:0,cycleSecondary:0,fire:false,secondary:false};
  expect(input.read()).toMatchObject(neutral);
  key('KeyF');
  key('Digit2');
  key('KeyP');
  send(canvas,'wheel',{deltaY:30});
  key('Space');
  expect(actions).toEqual(['photo']);
  expect(input.read()).toMatchObject(neutral);
  input.setPlaying(true);
  key('Digit1');
  key('KeyF');
  send(win,'blur');
  expect(actions).toEqual(['photo','pause']);
  expect(input.read()).toMatchObject(neutral);
}));

test('controller secondary release gate and edge-triggered cycling survive resume',()=>harness(({input,device})=>{
  const press=(i,pressed)=>device.buttons[i].pressed=pressed;
  const read=()=>{input.poll();return input.read();};
  press(2,true);
  expect(read().secondary).toBe(false);
  press(2,false);
  read();
  for(const i of [2,12,14])press(i,true);
  expect(read()).toMatchObject({secondary:true,cycle:-1,cycleSecondary:1});
  expect(read()).toMatchObject({secondary:true,cycle:0,cycleSecondary:0});
  input.setPlaying(false);
  input.setPlaying(true);
  expect(read()).toMatchObject({secondary:false,cycle:0,cycleSecondary:0});
}));
