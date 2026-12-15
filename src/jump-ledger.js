// SPDX-License-Identifier: Apache-2.0
// Frontier charter v1. A chart preview is read-only. The v3 journal alone
// publishes a contract, exchange or successful physical docking transaction.
import {COMMODITIES,priceAt} from './network.js';
import {MATERIALS} from './industry.js';
import {activeCapital,capacity} from './capital-ledger.js';
import {fitStats} from './fleet.js';
import {SYSTEMS,gateFor} from './stellar.js';
import {verifyPassage} from './jump-verify.js';

export const jumpFields=Object.freeze({
  jumpCharter:[],jumpBuy:['good','qty'],jumpSell:['good','qty'],jumpExport:['good','qty'],
  jumpBook:['id'],jumpCancel:[],jumpFlight:['rev','receipt']
});
const home='reach',yard='cinderEast';
const hubs=['lyra','veil'];
const routes=[
  [home,'lyra','alloys'],['lyra',home,'fuel'],
  ['lyra','veil','fuel'],['veil','lyra','circuits']
];
const special={lyra:'fuel',veil:'circuits'};
const imports={lyra:['alloys','circuits'],veil:['fuel']};
const favoured={lyra:['steel','iron','truss','pump'],veil:['lens','array','cell','crystal']};
const goods=Object.keys(COMMODITIES), materials=Object.keys(MATERIALS);
const bins=f=>Object.fromEntries(goods.map(id=>[id,f(id)]));
const valid=(map,k)=>typeof k==='string'&&Object.hasOwn(map,k);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const sum=bin=>Object.values(bin).reduce((a,b)=>a+b,0);
const market=(p,j,id)=>id===home?p.markets[yard]:j.markets[id];
const heavy=p=>!!p.capital?.active;
const vessel=p=>p.capital?.active??p.vessel;
const numberIn=(bin,key)=>bin[key]??0;
function move(bin,key,n){
  const next=numberIn(bin,key)+n;
  if(next)bin[key]=next;
  else delete bin[key];
}

// These are distinct, finite endowments. No legacy inventory or balance is
// touched during cutover. The local Cinder account is never copied into a save.
function opening(p){
  const markets={};
  for(const id of hubs){
    const stock=bins(g=>g===special[id]?42:imports[id].includes(g)?3:8);
    markets[id]={credits:380000,stock,materials:{}};
  }
  return {version:1,through:p.rev,system:home,markets,discoveries:[],transit:[],contract:null,
    deployment:null,lost:{},arrivals:0,escorts:0,delivered:0,fees:0};
}

function charterBlock(p){
  if(p.jump)return 'Jump charter already signed.';
  if(p.version!==3||p.network?.version!==1)return 'Join the Orbital Network first.';
  if(p.station!==yard||p.world!=='cinder'||p.berth?.id!==yard)return 'Fly to Sawtooth Yards in Cinder Reach.';
  if(p.mission)return 'Complete or return the local contract first.';
  return '';
}

function locationBlock(p){
  if(p.version!==3||p.network?.version!==1||p.jump?.version!==1)return 'Sign the jump charter at Sawtooth Yards.';
  if(p.station!==yard||p.world!=='cinder'||p.berth?.domain!=='orbit'||p.berth.id!==yard)
    return 'Depart from Sawtooth Yards in Cinder Reach.';
  if(p.mission)return 'Complete or return the local contract first.';
  return '';
}

function departureBlock(p,to){
  const reason=locationBlock(p);
  if(reason)return reason;
  const gate=typeof to==='string'&&gateFor(p.jump.system,to);
  if(!gate)return 'Select a directly connected system.';
  if(!gate.heavy&&heavy(p))return 'This gate cannot admit capital ships.';
  if(p.jump.contract&&p.jump.contract.to!==to)return 'Deliver the booked shipment or cancel it first.';
  if(p.credits<gate.cost)return 'Gate toll requires '+gate.cost+' cr.';
  return '';
}

function prices(p,j,id,g){
  if(id===home)return p.markets[yard]?priceAt(p,yard,g):{buy:0,sell:0};
  const n=j.markets[id].stock[g];
  const basis=imports[id].includes(g)?240:special[id]===g?52:102;
  const buy=Math.max(1,Math.floor(COMMODITIES[g].price*basis*(100-Math.min(10,Math.floor(n/2)))/10000));
  return {buy,sell:Math.floor(buy*.875)};
}
function bid(j,id,g){
  if(id===home)return 0;
  const n=numberIn(j.markets[id].materials,g), premium=favoured[id].includes(g)?180:108;
  return Math.floor(MATERIALS[g].price*(premium-2*n)/100);
}
const spare=(p,j)=>heavy(p)?capacity(activeCapital(p))-(j.contract?.qty??0):
  fitStats(p).cargo-sum(p.cargo)-sum(p.industry?.hold??{})-(j.contract?.qty??0)-
  (p.mission?.kind==='courier'?p.mission.qty:0);

// Delivery jobs are locked to one revision and one direct gate. The buyer
// funds both the goods and the fee before any stock leaves its source.
function offers(p,j,to){
  if(j.contract||departureBlock(p,to))return [];
  const from=j.system,src=market(p,j,from),dst=market(p,j,to);
  const good=routes.find(([a,b])=>a===from&&b===to)?.[2];
  if(!good)return [];
  const own=vessel(p),out=[];
  function post(kind,name,good,qty,value,reward){
    const id=['manifest:v1',p.seed,p.rev,from,to,kind].join('/');
    if(dst.credits>=value+reward)out.push({id,kind,name,from,to,vessel:own,good,qty,value,reward});
  }
  post('courier','Priority dispatch',null,0,0,680);
  const qty=Math.min(heavy(p)?12:4,src.stock[good],spare(p,j));
  if(qty>0)post('freight','Sealed '+COMMODITIES[good].name,good,qty,qty*COMMODITIES[good].price,840+160*qty);
  return out;
}

export function jumpDesk(p,to){
  const j=p.jump??opening(p),system=j.system;
  const src=market(p,j,system),free=spare(p,j);
  const canTrade=!locationBlock(p)&&!heavy(p);
  const dest=valid(SYSTEMS,to)?to:system;
  const rows=goods.map(g=>{
    const {buy,sell}=prices(p,j,system,g),stock=src?.stock[g]??0,held=numberIn(p.cargo,g);
    return {good:g,name:COMMODITIES[g].name,buy,sell,there:prices(p,j,dest,g).sell,stock,held,
      maxBuy:canTrade?Math.min(free,stock,Math.floor(p.credits/buy)):0,
      maxSell:canTrade?Math.min(held,Math.floor(src.credits/sell)):0};
  });
  const exports=materials.map(g=>{
    const quote=bid(j,system,g),held=numberIn(p.industry?.hold??{},g);
    return {good:g,name:MATERIALS[g].name,bid:quote,there:bid(j,dest,g),held,
      maxSell:canTrade&&quote?Math.min(held,24-numberIn(src.materials,g),Math.floor(src.credits/quote)):0};
  });
  return {system,markets:{reach:p.markets[yard],...j.markets},credits:src?.credits??0,free,canTrade,
    goods:rows,exports,offers:offers(p,j,to),contract:j.contract,transit:j.transit,
    charterBlocked:charterBlock(p),blocked:departureBlock(p,to)};
}

function trade(p,a,check){
  const j=p.jump,m=market(p,j,j.system),{good,qty}=a;
  check(!heavy(p),'The retained ship and its inventory are at Sawtooth Yards.');
  check(count(qty)&&qty>0,'Choose a positive whole quantity.');
  const industrial=a.type==='jumpExport',buying=a.type==='jumpBuy';
  if(industrial)check(p.industry&&j.system!==home&&valid(MATERIALS,good),'Choose an industrial export at a frontier berth.');
  else check(valid(COMMODITIES,good),'Unknown freight.');
  const {name}=(industrial?MATERIALS:COMMODITIES)[good];
  const {hold,stock}=industrial?{hold:p.industry.hold,stock:m.materials}:{hold:p.cargo,stock:m.stock};
  const rate=industrial?bid(j,j.system,good):prices(p,j,j.system,good)[buying?'buy':'sell'];
  const price=qty*rate;
  if(buying){
    check(qty<=m.stock[good]&&qty<=spare(p,j),'Insufficient inventory or hold capacity.');
    check(p.credits>=price,'Not enough credits.');
    m.stock[good]-=qty;
    move(hold,good,qty);
    m.credits+=price;
    p.credits-=price;
    return 'Bought '+qty+' '+name+' · '+price+' cr.';
  }
  check(qty<=numberIn(hold,good),'Insufficient cargo.');
  check(m.credits>=price,'Buyer treasury too low.');
  if(industrial)check(qty+numberIn(stock,good)<=24,'Export receiving bin full.');
  move(hold,good,-qty);
  stock[good]=numberIn(stock,good)+qty;
  m.credits-=price;
  p.credits+=price;
  p.stats.earned+=price;
  p.stats.trades+=qty;
  return 'Sold '+qty+' '+name+' · +'+price+' cr.';
}

function book(p,j,id,check){
  const job=SYSTEMS[j.system].gates.flatMap(g=>offers(p,j,g.to)).find(o=>o.id===id);
  check(job,'Offer expired, unavailable or already booked.');
  market(p,j,job.to).credits-=job.reward+job.value;
  if(job.qty)market(p,j,job.from).stock[job.good]-=job.qty;
  j.contract=job;
  return job.name+' · bound for '+SYSTEMS[job.to].station.name+'.';
}
function cancel(p,j,check){
  const job=j.contract;
  check(job,'No interstellar contract.');
  market(p,j,job.to).credits+=job.reward+job.value;
  if(job.qty)market(p,j,job.from).stock[job.good]+=job.qty;
  j.contract=null;
  return 'Booking cancelled · goods and funds returned.';
}

// One day closes up to four prior shipments and opens at most four new ones.
// A physical convoy represents existing custody only. A lost consignment is
// written off once, with the buyer's escrow returned. No loot is minted.
export function jumpDay(p,loss=null){
  const j=p.jump;
  for(const s of j.transit){
    if(s.id===loss){
      move(j.lost,s.good,s.qty);
      market(p,j,s.to).credits+=s.value;
    }else{
      market(p,j,s.from).credits+=s.value;
      market(p,j,s.to).stock[s.good]+=s.qty;
      j.delivered++;
    }
  }
  j.transit=[];
  for(const id of hubs){
    const m=j.markets[id],g=special[id];
    const made=Math.min(4,Math.max(0,48-m.stock[g]));
    m.stock[g]+=made;
    p.produced[g]+=made;
    for(const good of imports[id]){
      const used=Math.min(3,m.stock[good]);
      m.stock[good]-=used;
      p.consumed[good]+=used;
    }
    for(const [good,n] of Object.entries(m.materials)){
      const used=Math.min(3,n);
      move(m.materials,good,-used);
      move(p.industry.consumed,good,used);
    }
  }
  dispatch(j,p);
}
function dispatch(j,p){
  for(const [from,to,good] of routes){
    const src=market(p,j,from),dst=market(p,j,to),unit=COMMODITIES[good].price;
    const qty=Math.min(2,src.stock[good],18-dst.stock[good],Math.floor(dst.credits/unit));
    if(qty<=0)continue;
    const id=['consignment:v1',p.seed,p.day,from,to,good].join('/'),value=qty*unit;
    dst.credits-=value;
    src.stock[good]-=qty;
    j.transit.push({id,from,to,good,qty,value});
  }
}

// A jump receipt crosses exactly one named gate and docks through the paired
// station. No field in it can directly set money, cargo or equipment.
function arrival(p,a,check,marketDay){
  const j=p.jump,r=a.receipt;
  check(r&&typeof r==='object'&&!Array.isArray(r)&&a.rev===p.rev&&r.rev===p.rev&&
    r.version===1&&r.vessel===vessel(p)&&r.from===j.system&&r.contract===(j.contract?.id??null),
    'Transit receipt does not match this departure.');
  const reason=departureBlock(p,r.to);
  check(!reason,reason);
  const convoy=j.transit.find(s=>s.from===r.from&&s.to===r.to);
  check(convoy||!r.escort&&!r.convoyLost,'No funded convoy on this route.');
  let verified=false;
  try{
    verified=new TextEncoder().encode(JSON.stringify(r)).length<=8192&&verifyPassage(p,r)===true;
  }catch{/* Reject malformed or inconsistent frame evidence without publishing a draft. */}
  check(verified,'Invalid gate or mooring receipt.');
  const ship=activeCapital(p)??p;
  check(count(r.hp)&&r.hp>0&&r.hp<=ship.hp,'Invalid returning hull.');
  check(typeof r.escort==='boolean'&&typeof r.convoyLost==='boolean'&&
    (!r.escort||!r.convoyLost)&&['frontier','peaceful'].includes(r.difficulty)&&
    (r.difficulty==='frontier'||!r.escort&&!r.convoyLost),'Invalid convoy outcome.');
  const gate=gateFor(r.from,r.to),src=market(p,j,r.from),dst=market(p,j,r.to);
  p.credits-=gate.cost;
  src.credits+=gate.cost;
  j.fees+=gate.cost;
  const job=j.contract;
  if(job){
    if(job.qty)dst.stock[job.good]+=job.qty;
    src.credits+=job.value;
    p.credits+=job.reward;
    p.stats.earned+=job.reward;
    p.stats.missions++;
    j.contract=null;
  }
  const sites=SYSTEMS[r.to].sites;
  check(Array.isArray(r.discoveries)&&r.discoveries.length<=sites.length&&
    new Set(r.discoveries).size===r.discoveries.length,'Duplicate or invalid survey.');
  let due=0,fresh=0;
  for(const id of r.discoveries){
    const site=sites.find(s=>s.id===id);
    check(site,'Site not found on this route.');
    if(j.discoveries.includes(id))continue;
    j.discoveries.push(id);
    fresh++;
    due+=site.reward;
    if(site.kind==='wreck')p.stats.salvage++;
    else p.stats.surveys++;
  }
  if(r.escort){due+=460;j.escorts++;}
  const paid=Math.min(dst.credits,due);
  dst.credits-=paid;
  p.credits+=paid;
  p.stats.earned+=paid;
  p.stats.freelance+=paid;
  p.stats.flights++;
  ship.hp=r.hp;
  const dock=SYSTEMS[r.to].station;
  if(heavy(p))ship.station=dock.id;
  j.deployment=r.to===home?null:{vessel:vessel(p),home:yard,mooring:dock.id,regular:p.vessel};
  j.system=r.to;
  j.arrivals++;
  const lost=r.convoyLost?convoy.id:null;
  marketDay(p,lost);
  return dock.name+' · moored · toll '+gate.cost+' cr · '+fresh+' new finds'+
    (job?' · '+job.name+' delivered':'')+(r.escort?' · convoy safe':r.convoyLost?' · convoy lost':'')+
    ' · +'+(paid+(job?.reward??0))+' cr.'+(paid<due?' Treasury exhausted.':'');
}

export function jumpOrder(p,a,check,marketDay){
  if(a.type==='jumpCharter'){
    const reason=charterBlock(p);
    check(!reason,reason);
    p.jump=opening(p);
    dispatch(p.jump,p);
    return 'Jump charter signed · Reach, Lyra and Veil connected.';
  }
  const reason=locationBlock(p);
  check(!reason,reason);
  if(a.type==='jumpFlight')return arrival(p,a,check,marketDay);
  if(a.type==='jumpBook')return book(p,p.jump,a.id,check);
  if(a.type==='jumpCancel')return cancel(p,p.jump,check);
  return trade(p,a,check);
}

// The original v3 berth remains the return anchor. While away, deployment is
// authoritative, including the physical berth of the selected heavy. The
// regular vessel, locker and hangars never move on a capital order.
export function checkJump(p,check){
  const j=p.jump;
  check(p.version===3&&p.network?.version===1&&j.version===1&&valid(SYSTEMS,j.system)&&
    count(j.through)&&j.through>p.network.through&&j.through<p.rev&&
    [j.fees,j.arrivals,j.escorts,j.delivered].every(count),'Invalid interstellar epoch.');
  if(j.system!==home||j.contract)check(!locationBlock(p),'Missing home anchorage.');
  const d=j.deployment;
  if(j.system===home)check(d===null,'Duplicate mooring.');
  else check(d?.home===yard&&d.vessel===vessel(p)&&d.regular===p.vessel&&
    d.mooring===SYSTEMS[j.system].station.id&&(!heavy(p)||j.system==='lyra'&&activeCapital(p)?.station===d.mooring),
    'Deployed vessel location mismatch.');
  if(j.contract)check(j.contract.vessel===vessel(p)&&j.contract.from===j.system&&
    gateFor(j.system,j.contract.to)&&spare(p,j)>=0,'Invalid sealed manifest.');
  for(const id of hubs){
    const m=j.markets[id];
    check(count(m.credits)&&goods.every(g=>count(m.stock[g]))&&Object.entries(m.materials).every(
      ([g,n])=>p.industry&&valid(MATERIALS,g)&&count(n)&&n>0&&n<=24),'Invalid frontier account.');
  }
  check(j.transit.length<=routes.length&&new Set(j.transit.map(s=>s.id)).size===j.transit.length&&
    j.transit.every(s=>valid(COMMODITIES,s.good)&&count(s.qty)&&s.qty>0&&s.qty<=2&&
      s.value===COMMODITIES[s.good].price*s.qty&&s.id===['consignment:v1',p.seed,p.day,s.from,s.to,s.good].join('/')&&
      routes.some(([from,to,good])=>s.from===from&&s.to===to&&s.good===good)),'Invalid shipment.');
  check(Object.entries(j.lost).every(([g,n])=>valid(COMMODITIES,g)&&count(n)),'Invalid convoy losses.');
}
