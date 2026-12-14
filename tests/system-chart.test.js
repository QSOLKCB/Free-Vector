// SPDX-License-Identifier: Apache-2.0
import { expect, test } from 'bun:test';
import { newV3, offers, transact } from '../src/career.js';
import { WORLDS, STATIONS } from '../src/worlds.js';
import { dealerPanel } from '../src/dealers.js';
import { carrierQuotes, systemPanel } from '../src/system-chart.js';

// Exercise the projection with a real validated player. Browser tests also
// exercise DOM focus, confirmation and saving after controller activation.
function inspect(p,world) {
  const before=structuredClone(p),disabled={};
  const html=systemPanel({p,prefs:{world},text:String,
    button(id,label,fn,reason){disabled[id]=reason;return label;},
    select:(id,label,options,selected)=>{
      expect(options.map(([v])=>v)).toEqual(Object.keys(WORLDS));
      expect(selected).toBe(world);
      return label;
    },
    metric:(label,v)=>label+' · '+v,
    preview:w=>w.name,
    chart:(captain,to,w)=>{
      expect(w.id).toBe(world);
      expect(STATIONS[to].world).toBe(world);
      return STATIONS[to].name;
    }});
  expect(p).toEqual(before);
  expect(html).not.toMatch(/undefined|NaN/);
  return {html,disabled};
}

test('the system chart shows every carrier fare and receiving station without travelling',()=>{
  const places=Object.keys(WORLDS);
  for(let a=0;a<places.length;a++){
    const fresh=newV3(49619);
    const p=a===0?fresh:transact(fresh,{type:'transfer',id:places[a]}).player;
    for(let b=0;b<places.length;b++){
      const {html,disabled}=inspect(p,places[b]);
      if(a===b){
        expect(disabled).not.toHaveProperty('transfer');
        continue;
      }
      const hop=Math.abs(a-b);
      expect(html).toContain('Fare · '+(100+10*Math.min(hop,7-hop))+' cr');
      expect(html).toContain(STATIONS[WORLDS[places[b]].hub].name);
      expect(disabled.transfer).toBe('');
    }
  }
});

test('quoted stock, manifest, local contract restrictions and remote lockers are scoped separately',()=>{
  const p=newV3(49619);
  expect(carrierQuotes(p,'iskra')[0]).toMatchObject({id:'machinery',buy:103,sell:568,margin:465});
  const own=transact(p,{type:'store',id:'fusion'}).player;
  const cargo=transact(own,{type:'buy',good:'machinery',qty:2}).player;
  const display=inspect(cargo,'iskra');
  expect(display.html).toContain('Machine Parts × 2');
  expect(display.html).toContain('Fare · 114 cr');
  expect(display.html).not.toContain('Fusion Rocket at Courier Deck');
  const local=transact(cargo,{type:'accept',id:offers(cargo)[0].id}).player;
  expect(inspect(local,'iskra').disabled.transfer).toContain('local contract');
  const away=transact(cargo,{type:'transfer',id:'iskra'}).player;
  expect(inspect(away,'cinder').html).toContain('Fusion Rocket at Courier Deck');
  const depleted=structuredClone(p);
  depleted.markets.pad.stock.machinery=0;
  expect(carrierQuotes(depleted,'iskra').some(q=>q.id==='machinery')).toBe(false);
  depleted.markets.iskra1.credits=0;
  expect(carrierQuotes(depleted,'iskra')).toEqual([]);
});

test('Floe Exchange lists its cooling dealer and surface-based remote suppliers',()=>{
  const p=transact(newV3(49619),{type:'transfer',id:'iskra'}).player;
  const before=structuredClone(p), controls={};
  const html=dealerPanel({p,tab:'outfit',prefs:{item:'radiator'},text:String,
    button(id,label,fn,why){controls[id]=why;return label;}});
  expect(controls['equip-radiator']).toBe('');
  expect(html).toContain('Cold sink');
  expect(html).toContain('Water Lab / Cinder Reach');
  expect(html).toContain('Floe Exchange');
  expect(p).toEqual(before);
});
