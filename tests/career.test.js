// SPDX-License-Identifier: Apache-2.0
import { test, expect } from 'bun:test';
import {
  newPlayer, GOODS, HULLS, GEAR, LANES, offers, priceAt, marketEvent, maxBuy,
  cargoFree, cargoUsed, levelOf, nextLevelAt, standing, netWorth, hullQuote,
  equipmentValue, repairCost, resupplyCost, transact,
} from '../src/career.js';
import { tradeIn } from '../src/career-data.js';

// Synthetic station receipts exercise the exchange separately from the
// physical gate and authentication tests. No game or save is initialised.
function send(player, action) {
  const before = structuredClone(player);
  const result = transact(player, action);
  expect(player).toEqual(before);
  if (!result.ok) throw Error(result.text);
  expect(result.player.rev).toBe(before.rev + 1);
  return result.player;
}

function reject(player, action) {
  const before = structuredClone(player);
  const result = transact(player, action);
  expect(result.ok).toBe(false);
  expect(result.player).toBe(player);
  expect(player).toEqual(before);
}

const book = (p, i = 0) => send(p, {type: 'accept', id: offers(p)[i].id});
const flight = (p, to = p.mission?.to) => ({
  type: 'flight', to, proof: p.mission?.id ?? null, ticks: 5600,
  hp: p.hp, ammo: p.ammo.slice(), kills: 0, lost: false,
});
const treasury = p => Object.values(p.markets).reduce((n, m) => n + m.credits,
  p.credits + (p.mission?.reward ?? 0));
const seeds = [0, 1, 49619, 0x7fffffff, 0xffffffff];

test('captain and seven goods transfer from Vagrant Stars with local hull and package', () => {
  const p = newPlayer();
  expect(Object.values(GOODS).map(g => g.price)).toEqual([22,48,60,95,130,210,260]);
  expect([p.seed,p.credits,cargoFree(p),equipmentValue(p),netWorth(p),levelOf(p),nextLevelAt(p)])
    .toEqual([1,2500,14,1100,7120,1,9000]);
  const q = book(p);
  expect([cargoUsed(q), cargoFree(q), netWorth(q)]).toEqual([4,10,7120]);
  const target = send(q, flight(q));
  expect([netWorth(target),levelOf(target),nextLevelAt(target)]).toEqual([9000,2,16000]);
  expect([standing(-60),standing(-35),standing(-11),standing(-10),standing(30),standing(65)])
    .toEqual(['Hunted','Hostile','Wary','Neutral','Friendly','Trusted']);
  expect(tradeIn(45)).toBe(32); // tie up exactly, not Math.round(45 * 0.7)
  for (const n of [0,1,5,45,750,5500,8000,16000])
    expect(BigInt(tradeIn(n))).toBe((BigInt(n) * 7n + 5n) / 10n);
  for (const bad of [-1, 3.14, 0x100000000, null, '1']) expect(() => newPlayer(bad)).toThrow();
});

test('Ironwake day mixer on the seven-item catalogue, including the quiet days', () => {
  const days = Array.from({length:5}, (_,day) => marketEvent(1,'pad',day));
  expect(days.map(e => e && [e.good,e.percent])).toEqual([
    ['rawore',175],['fuel',55],['alloys',55],null,null,
  ]);
  for (const seed of seeds) {
    const p = newPlayer(seed);
    expect(newPlayer(seed)).toEqual(p);
    expect(offers(p)).toEqual(offers(newPlayer(seed)));
    expect(offers(p)[0]).toMatchObject({to:'outpost', qty:4, reward:1880});
    const buy = priceAt(p,'pad','machinery').buy;
    const q = send(p, {type:'buy',good:'machinery',qty:5});
    expect(q.credits).toBe(2500 - 5 * buy);
    const r = send(q, flight(q,'outpost'));
    const sold = send(r, {type:'sell',good:'machinery',qty:5});
    expect(sold.credits).toBeGreaterThan(p.credits);
    expect(treasury(sold)).toBe(treasury(p));
  }
});

test('commands reject invalid quantities, unknown identifiers, depleted ports and unsafe credits', () => {
  const p = newPlayer();
  const buy = {type:'buy', good:'machinery', qty:1};
  for (const qty of [1.5,null,'1',0,-1,Infinity,NaN,2 ** 53]) reject(p,{...buy,qty});
  for (const key of ['__proto__','constructor','toString',['machinery'],null]) {
    reject(p,{...buy,good:key});
    reject(p,{type:'hull',id:key});
    reject(p,{type:'equip',id:key});
    reject(p,{type:key});
  }
  for (const cmd of [null,[],{}, {type:'buy'}, {...buy,discount:1}, {type:'resupply'}]) reject(p,cmd);
  const limited = newPlayer();
  limited.markets.pad.stock.machinery = 2;
  expect(maxBuy(limited, 'machinery')).toBe(2);
  reject(limited, {...buy,qty:3});
  const q = send(limited, {...buy,qty:2});
  expect(offers(q).map(m=>m.kind)).toEqual(['survey','salvage','patrol']);
  reject(q, buy);
  q.markets.pad.credits = 0;
  reject(q, {...buy,type:'sell'});
  const overflow = newPlayer();
  overflow.markets.pad.credits = Number.MAX_SAFE_INTEGER;
  reject(overflow,buy);
  const exhausted = newPlayer();
  exhausted.rev = 0x7fffffff;
  reject(exhausted,buy);
});

test('sealed holdings and personal lots stay separate through cancellation, rebooking and delivery', () => {
  const p = newPlayer(0);
  const id = offers(p)[0].id;
  const q = send(p,{type:'buy',good:'machinery',qty:2});
  reject(q,{type:'accept',id}); // stale quote
  const r = book(q);
  expect(offers(r)).toEqual([]);
  expect(r.markets.pad.stock.machinery).toBe(p.markets.pad.stock.machinery - 6);
  expect(r.cargo).toEqual({machinery:2});
  expect(cargoUsed(r)).toBe(6);
  reject(r, {type:'sell', good:'machinery', qty:3});
  reject(r, {type:'buy', good:'machinery', qty:9});
  const s = send(r, {type:'abandon'});
  expect(s.markets).toEqual(q.markets);
  expect(s.rep.union).toBe(-4);
  const t = book(s);
  expect(t.mission.id).not.toBe(r.mission.id);
  expect(t.mission.reward).toBeLessThan(r.mission.reward);
  reject(t,flight(r)); // same route and contents, distinct job
  const u = send(t, flight(t));
  expect(u.cargo).toEqual(q.cargo);
  expect(u.stats.missions).toBe(1);
  expect(u.credits).toBe(q.credits + t.mission.reward);
  expect(treasury(u)).toBe(treasury(p));
  const returned = send(u,flight(u,'pad'));
  reject(returned,flight(t));
  reject(returned,{type:'accept',id:t.mission.id});
});

test('acceptance and settlement require the right route and proof even for non-couriers', () => {
  for (const i of [0,1,2,3]) {
    const p = book(newPlayer(73),i);
    const leg = flight(p);
    reject(p,{...leg,to:p.station});
    reject(p,{...leg,to:p.mission.to === 'pool' ? 'yard' : 'pool'});
    reject(p,{...leg,proof:null});
    reject(p,{...leg,lost:true});
    if (p.mission.kind === 'patrol') reject(p,leg);
    const result = send(p,{...leg,kills:1});
    expect(result.mission).toBeNull();
    expect(result.stats).toMatchObject({missions:1, kills:1,flights:1});
    expect(result.rep.union).toBe(8);
    expect(result.credits).toBe(p.credits + p.mission.reward);
    reject(result,{...leg,kills:1});
  }
});

test('every NPC consignment travels for one day then reaches the intended stock account', () => {
  let p = newPlayer(75);
  const visited = new Set();
  for (let i = 0; i < 12; i++) {
    const q = send(p, flight(p,i % 2 === 0 ? 'outpost' : 'pad'));
    for (const t of q.transit) {
      expect([t.from,t.to]).toEqual(LANES[t.good]);
      expect(visited.has(t.id)).toBe(false);
      visited.add(t.id);
      const stock = p.markets[t.from].stock[t.good];
      expect(q.markets[t.from].stock[t.good]).toBe(stock + Math.min(4,72-stock) - t.qty);
    }
    for (const t of p.transit) {
      const arrival = p.markets[t.to].stock[t.good] + t.qty;
      expect(q.markets[t.to].stock[t.good]).toBe(Math.max(0,arrival - 3));
    }
    p = q;
  }
  expect(visited.size).toBe(84);
});

test('trade-in checks cargo including sealed freight, refunds only displaced gear and drops its ammo', () => {
  const start = newPlayer();
  reject(start,{type:'equip',id:'hunter'});
  reject(start,{type:'hull',id:'swift'});
  const booked = book(start);
  const earned = send(booked,flight(booked));
  expect(hullQuote(earned,'swift')).toBe(4150);
  const swift = send(earned,{type:'hull',id:'swift'});
  expect(swift.equipment).toEqual(['fusion']);
  expect(treasury(swift)).toBe(treasury(start));
  // Fund a broker test fixture via a matching reserve debit.
  swift.credits += 50000;
  swift.markets.outpost.credits -= 50000;
  const atlas = send(swift,{type:'hull',id:'atlas'});
  let p = atlas;
  for (const id of Object.keys(GEAR)) {
    if (!p.equipment.includes(id)) p = send(p,{type:'equip',id});
    reject(p,{type:'equip',id});
    expect(p.ammo[GEAR[id].weapon]).toBe(GEAR[id].capacity);
  }
  const laden = book(send(p,{type:'buy',good:'provisions',qty:11}));
  expect(cargoUsed(laden)).toBe(15);
  reject(laden,{type:'hull',id:'kestrel'});
  const quote = 5500 - 11200 - 1400 - 1855 - 3850;
  expect(hullQuote(p,'kestrel')).toBe(quote);
  const q = send(p,{type:'hull',id:'kestrel'});
  expect(q.credits).toBe(p.credits - quote);
  expect(q.hp).toBe(HULLS.kestrel.hp);
  expect(q.equipment).toEqual(['fusion','ion','plasma']);
  expect(q.ammo).toEqual([0,0,120,50,30,0,0,0]);
  expect(treasury(q)).toBe(treasury(start));
});

test('condition and resupply settle with the local dealer, never minting credits', () => {
  const p = newPlayer();
  const leg = flight(p,'outpost');
  for (const bad of [{hp:0},{hp:101},{hp:42.5},{ticks:0},{kills:-1},{ammo:Array(8)},
    {ammo:[]},{ammo:[0,0,1,0,0,0,0,0]},{ammo:[0,0,0,0,31,0,0,0]}]) reject(p,{...leg,...bad});
  leg.ammo[4] = 12;
  const q = send(p,{...leg,hp:79});
  leg.ammo[4] = 25;
  expect(repairCost(q)).toBe(84);
  expect(resupplyCost(q)).toBe(72);
  const fixed = send(send(q,{type:'repair'}),{type:'resupply'});
  expect(fixed.hp).toBe(100);
  expect(fixed.ammo).toEqual(p.ammo);
  expect(fixed.credits).toBe(2500 - 84 - 72);
  expect(treasury(fixed)).toBe(treasury(p));
  const poor = newPlayer();
  poor.hp = 8;
  poor.credits = 0;
  const patched = send(poor,{type:'repair'});
  expect(patched.hp).toBe(25);
  expect(patched.credits).toBe(0);
  reject(patched,{type:'repair'});
});
