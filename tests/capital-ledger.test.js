// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {newPlayer,newV2,newV3,transact,offers,netWorth} from '../src/career.js';
import {capitalPort,activeCapital,escortQuote,capacity} from '../src/capital-ledger.js';
import {galacticLog,restoreGalactic,SLOT} from '../src/galactic-log.js';
import {journalSlot,reservedLandings,reserve} from '../src/fleet-log.js';
import {stockAndCash} from './galactic-ledger.js';
import {funded} from '../scripts/capital-fixture.js';
import {ALL_HULLS} from '../src/fleet.js';
import {createBattle,battleOrder,battleTick} from '../src/capital.js';

const publicLog=await funded();
const base=publicLog.snapshot.player;
const buy={type:'capitalBuy',id:'shrike'};
const board=id=>({type:'capitalBoard',id});
const fit=id=>({type:'capitalFit',id});
const land=(p,to)=>({type:'flight',to,ticks:30000,ammo:p.ammo.slice(),hp:p.hp,lost:false,
  kills:0,proof:null,...(to.endsWith('West')||to.endsWith('East')?{outpost:to}:{})});
function order(p,a){
  const r=transact(p,a);
  if(!r.ok)throw Error(r.text);
  return r.player;
}
function refuse(p,a){
  const before=JSON.stringify(p),r=transact(p,a);
  expect(r.ok).toBe(false);
  expect(r.player).toBe(p);
  expect(JSON.stringify(p)).toBe(before);
}
const heavy=order(base,buy);
function arrival(p,overrides={}){
  const active=activeCapital(p)??p;
  return {type:'capitalFlight',vessel:p.capital?.active??p.vessel,station:p.station,
    rev:p.rev,scenario:'escort',ticks:6000,kills:1,hp:active.hp-11,
    difficulty:'standard',diverted:false,dock:p.capital?.active?'slip/'+p.station:'watch/ark',
    escort:true,salvage:['wreck/'+p.rev+'/raider0'],...overrides};
}

test('v3 charter cutover leaves the public 006B pilot, earlier receipts and personal hold intact',async()=>{
  const before=publicLog.snapshot;
  expect(before.player.rev).toBe(373);
  expect(before.player.credits).toBe(403725);
  expect(before.player.capital).toBeUndefined();
  const log=galacticLog(null,null);
  await log.restore(publicLog.raw);
  const receipt=await log.commit(log.ticket,buy), p=log.snapshot.player;
  expect(receipt.delta).toBe(-150000);
  expect(receipt.id).toBe(before.id+'/374');
  expect(log.snapshot.entries.slice(0,-1)).toEqual(before.entries);
  expect(p.capital).toEqual({version:1,through:373,active:'capital:v1/374',
    ships:[{id:'capital:v1/374',station:'cinderEast',hull:'shrike',hp:390,upgrades:[]}]});
  for(const key in before.player)if(!['rev','credits','markets'].includes(key))
    expect(p[key]).toEqual(before.player[key]);
  expect(netWorth(p)).toBe(netWorth(base)-45000);
  expect(p.markets.cinderEast.credits).toBe(base.markets.cinderEast.credits+150000);
  expect(await restoreGalactic(log.raw)).toEqual(log.snapshot);
  await expect(log.restore(publicLog.raw)).rejects.toThrow(/older/);
});

test('heavy ownership requires a free chartered yard, local credit and a compatible berth',()=>{
  const west=order(base,land(base,'cinderWest'));
  const job=order(base,{type:'accept',id:offers(base)[0].id});
  for(const p of [newPlayer(1),newV2(2),newV3(3),west,{...base,berth:null},order(base,land(base,'pad'))]){
    expect(capitalPort(p)).toBe(false);
    refuse(p,buy);
  }
  for(const p of [job,{...base,credits:149999},heavy])refuse(p,buy);
  for(const id of ['ark','ironclad','sovereign','constructor','__proto__',null,['shrike']])refuse(base,{...buy,id});
  refuse(base,{...buy,price:0});
  refuse(heavy,land(heavy,'pad'));
  refuse(heavy,{type:'transfer',id:'vesper'});
  refuse(heavy,{type:'sell',good:'fuel',qty:1});
  refuse(heavy,{type:'equip',id:'plate'});
  refuse(heavy,{type:'accept',id:offers(heavy)[0].id});
});

test('different heavy serials and their equipment remain at their own yard',()=>{
  const fitOne=order(heavy,fit('shield'));
  const two=order(fitOne,{...buy,id:'longhaul'});
  const s=activeCapital(two);
  expect(s.id).not.toBe(heavy.capital.active);
  expect(s.upgrades).toEqual([]);
  expect(activeCapital(order(two,board(heavy.capital.active))).upgrades).toEqual(['shield']);
  const back=order(two,board(base.vessel));
  const home=order(back,land(back,'pad'));
  const elsewhere=order(home,{type:'transfer',id:'iskra'});
  const ice=order(elsewhere,land(elsewhere,'iskraEast'));
  refuse(ice,board(s.id));
  expect(ice.capital).toEqual(back.capital);
  expect(ice.capital.ships.every(x=>x.station==='cinderEast')).toBe(true);
  expect(ice.vessel).toBe(base.vessel);
});

test('fitting budgets, sales and repairs use real treasury transfers',()=>{
  const first=order(heavy,fit('shield'));
  const second=order(first,fit('hold'));
  expect(second.credits).toBe(heavy.credits-22000);
  expect(capacity(activeCapital(second))).toBe(72);
  expect(escortQuote(second)).toBe(7160);
  refuse(first,fit('shield'));
  refuse(first,fit('pulsar'));
  refuse(first,{type:'capitalRepair'});
  refuse(second,fit('reactor'));
  const sold=order(second,{type:'capitalSell',id:'shield'});
  expect(sold.credits).toBe(second.credits+8400);
  refuse(sold,{type:'capitalSell',id:'shield'});
  const returned=order(sold,arrival(sold));
  expect(returned.credits).toBe(sold.credits+9560);
  expect(activeCapital(returned).hp).toBe(379);
  const restored=order(returned,{type:'capitalRepair'});
  expect(restored.credits).toBe(returned.credits-66);
  expect(restored.hp).toBe(base.hp);
  expect(activeCapital(restored).hp).toBe(390);
  expect(stockAndCash(restored)).toEqual(stockAndCash(base));
  expect(restored.day).toBe(base.day+1);
});

test('salvage, visit and escort claims require exact identities, active serial and physical epoch',()=>{
  const a=arrival(heavy),wreck=a.salvage[0];
  for(const bad of [
    {salvage:[wreck,wreck]},{salvage:['wreck/373/raider0']},{salvage:[wreck+'x']},
    {salvage:['wreck/374/raider3']},{salvage:[1]},{salvage:null},{salvage:['wreck/374/raider01']},
    {rev:373},{station:'cinderWest'},{vessel:base.vessel},{dock:'watch/ark'},{dock:'slip/iskraEast'},
    {hp:0},{hp:391},{hp:1.5},{ticks:119,escort:false},{ticks:2999},{scenario:'duel'},{scenario:'ghost'},
    {difficulty:'peaceful'},{kills:4},{credits:9000},{escort:'yes'},{lost:true},
  ])refuse(heavy,{...a,...bad});
  const saved=order(heavy,a);
  refuse(saved,a);
  refuse(saved,{...a,rev:saved.rev});
  const poor=structuredClone(heavy);
  poor.markets.cinderEast.credits=17;
  const capped=order(poor,arrival(poor));
  expect(capped.credits).toBe(poor.credits+17);
  expect(capped.markets.cinderEast.credits).toBe(0);
  expect(stockAndCash(capped)).toEqual(stockAndCash(poor));
});

test('light fleet returns charge no storage, unlock no heavy and preserve all cargo',()=>{
  const p=order(base,{type:'buy',qty:1,good:'fuel'});
  const q=order(p,arrival(p));
  expect(q.hp).toBe(p.hp-11);
  expect(q.capital.ships).toEqual([]);
  expect(q.credits).toBe(p.credits+7400);
  const r=order(q,buy);
  const s=order(r,arrival(r,{salvage:[],escort:false,kills:0}));
  const t=order(s,board(q.vessel));
  expect(t.cargo).toEqual({fuel:1});
  for(const k of ['hp','vessel','ammo','equipment','cargo','locker','hangar'])expect(t[k]).toEqual(q[k]);
  expect(stockAndCash(t)).toEqual(stockAndCash(base));
});

test('failure and exact retries preserve the previous durable owner and unique fitting',async()=>{
  let raw=publicLog.raw,blocked=true;
  const disk={getItem(){return raw;},setItem(_,next){if(blocked)throw Error('quota');raw=next;}};
  const a=galacticLog(disk,null),b=galacticLog(disk,null);
  await a.open(0);await b.open(0);
  const ticket=a.ticket;
  await expect(a.commit(ticket,buy)).rejects.toThrow(/save/);
  expect(a.raw).toBe(publicLog.raw);
  blocked=false;
  const paired=await Promise.all([a.commit(ticket,buy),a.commit(ticket,buy)]);
  expect(paired[0]).toEqual(paired[1]);
  await expect(b.commit(ticket,buy)).rejects.toThrow(/Another/);
  await expect(a.commit(ticket,fit('hold'))).rejects.toThrow(/conflict/);
  await a.commit(a.ticket,fit('turret'));
  const leg=arrival(a.snapshot.player),departure=a.ticket;
  blocked=true;
  await expect(a.commit(departure,leg)).rejects.toThrow(/save/);
  expect(a.snapshot.player.capital.ships[0].hp).toBe(390);
  blocked=false;
  const receipt=await a.commit(departure,leg);
  const reopened=galacticLog(disk,null);await reopened.open(0);
  expect(await reopened.commit(departure,leg)).toEqual(receipt);
  expect(reopened.snapshot.player.capital.ships).toHaveLength(1);
  for(const change of [
    p=>p.credits++,
    p=>p.capital.active=null,
    p=>p.capital.ships[0].station='iskraEast',
    p=>p.capital.ships.push(p.capital.ships[0]),
    p=>p.capital.ships[0].upgrades[0]='shield',
    p=>p.cargo.fuel=1,
  ]){
    const tamper=JSON.parse(raw);
    change(tamper.player);
    await expect(reopened.restore(JSON.stringify(tamper))).rejects.toThrow(/verification/);
    expect(reopened.raw).toBe(raw);
  }
});

test('the last two receipt slots remain available to reboard and descend',async()=>{
  expect(reservedLandings(heavy)).toBe(2);
  const log=galacticLog(null,null);
  await log.restore(publicLog.raw);
  await log.commit(log.ticket,buy);
  const bytes=new TextEncoder().encode(log.raw).length;
  for(const byBytes of [false,true]){
    const small=journalSlot(null,null,{SLOT,MAX_BYTES:byBytes?bytes+2*reserve:3000000,
      MAX_ENTRIES:byBytes?8800:heavy.rev+2,previous:[],restore:restoreGalactic});
    await small.restore(log.raw);
    await expect(small.commit(small.ticket,fit('turret'))).rejects.toThrow(/reserved/);
    await small.commit(small.ticket,board(base.vessel));
    expect(reservedLandings(small.snapshot.player)).toBe(1);
    await small.commit(small.ticket,land(small.snapshot.player,'pad'));
    expect(reservedLandings(small.snapshot.player)).toBe(0);
  }
});

test('all fourteen regular airframes and three purchased heavies physically return and settle',()=>{
  const regular=Object.keys(ALL_HULLS);
  expect(regular).toHaveLength(14);
  for(const hull of [...regular,'shrike','longhaul','resolute']){
    // Bare synthetic airframes isolate each clearance envelope. The three
    // heavy pilots use the actual purchase on the funded historical pilot.
    const light=regular.includes(hull);
    const p=light?{...base,hull,hp:ALL_HULLS[hull].hp,equipment:[],ammo:Array(14).fill(0)}:
      order(base,{type:'capitalBuy',id:hull});
    const b=createBattle({career:p,difficulty:'peaceful',scenario:'assault'});
    expect(battleOrder(b)).toBeNull();
    battleTick(b,{fleet:['dock']});
    while(b.tick<6500&&b.status==='flying')battleTick(b);
    expect(b.status).toBe('won');
    const a=battleOrder(b);
    expect(a.dock).toBe(light?'watch/ark':'slip/cinderEast');
    expect(a.vessel).toBe(light?p.vessel:p.capital.active);
    const q=order(p,a);
    expect(q.stats.flights).toBe(p.stats.flights+1);
    expect(q.credits).toBe(p.credits);
    expect(q.hp).toBe(p.hp);
    expect(stockAndCash(q)).toEqual(stockAndCash(p));
    refuse(q,a);
  }
});
