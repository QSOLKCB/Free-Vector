// SPDX-License-Identifier: Apache-2.0
// Use the application entry path, not a private controller helper. Run
// against a checkout of either version to reproduce the transition probes.
import {resolve} from 'node:path';
const root=resolve(Bun.argv[2]??resolve(import.meta.dir,'..'));
Object.defineProperty(globalThis,'localStorage',{value:undefined});
const {inputs,defaults}=await import(resolve(root,'src/controls.js'));
const d={mapping:'standard',index:0,id:'synthetic',axes:[0,0,0,0],
  buttons:Array.from({length:16},()=>({pressed:false,value:0}))};
globalThis.window=new EventTarget();
globalThis.document=new EventTarget();
const canvas=new EventTarget();
canvas.requestPointerLock=()=>{};
const devices=[d];
Object.defineProperty(navigator,'getGamepads',{value:()=>devices});
const actions=[];
const pad=inputs(canvas,{keys:defaults,sensitivity:100},a=>actions.push(a));
pad.setPlaying(true);
pad.poll();
const read=()=>{pad.poll();return pad.read();};
const press=(i,state)=>d.buttons[i]={pressed:!!state,value:state};
press(7,1);pad.poll();press(7,0);pad.poll();
const tap=pad.read().fire;
devices.length=0;
read();
devices.push(d);press(9,1);
read();
const pause=actions.includes('pause');
press(9,0);read();
press(7,1);const firing=read().fire;
devices[0]={...d,index:1,id:'replacement'};
const replacement=read().fire;
console.log(JSON.stringify({tapBetweenTicks:tap,pauseOnAttach:pause,wasFiring:firing,replacementHeldFire:replacement},null,2));
