// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 QSOL–IMC / Trent Slade and contributors.
// Modified for Free-Vector from QSOLKCB/OFFLINE-GAMES, 2ccc87108316327ff19b622d62952114d555aee7.
// VAGRANT_STARS/js/sim/data.js supplies the first seven goods and resale rate.
// IRONWAKE/js/sim/data.js supplies hash and marketEvent. Changes include Reach
// ports and routes, smaller catalogue, integer price ratios and stock pressure.
import { PORTS } from './ports.js';
import { WEAPONS } from './armoury.js';

function catalogue(entries) {
  for (const item of Object.values(entries)) Object.freeze(item);
  return Object.freeze(entries);
}

export const GOODS = catalogue({
  water: {name: 'Water Ice', price: 22},
  provisions: {name: 'Provisions', price: 48},
  rawore: {name: 'Raw Ore', price: 60},
  fuel: {name: 'Fuel Cells', price: 95},
  alloys: {name: 'Hull Alloys', price: 130},
  medgel: {name: 'Med Gel', price: 210},
  machinery: {name: 'Machine Parts', price: 260},
});
export const FACTIONS = catalogue({
  union: {name: 'Union Freight', start: 0},
  foundry: {name: 'Foundry Guild', start: 0},
  reach: {name: 'Reach Survey', start: 0},
});
export const MAX_EVENTS = 64;
export const EVENT_PAY = Object.freeze({bounty: 450, salvage: 320, survey: 1100, cache: 0});

export const HULLS = catalogue({
  kestrel: {name: 'Kestrel 07', hp: 100, cargo: 14, tier: 1, price: 5500, level: 1,
    ports: Object.freeze(Object.keys(PORTS))},
  swift: {name: 'Swift', hp: 130, cargo: 24, tier: 3, price: 8000, level: 2,
    ports: Object.freeze(['outpost', 'reach', 'ruin'])},
  atlas: {name: 'Atlas', hp: 175, cargo: 40, tier: 2, price: 16000, level: 3,
    ports: Object.freeze(['yard', 'pool', 'magma'])},
});
function kit(weapon, tier, price, unit, ports) {
  const {name, capacity} = WEAPONS[weapon];
  return {name, weapon, tier, price, unit, capacity, slot: weapon, ports: Object.freeze(ports)};
}
export const GEAR = catalogue({
  ion: kit(2, 1, 750, 1, ['pad', 'outpost', 'pool']),
  plasma: kit(3, 1, 1400, 3, ['pad', 'yard', 'magma']),
  fusion: kit(4, 1, 1100, 4, ['pad', 'yard', 'ruin']),
  hunter: kit(5, 2, 2000, 8, ['outpost', 'reach']),
  shock: kit(6, 2, 2650, 12, ['magma', 'yard']),
  singularity: kit(7, 3, 5500, 30, ['ruin']),
});
export const tradeIn = price => Math.floor((7 * price + 5) / 10);
export const LANES = catalogue({
  machinery: ['pad', 'outpost'],
  provisions: ['outpost', 'pool'],
  water: ['pool', 'magma'],
  fuel: ['magma', 'ruin'],
  rawore: ['ruin', 'yard'],
  alloys: ['yard', 'reach'],
  medgel: ['reach', 'pad'],
});

export function hash(a, b) {
  let h = Math.imul(a + 0x9e3779b9, 2654435761) ^ Math.imul(b + 0x7f4a7c15, 2246822519);
  h = Math.imul(h ^ h >>> 15, 2246822519);
  return (h ^ h >>> 13) >>> 0;
}
const TRADED = Object.keys(GOODS);
const STATIONS = Object.keys(PORTS);
export function marketEvent(seed, stationId, day) {
  return marketDraw(seed, STATIONS.indexOf(stationId), day, TRADED);
}
export function marketDraw(seed,index,day,traded) {
  const h = hash(seed + day * 7919, index);
  if (h % 5 > 2) return null;
  const good = traded[(h >>> 4) % traded.length], shortage = (h >>> 9) % 2 === 0;
  return {good, percent: shortage ? 175 : 55, text: shortage ? 'Shortage +75%' : 'Glut −45%'};
}

export function priceAt(p, stationId, goodId) {
  const [from, to] = LANES[goodId];
  const basis = stationId === from ? 42 : stationId === to ? 220 : 100;
  return quote(p, stationId, goodId, GOODS[goodId].price, basis, marketEvent(p.seed, stationId, p.day));
}
export function quote(p, stationId, goodId, value, basis, today) {
  const pressure = 100 - Math.min(10, Math.floor(p.markets[stationId].stock[goodId] / 6));
  const event = today?.good === goodId ? today : null;
  const gross = value * basis * pressure * (event?.percent ?? 100);
  const buy = Math.max(1, Math.floor((gross + 500000) / 1000000));
  return {buy, sell: Math.max(1, Math.floor(buy * 7 / 8)), event: event?.text ?? ''};
}
