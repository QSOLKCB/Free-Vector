// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {shipmentPilot,transportCorpus} from '../scripts/enterprise-transport.js';
import {crossing} from '../scripts/merchant-corpus.js';
import {newV3,transact} from '../src/career.js';
import {checkTransport,transportQuote} from '../src/enterprise-transport.js';
import {merchantDesk} from '../src/merchant.js';
import {depositsFor} from '../src/deposits.js';
import {industryDesk} from '../src/industry.js';
import {statement} from '../src/enterprise-registry.js';
import {journalSlot,reservedLandings} from '../src/fleet-log.js';
import {restoreGalactic,SLOT} from '../src/galactic-log.js';

const east='cinderEast',west='cinderWest';
const sale=()=>shipmentPilot(43,east,west,'sale');
const hold=(id,qty)=>({type:'storeLots',from:id,to:'hold',good:'iron',qty});
const release={type:'releaseEnterprise'};
const acquire=id=>({type:'acquireWorks',id,tenure:'lease'});
const check=(ok,label)=>{if(!ok)throw Error(label);};

test('one packet per lane, scheduled priority, local sale and exact first buyer debit',()=>{
  const h=sale(),{id,next,quote,reject,order}=h;
  const before=h.player;
  const stale=quote(1);
  const local={type:'enterpriseSale',id,good:'iron',qty:2};
  const price=industryDesk(before,east).prices.iron*2;
  const p=next(local);
  expect(p.markets[east].credits).toBe(before.markets[east].credits-price);
  expect(p.industry.stock[east].iron).toBe(2);
  expect(p.enterprise.facilities[id].stock.iron).toBe(4);
  expect(statement(p)).toMatchObject({revenue:price,funds:1150+price});
  reject(order(stale));
  reject({...local,qty:8});
  const held=next({type:'merchantDispatch'}).merchant.transit.find(s=>s.from===east);
  const q=quote(2),action=order(q),buyer=h.player.markets[west].credits;
  for(const bad of [{id:'__proto__'},{target:undefined},{kind:'buy'},{good:'water'},{good:'ice'},
    {qty:1},{qty:1.2},{qty:0},{qty:3},{qty:'2'},{fee:0},{offer:stale.offer}])reject({...action,...bad});
  expect(transact(h.player,action,'imposter').ok).toBeFalse();
  const signed=next(action);
  expect(signed.markets[west].credits).toBe(buyer-q.value);
  expect(quote(1).ok).toBeFalse();
  expect(held.good).toBe('machinery');
  expect(industryDesk(signed,west).demand.iron).toBe(22);
  const loaded=next(crossing(signed,east));
  expect(loaded.merchant.recent.filter(r=>r.id===held.id)).toHaveLength(1);
  expect(loaded.merchant.transit.filter(s=>s.from===east)).toHaveLength(1);
  const s=loaded.merchant.transit.find(row=>row.industrial);
  expect(s).toMatchObject({good:'iron',parent:q.offer,qty:2});
  const m=merchantDesk(loaded),route=m.routes.find(r=>r.from===east);
  expect(route.shortage).toBe(Math.max(0,8-loaded.markets[west].stock.machinery));
  expect(m.offers.find(o=>o.kind==='escort').good).toBe('iron');
  const done=next(crossing(loaded,west));
  expect(done.industry.stock[west].iron).toBe(2);
  expect(done.enterprise.accounts.contracts).toBe(q.value);
  expect(done.enterprise.accounts.transport).toBe(-q.fee);
  expect(statement(done).revenue).toBe(price+q.value);
  reject(release);
});

test('An unfunded buyer or operator cannot admit a purchase or sale',()=>{
  const {player:p,id,quote,next,order,reject}=sale();
  const action=order(quote(2));
  const dry=structuredClone(p);
  dry.markets[west].credits=0;
  expect(transportQuote(dry,id,'sale','iron',2).ok).toBeFalse();
  expect(transact(dry,action)).toMatchObject({ok:false,player:dry});
  dry.markets[east].credits=0;
  expect(transact(dry,{type:'enterpriseSale',id,good:'iron',qty:1})).toMatchObject({ok:false,player:dry});
  next({type:'drawEnterprise',amount:p.enterprise.funds});
  expect(quote(1).reason).toMatch(/funds/);
  reject(action);
});

test('A full destination refuses two lots and guarantees space on both sides of an accepted recall',()=>{
  const {player:p,id,target,next,reject,quote,order}=shipmentPilot(77,east,west,'move');
  const mine=(pilot,good)=>{
    const site=depositsFor(pilot.world,pilot.seed).find(s=>s.mineral===good);
    next({...crossing(pilot,west),ticks:120000,mining:{rev:pilot.rev,vessel:pilot.vessel,
      lots:[{id:site.id,cut:12,taken:12}]}});
    return next({type:'storeLots',from:'hold',to:target,good,qty:12});
  };
  const full=mine(mine(p,'iron'),'ice');
  expect(full.enterprise.facilities[target].stock).toEqual({iron:12,ice:12});
  expect(quote(1).reason).toMatch(/space/);
  next(hold(target,1));
  expect(quote(2).ok).toBeFalse();
  const signed=next(order(quote(1)));
  expect(signed.enterprise.facilities[target].inbound).toEqual({iron:1});
  expect(signed.enterprise.facilities[id].inbound).toEqual({iron:1});
  reject({type:'storeLots',from:'hold',to:target,good:'iron',qty:1});
  const loaded=next(crossing(signed,west));
  expect(loaded.merchant.transit.find(s=>s.industrial).kind).toBe('move');
  reject({type:'storeLots',from:'hold',to:target,good:'iron',qty:1});
  const recalled=next(release);
  expect(recalled.enterprise.facilities[id].stock).toEqual({iron:6});
  expect(recalled.enterprise.facilities[target].inbound).toEqual({});
  expect(recalled.enterprise.facilities[id].inbound).toEqual({});
  expect(recalled.enterprise.accounts.transport).toBe(-60);
  reject(release);
});

test('Public stock is removed at reservation. Shifts cannot advance the packet or release its lot.',()=>{
  const h=shipmentPilot(80,east,west,'buy');
  const {next,order,quote,id,reject}=h;
  next({type:'deliver',good:'iron',qty:2});
  const q=quote(2),booked=next(order(q));
  expect(booked.industry.stock[east]).toBeUndefined();
  expect(industryDesk(booked,east).demand.iron).toBe(22);
  const start=transact(booked,{type:'process',good:'steel'}).player;
  const shifted=transact(start,{type:'shift'});
  expect(shifted.ok).toBeTrue();
  expect(shifted.player.industry.day).toBe(booked.industry.day+1);
  expect(shifted.player.day).toBe(booked.day);
  expect(shifted.player.enterprise.agreement).toEqual(booked.enterprise.agreement);
  expect(shifted.player.industry.transit.some(s=>s.good==='iron')).toBeFalse();
  const suspended=next({type:'suspendWorks',id,suspended:true});
  const returned=next(crossing(suspended,east));
  expect(returned.industry.stock[east].iron).toBe(2);
  expect(returned.enterprise.agreement).toBeNull();
  expect(returned.enterprise.funds).toBe(1150);
  reject({type:'enterpriseCancel',id:q.offer});
});

test('Failure leaves only one private fragment. Selling the empty warehouse cannot sell its stranded lot.',()=>{
  const {next,order,quote,reject,id}=shipmentPilot(53,west,east,'sale');
  next(hold(id,4));
  const signed=next(order(quote(2)));
  const loaded=next(crossing(signed,west));
  const packet=loaded.merchant.transit.find(s=>s.industrial);
  expect(packet.threat).toBeTrue();
  reject({type:'disposeWorks',id});
  const lost=next(crossing(loaded,east));
  const claim={type:'enterpriseRecover',id:packet.id};
  expect(lost.industry.lost.iron).toBe(1);
  expect(lost.merchant.salvage.find(s=>s.id===packet.id)?.qty).toBe(1);
  expect(lost.enterprise.accounts.contracts).toBe(0);
  reject(claim);
  next(crossing(lost,west));
  const sold=next({type:'disposeWorks',id});
  expect(merchantDesk(sold).offers.some(o=>o.shipment===packet.id)).toBeFalse();
  expect(next(claim).industry.hold.iron).toBe(5);
  reject(claim);
  expect(next(acquire(id)).enterprise.facilities[id].stock).toEqual({});
});

test('Stale authority, swapped reservations and fabricated escrow fail independently of total lots',()=>{
  const {quote,order,next,id}=sale();
  const signed=next(order(quote(2)));
  for(const change of [
    p=>p.enterprise.agreement.id+='x',p=>p.enterprise.agreement.to=east,
    p=>p.enterprise.agreement.qty=1,p=>p.enterprise.agreement.fee=0,
    p=>p.enterprise.facilities[id].inbound={ice:2},p=>p.enterprise.accounts.refunds++
  ]){
    const altered=structuredClone(signed);
    change(altered);
    expect(()=>checkTransport(altered,check)).toThrow();
  }
});

test('Last entries admit a funded flight and one recall or settlement, followed by descent',async()=>{
  const actions=[];
  const h=shipmentPilot(84,east,west,'sale','iron',false,(_,a)=>actions.push(a));
  const cap=actions.length+4;
  const slot=()=>journalSlot(null,null,{SLOT,MAX_ENTRIES:cap,MAX_BYTES:3000000,previous:[],
    create:(id,seed)=>({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)}),
    restore:restoreGalactic});
  for(const closing of ['release','deliver']){
    const log=slot(),p=()=>log.snapshot.player;
    await log.open(84);
    for(const a of actions)await log.commit(log.ticket,a);
    const q=transportQuote(p(),h.id,'sale','iron',2);
    await log.commit(log.ticket,h.order(q));
    await log.commit(log.ticket,crossing(p(),east));
    const raw=log.raw,loaded=p().merchant.transit.find(s=>s.industrial);
    expect(reservedLandings(p())).toBe(2);
    await expect(log.commit(log.ticket,{type:'drawEnterprise',amount:1})).rejects.toThrow(/reserved/);
    expect(log.raw).toBe(raw);
    const restored=slot();
    await restored.restore(raw);
    const ticket=restored.ticket,cmd=closing==='release'?release:crossing(p(),west);
    const receipt=await restored.commit(ticket,cmd);
    const balance=restored.snapshot.player.enterprise.funds;
    const reopened=slot();
    await reopened.restore(restored.raw);
    expect(await reopened.commit(ticket,cmd)).toEqual(receipt);
    expect(reopened.snapshot.player.enterprise.funds).toBe(balance);
    expect(reopened.snapshot.player.merchant.recent.filter(s=>s.id===loaded.id)).toHaveLength(1);
    expect(reopened.canDepart).toBeTrue();
    const pilot=reopened.snapshot.player;
    await reopened.commit(reopened.ticket,{type:'flight',to:'pad',ticks:30000,kills:0,hp:pilot.hp,
      ammo:pilot.ammo.slice(),lost:false,proof:null});
    expect(reopened.canDepart).toBeFalse();
    expect((await restoreGalactic(reopened.raw)).player.berth).toBeFalsy();
  }
});

test('Seeded alternative histories balance deliveries, salvage, actual payments and refunds',()=>{
  const r=transportCorpus(24);
  expect(Object.keys(r.lanes)).toHaveLength(14);
  expect(r.escorted).toBeGreaterThan(0);
  expect(r.recovered).toBeGreaterThan(0);
  expect(r.delivered+r.failed).toBe(r.histories);
  expect(r.totals.escrow).toBe(r.totals.paid+r.totals.refunded);
});

test('recallable supplier lots cannot inflate the next bid before a real delivery',()=>{
  const h=shipmentPilot(80,east,west,'buy','crystal');
  const sell=qty=>h.next({type:'deliver',good:'crystal',qty});
  const initial=sell(2),price=industryDesk(initial,east).prices.crystal;
  const reserved=h.next(h.order(h.quote(2)));
  expect(industryDesk(reserved,east).prices.crystal).toBe(price);
  sell(4);
  const returned=h.next({type:'enterpriseCancel',id:reserved.enterprise.agreement.id});
  expect(returned.credits-initial.credits).toBe(4*price);
  expect(returned.industry.stock[east].crystal).toBe(6);
  expect(returned.enterprise.funds).toBe(initial.enterprise.funds);
});
