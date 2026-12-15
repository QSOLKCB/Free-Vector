// SPDX-License-Identifier: Apache-2.0
// The same desk projection drives a map click, a controller-adjusted select,
// or a keyboard command. Only a launch should ever request a flight.
import {expect,test} from 'bun:test';
import {newV3,transact} from '../src/career.js';
import {depositsFor} from '../src/deposits.js';
import {SYSTEMS} from '../src/stellar.js';
import {jumpDesk} from '../src/jump-ledger.js';
import {jumpPanel,bindJump} from '../src/jump-desk.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';
import {funded} from '../scripts/capital-fixture.js';

function settle(player,action){
  const result=transact(player,action);
  if(!result.ok)throw Error(result.text);
  return result.player;
}
const start=settle(newV3(49619),{type:'charter'});
function climb(p,extra={}){
  return settle(p,{type:'flight',to:'cinderEast',outpost:'cinderEast',kills:0,hp:p.hp,
    ammo:p.ammo.slice(),ticks:18000,lost:false,proof:null,...extra});
}
const yard=climb(start);
const signed=settle(yard,{type:'jumpCharter'});

function view(p,prefs={},capacity=true){
  const before=structuredClone(p),buttons={},fields={},nav=[],orders=[],launches=[];
  const html=jumpPanel({
    p,prefs,to:'pad',canJump:typeof capacity==='function'?capacity:()=>capacity,canLaunch:!!capacity,text:String,
    button(id,title,click,why,cls,pressed){
      expect(buttons[id]).toBeUndefined();
      buttons[id]={why,click,pressed};
      return '<button id="port-'+id+'">'+title+'</button>';
    },
    select(id,label,items,value,locked=false){
      fields['#port-'+id]={items,value,locked};
      return label;
    },
    metric:(label,value)=>label+' '+value,
    selectTab:(...args)=>nav.push(args),
    perform:(...args)=>orders.push(args),
    jump:options=>launches.push(options)
  });
  expect(html).not.toMatch(/NaN|undefined|Infinity/);
  for(const id of Object.keys(buttons))expect(html).toContain('id="port-'+id+'"');
  const visit={dataset:{jumpVisit:html.match(/data-jump-visit="(\d+)"/)[1]}};
  const dots=Array.from(html.matchAll(/data-jump-star="(\w+)"/g),m=>({dataset:{jumpStar:m[1]}}));
  bindJump({
    querySelector:s=>s==='[data-jump-visit]'?visit:fields[s],
    querySelectorAll:s=>s==='[data-jump-star]'?dots:[]
  },prefs,()=>nav.push(['jump','pad']));
  expect(p).toEqual(before);
  const button=id=>buttons['jump-'+id],field=id=>fields['#port-jump-'+id];
  function press(id){
    expect(button(id).why).toBeFalsy();
    button(id).click();
    expect(p).toEqual(before);
  }
  function change(id,value){
    const input=field(id);
    expect(input.locked).toBe(false);
    expect(input.items.map(item=>item[0])).toContain(value);
    input.value=value;
    input.onchange();
    expect(p).toEqual(before);
  }
  return {html,button,field,press,change,dots,nav,orders,launches};
}

function land(p,prefs={}){
  const panel=view(p,prefs);
  panel.press('launch');
  const b=createPassage(p,panel.launches[0]);
  while(b.status==='flying'&&b.tick<15000)passageTick(b);
  expect(b.status).toBe('won');
  return settle(p,{type:'jumpFlight',rev:p.rev,receipt:passageReceipt(b)});
}

test('atlas previews from any network world, offers the local bearing and signs only at Sawtooth',()=>{
  const prefs={},surface=view(start,prefs);
  surface.press('bearing');
  expect(surface.nav).toEqual([['overview','cinderEast']]);
  expect(surface.button('launch')).toBeUndefined();
  expect(surface.button('charter')).toBeUndefined();
  expect(view(start,{},false).button('bearing').why).toContain('Journal');
  const other=view(settle(start,{type:'transfer',id:'iskra'}),prefs);
  other.press('carrier');
  expect(other.nav).toEqual([['system','pad']]);
  expect(prefs.world).toBe('cinder');
  const terminal=view(yard);
  expect(terminal.button('charter').why).toBeFalsy();
  expect(terminal.button('launch')).toBeUndefined();
});

test('all three scales are read-only and show every system, body, station and signal',()=>{
  const prefs={};
  for(const s of Object.values(SYSTEMS)){
    const atlas=view(signed,prefs);
    atlas.dots.find(dot=>dot.dataset.jumpStar===s.id).onclick();
    atlas.press('system');
    const system=view(signed,prefs);
    expect(system.field('target').value).toBe(s.id);
    expect(system.html).toContain(s.star);
    for(const body of s.bodies)expect(system.html).toContain(body.name);
    system.press('orbit');
    const orbit=view(signed,prefs),arrival=s.id==='veil'?SYSTEMS.lyra:s;
    expect(orbit.html).toContain(arrival.station.name);
    for(const signal of arrival.sites)expect(orbit.html).toContain(signal.name);
    orbit.press('atlas');
    for(const desk of [atlas,system,orbit]){
      expect(desk.launches).toEqual([]);
      expect(desk.orders).toEqual([]);
    }
  }
});

test('two-leg plans quote the graph but launch only the first hop with explicit pilot choices',()=>{
  const prefs={},a=view(signed,prefs);
  a.change('target','veil');
  a.change('site','direct');
  a.change('assist','no');
  a.change('density','frontier');
  expect(a.launches).toEqual([]);
  expect(a.nav).toHaveLength(4);
  const b=view(signed,prefs);
  expect(b.html).toContain('Reach → Lyra → Veil');
  expect(b.html).toContain('100 cr total');
  b.press('launch');
  expect(b.launches).toEqual([{to:'lyra',site:null,difficulty:'frontier',assist:false}]);
  expect(b.orders).toEqual([]);
  b.change('target','reach');
  expect(view(signed,prefs).button('launch').why).toContain('Already here');
  expect(view(signed,{},false).button('launch').why).toContain('Journal');
});

test('multi-hop charts survive the intermediate mooring and return via both free homeward legs',()=>{
  const prefs={};
  view(signed,prefs).change('target','veil');
  const first=land(signed,prefs);
  expect(first.jump.discoveries).toContain(SYSTEMS.lyra.sites[0].id);
  expect(view(first,prefs).field('target').value).toBe('veil');
  const second=land(first,prefs);
  expect(second.jump.system).toBe('veil');
  expect(second.jump.fees).toBe(100);
  const homeward=view(second,prefs);
  expect(homeward.html).toContain('Veil → Lyra → Reach');
  expect(homeward.html).toContain('0 cr total');
  expect(homeward.field('site').items[0][1]).toContain('logged');
  const home=land(land(second,prefs),prefs);
  expect(home.jump.system).toBe('reach');
  expect(home.jump.fees).toBe(100);
});

test('dispatch locks the booked destination, marks the voyage and offers cancellation',()=>{
  const prefs={jgMode:'jobs'},dispatch=view(signed,prefs);
  expect(dispatch.button('book-courier').why).toBeFalsy();
  expect(dispatch.button('book-freight').why).toBeFalsy();
  expect(view(signed,prefs,false).button('book-courier').why).toContain('Journal');
  const lastRoundTrip=(to,booking)=>to==='lyra'&&!booking;
  expect(view(signed,{},lastRoundTrip).button('launch').why).toBeFalsy();
  expect(view(signed,prefs,lastRoundTrip).button('book-courier').why).toContain('Journal');
  const freight=jumpDesk(signed,'lyra').offers.find(o=>o.kind==='freight');
  const booked=settle(signed,{type:'jumpBook',id:freight.id});
  const confirmation=view(booked,{...prefs,jgTarget:'veil'});
  expect(confirmation.dots).toHaveLength(0);
  expect(confirmation.field('target')).toMatchObject({value:'lyra',locked:true});
  expect(confirmation.button('cancel').why).toBeFalsy();
  expect(confirmation.button('book-freight')).toBeUndefined();
  expect(view(booked).html).toContain(freight.name);
});

test('exchange publishes only the selected lots and honours the industrial sale boundary',()=>{
  const prefs={jgMode:'market'};
  view(signed,prefs).change('qty','2');
  const buy=view(signed,prefs);
  buy.press('buy-alloys');
  expect(buy.orders).toEqual([[{type:'jumpBuy',good:'alloys',qty:2},'jump','pad']]);
  const departure=settle(signed,buy.orders[0][0]);
  const arrival=land(departure),sell=view(arrival,prefs);
  sell.press('sell-alloys');
  expect(sell.orders[0][0]).toEqual({type:'jumpSell',good:'alloys',qty:2});
  const paid=settle(arrival,sell.orders[0][0]);
  expect(view(paid,prefs).button('sell-alloys').why).toBeTruthy();
  sell.change('stock','industry');
  expect(view(signed,prefs).button('sell-iron')).toBeUndefined();
  const ship=settle(settle(start,{type:'industry'}),{type:'equip',id:'cutter'});
  const id=depositsFor(ship.world,ship.seed)[0].id;
  const mined=climb(ship,{mining:{vessel:ship.vessel,rev:ship.rev,lots:[{id,cut:6,taken:6}]}});
  const trader=land(settle(mined,{type:'jumpCharter'}));
  const industrial=view(trader,prefs);
  industrial.press('sell-iron');
  expect(industrial.orders[0][0]).toEqual({type:'jumpExport',good:'iron',qty:2});
  expect(settle(trader,industrial.orders[0][0]).industry.hold.iron).toBe(4);
});

test('heavy deployment warns about the light aperture and isolates regular inventory',async()=>{
  const base=(await funded(150000)).snapshot.player;
  const heavy=settle(settle(base,{type:'capitalBuy',id:'shrike'}),{type:'jumpCharter'});
  expect(view(heavy).button('launch').why).toBeFalsy();
  expect(view(heavy,{jgTarget:'veil'}).button('launch').why).toContain('Light aperture');
  expect(view(heavy,{jgMode:'market'}).button('buy-alloys').why).toContain('Sawtooth');
  expect(view(heavy,{jgMode:'jobs'}).button('book-freight').why).toBeFalsy();
  const deployed=land(heavy);
  expect(view(deployed,{jgTarget:'veil'}).button('launch').why).toContain('Light aperture');
  expect(view(deployed).button('launch').why).toBeFalsy();
});
