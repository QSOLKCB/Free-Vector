import {expect, test} from 'bun:test';
import {defaults, inputs, padInput} from '../src/controls.js';

test('standard controller neutral dead zone, axes, shoulders and actions',()=>{
  const pad={axes:[.1,-.12,.03,0],buttons:Array.from({length:10},()=>({pressed:false}))};
  const rest=padInput(pad);
  expect(rest.yaw===0 && rest.pitch===0 && rest.roll===0 && rest.throttle===0).toBe(true);
  pad.axes=[1,-1,0,-1];
  for(const i of [0,1,3,5,8,9]) pad.buttons[i].pressed=true;
  expect(padInput(pad)).toEqual({yaw:1,pitch:1,roll:1,throttle:1,fire:true,boost:true,
    camera:true,map:true,pause:true});
  pad.axes[2]=-1;
  expect(padInput(pad).roll).toBe(-1);
  expect(padInput(null).fire).toBe(false);
});

test('acquisition, release, click latch, inversion and focus isolation',()=>{
  const oldWindow=globalThis.window,oldDocument=globalThis.document;
  try {
    const win=globalThis.window=new EventTarget();
    const doc=globalThis.document=new EventTarget();
    const canvas=new EventTarget();
    let requests=0;
    const actions=[];
    const send=(target,type,props={})=>target.dispatchEvent(Object.assign(new Event(type),props));
    canvas.requestPointerLock=()=>{requests++;};
    doc.exitPointerLock=()=>{doc.pointerLockElement=null;send(doc,'pointerlockchange');};
    const opts={keys:defaults,inverted:true,sensitivity:100};
    const pad=inputs(canvas,opts,a=>actions.push(a));
    pad.setPlaying(true);
    send(canvas,'mousedown',{button:0});
    expect(requests).toBe(2);
    doc.pointerLockElement=canvas;
    send(doc,'pointerlockchange');
    expect(pad.read().fire).toBe(false);
    send(win,'mouseup',{button:0});
    expect(pad.read().fire).toBe(false);
    send(canvas,'mousedown',{button:0});
    send(win,'mouseup',{button:0});
    send(doc,'mousemove',{movementX:21,movementY:33});
    const tap=pad.read();
    expect(tap.fire).toBe(true);
    expect(tap.dx).toBeCloseTo(.042);
    expect(tap.dy).toBeCloseTo(.066);
    expect(pad.read().fire).toBe(false);
    expect(pad.read().dx).toBe(0);
    send(win,'keydown',{code:'ShiftLeft'});
    send(win,'keydown',{code:'Space'});
    send(win,'blur');
    expect(pad.read().boost).toBe(false);
    expect(pad.read().fire).toBe(false);
    expect(actions).toEqual(['pause']);
    pad.setPlaying(false);
    expect(doc.pointerLockElement).toBe(null);
  } finally {
    globalThis.window=oldWindow;
    globalThis.document=oldDocument;
  }
});
