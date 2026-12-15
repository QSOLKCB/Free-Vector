// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {PerspectiveCamera,Vector3} from '../vendor/three/three.core.min.js';
import {SYSTEMS} from '../src/stellar.js';
import {createPassage,passageTick} from '../src/jump-flight.js';
import {defaults} from '../src/controls.js';
import {jumpCameraBlocked} from '../src/jump-view.js';
import {jumpHud} from '../src/jump-hud.js';
import {jumpSound} from '../src/jump-sound.js';

const launch=()=>createPassage({version:3,rev:1,jump:{version:1,system:'reach',discoveries:[]},
  network:{version:1},vessel:'v1',hull:'kestrel',hp:100,equipment:[]},{to:'lyra'});

test('the chase arm can pass through the aperture but cannot cut through a rim or a reef',()=>{
  for(const s of Object.values(SYSTEMS)){
    for(const gate of [s.station,...s.gates]){
      const point=(d,y)=>new Vector3(...gate.pos).addScaledVector(new Vector3(...gate.normal),d)
        .add(new Vector3(0,y,0));
      expect(jumpCameraBlocked(s,point(-120,0),point(120,0))).toBe(false);
      expect(jumpCameraBlocked(s,point(-120,gate.radius+1),point(120,gate.radius+1))).toBe(true);
      expect(jumpCameraBlocked(s,point(0,0),point(0,gate.radius+90))).toBe(true);
    }
    const rock=s.rocks[0],p=new Vector3(...rock.pos);
    expect(jumpCameraBlocked(s,p.clone().addScalar(-rock.radius),p.clone().addScalar(rock.radius))).toBe(true);
  }
});

function instruments(check){
  const before=[globalThis.document,globalThis.innerWidth,globalThis.innerHeight,globalThis.devicePixelRatio];
  try{
    globalThis.document=new EventTarget();
    document.body={classList:{contains:()=>false}};
    globalThis.innerWidth=1200;
    globalThis.innerHeight=680;
    globalThis.devicePixelRatio=2;
    const canvas=new EventTarget(),labels=[],orders=[];
    const ctx=new Proxy({clearRect(){labels.length=0;},fillText(text,x,y){labels.push({text,x,y});}},
      {get:(o,k)=>o[k]??(()=>{})});
    Object.assign(canvas,{style:{},getContext:()=>ctx,setAttribute(){},
      getBoundingClientRect:()=>({left:0,top:0,width:1200,height:680})});
    const hud=jumpHud(canvas,{keys:{...defaults,dock:'KeyH'}},cmd=>orders.push(cmd));
    const camera=new PerspectiveCamera(62,1200/680,.45,18000);
    function draw(b){
      const snapshot=JSON.stringify(b);
      camera.position.fromArray(b.player.pos);
      camera.quaternion.fromArray(b.player.q);
      camera.updateMatrixWorld();
      hud.draw(b,camera);
      expect(JSON.stringify(b)).toBe(snapshot);
      const words=labels.map(t=>t.text).join('\n');
      expect(words).not.toMatch(/NaN|Infinity|undefined/);
      return words;
    }
    check({draw,hud,labels,orders,canvas});
    hud.closeMap();
  }finally{
    [globalThis.document,globalThis.innerWidth,globalThis.innerHeight,globalThis.devicePixelRatio]=before;
  }
}

test('HUD shows mapped assistance, rejection, transit and arrival without altering flight',()=>
  instruments(({draw})=>{
    const b=launch();
    expect(draw(b)).toContain('H  Manual');
    passageTick(b,{dock:true});
    expect(draw(b)).toContain('Pilot in control');
    passageTick(b,{dock:true});
    while(b.phase==='departure'&&b.tick<4000)passageTick(b);
    expect(draw(b)).toContain('IN TRANSIT');
    while(b.phase==='transit'&&b.tick<5000)passageTick(b);
    expect(draw(b)).toContain('Arrived · Lyra');
    expect(draw(b)).toContain('EXIT CORRIDOR');
  }));

test('chart sends only one order on confirmation and cannot change a frozen passage',()=>
  instruments(({hud,labels,orders,canvas})=>{
    const b=launch();
    while(b.phase!=='arrival'&&b.tick<4000)passageTick(b);
    const before=JSON.stringify(b);
    const press=(code,repeat=false)=>document.dispatchEvent(Object.assign(new Event('keydown'),{code,repeat}));
    hud.map(b);hud.map(b);
    press('KeyH',true);
    expect(orders).toEqual([]);
    press('KeyH');
    expect(orders.splice(0)).toEqual([{dock:true}]);
    press('ArrowDown');press('ArrowDown');press('Enter');
    expect(orders.splice(0)).toEqual([{site:null}]);
    hud.padMap({pressed:new Set(),nav:1});
    hud.padMap({pressed:new Set(['use'])});
    expect(orders.splice(0)).toEqual([{site:SYSTEMS.lyra.sites[0].id}]);
    const site=SYSTEMS.lyra.sites[2],target=labels.find(t=>t.text===site.name);
    const pointer=type=>canvas.dispatchEvent(Object.assign(new Event(type),
      {pointerId:1,button:0,clientX:target.x,clientY:target.y}));
    pointer('pointerdown');pointer('pointercancel');pointer('pointerup');
    expect(orders).toEqual([]);
    pointer('pointerdown');pointer('pointerup');pointer('pointerup');
    expect(orders.splice(0)).toEqual([{site:site.id}]);
    hud.closeMap();
    press('Enter');pointer('pointerdown');pointer('pointerup');hud.padMap({pressed:new Set(['use'])});
    expect(orders).toEqual([]);
    expect(JSON.stringify(b)).toBe(before);
  }));

test('gate audio follows pilot roll, ignores repeated ticks, shares the voice cap and disconnects',()=>{
  const pans=[],levels=[];
  const node=()=>({connect:x=>x,disconnect(){}});
  const context={
    createBuffer(ch,n,rate){
      expect([ch,rate]).toEqual([1,24000]);
      const samples=new Float32Array(n);
      return {getChannelData:()=>samples};
    },
    createBufferSource:()=>({...node(),start(){}}),
    createStereoPanner(){const pan={};pans.push(pan);return {...node(),pan};},
    createGain(){const gain={};levels.push(gain);return {...node(),gain};}
  };
  const audio={context,active:false,voices:new Set(),fx:{}};
  const b=launch();
  b.player.pos=b.gate.pos.map((v,i)=>v-(i===0?1640:0));
  b.player.q=[0,0,0,1];
  jumpSound(audio,b);
  expect(audio.voices.size).toBe(0);
  audio.active=true;
  jumpSound(audio,b);jumpSound(audio,b);
  expect(audio.voices.size).toBe(1);
  expect(pans[0].value).toBeCloseTo(.92);
  expect(levels[0].value).toBeCloseTo(.5);
  b.tick+=300;b.player.q=[0,0,1,0];
  jumpSound(audio,b);
  expect(pans[1].value).toBeCloseTo(-.92);
  const [a,z]=audio.voices;
  expect(a.buffer).toBe(z.buffer);
  const pulse=a.buffer.getChannelData(0);
  expect(pulse.some(n=>n>.01)).toBe(true);
  expect(pulse.every(n=>Math.abs(n)<1)).toBe(true);
  for(let i=0;i<24;i++){b.tick+=300;jumpSound(audio,b);}
  expect(audio.voices.size).toBe(20);
  for(const voice of audio.voices)voice.onended();
  expect(audio.voices.size).toBe(0);
});
