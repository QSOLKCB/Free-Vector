// SPDX-License-Identifier: Apache-2.0
// Industrial charter 1. The historical market catalogue, lanes and opening
// balances stay fixed. Assayed ore is an independent, depletable supply.
import {hash} from './career-data.js';
import {WORLDS} from './worlds.js';
import {ALL_PORTS, NETWORK_PORTS} from './orbital-economy.js';
import {miningRig} from './fleet.js';
import {depositsFor} from './deposits.js';

const item=(name,price)=>Object.freeze({name,price});
export const MATERIALS=Object.freeze({
  iron:item('Iron ore',145), ice:item('Volatile ice',160),
  cobalt:item('Cobalt ore',245), crystal:item('Sunstone',420),
  steel:item('Vacuum steel',445), coolant:item('Cryocoolant',490),
  cathode:item('Cobalt cathode',730), lens:item('Solar lens',1170),
  truss:item('Dock truss',1250), pump:item('Cryopump',1430),
  cell:item('Drive cell',2150), array:item('Sun array',3400),
});
const recipe=(input,fee,days=1)=>Object.freeze({input:Object.freeze(input),qty:1,fee,days});
export const RECIPES=Object.freeze({
  steel:recipe({iron:2},64), coolant:recipe({ice:2},70),
  cathode:recipe({cobalt:2},96), lens:recipe({crystal:2},145),
  truss:recipe({steel:2},140,2), pump:recipe({steel:1,coolant:1},190,2),
  cell:recipe({coolant:1,cathode:1},230,2), array:recipe({lens:1,cathode:1},380,2),
});
export const SHIFT_FEE=40;
export const industryFields=Object.freeze({
  industry:[], process:['good'], collect:['id'], shift:[], deliver:['good','qty'],
  pledge:['id'], fulfil:['id'], cancelPledge:['id'],
});
const goods=Object.keys(MATERIALS), ports=Object.keys(ALL_PORTS);
const valid=(table,key)=>typeof key==='string'&&Object.hasOwn(table,key);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const amount=(bin,key)=>bin[key]??0;
export function add(bin,key,n){
  const next=amount(bin,key)+n;
  if(next)bin[key]=next;
  else delete bin[key];
}
const fresh=rev=>({
  version:1,through:rev,day:0,spent:{},mined:{},lost:{},hold:{},
  jobs:[],used:{},made:{},stock:{},transit:[],consumed:{},contract:null,
});
export function industrialWorth(p){
  return Object.entries(p.industry.hold).reduce((n,[id,q])=>n+MATERIALS[id].price*q,0);
}

// Merchant packets keep title to industrial lots until settlement. A sale
// reserves demand at the buyer. A purchase reserves space for a possible
// refund at the supplier. Stranded cargo has no pending market delivery.
function materialPackets(p){
  const packets=p.merchant.transit.filter(s=>s.industrial);
  if(p.enterprise.agreement)packets.push(p.enterprise.agreement);
  return packets;
}

// A pending order owns its inputs until pickup. Its recipe runs atomically
// when all output fits, so a full ship can leave a finished batch in the bin.
export function industryDesk(p,station=p.station){
  const i=p.industry, index=ports.indexOf(station), jobs=i.jobs.filter(j=>j.station===station);
  const capacity=valid(NETWORK_PORTS,station)?4:2;
  const prices={}, demand={}, offers=[], contract=i.contract;
  const stock=i.stock[station]??{};
  const reserved={},recallable={};
  if(p.enterprise)for(const s of materialPackets(p)){
    // Until the purchase settles the operator can put this stock back.
    // Booking and cancelling it cannot make the supplier bid more.
    if(s.kind==='buy'&&s.from===station)add(recallable,s.good,s.qty);
    if((s.kind==='sale'&&s.to===station)||(s.kind==='buy'&&s.from===station))add(reserved,s.good,s.qty);
  }
  const focus=station==='pad'||station==='cinderEast'?0:index%4;
  for(const [n,good] of goods.entries()){
    const local=amount(stock,good);
    const held=contract?.station===station&&contract.good===good?contract.qty:0;
    const ceiling=n<4?24:n<8?12:6;
    demand[good]=ceiling-local-held-amount(reserved,good);
    const premium=n%4===focus?25:0;
    const percent=90+hash(p.seed,index*goods.length+n)%21+premium-Math.floor(24*(local+amount(recallable,good))/ceiling);
    prices[good]=Math.floor(MATERIALS[good].price*percent/100);
    const qty=n<4?3:1, pay=Math.floor(prices[good]*qty*13/10);
    if(!contract&&n%4===focus&&demand[good]>=qty&&p.markets[station].credits>=pay){
      const id=['pledge:v1',p.seed,p.rev,station,good].join('/');
      offers.push({id,station,good,qty,pay,expires:i.day+5,made:0});
    }
  }
  return {capacity,used:jobs.length,jobs,prices,demand,offers,contract};
}

export function progress(i,good,qty){
  const c=i.contract;
  if(c?.good===good)c.made=Math.min(c.qty,c.made+qty);
}
function release(p){
  const {station,pay}=p.industry.contract;
  p.markets[station].credits+=pay;
  p.industry.contract=null;
}

// An industrial shift advances work and industrial freight only. Ordinary
// market days also advance this clock, never the reverse. Remote buyers
// consume each dispatched consignment once on the following shift.
export function industrialDay(p){
  const i=p.industry;
  i.day++;
  if(i.contract&&i.day>i.contract.expires)release(p);
  for(const {good,qty} of i.transit)add(i.consumed,good,qty);
  i.transit=[];
  for(const [from,bin] of Object.entries(i.stock)){
    const route=WORLDS[ALL_PORTS[from].world].ports;
    const to=NETWORK_PORTS[from]?.partner??route[(route.indexOf(from)+1)%route.length];
    for(const [good,n] of Object.entries(bin)){
      // Bound pending consignments inside the journal's landing reserve.
      // Goods still awaiting a ship remain in the source station's stock.
      if(i.transit.length>=16)break;
      const qty=Math.min(3,n);
      add(bin,good,-qty);
      i.transit.push({id:['works:v1',p.seed,i.day,from,to,good].join('/'),from,to,good,qty});
    }
    if(!Object.keys(bin).length)delete i.stock[from];
  }
}

export function industryOrder(p,a,charge,check,adjustRep){
  check(p.version===3&&p.network?.version===1,'Charter the orbital network first.');
  if(a.type==='industry'){
    check(!p.industry,'Industrial charter already issued.');
    p.industry=fresh(p.rev);
    return 'Industrial charter v1 · seven worlds and seven belts open for prospecting.';
  }
  const i=p.industry,{station}=p,{good,qty}=a;
  check(i?.version===1,'Sign the industrial charter first.');
  const {jobs,capacity,demand,prices,offers,contract}=industryDesk(p);
  if(a.type==='shift'){
    check(jobs.some(j=>j.ready>i.day),'No local work pending.');
    charge(p,SHIFT_FEE);
    industrialDay(p);
    return 'Expedited shift · '+SHIFT_FEE+' cr · industrial day '+i.day+'.';
  }
  if(a.type==='process'){
    check(valid(RECIPES,good),'Unknown production order.');
    check(jobs.length<capacity,'All local bins occupied. Collect a finished batch.');
    const rule=RECIPES[good];
    for(const [id,n] of Object.entries(rule.input)){
      check(amount(i.hold,id)>=n,'Requires '+n+' '+MATERIALS[id].name+'.');
      add(i.hold,id,-n);
    }
    charge(p,rule.fee);
    const id=['batch:v1',p.seed,p.rev,station,good].join('/');
    i.jobs.push({id,station,good,qty:rule.qty,ready:i.day+rule.days,...(p.enterprise?{protected:true}:{})});
    return 'Started '+MATERIALS[good].name+' · '+rule.fee+' cr.';
  }
  if(a.type==='collect'){
    const job=jobs.find(j=>j.id===a.id);
    check(job,'Unknown local batch.');
    check(job.ready<=i.day,'Batch still in production.');
    if(job.returned){
      for(const [id,n] of Object.entries(RECIPES[job.good].input))add(i.hold,id,n);
      i.jobs.splice(i.jobs.indexOf(job),1);
      return 'Reclaimed inputs from '+job.id+'.';
    }
    for(const [id,n] of Object.entries(RECIPES[job.good].input))add(i.used,id,n);
    add(i.made,job.good,job.qty);
    add(i.hold,job.good,job.qty);
    progress(i,job.good,job.qty);
    i.jobs.splice(i.jobs.indexOf(job),1);
    return 'Collected '+job.qty+' '+MATERIALS[job.good].name+'.';
  }
  if(a.type==='pledge'){
    const offer=offers.find(o=>o.id===a.id);
    check(offer,'Offer unavailable. Check the industrial board.');
    p.markets[station].credits-=offer.pay;
    i.contract=offer;
    return 'Reserved '+offer.pay+' cr for '+offer.qty+' '+MATERIALS[offer.good].name+'.';
  }
  if(a.type==='deliver'){
    check(valid(MATERIALS,good)&&count(qty)&&qty>0,'Select whole lots to sell.');
    check(qty<=amount(i.hold,good),'Insufficient industrial cargo.');
    check(qty<=demand[good],'Buyer has insufficient demand.');
    const pay=qty*prices[good];
    charge(p,-pay);
    add(i.hold,good,-qty);
    add(i.stock[station]??={},good,qty);
    p.stats.trades+=qty;
    p.stats.earned+=pay;
    return 'Sold '+qty+' '+MATERIALS[good].name+' · +'+pay+' cr.';
  }
  check(contract&&contract.id===a.id,'Expired or unknown industrial contract.');
  if(a.type==='cancelPledge'){
    release(p);
    return 'Industrial contract cancelled · escrow returned.';
  }
  check(a.type==='fulfil'&&contract.station===station,'Deliver at the contracting works.');
  check(contract.made===contract.qty&&amount(i.hold,contract.good)>=contract.qty,
    'Complete the order and bring the required cargo.');
  add(i.hold,contract.good,-contract.qty);
  add(i.stock[station]??={},contract.good,contract.qty);
  p.credits+=contract.pay;
  p.stats.earned+=contract.pay;
  p.stats.missions++;
  adjustRep(p,ALL_PORTS[station].faction,4);
  i.contract=null;
  return 'Industrial contract complete · +'+contract.pay+' cr.';
}

// The simulation owns the per-tick range, aim, ray, power and tractor checks.
// Docking accepts only a bounded summary of the same launch, in order of
// each site's final cut. A loose remainder is still recoverable until dock.
// Failed writes, lost flights and aborts publish no depletion or cargo.
const exact=(x,keys)=>x&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
export function settleMining(p,leg,start,end,room,check){
  const i=p.industry,m=leg.mining,rig=miningRig(p);
  check(!p.mission&&rig&&exact(m,['rev','vessel','lots'])&&m.rev===p.rev&&m.vessel===p.vessel,
    'Invalid extraction launch.');
  const sites=depositsFor(p.world,p.seed);
  check(Array.isArray(m.lots)&&m.lots.length>0&&m.lots.length<=sites.length,'Invalid extraction manifest.');
  const seen=new Set();
  let cutTotal=0,takenTotal=0,minTicks=0;
  for(const [index,lot] of m.lots.entries()){
    check(exact(lot,['id','cut','taken']),'Unknown lot fields.');
    const {id,cut,taken}=lot;
    const site=sites.find(s=>s.id===id);
    check(site&&!seen.has(id),'Unknown or repeated deposit.');
    seen.add(id);
    const before=site.initial-amount(i.spent,id);
    check(count(cut)&&cut>0&&cut<=before&&(cut===before||cut%3===0)&&
      count(taken)&&taken<=cut,'Invalid cut or reserve exhausted.');
    // A new cut requires at least one free slot and the previous fragment
    // recovered. Only the very last batch can be short at docking.
    const last=cut%3||3;
    const empty=room-takenTotal;
    check(cut-last<empty&&(taken===cut||index===m.lots.length-1&&
      (taken===cut-last||taken===empty))&&taken<=empty,'Invalid recovery or hold capacity.');
    cutTotal+=cut;
    takenTotal+=taken;
    minTicks+=Math.ceil(144/rig.scan)+Math.ceil(240/rig.rate)*Math.ceil(cut/3)+72*Math.ceil(taken/3);
    // Each face independently bounds the shortest possible launch and return.
    // Do not infer a path order from consolidated lots of a revisited site.
    const metres=Math.max(0,distance(start,site.pos)-900)+Math.max(0,distance(site.pos,end.pos)-900-end.radius);
    check(leg.ticks*800>=(metres-.001)*120,'Flight too short to reach this deposit.');
    add(i.spent,id,cut);
    add(i.mined,site.mineral,cut);
    add(i.lost,site.mineral,cut-taken);
    add(i.hold,site.mineral,taken);
    progress(i,site.mineral,taken);
  }
  check(cutTotal<=120&&leg.ticks>=minTicks,'Extraction beyond flight limits.');
  return ' Recovered '+takenTotal+' units · '+(cutTotal-takenTotal)+' left in the field.';
}

// Check each material independently. Processing inputs remain in work bins
// until the corresponding recipe's outputs are actually posted to the hold.
// Throughput counters never enter the inventory side of this identity.
export function checkIndustry(p,check){
  const i=p.industry;
  check(p.version===3&&p.network?.version===1&&i.version===1&&
    count(i.through)&&i.through>p.network.through&&i.through<p.rev&&count(i.day),'Invalid industrial epoch.');
  const inventory=Object.values(i.stock);
  if(p.jump)for(const market of Object.values(p.jump.markets))inventory.push(market.materials);
  if(p.enterprise){
    // Empty shelf reservations are not goods. An active batch owns its
    // input vector until the output and consumption settle together.
    for(const f of Object.values(p.enterprise.facilities)){
      inventory.push(f.stock);
      if(f.site?.work)inventory.push({[f.site.work.good]:1});
      for(const batch of f.work)inventory.push(batch.input);
    }
    for(const s of [...materialPackets(p),...p.merchant.salvage.filter(s=>s.industrial)]){
      inventory.push({[s.good]:s.qty});
    }
  }
  const bins=[i.mined,i.made,i.hold,i.lost,i.used,i.consumed,...inventory];
  for(const bin of bins)for(const [good,n] of Object.entries(bin)){
    check(valid(MATERIALS,good)&&count(n)&&n>0,'Invalid material account.');
  }
  const inWork={}, moving={};
  for(const job of i.jobs){
    for(const [good,n] of Object.entries(RECIPES[job.good].input))add(inWork,good,n);
  }
  for(const {good,qty} of i.transit)add(moving,good,qty);
  for(const id of goods){
    const stock=inventory.reduce((total,bin)=>total+amount(bin,id),0);
    const accounted=stock+amount(inWork,id)+amount(moving,id)+amount(i.hold,id)+
      amount(i.lost,id)+amount(i.used,id)+amount(i.consumed,id);
    check(accounted===amount(i.mined,id)+amount(i.made,id),'Unbalanced industrial account.');
  }
}
