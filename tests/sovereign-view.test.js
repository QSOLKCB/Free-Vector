// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {PerspectiveCamera,Vector3} from '../vendor/three/three.core.min.js';
import {defaults} from '../src/controls.js';
import {dispatchCall,campaignDisplay,projectSignal,flightTelemetry} from '../src/sovereign-view.js';
import {createSortie,sortieTick} from '../src/sovereign-flight.js';
import {OPERATIONS} from '../src/sovereign-story.js';
import {operationSector} from '../src/sovereign-sector.js';
import {newV3} from '../src/career.js';

function instruments(width,height,check){
  const saved=[globalThis.document,globalThis.innerWidth,globalThis.innerHeight,globalThis.devicePixelRatio];
  try{
    globalThis.document={body:{classList:{contains:()=>false}}};
    globalThis.innerWidth=width;
    globalThis.innerHeight=height;
    globalThis.devicePixelRatio=1.5;
    const camera=new PerspectiveCamera(62,width/height,.45,18000);
    const labels=[];
    const ctx=new Proxy({clearRect(){labels.length=0;},fillText(text,x,y){labels.push({text,x,y});}},
      {get:(o,k)=>o[k]??(()=>{})});
    const hud=campaignDisplay({getContext:()=>ctx},{keys:{...defaults,assistFleet:'KeyK'}});
    function draw(s,op){
      const before=JSON.stringify(s);
      camera.position.fromArray(s.battle.player.pos);
      camera.quaternion.fromArray(s.battle.player.q);
      camera.updateMatrixWorld();
      hud.draw(s,op,camera,false);
      const report=structuredClone(flightTelemetry({operation:op,flight:s,practice:false}));
      report.ship.hp=-1;
      expect(JSON.stringify(s)).toBe(before);
      expect(report.op).toBe(op.id);
      const words=labels.map(l=>l.text).join('\n');
      expect(words).not.toMatch(/NaN|Infinity|undefined/);
      expect(labels.every(l=>Number.isFinite(l.x+l.y))).toBe(true);
      expect(words).toContain(op.title);
      expect(words).toContain('K Guidance');
      return words;
    }
    check(draw,labels);
  }finally{[globalThis.document,globalThis.innerWidth,globalThis.innerHeight,globalThis.devicePixelRatio]=saved;}
}

test('projection keeps the true bearing when an assignment marker crosses behind the cockpit',()=>{
  const camera=new PerspectiveCamera(65,16/9,.45,18000);
  camera.updateMatrixWorld();
  const cue=pos=>projectSignal(pos,camera,1280,720,200);
  expect(cue([0,0,-750])).toEqual([640,360,false]);
  expect(cue([0,0,950])).toEqual([1238,360,true]);
  expect(cue([1,1,1])[0]).toBeGreaterThan(640);
  expect(cue([1,1,1])[1]).toBeLessThan(360);
  expect(cue([-1,-1,1])[0]).toBeLessThan(640);
  expect(cue([-1,-1,1])[1]).toBeGreaterThan(360);
});

test('every operation has a read-only HUD and independent telemetry at desktop and portrait scales',()=>{
  for(const [w,h] of [[1280,720],[390,844]])instruments(w,h,(draw,labels)=>{
    for(const op of OPERATIONS){
      const pilot=newV3(49619);
      const s=createSortie(pilot,op,{peaceful:false,wing:true});
      const words=draw(s,op);
      expect(words).toContain('RX');
      expect(words).toContain('GUIDANCE');
      expect(words).toContain('T−03:00');
      const radioY=labels.find(l=>l.text.startsWith('RX')).y;
      const helmY=labels.find(l=>l.text.startsWith('HULL')).y;
      if(w<h)expect(helmY-radioY).toBeGreaterThan(145);
    }
  });
});

test('recovery requires an extracted case and the HUD shows a rejection and then closing limits',()=>{
  instruments(1280,720,draw=>{
    const op=OPERATIONS[0],s=createSortie(newV3(49619),op);
    sortieTick(s,{fleet:['dock']});
    expect(draw(s,op)).toContain('Recovery locked');
    while(s.status==='flying'&&s.goal.kind!=='extract')sortieTick(s);
    expect(s.goal.kind).toBe('extract');
    expect(draw(s,op)).toContain('200 m/s');
  });
});

test('sector lights never become a collision proxy and do not obscure close passes',()=>{
  const pos=[2,3,4],goal={kind:'cargo',radius:150,pos};
  const marks=[];
  const pool={add:(...a)=>marks.push(a)};
  const plot=operationSector(null,{system:'lyra'},null,{metal:pool,signal:pool,plume:pool,spark:()=>{}});
  const close=new Vector3(...pos);
  plot.draw({goal,hold:.3},.5,close);
  const near=marks.length;
  expect(near).toBe(8);
  marks.length=0;
  plot.draw({goal,hold:.3},.5,new Vector3(0,0,-600));
  expect(marks.length).toBeGreaterThan(near);
  marks.length=0;
  plot.draw({goal:{...goal,kind:'extract'},hold:0},0,close);
  expect(marks.length).toBe(0);
  expect(pos).toEqual([2,3,4]);
  plot.dispose();
});

test('the local radio caches each bounded call, respects pause and voice limits and releases sources',()=>{
  const output={},buffers=[];
  const audio={active:true,voices:new Set(),radio:output,context:{
    createBuffer:(_,length)=>{const data=new Float32Array(length);buffers.push(data);return {getChannelData:()=>data};},
    createBufferSource:()=>({connect(node){expect(node).toBe(output);},start(){},disconnect(){}})
  }};
  dispatchCall(audio,2,0);
  dispatchCall(audio,2,0);
  dispatchCall(audio,2,1);
  expect(buffers.length).toBe(2);
  expect(buffers[0]).not.toEqual(buffers[1]);
  expect(buffers.every(samples=>samples.every(v=>Number.isFinite(v)&&Math.abs(v)<.21))).toBe(true);
  for(let i=0;i<25;i++)dispatchCall(audio,2,0);
  expect(audio.voices.size).toBe(20);
  for(const source of audio.voices)source.onended();
  audio.active=false;
  dispatchCall(audio,2,2);
  expect(audio.voices.size).toBe(0);
});
