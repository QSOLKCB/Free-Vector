import { expect, test } from 'bun:test';
import { createGame } from '../src/sim.js';
import { PerspectiveCamera } from '../vendor/three/three.core.min.js';
import { instruments } from '../src/hud.js';
import { objectivePriority, depthMarker } from '../src/combat-instruments.js';
import { chartProjection, portalSymbols } from '../src/depth-chart.js';
import { selectPoint, project, viewport } from '../src/chart.js';
import { acousticZone, combatClip } from '../src/audio.js';
import { updateGuide } from '../src/bore-assist.js';

const flight=(scenario='run')=>createGame(49619,'underworld',{scenario,assist:'guided'});

test('surface marks select every real mouth and preserve full altitude',()=>{
  const g=flight('free'), symbols=[...portalSymbols(g)];
  expect(symbols.length).toBe(11);
  for(const s of symbols){
    const view=viewport(64000,s.x,s.z,8192);
    const pin=selectPoint(g,view,...project(view,s.x,s.z),1);
    expect(pin).toEqual({facility:s.facility,node:s.node,pos:s.pos,name:s.name});
    expect(pin.pos).not.toBe(s.pos);
    expect(g.under.facilities[s.facility].nodes[s.node]).toEqual(pin.pos);
  }
  const f=g.under.facilities.iron;
  const view=viewport(64000,f.centre[0],f.centre[2],8192);
  const mark=selectPoint(g,view,.5,.5,1);
  expect(mark.pos[1]).toBeGreaterThan(f.bounds.max[1]);
});

test('free-flight guidance is local and a bearing never replaces a live objective',()=>{
  const g=flight('free'),u=g.under,f=u.facilities.rift;
  g.pos=f.nodes.spur.slice();
  Object.assign(u,{inside:true,near:'rift',node:'spur'});
  g.waypoint={facility:'rift',node:'secret',name:'Test destination',pos:f.nodes.secret.slice()};
  updateGuide(g);
  expect(u.guide).toBe('shaft');
  const marker=depthMarker(g,null);
  expect(marker.node).toBe('shaft');
  expect(marker.pos[1]).toBeGreaterThan(g.pos[1]+500);
  expect(g.waypoint.node).toBe('secret');
  g.waypoint=null;
  const live=g.living.mark={id:'contact',name:'Scout',hp:4,pos:f.nodes.spur.map((v,i)=>v+(i===2?22:0))};
  expect(objectivePriority(g)).toBe(live);
  expect(depthMarker(g,live)).toBe(live);
  live.hp=0;
  expect(objectivePriority(g)).not.toBe(live);
});

function withInstruments(run){
  const noop=()=>{},events=new Map(),frames=new Map(),captions=[];
  let counter=0;
  const context=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    fillText:(s,x,y)=>captions.push({s:String(s),x,y})},{get:(obj,key)=>obj[key]??noop});
  const canvas={style:{},setAttribute:noop,getContext:()=>context,
    getBoundingClientRect:()=>({left:0,top:0,width:1160,height:760}),
    addEventListener:(type,fn)=>events.set(type,fn), removeEventListener:type=>events.delete(type)};
  const globals={innerWidth:1160,innerHeight:760,devicePixelRatio:1,document:{createElement:()=>canvas},
    requestAnimationFrame:fn=>{frames.set(++counter,fn);return counter;},cancelAnimationFrame:id=>frames.delete(id)};
  const original=Object.entries(globals).map(([key,value])=>{
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    return ()=>previous?Object.defineProperty(globalThis,key,previous):delete globalThis[key];
  });
  const hud=instruments(canvas);
  const click=(x,y)=>{
    captions.length=0;
    events.get('pointerdown')({clientX:x,clientY:y,button:0,pointerId:1});
    for(const fn of frames.values())fn();
    frames.clear();
  };
  try{
    run({hud,captions,events,frames,click,label:s=>captions.find(item=>item.s===s)});
  }finally{
    hud.closeMap();
    for(const restore of original)restore();
  }
}

test('facility chart distinguishes all stations, selects both ends of shafts and releases inputs',()=>{
  const g=flight('free'),u=g.under;
  withInstruments(({hud,click,events,frames,label})=>{
    for(const f of Object.values(u.facilities)){
      g.pos=f.nodes.hub.slice();
      Object.assign(u,{inside:true,node:'hub',near:f.id,region:f.id});
      const at=chartProjection(f,85,65,630);
      hud.map(g);
      for(const [key,pos] of Object.entries(f.nodes)){
        click(...at(pos));
        expect(g.waypoint.node).toBe(key);
        expect(g.waypoint.pos).toEqual(pos);
      }
      expect(label('UNKNOWN SIGNAL')||label('UNMAPPED')).toBeTruthy();
      click(870,185);
      expect(g.waypoint).toBeNull();
      click(812,568);
      expect(label('CINDER REACH')).toBeTruthy();
      click(1005,655);
      expect(label('FACILITY MAP')).toBeTruthy();
      hud.closeMap();
      expect(events.size+frames.size).toBe(0);
    }
    expect(g.tick).toBe(0);
    expect(u.visited).toEqual([]);
  });
});

test('mission alerts preserve objective text and show an absolute deadline and verified boss state',()=>{
  const g=flight('sentinel'),u=g.under;
  const camera=new PerspectiveCamera(70,1160/760,.1,20000);
  camera.position.fromArray(g.pos);
  camera.updateMatrixWorld();
  g.tick=1200;g.living.deadline=1321;g.remaining=99;
  const before=JSON.stringify([g.living,u.boss,g.q,g.pos,g.combat]);
  withInstruments(({hud,captions,label})=>{
    hud.draw(g,camera,false,{},60);
    expect(label('00:02')).toBeTruthy();
    expect(captions.some(t=>t.s.includes('2 LINKS'))).toBe(true);
    expect(captions.some(t=>t.s.startsWith('FLOOR '))).toBe(true);
    expect(captions.some(t=>t.s.startsWith('BONUS'))).toBe(false);
    u.warning='LIFT CLOSING';
    captions.length=0;
    hud.draw(g,camera,true,{markers:false},30);
    expect(label(u.warning)).toBeTruthy();
    expect(label(g.living.objective.toUpperCase()).y).toBeLessThan(label(u.warning).y-22);
  });
  expect(JSON.stringify([g.living,u.boss,g.q,g.pos,g.combat])).toBe(before);
});

test('acoustic transitions use the nearest room and never advance combat or radio state',()=>{
  const g=flight('free'),u=g.under;
  for(const f of Object.values(u.facilities)){
    g.pos=f.nodes.arena.slice();
    Object.assign(u,{near:f.id,inside:true,node:'arena',alarm:false});
    g.living.music='combat';
    expect(acousticZone(g)).toEqual({region:f.id,strength:1,pan:0,space:true,scene:'chamber'});
    u.alarm=true;
    expect(acousticZone(g).scene).toBe('escape');
    u.inside=false;
    expect(acousticZone(g)).toBeNull();
  }
  expect(combatClip('radio',{code:'evacuate'})).toBe('radio-evacuate');
  expect(combatClip('deflect',{})).toBe('deflect');
  expect(g.tick).toBe(0);
});
