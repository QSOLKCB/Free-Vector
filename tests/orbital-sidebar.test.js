// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {tacticalChart} from '../src/chart.js';
import {createGame} from '../src/sim.js';
import {newV3,transact} from '../src/career.js';
import {orbitalSites} from '../src/orbit.js';

// Exercise the actual sidebar pointer callbacks, not a separate classification oracle.
function exercise(g,run){
  const labels=new Map(),listeners=new Map();
  const noop=()=>{};
  const context=new Proxy({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  },{get:(obj,key)=>obj[key]??noop});
  const canvas={
    style:{},setAttribute:noop,getBoundingClientRect:()=>({left:0,top:0,width:1160,height:760}),
    addEventListener:(type,fn)=>listeners.set(type,fn),
    removeEventListener:type=>listeners.delete(type),
  };
  const env={document:{createElement:()=>({getContext:()=>context})},
    requestAnimationFrame:()=>1,cancelAnimationFrame:noop};
  const restore=Object.entries(env).map(([key,value])=>{
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    return ()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key];
  });
  const chart=tacticalChart(canvas,context,()=>({w:1160,h:760}),
    (label,x,y,size,color)=>labels.set(label,{x,y,color}),noop,noop);
  function render(){labels.clear();chart.map(g);}
  function click(label){
    const mark=labels.get(label);
    expect(mark).toBeDefined();
    // Text is left aligned within the real button; click its labelled row.
    listeners.get('pointerdown')({button:0,clientX:mark.x,clientY:mark.y,pointerId:1});
    render();
  }
  try{render();run({click,labels});}
  finally{chart.closeMap();restore.forEach(reset=>reset());}
}

for(const chartered of [false,true]){
  test('orbital sidebar marks discoveries without diverting a '+(chartered?'chartered':'unchartered')+' flight',()=>{
    const fresh=newV3(49619);
    const charter=chartered?transact(fresh,{type:'charter'}):null;
    if(charter)expect(charter.ok).toBe(true);
    const player=charter?.player??fresh, saved=structuredClone(player);
    const to=chartered?'cinderWest':'orbit';
    const g=createGame(player.seed,'career',{player,to,ascension:true,density:'peaceful'});
    // Place the UI fixture in orbit. This is a chart test, not a flown route.
    g.pos[1]=18500;
    g.orbit.domain='orbit';
    const dock=g.career.dock,pending=g.career.pending;
    const sites=chartered?g.network.sites:orbitalSites(g.worldId);
    expect(sites.length).toBe(chartered?2:3);
    exercise(g,({click,labels})=>{
      for(const site of sites){
        expect(site.port).toBe('pad'); // Sponsorship is not a gate.
        const label=(site.kind+' · '+site.name.split(' · ').at(-1)).toUpperCase();
        expect(labels.get(label)?.color).toBe('#7bf0a9');
        click(label);
        expect(g.waypoint).toEqual({name:site.name,pos:site.pos,discovery:site.id});
        expect(g.waypoint.pos).not.toBe(site.pos);
        expect(g.career.to).toBe(to);
        expect(g.career.dock).toBe(dock);
        expect(g.career.pending).toBe(pending);
      }
      const home=g.career.gates.find(gate=>gate.port==='pad');
      click(('↓ '+home.name).toUpperCase());
      expect(g.career.to).toBe('pad');
      expect(g.career.dock).toBe(home);
      expect(g.waypoint).toBeNull();
      const relay=g.career.gates.find(gate=>gate.port==='orbit');
      click(('↑ '+relay.name).toUpperCase());
      expect(g.career.to).toBe('orbit');
      expect(g.career.dock).toBe(relay);
      expect(g.waypoint).toBeNull();
      expect(g.tick).toBe(0);
      expect(player).toEqual(saved);
    });
  });
}
