// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {readFileSync} from 'node:fs';
import {transact,cargoFree} from '../src/career.js';
import {merchantDesk} from '../src/merchant.js';
import {merchantPanel,merchantArrival,regionalQuotes} from '../src/merchant-desk.js';
import {jumpDesk} from '../src/jump-ledger.js';

const load=path=>JSON.parse(readFileSync(new URL('../evidence/'+path+'.json',import.meta.url),'utf8')).player;
const east=()=>load('fv-006b/voyage/traded');
const industrial=()=>load('fv-006d/voyage/orbital');
function admit(p,type,id){
  const next=transact(p,id===undefined?{type}:{type,id});
  expect(next.ok,next.text).toBe(true);
  return next.player;
}
function render(p,merchantPage,canBookOrbit=true){
  const controls=new Map();
  const token={p,prefs:{merchantPage},tabs:{jump:true,overview:true,market:true,industry:true},
    button(id,name,fn,reason){controls.set(id,{name,reason});return name;},
    text:String,metric:(k,v)=>k+' '+v,select:(_,k)=>k,canBookOrbit,surfaceOnly:false,
    perform(){throw Error('A quote attempted to commit');}};
  const html=merchantPanel(token);
  expect(html).not.toMatch(/undefined|NaN/);
  return {controls,html};
}

test('Merchant planning reads all three Atlas accounts without mutating unchartered or visiting pilots',()=>{
  for(const original of [east(),load('fv-006e/jump/abroad')]){
    const p=admit(original,'merchantCharter'),prior=structuredClone(p);
    const current=p.jump?.system??'reach';
    for(const row of regionalQuotes(p,'fuel')){
      const atlas=jumpDesk(p,row.id);
      const goods=atlas.goods.find(g=>g.good==='fuel');
      expect(row.bid).toBe(goods.there);
      expect(row.spread).toBe(row.bid-goods.buy);
      expect(row.stock).toBe(atlas.markets[row.id].stock.fuel);
      if(row.id===current)expect(row.cost).toBe(0);
    }
    const {html}=render(p,'quotes');
    for(const label of ['Reach','Lyra','Veil'])expect(html).toContain(label);
    expect(html.includes('Preview only')).toBe(!p.jump);
    if(p.jump)expect(merchantDesk(p).offers).toEqual([]);
    expect(p).toEqual(prior);
  }
});

test('The heavy command sees the gate restriction and no regular-ship assignments',()=>{
  let p=industrial();
  p=admit(p,'capitalBoard',p.capital.ships[0].id);
  p=admit(p,'merchantCharter');
  const [,lyra,veil]=regionalQuotes(p,'alloys');
  expect(lyra.cost).toBe(40);
  expect(veil.cost).toBeNull();
  expect(render(p,'quotes').html).toContain(veil.reason);
  expect(render(p,'board').controls.has('mn-book-0')).toBe(false);
});

test('All desk pages are read-only. A short journal blocks booking and preserves cancellation.',()=>{
  let p=admit(east(),'merchantCharter');
  p=admit(p,'merchantDispatch');
  const prior=structuredClone(p);
  for(const page of ['board','history','works','quotes','convoys']){
    const {html}=render(p,page);
    if(page==='convoys'){
      const row=p.merchant.transit[0];
      expect(html).toContain(row.carrier);
      expect(html).toContain('Departure revision '+row.rev);
    }
  }
  expect(p).toEqual(prior);
  expect(render(p,'board',false).controls.get('mn-book-0').reason).toContain('near capacity');
  const offer=merchantDesk(p).offers.find(o=>o.kind==='freight');
  p=admit(p,'merchantBook',offer.id);
  expect(render(p,'history',false).controls.get('mn-cancel').reason).toBe('');
  const cancelled=admit(p,'merchantCancel');
  expect(render(cancelled,'history').html).toContain('Buyer refund');
  expect(merchantArrival(cancelled,{action:{type:'merchantCancel'}},String)).toBe('');
});

test('An industrial pledge reserves existing material. Escort cancellation displays a refund without a zero-unit cargo lot.',()=>{
  let p=admit(industrial(),'merchantCharter');
  const free=cargoFree(p),offer=merchantDesk(p).offers.find(o=>o.kind==='refinery');
  p=admit(p,'merchantBook',offer.id);
  expect(cargoFree(p)).toBe(free);
  expect(render(p,'board').html).toContain('Iron ore reserved in hold');
  p=admit(p,'merchantCancel');
  p=admit(p,'merchantDispatch');
  p=admit(p,'merchantBook',merchantDesk(p).offers.find(o=>o.kind==='escort').id);
  p=admit(p,'merchantCancel');
  const {html}=render(p,'history');
  expect(html).toContain('Escort fee returned to buyer');
  expect(html).not.toContain('0 × Machine Parts');
});

test('Landing notices select this flight’s actual contact, even with unrelated depot and escort rows',()=>{
  const p=admit(east(),'merchantCharter');
  const base={good:'rawore',qty:2,receipt:p.rev,day:p.day,from:'cinderWest',to:'cinderEast',stockBefore:2,stockAfter:2};
  // Display-only fixtures exercise conflicting ordering, never published as a receipt.
  p.merchant.recent=[{...base,from:'pad',delivered:2},{...base,kind:'escort',qty:0},
    {...base,lost:1,salvage:1,refund:320}];
  const message=()=>merchantArrival(p,{action:{type:'flight'}},String);
  expect(message()).toContain('1 lost · 1 in salvage');
  expect(message()).toContain('320 cr refunded');
  p.merchant.recent.pop();
  expect(message()).toBe('');
  p.merchant.recent.push({...base,kind:'freight',delivered:2});
  expect(message()).toContain('2 delivered');
  p.rev++;
  expect(message()).toBe('');
  const adopted=admit(load('fv-006e/jump/abroad'),'merchantCharter');
  expect(render(adopted,'convoys').html).toContain('Inherited · revision unknown');
});
