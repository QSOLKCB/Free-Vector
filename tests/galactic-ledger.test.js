// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {transact,newPlayer,newV2,newV3,offers,promoteFleet} from '../src/career.js';
import {FLEET,KITS} from '../src/fleet.js';
import {WORLDS,STATIONS} from '../src/worlds.js';
import {sitesFor} from '../src/signals.js';
import {dealerPorts,COMMODITIES,fare} from '../src/network.js';
import {corpus,flight,stockAndCash,verify} from './galactic-ledger.js';

function issue(p,action){
  const result=transact(p,action);
  if(!result.ok)throw Error(result.text);
  return result.player;
}
function refuse(p,action){
  const raw=JSON.stringify(p);
  const result=transact(p,action);
  expect(result.ok).toBe(false);
  expect(result.player).toBe(p);
  expect(JSON.stringify(p)).toBe(raw);
}
const book=id=>({type:'transfer',id});

test('1,000 promoted histories retain 25 treasuries and every commodity, counterparty and freight identity',()=>{
  const report=corpus();
  expect(report.failures).toEqual([]);
  expect(report.orders).toBe(9000);
  expect(report.refusals).toBe(4000);
  expect(report.transfers).toBe(2000);
  expect(report.arrivals).toBe(2000);
  expect(report.scheduled).toBe(50000);
},60000);

test('Carrier transfer is a single funded draft and conserves every non-cash attribute',()=>{
  for(const legacy of [newPlayer(5),newV2(5)]){
    refuse(legacy,book('iskra'));
    refuse(legacy,{type:'buy',good:'crystals',qty:1});
    refuse(legacy,flight(legacy,'iskra1'));
  }
  const p=issue(newV3(5),{type:'buy',good:'machinery',qty:8});
  const cost=fare(p,'iskra');
  expect(cost).toBe(126);
  for(const id of ['cinder','invalid','__proto__','toString','iskra1',17,['iskra']])refuse(p,book(id));
  refuse(p,{...book('iskra'),cost:0});
  refuse({...p,credits:cost-1},book('iskra'));
  const action=book('iskra');
  const correct=issue(p,action);
  verify(p,action,correct);
  const wrong=structuredClone(correct);
  wrong.markets.pad.credits-=cost;
  wrong.markets.iskra1.credits+=cost;
  expect(stockAndCash(wrong)).toEqual(stockAndCash(correct));
  expect(()=>verify(p,action,wrong)).toThrow('markets');
  const duplicate=issue(correct,flight(correct,'iskra2'));
  duplicate.transit[0].id=duplicate.transit[1].id;
  expect(stockAndCash(duplicate)).toEqual(stockAndCash(correct));
  expect(()=>verify(correct,flight(correct,'iskra2'),duplicate)).toThrow('freight');
});

test('Booked sealed cargo survives promotion and prevents all carrier departures until settlement',()=>{
  let v2=newV2(49619);
  v2=issue(v2,flight(v2,'pad'));
  const job=offers(v2).find(j=>j.kind==='courier');
  v2=issue(v2,{type:'accept',id:job.id});
  const raw=JSON.stringify(v2),p=promoteFleet(v2);
  expect(JSON.stringify(v2)).toBe(raw);
  expect(p.mission).toEqual(v2.mission);
  expect(p.transit).toEqual(v2.transit);
  expect(()=>promoteFleet(p)).toThrow();
  const opening=stockAndCash(p);
  for(const id of Object.keys(WORLDS))refuse(p,book(id));
  const q=issue(p,flight(p,job.to));
  expect(stockAndCash(q)).toEqual(opening);
  expect(issue(q,book('vesper')).station).toBe('vesper1');
  const abandoned=issue(p,{type:'abandon'});
  expect(stockAndCash(abandoned)).toEqual(opening);
  refuse(abandoned,{type:'accept',id:job.id});
});

test('Repeated transfers exhaust a premium export and never restock it without an actual flight',()=>{
  let p=issue(newV3(49619),book('vesper'));
  const initial=stockAndCash(p);
  const stock=p.markets.vesper1.stock.crystals;
  let count=0;
  while(count<stock){
    const qty=Math.min(7,stock-count);
    p=issue(p,{type:'buy',good:'crystals',qty});
    p=issue(p,book('noctis'));
    p=issue(p,{type:'sell',good:'crystals',qty});
    p=issue(p,book('vesper'));
    count+=qty;
  }
  expect(p.credits).toBeGreaterThan(2500);
  expect(stockAndCash(p)).toEqual(initial);
  expect(p.markets.vesper1.stock.crystals).toBe(0);
  expect(p.markets.noctis1.stock.crystals).toBe(stock);
  expect(p.day).toBe(0);
  refuse(p,{type:'buy',good:'crystals',qty:1});
  const tomorrow=issue(p,flight(p,'vesper2'));
  expect(tomorrow.markets.noctis1.stock.crystals).toBe(stock-4);
  expect(tomorrow.markets.vesper1.stock.crystals).toBe(1);
  expect(stockAndCash(tomorrow)).toEqual(initial);
});

test('All 25 dealers settle the advertised stock, leaving recovery-only fittings outside the store',()=>{
  for(const {id:station,world} of Object.values(STATIONS)){
    const p=newV3(17);
    // Synthetic funding by reducing the current station balance.
    p.markets[station].credits-=500000;
    Object.assign(p,{station,world,credits:502500,peakWorth:502500,hull:'swift',
      ammo:Array(14).fill(0),equipment:[]});
    const balance=stockAndCash(p);
    for(const spec of [...Object.values(FLEET),...Object.values(KITS)]){
      const hull=Object.hasOwn(FLEET,spec.id),type=hull?'buyShip':'equip';
      const owner=spec.id==='swift'?{...p,hull:'kestrel'}:p;
      const trial=transact(owner,{type,id:spec.id});
      const listed=dealerPorts(spec).includes(station);
      expect(trial.ok).toBe(listed);
      expect(stockAndCash(trial.player)).toEqual(balance);
      if(listed)expect(trial.player.credits).toBe(p.credits-spec.price);
    }
    for(const id of ['echo','ember','aegis','surge'])expect(dealerPorts(KITS[id])).toEqual([]);
    expect(offers(p).every(job=>job.from===station&&STATIONS[job.to].world===world)).toBe(true);
    expect(Object.keys(p.markets[station].stock)).toEqual(Object.keys(COMMODITIES));
  }
});

test('Parked ships and ammunition stay at their physical station, even on a second visit',()=>{
  let p=issue(newV3(49619),book('iskra'));
  p=issue(p,flight(p,'iskra2'));
  p.credits+=20000;
  p.peakWorth+=20000;
  p.markets.iskra2.credits-=20000;
  p.ammo[4]=2;
  const origin=p.vessel;
  p=issue(p,{type:'store',id:'fusion'});
  p=issue(p,{type:'buyShip',id:'swift'});
  const q=issue(p,book('brimstone'));
  expect(q.hangar).toEqual(p.hangar);
  expect(q.locker).toEqual([{id:'fusion',station:'iskra2',ammo:2}]);
  const swap={type:'switch',id:origin},retrieve={type:'retrieve',id:'fusion'};
  refuse(q,swap);
  refuse(q,retrieve);
  const r=issue(q,book('iskra'));
  refuse(r,swap);
  refuse(r,retrieve);
  const landed=issue(r,flight(r,'iskra2'));
  const s=issue(issue(landed,swap),retrieve);
  expect(s.ammo[4]).toBe(2);
  expect(s.locker).toEqual([]);
  expect(s.vessel).toBe(origin);
  expect(s.hangar[0].station).toBe('iskra2');
  expect(stockAndCash(s)).toEqual(stockAndCash(q));
});

test('Only signals on the active world settle, each once, across all six new destinations',()=>{
  let p=newV3(4);
  for(const world of ['iskra','vesper','pelagos','aurelia','brimstone','noctis']){
    const site=sitesFor(world).find(s=>s.kind==='cache');
    const claim=(pilot,kind=site.kind)=>({...flight(pilot,pilot.station),
      events:[{kind,id:'v1/'+pilot.rev+'/'+kind+'/'+site.id}]});
    refuse(p,claim(p));
    refuse(p,{...claim(p,'bounty'),kills:1});
    p=issue(p,book(world));
    const duplicate=claim(p);
    duplicate.events.push(duplicate.events[0]);
    refuse(p,duplicate);
    p=issue(p,claim(p));
    expect(p.discoveries).toContain(site.id);
    refuse(p,claim(p));
  }
  expect(new Set(p.discoveries).size).toBe(6);
});
