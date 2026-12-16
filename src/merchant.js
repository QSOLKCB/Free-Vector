// SPDX-License-Identifier: Apache-2.0
// Merchant charter v1. Only the enclosing journal publishes these drafts.
// Orbital imports are separate from the unpriced product timetable. Frontier
// freight stays in jump.transit. Viewing a manifest never allocates custody.
import {NETWORK_PORTS} from './orbital-economy.js';
import {COMMODITIES,priceAt,lanesFor} from './network.js';
import {fitStats} from './fleet.js';
import {MATERIALS,industryDesk} from './industry.js';
import {verifyGuard} from './merchant-traffic.js';
import {merchantCarrier,MAX_RECEIPTS,packet,record} from './merchant-packet.js';
import {convoyCover} from './admiral.js';
import {launchTransport,settleTransport} from './enterprise-transport.js';
export {merchantCarrier};

export const merchantFields=Object.freeze({
  merchantCharter:[],merchantDispatch:[],merchantBook:['id'],merchantCancel:[]
});
const ports=Object.keys(NETWORK_PORTS);
// One supplier per depot. Prefer an established surface production lane in
// the same world. Cross-world freight uses the scheduled Reach carrier pool.
const worlds=[...new Set(ports.map(id=>NETWORK_PORTS[id].world))];
const depots=ports.map(to=>{
  const {world,partner}=NETWORK_PORTS[to];
  const good=NETWORK_PORTS[partner].importGood;
  const source=[world,...worlds].find(id=>lanesFor(id)[good]);
  return {from:lanesFor(source)[good][0],to,good};
});
const sum=obj=>Object.values(obj??{}).reduce((a,b)=>a+b,0);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const local=p=>!p.jump?.deployment&&Object.hasOwn(NETWORK_PORTS,p.station)&&p.berth?.id===p.station;
const once=(q,key,n)=>{
  q[key]=(q[key]??0)+n;
  if(!q[key])delete q[key];
};
const tally=(p,key,n)=>p.merchant[key]+=n;

function route(p,from){
  const to=NETWORK_PORTS[from].partner,good=NETWORK_PORTS[to].importGood;
  const src=p.markets[from],dst=p.markets[to];
  const stock=src.stock[good],destinationStock=dst.stock[good];
  const unit=COMMODITIES[good].price;
  const already=p.merchant?.transit.find(s=>s.from===from);
  const inbound=(already?.good===good?already.qty:0)+(p.merchant?.job?.from===from&&
    p.merchant.job.good===good?p.merchant.job.qty:0);
  const shortage=Math.max(0,8-destinationStock-inbound);
  const qty=already?0:Math.min(2,stock,shortage,Math.floor(dst.credits/unit));
  return {from,to,good,stock,destinationStock,shortage,unit,qty,cost:0,
    buy:priceAt(p,from,good).buy,sell:priceAt(p,to,good).sell};
}

function obstacle(p,r){
  if(!p.merchant)return 'Activate the Merchant Network first.';
  if(!r)return 'Dock at either orbital commercial station in Reach.';
  if(p.merchant.job)return 'Close your booked assignment first.';
  if(p.merchant.transit.some(s=>s.from===r.from))return 'A convoy already holds this departure.';
  if(!r.shortage)return 'Demand covered by stock and incoming lots.';
  if(!r.stock)return 'Supplier empty. Sell imports here to reopen this route.';
  return r.qty?'':'Buyer cannot fund the cargo.';
}

// Explicit dispatch is a non-paying port order. Otherwise schedule at most
// one departure per direction on the next commercial day, after consumption.
function dispatch(p,r){
  const {from,to,good,qty,unit}=r;
  if(!qty)return;
  const value=unit*qty;
  p.markets[from].stock[good]-=qty;
  p.markets[to].credits-=value;
  p.merchant.transit.push(packet(p,{from,to,good,qty,value}));
  tally(p,'loaded',qty);
  tally(p,'reserved',value);
}

function replenish(p){
  for(const {from,to,good} of depots){
    const source=p.markets[from],depot=p.markets[to],unit=COMMODITIES[good].price;
    if(depot.stock[good]>3)continue;
    // Leave at least 12 for the surface economy and fund before loading.
    const qty=Math.min(2,source.stock[good]-12,Math.floor(depot.credits/unit));
    if(qty<1)continue;
    const rev=p.rev+1,value=qty*unit;
    const id=['feeder:v1',p.seed,rev,from,to,good].join('/');
    source.stock[good]-=qty;
    depot.credits-=value;
    p.merchant.feeds.push({id,carrier:'lift:v1/'+id,from,to,good,qty,value,
      rev,due:p.day+1,custody:'transit',threat:false});
    tally(p,'loaded',qty);
    tally(p,'reserved',value);
  }
}

function offers(p,r){
  const m=p.merchant;
  if(!m||!r||m.job||p.mission||p.jump?.contract||p.capital?.active)return [];
  const {from,to,good,unit,stock,shortage}=r;
  const out=[],buyer=p.markets[to],issuer=NETWORK_PORTS[to].faction;
  const free=fitStats(p).cargo-sum(p.cargo)-sum(p.industry?.hold);
  const post=(kind,name,objective,item,qty,value,reward,shipment=null)=>{
    if(buyer.credits<value+reward)return;
    const id=['order:merchant:v1',p.seed,p.rev,from,to,kind,item].join('/');
    out.push({id,kind,name,objective,from,to,issuer,good:item,qty,value,reward,
      shipment,expires:p.day+1});
  };
  // Larger holds clear the full shortage. Buyer money is reserved at booking.
  const qty=Math.min(stock,shortage,free);
  if(qty>0)post('freight',shortage>=5?'Emergency supply':'Priority freight',
    'Dock at the buyer with the sealed lots.',good,qty,qty*unit,180+qty*(shortage>=5?165:110));
  const convoy=m.transit.find(s=>s.from===from);
  if(convoy){
    // Only a public buyer can issue a paid watch. Protect your own freight
    // without drawing an unrelated station's treasury as a recurring fee.
    const privateWatch=convoy.industrial&&convoy.kind!=='sale';
    post('escort',privateWatch?'Protect your cargo':convoy.threat?'Emergency escort':'Convoy escort',
      'Boost straight through both lane rings in formation, then dock.',convoy.good,0,0,
      privateWatch?0:convoy.threat?1150:480,convoy.id);
  }
  const cache=m.salvage.find(s=>s.from===from&&!s.industrial);
  if(cache&&free>=cache.qty&&shortage>=cache.qty)
    post('recovery','Recover stranded freight','Collect the sealed salvage at this depot and fly it to the buyer.',
      cache.good,cache.qty,cache.value,390+cache.qty*90,cache.id);
  if(p.industry){
    const desk=industryDesk(p,to);
    for(const [item,n] of Object.entries(p.industry.hold)){
      const units=Math.min(n,desk.demand[item],6);
      if(units>0)post('refinery','Refinery supply · '+MATERIALS[item].name,
        'Keep the promised material aboard until docking at the works.',
        item,units,0,units*desk.prices[item]+260);
    }
  }
  return out;
}

export function merchantDesk(p){
  const m=p.merchant,r=local(p)?route(p,p.station):null;
  return {active:!!m,blocked:m?'Charter already issued.':
    p.version!==3||!p.network?'Join the Orbital Network first.':'',
    dispatchBlocked:obstacle(p,r),routes:p.network?ports.map(from=>route(p,from)):[],
    feeds:m?.feeds??[],offers:offers(p,r),job:m?.job??null,transit:m?.transit??[],salvage:m?.salvage??[],
    recent:m?.recent??[],jumps:(p.jump?.transit??[]).map(s=>({...s,
      carrier:merchantCarrier(p,s),rev:m?.jumpRev??null,due:p.day+1,custody:'transit'}))};
}

function closeJob(p,arrived,guarded=false){
  const m=p.merchant,job=m.job;
  const {kind,good,qty,from,to,value,reward}=job;
  const buyer=p.markets[to],seller=p.markets[from];
  const success=arrived&&(kind!=='escort'||guarded),works=kind==='refinery';
  const bin=works?(p.industry.stock[to]??{}):buyer.stock;
  const initial=bin[good]??0;
  const outcome={stockBefore:initial};
  if(success){
    if(works){
      once(p.industry.hold,good,-qty);
      p.industry.stock[to]=bin;
    }else tally(p,'delivered',qty);
    if(qty)once(bin,good,qty);
    seller.credits+=value;
    p.credits+=reward;
    p.stats.earned+=reward;
    p.stats.missions++;
    tally(p,'paid',value+reward);
    Object.assign(outcome,{fee:reward,paid:value,delivered:qty});
    if(kind==='recovery')outcome.recovered=qty; // subset of delivered
  }else{
    buyer.credits+=value+reward;
    tally(p,'refunded',value+reward);
    outcome.refund=value+reward;
    if(kind==='freight'){
      seller.stock[good]+=qty;
      tally(p,'returned',qty);
      outcome.returned=qty;
    }else if(kind==='recovery'){
      m.salvage.push(job.cache);
      outcome.salvage=qty;
    }else if(works)outcome.returned=qty; // unlocked, never left this hold
  }
  if(kind==='escort'&&!reward)outcome.privateWatch=true;
  record(p,job,{...outcome,parent:job.shipment,kind,stockAfter:bin[good]??0});
  m.job=null;
  if(outcome.privateWatch)return success?'Your convoy arrived safely.':'Private watch closed.';
  return success?'Assignment delivered · +'+reward+' cr.':'Assignment closed · escrow refunded.';
}

export function merchantOrder(p,a,check){
  const desk=merchantDesk(p);
  if(a.type==='merchantCharter'){
    check(!desk.blocked,desk.blocked);
    p.merchant={version:1,through:p.rev,epoch:p.day,transit:[],feeds:[],jumpRev:null,job:null,salvage:[],recent:[],
      loaded:0,returned:0,delivered:0,lost:0,lostByGood:{},reserved:0,paid:0,refunded:0};
    return 'Merchant Network v1 · commercial manifests open.';
  }
  check(p.merchant,'Activate the Merchant Network first.');
  if(a.type==='merchantDispatch'){
    check(!desk.dispatchBlocked,desk.dispatchBlocked);
    dispatch(p,route(p,p.station));
    return 'Convoy funded · departure on your next flight.';
  }
  if(a.type==='merchantCancel'){
    check(desk.job,'No merchant assignment to cancel.');
    return closeJob(p,false);
  }
  const offer=desk.offers.find(o=>o.id===a.id);
  check(offer,'Offer expired, already booked, unfunded or insufficient cargo space.');
  const {from,to,good,qty,value,reward,kind}=offer;
  const m=p.merchant;
  p.markets[to].credits-=value+reward;
  tally(p,'reserved',value+reward);
  if(kind==='freight'){
    p.markets[from].stock[good]-=qty;
    tally(p,'loaded',qty);
  }
  if(kind==='recovery')offer.cache=m.salvage.splice(m.salvage.findIndex(c=>c.id===offer.shipment),1)[0];
  m.job={...offer,carrier:p.vessel,rev:p.rev+1,custody:'sealed'};
  return offer.name+' · reserved '+(value+reward)+' cr · fly to '+NETWORK_PORTS[to].name+'.';
}

export function merchantGuard(p,a,check){
  const job=p.merchant.job;
  if(!job)return;
  check(['merchantCancel','repair','resupply','flight'].includes(a.type),
    'Deliver or cancel your Merchant Network booking first.');
  if(a.type==='flight')check(a.to===job.from||a.to===job.to,'Wrong station for this consignment.');
}

function settle(p,s,loss){
  const {from,to,good,qty,value}=s;
  const m=p.merchant,buyer=p.markets[to],stockBefore=buyer.stock[good];
  if(loss){
    // A depot holds at most one recovered fragment for a lane. It stays
    // out of stock and is never paid until a separate recovery succeeds.
    const held=qty>1&&!m.salvage.some(c=>c.from===from)&&
      !(m.job?.kind==='recovery'&&m.job.from===from)?1:0;
    if(held)m.salvage.push({...s,qty:held,value:value/qty,due:null,custody:'salvage'});
    tally(p,'lost',qty-held);
    once(m.lostByGood,good,qty-held);
    tally(p,'refunded',value);
    buyer.credits+=value;
    record(p,s,{lost:qty-held,salvage:held,refund:value,stockBefore,stockAfter:stockBefore});
  }else{
    buyer.stock[good]+=qty;
    p.markets[from].credits+=value;
    tally(p,'paid',value);
    tally(p,'delivered',qty);
    record(p,s,{delivered:qty,paid:value,stockBefore,stockAfter:stockBefore+qty});
  }
}

// Use one deterministic transition for observed and unloaded legs. The
// positional witness can avert an incident. Absence of a camera cannot.
export function merchantAdvance(before,p,a,check){
  const m=p.merchant;
  check(p.day===before.day+1&&m.epoch===before.merchant.epoch,'Stale merchant day.');
  const guarded=Object.hasOwn(a,'guard')&&verifyGuard(before,a);
  check(!Object.hasOwn(a,'guard')||guarded,'Unverified convoy formation.');
  const job=m.job;
  // Surface replenishment and local departures never share title. Close
  // incoming feeder lots before scheduling the next packet to the buyer.
  for(const s of m.feeds){
    check(s.due===p.day,'Feeder outside its arrival window.');
    settle(p,s,false);
  }
  m.feeds=[];
  let note='';
  for(const s of m.transit){
    check(s.due===p.day,'Shipment outside its arrival window.');
    const lost=s.threat&&!convoyCover(before,s)&&!(guarded&&job.shipment===s.id);
    if(s.industrial)settleTransport(p,s,lost,check);
    else settle(p,s,lost);
    if(a.type==='flight'&&before.station===s.from)
      note=lost?'Convoy disabled · buyer refunded.':'Convoy delivered '+s.qty+' '+(COMMODITIES[s.good]??MATERIALS[s.good]).name+'.';
  }
  m.transit=[];
  if(job)note=closeJob(p,a.to===job.to,guarded)+' '+note;
  if(before.jump)m.jumpRev=p.rev+1;
  // Use the slot just vacated by the previous packet. An industrial
  // delivery takes that direction's one slot before ordinary departures.
  if(p.enterprise)launchTransport(p,check);
  for(const from of ports)dispatch(p,route(p,from));
  replenish(p);
  return note.trim();
}

// Capture a read-only statement from the original funded ledger immediately
// before jumpDay disburses escrow. Production and consumption happen later.
// A pilot adopting an existing lot cannot infer the prior departure revision.
export function merchantPassage(p,loss){
  for(const s of p.jump.transit){
    const buyer=s.to==='reach'?p.markets.cinderEast:p.jump.markets[s.to];
    const stockBefore=buyer.stock[s.good],lost=s.id===loss;
    record(p,{...s,carrier:merchantCarrier(p,s),rev:p.merchant.jumpRev},{
      kind:'jump',stockBefore,stockAfter:stockBefore+(lost?0:s.qty),
      ...(lost?{lost:s.qty,refund:s.value}:{delivered:s.qty,paid:s.value})});
  }
}

export function checkMerchant(p,check){
  const m=p.merchant,j=m.job,t=m.transit,c=m.salvage,f=m.feeds;
  check(p.network&&m.version===1&&count(m.through)&&m.through<p.rev&&count(m.epoch)&&m.epoch<=p.day,
    'Invalid merchant epoch.');
  check([m.loaded,m.lost,m.returned,m.delivered,m.reserved,m.paid,m.refunded].every(count)&&
    sum(m.lostByGood)===m.lost&&Object.entries(m.lostByGood).every(([k,n])=>
      (Object.hasOwn(COMMODITIES,k)||p.enterprise&&Object.hasOwn(MATERIALS,k))&&count(n)&&n>0)&&m.recent.length<=MAX_RECEIPTS&&[t,c].every(list=>list.length<=ports.length&&
      new Set(list.map(s=>s.from)).size===list.length)&&
    new Set([...t,...c].map(s=>s.id)).size===t.length+c.length,'Duplicate or invalid manifest.');
  for(const s of [...t,...c]){
    const src=NETWORK_PORTS[s.from];
    const goods=s.industrial?p.enterprise&&Object.hasOwn(MATERIALS,s.good)&&count(s.value):
      src&&src.partner===s.to&&s.good===NETWORK_PORTS[s.to].importGood&&s.value===COMMODITIES[s.good].price*s.qty;
    check(src&&src.partner===s.to&&goods&&count(s.rev)&&s.rev<=p.rev&&
      s.id===['merchant:v1',p.seed,s.rev,s.from,s.to,s.good].join('/')&&
      (s.operator?s.industrial&&s.carrier===s.operator:s.carrier===merchantCarrier(p,s))&&count(s.qty)&&s.qty>0&&s.qty<=2&&
      (s.custody==='transit'?s.due===p.day+1&&t.includes(s):s.custody==='salvage'&&s.due===null&&c.includes(s)),
      'Invalid merchant custody.');
  }
  if(j)check(local(p)&&j.from===p.station&&j.to===NETWORK_PORTS[p.station].partner&&
    j.carrier===p.vessel&&j.expires===p.day+1&&!p.capital?.active&&!p.mission&&!p.jump?.contract&&
    (j.kind!=='escort'||t.some(s=>s.id===j.shipment))&&
    (j.kind!=='refinery'||p.industry?.hold[j.good]>=j.qty),'Merchant booking mismatch.');
  check(f.length<=depots.length&&new Set(f.map(s=>s.to)).size===f.length&&
    f.every(s=>depots.some(d=>d.to===s.to&&d.good===s.good&&d.from===s.from)&&
      count(s.rev)&&s.rev<=p.rev&&s.due===p.day+1&&s.custody==='transit'&&
      count(s.qty)&&s.qty>=1&&s.qty<=2&&s.value===s.qty*COMMODITIES[s.good].price&&
      s.id===['feeder:v1',p.seed,s.rev,s.from,s.to,s.good].join('/')&&s.carrier==='lift:v1/'+s.id),
      'Invalid feeder custody.');
  const held=[...t,...c,...f].reduce((n,s)=>n+s.qty,0)+(j&&j.kind!=='refinery'?j.qty:0);
  const escrow=[...t,...f].reduce((n,s)=>n+s.value,0)+(j?j.value+j.reward:0);
  check(m.loaded===held+m.delivered+m.returned+m.lost&&
    m.reserved===m.paid+m.refunded+escrow,'Unbalanced merchant account.');
}
