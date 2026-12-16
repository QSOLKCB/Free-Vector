// SPDX-License-Identifier: Apache-2.0
// One pre-funded loading instruction. After loading, the only cargo and
// buyer escrow in flight belong to the standard Merchant Network packet.
import {MATERIALS,industryDesk,add} from './industry.js';
import {NETWORK_PORTS} from './orbital-economy.js';
import {packet,packetRisk,record} from './merchant-packet.js';
import {occupied} from './enterprise-production.js';
import {owned,post} from './enterprise-registry.js';

export const transportFields=Object.freeze({
  enterpriseSale:['id','good','qty'],
  enterpriseSupply:['id','kind','good','qty','target','offer'],
  enterpriseCancel:['id'],enterpriseRecover:['id'],
});
const valid=(table,k)=>typeof k==='string'&&Object.hasOwn(table,k);
const amount=(stock,k)=>stock?.[k]??0;
const units=n=>Number.isSafeInteger(n)&&n>0;
const moving=p=>p.merchant?.transit.find(s=>s.industrial);
const part=(p,id)=>p.enterprise&&valid(p.enterprise.facilities,id)?p.enterprise.facilities[id]:null;
const discount=f=>f.type==='depot'?35:f.type==='complex'?20:0;
export const hasTransport=p=>!!(p.enterprise?.agreement||moving(p));
const lotID=(p,rev,id,kind,good,qty,target)=>
  ['supply:v1',p.seed,rev,id,kind,good,qty,target||'-'].join('/');

export function transportQuote(p,id,kind,good,qty,target=''){
  const f=part(p,id),dest=part(p,target);
  const refuse=reason=>({ok:false,reason});
  if(!f||!p.industry||!p.merchant)return refuse('Select an owned property with both charters.');
  if(!valid(NETWORK_PORTS,f.station))return refuse('Merchant packets depart from orbital markets.');
  if(!['sale','buy','move'].includes(kind)||!valid(MATERIALS,good)||!units(qty)||qty>2)
    return refuse('Select a material and one or two lots.');
  if(hasTransport(p))return refuse('Finish the current loading order or packet first.');
  const buy=kind==='buy',move=kind==='move';
  const partner=NETWORK_PORTS[f.station].partner;
  const from=buy?partner:f.station,to=buy?f.station:partner;
  if(move?!dest||dest.station!==to:target!=='')
    return refuse('Choose an owned warehouse across this lane.');
  if(f.suspended||dest?.suspended)return refuse('Resume the facility before scheduling.');
  const receiver=move?dest:buy?f:null;
  if(receiver&&occupied(receiver)+qty>receiver.storage)
    return refuse('The receiving warehouse lacks space.');
  const stock=buy?p.industry.stock[from]:f.stock;
  if(amount(stock,good)<qty)return refuse(buy?
    'The partner works has insufficient stock. Reserve supplies before the next shift.':
    'Store the entire order before dispatch.');
  const desk=industryDesk(p,buy?from:to);
  if(kind==='sale'&&desk.demand[good]<qty)return refuse('The receiving works has no room for this order.');
  // Procurement costs at least the catalogue price plus handling. A supplier
  // sells only actual works stock, never pending deliveries or spent deposits.
  const unit=move?0:buy?Math.max(desk.prices[good],MATERIALS[good].price)+30:desk.prices[good];
  const value=unit*qty,fee=45+qty*15-Math.max(discount(f),dest?discount(dest):0);
  if(kind==='sale'&&value>p.markets[to].credits)return refuse('The receiving works cannot fund the order.');
  if(fee+(buy?value:0)>p.enterprise.funds)return refuse('Add operating funds for freight and any purchases.');
  return {ok:true,reason:'',id,kind,good,qty,target,from,to,value,fee,
    offer:lotID(p,p.rev,id,kind,good,qty,target),threat:packetRisk(p,from,p.day+1),due:p.day+2};
}

function schedule(p,a,check){
  const {id,kind,good,qty,target}=a;
  check(typeof target==='string','Choose a valid destination.');
  const q=transportQuote(p,id,kind,good,qty,target);
  check(q.ok,q.reason);
  check(a.offer===q.offer,'Stale or mismatched supply quote.');
  const f=owned(p,id,check),dest=target&&owned(p,target,check);
  const {from,to,fee,value,offer}=q;
  post(p,'reserve',-fee-(kind==='buy'?value:0),null,check,offer);
  if(kind==='sale')p.markets[to].credits-=value;
  if(kind==='buy'){
    const bin=p.industry.stock[from];
    add(bin,good,-qty);
    if(!Object.keys(bin).length)delete p.industry.stock[from];
  }else add(f.stock,good,-qty);
  // Empty shelf space is reserved for the recipient AND for a safe recall.
  // These counts are space claims only. The agreement owns the actual lot.
  add(f.inbound,good,qty);
  if(dest)add(dest.inbound,good,qty);
  p.enterprise.agreement={industrial:1,id:offer,facility:id,kind,good,qty,target,
    from,to,fee,value,rev:p.rev+1,custody:'reserved',load:p.day+1};
  return 'Reserved '+qty+' × '+MATERIALS[good].name+' · load day '+(p.day+1)+' · due '+q.due+'.';
}

export function launchTransport(p,check){
  const a=p.enterprise?.agreement;
  if(!a)return;
  const {facility,target,fee,id,kind}=a;
  check(a.load===p.day&&!p.merchant.transit.some(s=>s.from===a.from),'Invalid industrial loading window.');
  if(owned(p,facility,check).suspended||(target&&owned(p,target,check).suspended)){
    releaseTransport(p,check);
    return;
  }
  const s={...packet(p,a),industrial:1,facility,target,kind,fee,parent:id,booked:a.rev};
  if(a.operator){s.operator=a.operator;s.carrier=a.operator;}
  post(p,'refunds',fee,null,check,id);
  post(p,'transport',-fee,s.from,check,s.id);
  p.enterprise.agreement=null;
  p.merchant.transit.push(s);
  p.merchant.loaded+=s.qty;
  p.merchant.reserved+=s.value;
}

function unclaim(p,s,check){
  const f=owned(p,s.facility,check),dest=s.target&&owned(p,s.target,check);
  add(f.inbound,s.good,-s.qty);
  if(dest)add(dest.inbound,s.good,-s.qty);
  return {f,dest};
}

// A recall keeps the already-paid carrier fee. Refund the buyer's actual
// deposit and return each lot to its source. No successful sale is booked.
export function releaseTransport(p,check){
  const e=p.enterprise,m=p.merchant,s=e.agreement??moving(p);
  if(!s)return;
  const {f}=unclaim(p,s,check),{from,to,kind,qty,good,value,fee,id}=s;
  const pending=!!e.agreement;
  const source=kind==='buy'?(p.industry.stock[from]??={}):f.stock;
  const stockBefore=amount(source,good);
  add(source,good,qty);
  if(kind==='sale')p.markets[to].credits+=value;
  const returned=(kind==='buy'?value:0)+(pending?fee:0);
  if(returned)post(p,'refunds',returned,null,check,id);
  if(pending)e.agreement=null;
  else{
    check(m.job?.shipment!==id,'Cancel the escort before recalling its shipment.');
    m.transit.splice(m.transit.indexOf(s),1);
    m.returned+=qty;
    m.refunded+=value;
    record(p,s,{kind:'recall',parent:s.parent,returned:qty,refund:value,stockBefore,stockAfter:stockBefore+qty});
  }
}

export function settleTransport(p,s,lost,check){
  const {f,dest}=unclaim(p,s,check),{from,to,kind,qty,value,good}=s;
  const m=p.merchant,i=p.industry;
  const receiver=kind==='sale'?i.stock[to]:kind==='buy'?f.stock:dest.stock;
  const stockBefore=amount(receiver,good);
  const result={kind,parent:s.parent,stockBefore,stockAfter:stockBefore,transport:s.fee};
  if(lost){
    if(kind==='sale')p.markets[to].credits+=value;
    if(kind==='buy')post(p,'refunds',value,null,check,s.id);
    m.refunded+=value;
    // Failed procurement returns any surviving lot to its unpaid supplier.
    // Privately owned cargo uses the same one-cache-per-lane rule as Traders.
    const survivor=qty>1;
    const returned=Number(survivor&&kind==='buy');
    const salvage=Number(survivor&&!returned&&!m.salvage.some(c=>c.from===from)&&
      !(m.job?.kind==='recovery'&&m.job.from===from));
    if(returned)add(i.stock[from]??={},good,returned);
    if(salvage)m.salvage.push({...s,qty:1,value:0,custody:'salvage',due:null});
    const gone=qty-returned-salvage;
    add(i.lost,good,gone);
    add(m.lostByGood,good,gone);
    m.lost+=gone;
    m.returned+=returned;
    Object.assign(result,{lost:gone,salvage,returned,refund:value});
  }else{
    if(kind==='sale')post(p,'contracts',value,null,check,s.id);
    if(kind==='buy'){
      post(p,'refunds',value,null,check,s.id);
      post(p,'purchases',-value,from,check,s.id);
    }
    add(receiver??(i.stock[to]={}),good,qty);
    m.paid+=value;
    m.delivered+=qty;
    Object.assign(result,{paid:value,delivered:qty,stockAfter:stockBefore+qty});
  }
  record(p,s,result);
}

export function transportOrder(p,a,check){
  check(p.enterprise&&p.industry&&p.merchant,'Activate Enterprise first.');
  if(a.type==='enterpriseSupply')return schedule(p,a,check);
  if(a.type==='enterpriseCancel'){
    check(p.enterprise.agreement&&p.enterprise.agreement.id===a.id,'Unknown or departed agreement.');
    releaseTransport(p,check);
    return 'Loading order cancelled · stock and deposits returned.';
  }
  if(a.type==='enterpriseRecover'){
    const m=p.merchant,s=m.salvage.find(c=>c.industrial&&c.id===a.id);
    check(s&&p.station===s.from&&p.berth?.id===s.from&&!p.jump?.deployment&&!p.capital?.active,
      'Bring a regular ship to the original orbital depot.');
    const stockBefore=amount(p.industry.hold,s.good);
    add(p.industry.hold,s.good,s.qty);
    m.salvage.splice(m.salvage.indexOf(s),1);
    m.returned+=s.qty;
    record(p,{...s,id:'reclaim:v1/'+(p.rev+1)+'/'+s.id,carrier:p.vessel,rev:p.rev+1},
      {kind:'reclaim',parent:s.id,returned:s.qty,stockBefore,stockAfter:stockBefore+s.qty});
    return 'Recovered a stranded '+MATERIALS[s.good].name+' lot to the ship.';
  }
  const {id,good,qty}=a,f=owned(p,id,check);
  check(a.type==='enterpriseSale'&&!f.suspended&&valid(MATERIALS,good)&&units(qty)&&
    qty<=amount(f.stock,good),'Select available stock at an operating facility.');
  const {demand,prices}=industryDesk(p,f.station);
  check(demand[good]>=qty,'Insufficient local industrial demand.');
  const value=qty*prices[good];
  post(p,'sales',value,f.station,check,[id,good,qty].join('/'));
  add(f.stock,good,-qty);
  add(p.industry.stock[f.station]??={},good,qty);
  return 'Sold '+qty+' × '+MATERIALS[good].name+' to the local works · +'+value+' cr.';
}

export function checkTransport(p,check){
  const e=p.enterprise,m=p.merchant,active=m.transit.filter(s=>s.industrial);
  check(active.length+Number(!!e.agreement)<=1,'Overlapping enterprise schedules.');
  const s=e.agreement??active[0];
  const held=(s?.kind==='buy'?s.value:0)+(e.agreement?.fee??0);
  check(e.accounts.reserve+e.accounts.refunds+held===0,'Industrial escrow mismatch.');
  if(s){
    const {facility,target,from,to,kind,good,qty,fee,value}=s;
    const f=owned(p,facility,check),dest=target&&owned(p,target,check);
    const rev=e.agreement?s.rev:s.booked,id=e.agreement?s.id:s.parent;
    check(s.industrial===1&&valid(MATERIALS,good)&&units(qty)&&qty<=2&&
      ['sale','move','buy'].includes(kind)&&NETWORK_PORTS[from]?.partner===to&&
      f.station===(kind==='buy'?to:from)&&(kind==='move'?dest?.station===to:target==='')&&
      units(rev)&&rev<=p.rev&&id===lotID(p,rev-1,facility,kind,good,qty,target)&&
      (kind==='move'?value===0:units(value)&&value%qty===0)&&
      fee===45+qty*15-Math.max(discount(f),dest?discount(dest):0)&&
      (e.agreement?s.custody==='reserved'&&s.load===p.day+1:
        s.rev>rev&&s.threat===packetRisk(p,from)),'Invalid industrial transport authority.');
  }
  for(const f of Object.values(e.facilities)){
    const claims=Object.entries(f.inbound),claimed=s&&(s.facility===f.id||s.target===f.id);
    check(claimed?claims.length===1&&f.inbound[s.good]===s.qty:!claims.length,
      'Invalid warehouse space reservation.');
  }
  for(const row of m.salvage.filter(c=>c.industrial))
    check(row.industrial===1&&['sale','move'].includes(row.kind)&&row.qty===1&&row.value===0&&
      valid(MATERIALS,row.good),'Invalid industrial salvage.');
}
