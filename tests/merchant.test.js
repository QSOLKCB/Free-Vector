// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {admit,accounts,corpus,crossing,guard,pilot} from '../scripts/merchant-corpus.js';
import {merchantDesk,checkMerchant} from '../src/merchant.js';
import {cargoFree,transact} from '../src/career.js';
import {establish,arrival} from '../scripts/jump-ledger-corpus.js';
import {landingBytes} from '../src/fleet-log.js';

const east='cinderEast',west='cinderWest';
const send={type:'merchantDispatch'},cancel={type:'merchantCancel'};
const book=(p,kind)=>({type:'merchantBook',id:merchantDesk(p).offers.find(s=>kind===s.kind)?.id});
function reject(p,action){
  const copy=JSON.stringify(p),result=transact(p,action);
  expect(result.ok).toBe(false);
  expect(result.player).toBe(p);
  expect(JSON.stringify(p)).toBe(copy);
}

test('No unfunded or duplicate departure, and one surviving unit cannot become two',()=>{
  for(const cause of ['cash','stock','need']){
    const p=pilot(31);
    if(cause==='cash')p.markets[west].credits=259;
    if(cause==='stock')p.markets[east].stock.machinery=0;
    if(cause==='need')p.markets[west].stock.machinery=8;
    expect(merchantDesk(p).offers).toEqual([]);
    reject(p,send);
  }
  const p=pilot(50);
  p.markets[west].credits=260;
  const q=admit(p,send);
  expect(q.markets[west].credits).toBe(0);
  expect(q.merchant.transit[0].qty).toBe(1);
  expect(accounts(q)).toEqual(accounts(p));
  reject(q,send);
  const duplicate=structuredClone(q);
  duplicate.merchant.transit.push(duplicate.merchant.transit[0]);
  expect(()=>checkMerchant(duplicate,ok=>{if(!ok)throw Error();})).toThrow();
});

test('Buyer funds sealed freight. Cancellation and a return release escrow once.',()=>{
  const start=admit(pilot(23),send),offer=book(start,'freight'),p=admit(start,offer);
  const {qty,value,reward}=p.merchant.job;
  expect(cargoFree(start)-cargoFree(p)).toBe(qty);
  expect(start.markets[west].credits-p.markets[west].credits).toBe(value+reward);
  for(const a of [offer,send,{type:'jumpCharter'},{type:'sell',good:'machinery',qty:1},
    {type:'merchantCancel',qty:1},{...crossing(p,west),lost:true},crossing(p,'iskraEast')])reject(p,a);
  const q=admit(p,cancel);
  expect(q.markets).toEqual(start.markets);
  expect(q.day).toBe(start.day);
  expect(q.merchant.transit).toEqual(start.merchant.transit);
  reject(q,offer);
  reject(q,cancel);
  const back=admit(p,crossing(p,east));
  expect(back.merchant.job).toBeNull();
  expect(back.merchant.recent[0].returned).toBe(qty);
  expect(accounts(back)).toEqual(accounts(start));
  expect(back.credits).toBe(start.credits);
});

test('Simultaneous damage and arrival share one decision. Late, edited and unrelated guard evidence is refused.',()=>{
  const start=pilot(49619),a=admit(start,crossing(start,west)),p=admit(a,book(a,'escort'));
  const leg=crossing(p,east),saved=guard(p,leg),lot=p.merchant.job.shipment;
  for(const damage of [g=>g.shipment+='!',g=>g.exit[0]=1516,g=>g.entry[1]+=300,
    g=>g.entry[0]=g.exit[0],g=>g.credits=99,g=>g.exit[3]=NaN]){
    const fake=structuredClone(saved);
    damage(fake.guard);
    reject(p,fake);
  }
  const safe=admit(p,saved),disabled=admit(p,leg);
  const row=q=>q.merchant.recent.find(s=>s.id===lot);
  expect(row(safe)).toMatchObject({delivered:2,lost:0,refund:0,paid:120});
  expect(row(disabled)).toMatchObject({delivered:0,lost:1,salvage:1,refund:120,paid:0});
  expect(accounts(safe)).toEqual(accounts(disabled));
  expect(safe.credits-disabled.credits).toBe(1150);
  reject(safe,saved);
  const back=admit(disabled,crossing(disabled,west)),recover=book(back,'recovery');
  const loaded=admit(back,recover);
  expect(loaded.merchant.salvage.some(s=>s.id===lot)).toBe(false);
  const release=admit(loaded,cancel);
  expect(release.merchant.salvage.filter(s=>s.id===lot)).toHaveLength(1);
  reject(release,recover);
  expect(accounts(release)).toEqual(accounts(start));
});

test('Inherited departure is unknown. One day retains feeder, local, jump and personal rows',()=>{
  let p=establish(1);
  p=admit(p,arrival(p,'lyra'));
  expect(landingBytes(p)).toBe(24000);
  p=admit(p,{type:'merchantCharter'});
  expect(merchantDesk(p).jumps[0].rev).toBeNull();
  expect(landingBytes(p)).toBe(65536);
  for(let n=0;n<18;n++){
    const before=p,all=[...p.merchant.feeds,...p.merchant.transit,...p.jump.transit];
    p=admit(p,arrival(p,p.jump.system==='reach'?'lyra':'reach'));
    for(const lot of all){
      const records=p.merchant.recent.filter(row=>row.id===lot.id);
      expect(records).toHaveLength(1);
      expect(records[0].receipt).toBe(p.rev);
    }
    expect(merchantDesk(p).jumps.every(s=>s.rev===p.rev)).toBe(true);
    expect(JSON.stringify(p).length-JSON.stringify(before).length).toBeLessThan(40000);
  }
});

test('Finite sources, sinks and all escrow balance with and without a camera',()=>{
  const r=corpus(12,96);
  expect(r.protected).toBe(6);
  expect(r.recovered).toBe(6);
  expect(r.logical.peakActive).toBe(28);
  expect(r.logical.peakRecent).toBe(33);
  expect(r.logical.loaded).toBeGreaterThan(2000);
});
