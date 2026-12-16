// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 QSOL–IMC / Trent Slade and contributors.
// Modified for Free-Vector from QSOLKCB/OFFLINE-GAMES, 2ccc87108316327ff19b622d62952114d555aee7,
// VAGRANT_STARS/js/sim/player.js. Changes include finite double-entry markets,
// sealed freight, integer standings, the Kestrel family and atomic draft updates.
// No browser state, rendering, randomness or wall clock enters these rules.
import { CAPTAIN_HULLS as FLEET, CAPTAIN_KITS as KITS, fitStats } from './fleet.js';
import { checkFleet, fleetOrder, fleetOrders, fleetWorth, upgradePilot } from './fleet-ledger.js';
import { capitalFields, capitalOrder, capitalWorth, checkCapital } from './capital-ledger.js';
import { checkIndustry, industrialDay, industrialWorth, industryFields, industryOrder, settleMining } from './industry.js';
import {campaignFields,campaignOrder,observeCampaign} from './sovereignty.js';
import { checkJump, jumpDay, jumpFields, jumpOrder } from './jump-ledger.js';
import { merchantFields, merchantOrder, merchantGuard, merchantAdvance, merchantPassage, checkMerchant } from './merchant.js';
import { DISCOVERIES, ALL_SITES } from './discoveries.js';
import { PORTS } from './ports.js';
import { STATIONS, WORLDS } from './worlds.js';
import { SITES } from './signals.js';
import { orbitalSites, stationFor } from './orbit.js';
import { networkChart } from './orbital-layout.js';
import { ALL_PORTS, NETWORK_PORTS, assignment, charter } from './orbital-economy.js';
import { COMMODITIES, advanceNetwork, jobName, lanesFor, priceAt, promoteFleet, transfer } from './network.js';
import { MAX_EVENTS, EVENT_PAY, GOODS, FACTIONS, HULLS, GEAR, LANES, hash, tradeIn } from './career-data.js';
export { MAX_EVENTS, EVENT_PAY, GOODS, FACTIONS, HULLS, GEAR, LANES } from './career-data.js';
export { priceAt, marketEvent, promoteFleet } from './network.js';

import {enterpriseFields,enterpriseOrder,enterpriseAdvance,checkEnterprise} from './enterprise.js';
const ports = Object.keys(PORTS);
const goods = Object.keys(GOODS);
const accounts = (keys, value) => Object.fromEntries(keys.map(key => [key, value(key)]));
const validId = (table, id) => typeof id === 'string' && Object.hasOwn(table, id);
const networkPort=(p,id)=>p.version===3&&p.network?.version===1&&validId(NETWORK_PORTS,id);
const count = n => Number.isSafeInteger(n) && n >= 0;

export function newPlayer(seed = 1) {
  if (!count(seed) || seed > 0xffffffff) throw RangeError('Unsigned 32-bit career seed required');
  const markets = accounts(ports, id => ({
    credits: 1000000,
    stock: accounts(goods, good => {
      const [maker, buyer] = LANES[good];
      const draw = hash(seed, ports.indexOf(id) * goods.length + goods.indexOf(good));
      return id === maker ? 36 + draw % 10 : id === buyer ? 3 + draw % 4 : 8 + draw % 9;
    }),
  }));
  return {
    version: 1, seed, rev: 0, day: 0, station: 'pad',
    credits: 2500, hull: 'kestrel', hp: HULLS.kestrel.hp,
    equipment: ['fusion'], ammo: [0, 0, 0, 0, GEAR.fusion.capacity, 0, 0, 0], cargo: {},
    rep: accounts(Object.keys(FACTIONS), id => FACTIONS[id].start),
    mission: null, markets, transit: [],
    produced: accounts(goods, () => 0), consumed: accounts(goods, () => 0),
    discoveries: [], recovered: [],
    stats: {kills: 0, flights: 0, trades: 0, missions: 0, earned: 0, losses: 0,
      bounties: 0, salvage: 0, surveys: 0, caches: 0, freelance: 0},
    visited: ['pad'],
  };
}

export const newV2=seed=>upgradePilot(newPlayer(seed));
export const newV3=seed=>promoteFleet(newV2(seed));
const tradeGoods=p=>p.version===3?COMMODITIES:GOODS;
const frame=p=>p.version>=2?FLEET[p.hull]:HULLS[p.hull];
const stock=p=>p.version>=2?KITS:GEAR;

// Contract freight occupies space but is never personal property.
export const cargoUsed = p => Object.values(p.cargo).reduce((s, n) => s + n, 0) +
  (p.industry?Object.values(p.industry.hold).reduce((s,n)=>s+n,0):0) +
  (p.mission?.kind === 'courier' ? p.mission.qty : 0) +
  // A refinery pledge reserves material already counted in the industrial hold.
  (p.merchant?.job?.kind==='refinery' ? 0 : p.merchant?.job?.qty ?? 0) +
  (p.capital?.active ? 0 : p.jump?.contract?.qty ?? 0);
export const cargoFree = p => (p.version>=2?fitStats(p):frame(p)).cargo - cargoUsed(p);
export const equipmentValue = p => p.equipment.reduce((s, id) => s + stock(p)[id].price, 0);
export function netWorth(p) {
  if(p.version>=2)return fleetWorth(p)+(p.capital?capitalWorth(p):0)+(p.industry?industrialWorth(p):0);
  const cargo = Object.entries(p.cargo).reduce((s, [id, n]) => s + GOODS[id].price * n, 0);
  return p.credits + tradeIn(HULLS[p.hull].price + equipmentValue(p)) + cargo;
}
const LEVELS = [0, 9000, 16000, 28000, 46000, 72000, 110000, 160000, 230000, 330000, 470000, 680000];
export function levelOf(p) {
  const worth = p.version>=2?Math.max(p.peakWorth,netWorth(p)):netWorth(p);
  let level = 1;
  while (level < LEVELS.length && worth >= LEVELS[level]) level++;
  return level;
}
export const nextLevelAt = p => LEVELS[levelOf(p)] ?? null;

function adjustRep(p, faction, delta) {
  const old = p.rep[faction];
  p.rep[faction] = Math.max(-100, Math.min(100, old + delta));
  return p.rep[faction] - old;
}
export function standing(rep) {
  return rep <= -60 ? 'Hunted' : rep <= -35 ? 'Hostile' : rep < -10 ? 'Wary' :
    rep < 30 ? 'Neutral' : rep < 65 ? 'Friendly' : 'Trusted';
}

// Dispatch is deterministic for a dock day. The price of the reward and
// the route are locked on acceptance. Any intervening trade retires old IDs.
export function offers(p) {
  const orbital=networkPort(p,p.station);
  if (p.mission || p.berth && !orbital) return [];
  const from = p.station, {faction, pos} = ALL_PORTS[from], market = p.markets[from];
  const network=p.version===3?lanesFor(p.world):LANES;
  const local=p.version===3?WORLDS[p.world].ports:ports;
  const board = [];
  function post(kind, to, name, description, base, freight = {}) {
    if(p.version===3&&!orbital)name=jobName(p.world,kind,name);
    const id = [orbital?'job:orbit1':'job:v1', p.seed, from, p.rev, kind, to].join('/');
    const metres = Math.hypot(...ALL_PORTS[to].pos.map((x, i) => x - pos[i]));
    const reward = base + 120 * Math.floor(metres / 5000) + 6 * p.rep[faction];
    if (market.credits >= reward)
      board.push({id, kind, from, to, faction, reward, name, description, ...freight});
  }
  if(orbital){
    const {product:good,partner:dest}=NETWORK_PORTS[from];
    const qty=Math.min(4,market.stock[good],cargoFree(p),18-p.markets[dest].stock[good]);
    if(qty>0)post('courier',dest,'Orbital express',
      'Carry '+qty+' sealed lots of '+COMMODITIES[good].name+' to '+NETWORK_PORTS[dest].name+'.',
      1050+200*qty,{good,qty});
    post('survey',dest,'Calibrate the relay','Cross the off-axis survey beacon before docking.',1700);
    post('salvage',dest,'Flight recorder','Recover a lost freighter log beside the lane.',2150);
    post('patrol',dest,'Escort sweep','Defeat a hostile on this flight, then dock at the far gate.',2600);
    return board;
  }
  const good = Object.keys(network).find(g => network[g][0] === from), dest = network[good][1];
  const shortage = 18 - p.markets[dest].stock[good];
  const qty = Math.min(4, market.stock[good], cargoFree(p), shortage);
  if (qty > 0) post('courier', dest, 'Priority freight',
    'Deliver ' + qty + ' sealed units of ' + tradeGoods(p)[good].name + '.',
    960 + 200 * qty, {good, qty});

  const routes = local.filter(id => id !== from && id !== dest);
  // Three-port worlds have two possible routes. Share one with the
  // freight board rather than sending every alternative to the same port.
  if(local.length===3)routes.push(dest);
  const index = hash(p.seed + p.day, local.indexOf(from)) % routes.length;
  const route = offset => routes[(index + offset) % routes.length];
  post('survey', route(0), 'Chart the approach', 'Fly through the survey beacon before docking.', 1550);
  post('salvage', route(1), 'Black box', 'Recover the lost recorder before docking.', 1870);
  post('patrol', route(2), 'Break the blockade', 'Defeat one hostile aircraft before docking.', 2550);
  return board;
}

// Each flight advances one commercial day, regardless of flight duration.
// A delivered lot is removed before that lane may dispatch its successor.
function marketDay(p,convoyLoss=null) {
  p.day++;
  if(p.industry)industrialDay(p);
  for (const {to, good, qty} of p.transit) p.markets[to].stock[good] += qty;
  p.transit = [];
  function dispatch(good,from,to,id) {
    const source = p.markets[from].stock, sink = p.markets[to].stock;
    const made = Math.max(0, Math.min(4, 72 - source[good]));
    const used = Math.min(3, sink[good]);
    source[good] += made;
    sink[good] -= used;
    p.produced[good] += made;
    p.consumed[good] += used;

    const qty = Math.min(3, source[good], 18 - sink[good]);
    if (qty <= 0) return;
    source[good] -= qty;
    p.transit.push({id, from, to, good, qty});
  }
  for (const good of goods) {
    const [from,to]=LANES[good];
    dispatch(good,from,to,['freight:v1', p.seed, p.day, good].join('/'));
  }
  if(p.version===3)advanceNetwork(p,dispatch);
  if(p.jump&&p.merchant)merchantPassage(p,convoyLoss);
  if(p.jump)jumpDay(p,convoyLoss);
}

export function maxBuy(p, good) {
  if(p.berth&&!networkPort(p,p.station))return 0;
  const price = priceAt(p, p.station, good).buy;
  return Math.max(0, Math.min(p.markets[p.station].stock[good], cargoFree(p), Math.floor(p.credits / price)));
}

function trade(p, {type, good, qty}) {
  check(validId(tradeGoods(p), good) && count(qty) && qty > 0, 'Choose a commodity and a whole quantity.');
  const market = p.markets[p.station], {buy, sell} = priceAt(p, p.station, good);
  const held = p.cargo[good] ?? 0;
  if (type === 'buy') {
    check(qty <= cargoFree(p), 'Not enough cargo space.');
    check(qty <= market.stock[good], 'Insufficient port stock.');
    charge(p, buy * qty);
    market.stock[good] -= qty;
    p.cargo[good] = held + qty;
    return 'Bought ' + qty + ' ' + tradeGoods(p)[good].name + ' for ' + buy * qty + ' cr.';
  }
  check(qty <= held, 'You do not hold that much.');
  charge(p, -sell * qty);
  p.cargo[good] = held - qty;
  if (!p.cargo[good]) delete p.cargo[good];
  market.stock[good] += qty;
  p.stats.trades += qty;
  p.stats.earned += sell * qty;
  return 'Sold ' + qty + ' ' + tradeGoods(p)[good].name + ' for ' + sell * qty + ' cr.';
}

export function hullQuote(p, hullId) {
  if(p.version>=2)return FLEET[hullId].price-tradeIn(frame(p).price);
  const next = HULLS[hullId];
  let refund = tradeIn(HULLS[p.hull].price);
  for (const id of p.equipment) if (GEAR[id].tier > next.tier) refund += tradeIn(GEAR[id].price);
  return next.price - refund;
}
function buyHull(p, hullId) {
  check(validId(HULLS, hullId), 'Unknown ship.');
  const next = HULLS[hullId];
  check(hullId !== p.hull, 'You already fly one.');
  check(next.ports.includes(p.station), 'Available at ' + dealers(next) + '.');
  check(levelOf(p) >= next.level, 'Requires rank ' + next.level + '.');
  check(cargoUsed(p) <= next.cargo, 'Your cargo will not fit. Sell some first.');
  charge(p, hullQuote(p, hullId));
  p.equipment = p.equipment.filter(id => {
    if (GEAR[id].tier <= next.tier) return true;
    p.ammo[GEAR[id].weapon] = 0;
    return false;
  });
  p.hull = hullId;
  p.hp = next.hp;
  return 'The ' + next.name + ' is yours. Fly her well.';
}
const dealers = item => item.ports.map(id => PORTS[id].name).join(', ');
export const equipmentPrice = (p, id) => p.recovered.includes(id) ? 0 : stock(p)[id].price;
function install(p, id) {
  check(validId(GEAR, id), 'Unknown equipment.');
  const item = GEAR[id];
  check(!p.equipment.includes(id), 'Already installed.');
  check(item.tier <= HULLS[p.hull].tier, 'Requires a tier ' + item.tier + ' ship.');
  const price = equipmentPrice(p, id);
  check(!price || item.ports.includes(p.station), 'Available at ' + dealers(item) + '.');
  charge(p, price);
  if (!price) p.recovered.splice(p.recovered.indexOf(id), 1);
  p.equipment.push(id);
  p.ammo[item.weapon] = item.capacity;
  return item.name + ' installed and supplied.';
}

const fullRepair = p => (frame(p).hp - Math.max(25, p.hp)) * 4;
export const repairCost = p => p.hp < 25 && fullRepair(p) > p.credits ? 0 : fullRepair(p);
export const resupplyCost = p => p.equipment.reduce((total, id) => {
  const {weapon, unit, capacity} = stock(p)[id];
  return total + unit * (capacity - p.ammo[weapon]);
}, 0);

function accept(p, id) {
  check(!p.mission, 'Finish or abandon the current contract first.');
  const m = offers(p).find(job => job.id === id);
  check(m, 'Offer expired. Check the current board.');
  p.mission = m;
  const origin = p.markets[m.from];
  origin.credits -= m.reward;
  if (m.kind === 'courier') origin.stock[m.good] -= m.qty;
  return m.name + ' booked for ' + ALL_PORTS[m.to].name + '.';
}
function abandon(p) {
  const m = p.mission;
  check(m, 'No active contract.');
  const origin = p.markets[m.from];
  origin.credits += m.reward;
  if (m.kind === 'courier') origin.stock[m.good] += m.qty;
  const change = adjustRep(p, m.faction, -4);
  p.mission = null;
  return 'Contract returned. Standing ' + change + '.';
}

// Flights own the crossing, kill and pickup sensors. Their bounded, ordered
// event list is priced again at docking. A static subject lives for the
// whole career. A combat subject lives only within its launch revision.
const counters = {bounty: 'bounties', salvage: 'salvage', survey: 'surveys', cache: 'caches'};
function readEvent(p, event) {
  if (!event || Object.keys(event).length !== 2 ||
      !Object.hasOwn(event, 'kind') || !Object.hasOwn(event, 'id')) return null;
  const {kind, id} = event;
  if (!validId(EVENT_PAY, kind) || typeof id !== 'string' || id.length > 160) return null;
  const prefix = 'v1/' + p.rev + '/' + kind + '/';
  if (!id.startsWith(prefix)) return null;
  const subject = id.slice(prefix.length);
  const sites=p.version===3?SITES:p.version===2?ALL_SITES:DISCOVERIES;
  const site = validId(sites,subject)?sites[subject]:
    p.version===3 && (orbitalSites(p.world).find(s=>s.id===subject) ||
      p.network&&networkChart(p.world).sites.find(s=>s.id===subject));
  if (site) {
    if(p.version===3&&site.world!==p.world)return null;
    return site.kind === kind && !p.discoveries.includes(subject) ? site : null;
  }
  const wreck = kind === 'salvage' && subject.startsWith('wreck:');
  if (!wreck && kind !== 'bounty') return null;
  const actor = wreck ? subject.slice(6) : subject;
  if (!/^[a-zA-Z0-9][a-zA-Z0-9:_/.+,@-]*$/.test(actor) || actor.startsWith('wreck:') ||
      actor.startsWith('v1/') || validId(sites, actor)) return null;
  return {kind};
}

function value(p, source) {
  if (source.kind !== 'cache') return EVENT_PAY[source.kind];
  const {gear} = source;
  return p.equipment.includes(gear) || p.recovered.includes(gear) ? tradeIn(stock(p)[gear].price) : 0;
}

export function award(p, event) {
  const source = readEvent(p, event);
  return source && value(p, source);
}

function tally(p, events, to) {
  check(Array.isArray(events) && events.length <= MAX_EVENTS && !p.mission, 'Invalid flight manifest.');
  const seen = new Set(), totals = {bounties: 0, salvage: 0, surveys: 0, caches: 0};
  const manifest = {version:p.version,equipment: p.equipment, recovered: p.recovered.slice(), discoveries: p.discoveries.slice()};
  let gross = 0, points = 0;
  for (const event of events) {
    const source = readEvent(p, event);
    check(source && !seen.has(event.id), 'Duplicate, stale or invalid flight event.');
    seen.add(event.id);
    const amount = value(manifest, source);
    gross += amount;
    points += source.kind === 'survey' || source.kind === 'cache' ? 4 : 1;
    totals[counters[source.kind]]++;
    if (source.id) manifest.discoveries.push(source.id);
    if (source.kind === 'cache' && !amount) manifest.recovered.push(source.gear);
  }
  const paid = Math.min(gross, p.markets[to].credits);
  return {gross, paid, points, totals, manifest};
}

export function pendingCredits(p, events, to) {
  return tally(p, events, to).paid;
}

function settleEvents(p, leg) {
  const {gross, paid, points, totals, manifest} = tally(p, leg.events, leg.to);
  check(totals.bounties <= leg.kills, 'Bounty count exceeds confirmed kills.');
  p.discoveries = manifest.discoveries;
  p.recovered = manifest.recovered;
  for (const [key, n] of Object.entries(totals)) p.stats[key] += n;
  p.markets[leg.to].credits -= paid;
  p.credits += paid;
  p.stats.earned += paid;
  p.stats.freelance += paid;
  const {faction} = ALL_PORTS[leg.to];
  const delta = adjustRep(p, faction, points);
  let text = ' +' + paid + ' cr · ' + FACTIONS[faction].name + ' +' + delta + '.';
  if (paid < gross) text += ' Treasury exhausted.';
  if (totals.caches) text += ' Caches processed · ' + totals.caches + '.';
  return text;
}

// Ordered orbital signals define a minimum possible route. Subtract
// both hit radii on each segment and allow a millimetre of roundoff.
// This excludes impossible short claims. The actual swept gate and
// pickup sensors live in the simulation. Historical v3 routes bypass it.
function checkOrbitalDistance(p,leg,outbound){
  if(p.version!==3)return;
  const relay=stationFor(p.world);
  const sites=p.network?[...orbitalSites(p.world),...networkChart(p.world).sites]:orbitalSites(p.world);
  const stops=[];
  for(const {kind,id} of leg.events??[]){
    const site=sites.find(s=>id==='v1/'+p.rev+'/'+kind+'/'+s.id);
    if(site)stops.push(site);
  }
  if(!p.berth&&!outbound&&!stops.length)return;
  let last=(p.berth&&!networkPort(p,p.station)?relay:ALL_PORTS[p.station]).pos, radius=0, minimum=0;
  const end=outbound?NETWORK_PORTS[leg.to]??relay:{pos:STATIONS[leg.to].pos,radius:180};
  if(networkPort(p,p.station)&&p.mission){
    const delta=end.pos.map((x,i)=>x-last[i]),length=Math.hypot(...delta);
    const beacon=assignment(p.mission,last,end.pos,delta.map(v=>v/length),length);
    if(beacon)stops.push(beacon);
  }
  stops.push(end);
  for(const next of stops){
    const d=Math.hypot(...next.pos.map((x,i)=>x-last[i]));
    minimum+=Math.max(0,d-radius-next.radius);
    last=next.pos;
    radius=next.radius;
  }
  check(leg.ticks*800 >= (minimum-.001)*120,'Insufficient flight time for this route.');
}

function dock(p, leg) {
  const m = p.mission;
  const arrival=networkPort(p,leg.to), departure=networkPort(p,p.station);
  check(p.version===3?(arrival||validId(STATIONS,leg.to))&&ALL_PORTS[leg.to].world===p.world:
    validId(PORTS,leg.to),'Invalid destination.');
  // The surface hub sponsors a separate physical berth. Crossing a
  // layer never calls this function.
  const outbound=Object.hasOwn(leg,'outpost'), fromOrbit=!!p.berth;
  let relay;
  check(!arrival||outbound,'Missing orbital berth.');
  if(outbound||fromOrbit){
    check(p.version===3&&(!m||departure&&arrival),'Complete the contract at its assigned gate.');
    relay=arrival?NETWORK_PORTS[leg.to]:stationFor(p.world);
    check(!outbound||(arrival||leg.to===WORLDS[p.world].hub)&&leg.outpost===relay.id,'Wrong orbital outpost.');
  }
  if (leg.to === p.station && outbound===fromOrbit) {
    // Both same-berth returns require 600 m clearance and 153 ticks.
    // The departure sensor is authoritative in flight.
    check(!m && leg.returned === true && leg.ticks >= 153, 'No departure recorded.');
  } else check(!Object.hasOwn(leg, 'returned'), 'Unexpected return marker.');
  check(leg.lost === false && count(leg.ticks) && leg.ticks > 0 && count(leg.kills), 'No valid arrival.');
  check(count(leg.hp) && leg.hp >= 1 && leg.hp <= p.hp && validAmmo(p, leg.ammo), 'Invalid loadout.');
  check(leg.proof === (m?.id ?? null), 'Contract receipt mismatch.');
  let text = 'Docked at ' + (outbound?relay:STATIONS[leg.to]).name + '.';
  if (Object.hasOwn(leg, 'events')) {
    check(Array.isArray(leg.events), 'Expected flight events.');
    if (leg.events.length) text += settleEvents(p, leg);
  }
  checkOrbitalDistance(p,leg,outbound);
  if(Object.hasOwn(leg,'mining')){
    const start=fromOrbit&&!departure?stationFor(p.world).pos:ALL_PORTS[p.station].pos;
    const end=outbound?relay:{pos:STATIONS[leg.to].pos,radius:180};
    text+=settleMining(p,leg,start,end,cargoFree(p),check);
  }
  if (m) {
    check(m.from === p.station && leg.to === m.to, 'Wrong contract route.');
    check(m.kind !== 'patrol' || leg.kills > 0, 'Patrol requires an intercept.');
    if (m.kind === 'courier') p.markets[m.to].stock[m.good] += m.qty;
    p.credits += m.reward;
    p.stats.earned += m.reward;
    p.stats.missions++;
    const change = adjustRep(p, m.faction, 8);
    p.mission = null;
    text = m.name + ' complete · +' + m.reward + ' cr · ' + FACTIONS[m.faction].name + ' +' + change + '.';
  }
  p.station = leg.to;
  if(outbound)p.berth={domain:'orbit',id:relay.id};
  else if(fromOrbit)delete p.berth;
  if((!outbound||arrival)&&!p.visited.includes(leg.to))p.visited.push(leg.to);
  p.stats.flights++;
  p.stats.kills += leg.kills;
  p.hp = leg.hp;
  p.ammo = leg.ammo.slice();
  marketDay(p);
  return text;
}

// A signed cost transfers credits between the captain and the current port.
// Sealed contracts use their own disjoint escrow account instead.
function charge(p, cost) {
  const market = p.markets[p.station];
  check(cost <= p.credits, 'Not enough credits.');
  check(-cost <= market.credits, 'Port treasury too low.');
  p.credits -= cost;
  market.credits += cost;
}

function apply(p, action, actor) {
  if(action.type==='releaseEnterprise')return enterpriseOrder(p,action,check,actor);
  if(validId(merchantFields,action.type))return merchantOrder(p,action,check);
  if(validId(jumpFields,action.type))return jumpOrder(p,action,check,marketDay);
  check(!p.jump?.deployment&&!p.jump?.contract,'Return to Sawtooth and close any interstellar booking first.');
  if(validId(capitalFields,action.type)){
    const text=capitalOrder(p,action,charge,check);
    if(action.type==='capitalFlight')marketDay(p);
    return text;
  }
  check(!p.capital?.active,'Board your regular ship at the capital yard first.');
  if(networkPort(p,p.station)){
    check(p.berth?.domain==='orbit'&&p.berth.id===p.station&&NETWORK_PORTS[p.station].world===p.world,
      'Invalid network checkpoint.');
    check(action.type!=='transfer','Carrier bookings require a surface port.');
  }else if(p.berth){
    check(p.version===3&&p.berth.domain==='orbit'&&p.berth.id===stationFor(p.world).id&&
      p.station===WORLDS[p.world].hub&&!p.mission,'Invalid orbital checkpoint.');
    check(['flight','repair','resupply','charter'].includes(action.type),'Surface service only. Descend to a local port.');
  }
  if(validId(enterpriseFields,action.type))return enterpriseOrder(p,action,check,actor);
  if(validId(industryFields,action.type))return industryOrder(p,action,charge,check,adjustRep);
  if(p.version>=2 && fleetOrders.includes(action.type))
    return fleetOrder(p,action,levelOf(p),charge,check);
  switch (action.type) {
    case 'charter': return charter(p,Object.keys(COMMODITIES),check);
    case 'transfer': return transfer(p,action.id,charge,check);
    case 'buy':
    case 'sell': return trade(p, action);
    case 'equip': return install(p, action.id);
    case 'hull': return buyHull(p, action.id);
    case 'accept': return accept(p, action.id);
    case 'abandon': return abandon(p);
    case 'flight': return dock(p, action);
    case 'repair': {
      check(p.hp < frame(p).hp, 'Hull intact.');
      const price = repairCost(p);
      charge(p, price);
      p.hp = price ? frame(p).hp : 25;
      return price ? 'Hull restored.' : 'Emergency patch to 25 HP.';
    }
    case 'resupply': {
      const price = resupplyCost(p);
      check(price > 0, 'Magazines full.');
      charge(p, price);
      for (const id of p.equipment) {
        const k=stock(p)[id];
        if(k.weapon)p.ammo[k.weapon]=k.capacity;
      }
      return 'Magazines replenished.';
    }
  }
}

function validAmmo(p, ammo) {
  if(p.version>=2)return Array.isArray(ammo)&&ammo.length===14; // checked in full before admission
  if (!Array.isArray(ammo) || ammo.length !== 8) return false;
  const capacity = Array(8).fill(0);
  for (const id of p.equipment) capacity[GEAR[id].weapon] = GEAR[id].capacity;
  return capacity.every((limit, i) => count(ammo[i]) && ammo[i] <= limit);
}

const fields = {
  charter: [],
  buy: ['good', 'qty'], sell: ['good', 'qty'], hull: ['id'], equip: ['id'], accept: ['id'],
  abandon: [], repair: [], resupply: [], flight: ['to', 'ticks', 'hp', 'ammo', 'kills', 'proof', 'lost'],
};
class Refusal extends Error {}
function check(ok, message) { if (!ok) throw new Refusal(message); }

// Inputs are generated from newPlayer and prior admitted commands, never
// from an imported snapshot. Failed commands expose no draft mutations.
// The journal supplies its captain ID. Stateless desk previews keep that ID
// once registered and otherwise use a deterministic, non-published owner.
export function transact(player, action, actor=player.enterprise?.owner??'preview-'+player.seed) {
  try {
    const fleet=player.version>=2;
    const order=fleet&&fleetOrders.includes(action?.type) ||
      player.version===3&&action?.type==='transfer';
    const capital=player.version===3&&validId(capitalFields,action?.type);
    const industrial=player.version===3&&validId(industryFields,action?.type);
    const jump=player.version===3&&validId(jumpFields,action?.type);
    const campaign=player.version===3&&validId(campaignFields,action?.type);
    const merchant=player.version===3&&validId(merchantFields,action?.type);
    const enterprise=player.version===3&&validId(enterpriseFields,action?.type);
    check(action && (enterprise||order||capital||industrial||jump||campaign||merchant||validId(fields, action.type)), 'Unknown command.');
    const keys = enterprise?enterpriseFields[action.type]:merchant?merchantFields[action.type]:campaign?campaignFields[action.type]:order?['id']:capital?capitalFields[action.type]:
      industrial?industryFields[action.type]:jump?jumpFields[action.type]:fields[action.type].slice();
    if (action.type === 'flight') {
      if(player.industry&&Object.hasOwn(action,'mining'))keys.push('mining');
      if(player.version===3&&Object.hasOwn(action,'outpost'))keys.push('outpost');
      if(player.merchant?.job?.kind==='escort'&&Object.hasOwn(action,'guard')){
        const proof=action.guard;
        check(proof&&typeof proof==='object'&&!Array.isArray(proof)&&Object.keys(proof).length===3&&
          ['shipment','entry','exit'].every(k=>Object.hasOwn(proof,k)),'Invalid convoy evidence.');
        keys.push('guard');
      }
      for (const key of ['returned', 'events']) if (Object.hasOwn(action, key)) keys.push(key);
    }
    check(Object.keys(action).length === keys.length + 1 && Object.hasOwn(action, 'type') &&
      keys.every(key => Object.hasOwn(action, key)), 'Unexpected command fields.');
    if(player.merchant)merchantGuard(player,action,check);
    const draft = structuredClone(player);
    if(draft.enterprise){
      draft.enterprise.history.length=Math.min(24,draft.enterprise.history.length);
      draft.enterprise.changes.length=Math.min(24,draft.enterprise.changes.length);
    }
    let text = campaign?campaignOrder(draft,action,check):apply(draft,action,actor);
    // Only the existing settlement clock can admit a new merchant day.
    if(player.merchant&&draft.day===player.day+1){
      const summary=merchantAdvance(player,draft,action,check);
      if(summary)text+=' '+summary;
    }
    if(draft.merchant&&action.type==='jumpCharter')draft.merchant.jumpRev=player.rev+1;
    if(!campaign&&draft.sovereignty)observeCampaign(player,draft,action);
    if(draft.enterprise)enterpriseAdvance(player,draft,check,action);
    draft.rev++;
    if(draft.enterprise)checkEnterprise(draft,check,actor);
    if(fleet){
      checkFleet(draft,check);
      if(draft.capital)checkCapital(draft,check);
      if(draft.industry)checkIndustry(draft,check);
      if(draft.jump)checkJump(draft,check);
      if(draft.merchant)checkMerchant(draft,check);
      check(cargoFree(draft)>=0,'Not enough hold space for cargo and sealed freight.');
      draft.peakWorth=Math.max(player.peakWorth,netWorth(draft));
      check(count(draft.peakWorth),'Invalid career high-water mark.');
    }
    const traded=draft.version===3?Object.keys(COMMODITIES):goods;
    const markets=draft.version===3?Object.keys(draft.network?ALL_PORTS:STATIONS):ports;
    check(draft.rev <= 0x7fffffff && count(draft.rev) && count(draft.credits) &&
      count(netWorth(draft)) && Object.values(draft.stats).every(count) &&
      traded.every(g => count(draft.produced[g]) && count(draft.consumed[g])) &&
      markets.every(id => count(draft.markets[id].credits) &&
        traded.every(g => count(draft.markets[id].stock[g]))), 'Ledger bounds exceeded.');
    return {ok: true, text, player: draft};
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    return {ok: false, text: error.message, player};
  }
}
