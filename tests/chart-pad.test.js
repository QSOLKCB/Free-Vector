// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {instruments} from '../src/hud.js';
import {PilotReader} from '../src/pilot-devices.js';
import {createGame} from '../src/sim.js';
import {newPlayer,offers,transact} from '../src/career.js';

const seed=49619;
function exercise(g,fn){
  const text=[];
  const context=new Proxy({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    fillText:value=>text.push(value),
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const canvas=Object.assign(new EventTarget(),{getContext:()=>context,style:{},setAttribute(){}});
  const env={innerWidth:1160,innerHeight:760,devicePixelRatio:1,document:{createElement:()=>canvas}};
  const restore=Object.entries(env).map(([name,value])=>{
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    return ()=>descriptor?Object.defineProperty(globalThis,name,descriptor):delete globalThis[name];
  });
  const hud=instruments(canvas);
  const press=(key,now=0,more=[])=>{
    text.length=0;
    const pressed=new Set([key,...more]);
    hud.padMap({held:pressed,pressed},now);
    hud.padMap({held:new Set(),pressed:new Set()},now);
  };
  try{
    hud.map(g);
    fn({hud,text,press});
  }finally{
    hud.closeMap();
    restore.forEach(reset=>reset());
  }
}

test('standard pad map discards held flight fire and turns a calibrated stick nudge into one mark',()=>{
  const g=createGame(seed,'legacy');
  exercise(g,({hud})=>{
    const c=new PilotReader();
    const pad={id:'synthetic',index:0,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:16},()=>({pressed:false}))};
    const sample=now=>hud.padMap(c.sample([pad],'map',now),now);
    c.sample([pad],'flight');
    pad.buttons[0].pressed=true;
    expect(c.sample([pad],'flight').pressed.has('fire')).toBe(true);
    sample(0);sample(500);
    expect(g.waypoint).toBeUndefined();
    pad.buttons[0].pressed=false;
    sample(550);
    pad.axes[0]=1;
    sample(600);
    pad.axes[0]=0;
    sample(650);
    pad.buttons[0].pressed=true;
    sample(700);
    const mark=g.waypoint;
    expect(mark.pos[0]).toBeCloseTo(6*18000/630,8);
    sample(1000);
    expect(g.waypoint).toBe(mark);
    expect(g.tick).toBe(0);
  });
});

test('pad map zoom, nudge and edge pan match the physical cursor without advancing flight',()=>{
  const g=createGame(seed,'legacy');
  const before=JSON.stringify(g);
  exercise(g,({hud,press,text})=>{
    press('map');
    expect(text.some(s=>s.includes('LB/RB'))).toBe(true);
    press('tabRight');
    press('right',0,['use']);
    expect(g.waypoint).toBeUndefined();
    press('use');
    expect(g.waypoint.pos[0]).toBeCloseTo(6*9000/630,8);
    press('clear');
    expect(g.waypoint).toBeNull();
    const held=new Set(['right']);
    for(let t=0;t<=1700;t+=20)hud.padMap({held,pressed:new Set()},t);
    press('use');
    // The one-off nudge and 79 repeat pulses pass the 4500 m edge.
    expect(g.waypoint.pos[0]).toBeCloseTo(81*6*9000/630,8);
    press('tabLeft');
    press('use');
    expect(g.waypoint.pos[0]).toBeCloseTo(81*6*9000/630,8);
    hud.closeMap();
    press('clear');
    expect(g.waypoint).toBeTruthy();
    expect(JSON.stringify({...g,waypoint:undefined})).toBe(before);
  });
});

test('pad selection cycles all seven gates, respects contract locks and leaves the saved captain alone',()=>{
  const player=newPlayer(seed),prior=structuredClone(player);
  const g=createGame(seed,'career',{player,to:'outpost',density:'peaceful'});
  exercise(g,({press})=>{
    const seen=new Set();
    for(let i=0;i<7;i++){
      press('port');
      const {to}=g.career;
      seen.add(to);
      press('use');
      expect(g.career.to).toBe(to);
      expect(g.career.planet).toBe('outpost');
      expect(g.waypoint).toBeNull();
    }
    expect(seen.size).toBe(7);
    expect(g.tick).toBe(0);
    expect(player).toEqual(prior);
  });
  const job=offers(player).find(o=>o.kind==='courier');
  const booked=transact(player,{type:'accept',id:job.id}).player;
  const flight=createGame(seed,'career',{player:booked,to:job.to,density:'peaceful'});
  exercise(flight,({press})=>{
    press('right');press('use');
    const mark=structuredClone(flight.waypoint);
    expect(mark.pos.length).toBe(3);
    press('port');
    expect(flight.waypoint).toEqual(mark);
    expect(flight.career.to).toBe(job.to);
    expect(flight.career.action).toBeNull();
  });
});

test('facility pad cursor reuses the physical station across layer changes and preserves lift elevation',()=>{
  const g=createGame(seed,'underworld',{scenario:'free'});
  const u=g.under;
  for(const node of ['spur','shaft']){
    Object.assign(u,{inside:true,near:'rift',node});
    exercise(g,({press})=>{
      press('map');press('use');
      expect(g.waypoint).toMatchObject({facility:'rift',node,pos:u.facilities.rift.nodes[node]});
      const pin=structuredClone(g.waypoint);
      press('layer');press('layer');
      expect(g.waypoint).toEqual(pin);
      press('tabRight');
      press('use');
      expect(g.waypoint.facility).not.toBe('rift');
      press('tabLeft');press('use');
      expect(g.waypoint).toEqual(pin);
      press('clear');
      expect(g.waypoint).toBeNull();
      expect(g.tick).toBe(0);
      expect(u.visited).toEqual([]);
    });
  }
});
