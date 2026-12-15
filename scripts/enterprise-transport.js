// SPDX-License-Identifier: Apache-2.0
// Synthetic flight receipts. Each history starts from the ordinary Kestrel,
// mines one finite seam and uses an independent cash and material projection.
// The separately recorded voyage exercises the physical inputs and apertures.
import assert from 'node:assert/strict';
import {newV3,transact} from '../src/career.js';
import {depositsFor} from '../src/deposits.js';
import {transportQuote} from '../src/enterprise-transport.js';
import {merchantDesk} from '../src/merchant.js';
import {merchantTraffic} from '../src/merchant-traffic.js';
import {networkChart,directedLane} from '../src/orbital-layout.js';
import {crossing,guard} from './merchant-corpus.js';

const planets=['cinder','iskra','vesper','aurelia','pelagos','brimstone','noctis'];
const sum=seq=>seq.reduce((a,b)=>a+b,0);
const lots=(s,g)=>s.good===g?s.qty:0;
const flight=s=>s.industrial===1;
const portCash=p=>Object.fromEntries(Object.entries(p.markets).map(([id,m])=>[id,m.credits]));
function cash(p){
  const e=p.enterprise,m=p.merchant,a=e?.agreement;
  const open=m?[...m.feeds,...m.transit]:[];
  return sum(Object.values(portCash(p)))+p.credits+(e?.funds??0)+
    (a?a.value+a.fee:0)+sum(open.map(s=>s.value))+(m?.job?.reward??0);
}

function reconcile(p,good){
  const i=p.industry,e=p.enterprise,m=p.merchant;
  if(p.network)assert.equal(cash(p),35502500);
  if(!i)return;
  const bins=[i.hold,i.lost,i.consumed,...Object.values(i.stock),...Object.values(e?.facilities??{}).map(f=>f.stock)];
  const custody=[...i.transit,...(m?.transit??[]),...(m?.salvage??[])];
  if(e?.agreement)custody.push(e.agreement);
  assert.equal(sum(bins.map(bin=>bin[good]??0))+sum(custody.map(s=>lots(s,good))),i.mined[good]??0);
  const shipment=e?.agreement??m?.transit.find(flight);
  if(e){
    const reserved=(shipment?.kind==='buy'?shipment.value:0)+(e.agreement?.fee??0);
    assert.equal(e.accounts.reserve+e.accounts.refunds+reserved,0);
    for(const f of Object.values(e.facilities)){
      const claimed=shipment&&(shipment.facility===f.id||shipment.target===f.id);
      assert.deepEqual(f.inbound,claimed?{[good]:shipment.qty}:{});
    }
  }
}

// Increment each treasury according to the previous day's individual rows,
// independently of the aggregate credit identity. No capital or jump service
// is active in this panel. An authorised escort pays the pilot separately.
function marketStep(before,a,p){
  if(!before.merchant||a.type!=='flight')return;
  const expected=portCash(before);
  const guarded=a.guard?.shipment;
  for(const s of [...before.merchant.feeds,...before.merchant.transit]){
    const lost=s.threat&&s.id!==guarded;
    if(!s.industrial)expected[lost?s.to:s.from]+=s.value;
    else if(s.kind==='buy'&&!lost)expected[s.from]+=s.value;
    else if(s.kind==='sale'&&lost)expected[s.to]+=s.value;
  }
  for(const s of [...p.merchant.feeds,...p.merchant.transit]){
    if(s.industrial)expected[s.from]+=s.fee;
    else expected[s.to]-=s.value;
  }
  assert.deepEqual(portCash(p),expected);
  assert.equal(p.credits,before.credits+(guarded?before.merchant.job.reward:0));
}

export function shipmentPilot(seed,from,to,kind,good='iron',depot=false,inspect=()=>{}){
  let p=newV3(seed),twin=newV3(seed);
  const world=from.replace(/(East|West)$/,'');
  const id=(depot?'depot/':'warehouse/')+(kind==='buy'?to:from);
  const target=kind==='move'?'warehouse/'+to:'';
  const next=a=>{
    const before=p,r=transact(p,a);
    assert.ok(r.ok,r.text);
    p=r.player;
    const replay=transact(twin,structuredClone(a));
    assert.ok(replay.ok,replay.text);
    twin=replay.player;
    assert.equal(JSON.stringify(p),JSON.stringify(twin));
    assert.equal(p.rev,before.rev+1);
    reconcile(p,good);
    marketStep(before,a,p);
    inspect(p,a);
    return p;
  };
  const reject=a=>{
    const raw=JSON.stringify(p),result=transact(p,a);
    assert.equal(result.ok,false);
    assert.equal(result.player,p);
    assert.equal(JSON.stringify(p),raw);
  };
  next({type:'charter'});
  next({type:'industry'});
  next({type:'equip',id:'cutter'});
  if(world!=='cinder')next({type:'transfer',id:world});
  const site=depositsFor(world,seed).find(s=>s.mineral===good);
  const first=kind==='sale'?from:to;
  next({...crossing(p,first),ticks:120000,mining:{rev:p.rev,vessel:p.vessel,lots:[{id:site.id,cut:6,taken:6}]}});
  next({type:'merchantCharter'});
  next({type:'enterpriseCharter'});
  next({type:'fundEnterprise',amount:1150});
  if(first===to){
    next({type:'acquireWorks',id:target||id,tenure:'lease'});
    next(crossing(p,from));
  }
  if(kind!=='buy'){
    next({type:'acquireWorks',id,tenure:'lease'});
    next({type:'storeLots',from:'hold',to:id,good,qty:6});
  }
  const quote=qty=>transportQuote(p,id,kind,good,qty,target);
  const order=q=>({type:'enterpriseSupply',id,kind,good,qty:q.qty,target,offer:q.offer});
  return {get player(){return p;},id,target,next,reject,quote,order};
}

export function transportCorpus(size=1000){
  const hash=new Bun.CryptoHasher('sha256');
  const totals={loaded:0,delivered:0,lost:0,salvage:0,returned:0,escrow:0,paid:0,refunded:0,fees:0};
  const report={format:'fv.enterprise.transport.v1',status:'PASS',histories:size,transitions:0,
    lanes:{},kinds:{sale:0,buy:0,move:0},cancelled:0,recalled:0,escorted:0,failed:0,
    partial:0,recovered:0,delivered:0,totals,examples:{}};
  const closures=new Set();
  function terminal(p,s){
    assert(!closures.has(s.id));
    closures.add(s.id);
    const rows=p.merchant.recent.filter(r=>r.id===s.id);
    assert.equal(rows.length,1);
    const r=rows[0];
    assert.equal(r.receipt,p.rev);
    for(const key of ['from','to','carrier','qty','good','parent'])assert.equal(r[key],s[key]);
    assert.equal(r.delivered+r.lost+r.salvage+r.returned,s.qty);
    assert.equal(r.paid+r.refund,s.value);
    for(const k of ['delivered','lost','salvage','returned','paid'])totals[k]+=r[k];
    totals.loaded+=s.qty;
    totals.escrow+=s.value;
    totals.refunded+=r.refund;
    totals.fees+=s.fee;
    return r;
  }
  for(let i=0;i<size;i++){
    const seed=Math.imul(i+1,0x9e3779b1)>>>0;
    const world=planets[i%7],east=(i%2)===0;
    const from=world+(east?'East':'West'),to=world+(east?'West':'East');
    const kind=['sale','move','buy'][i%3],depot=(seed&8)!==0;
    const good=['iron','ice','cobalt','crystal'][(seed>>>4)%4];
    const qty=kind==='buy'&&good==='crystal'?1:(seed&32)?1:2;
    const h=shipmentPilot(seed,from,to,kind,good,depot,()=>{report.transitions++;});
    const {id,target,next,reject,quote,order}=h;
    report.kinds[kind]++;
    report.lanes[from]=(report.lanes[from]??0)+1;
    let p=h.player;
    if(east&&i%4===0)while(p.day-p.merchant.epoch<2)p=next(crossing(p,from));
    if(kind==='buy'){
      assert.equal(quote(qty).ok,false);
      p=next({type:'deliver',good,qty});
    }
    const funds=p.enterprise.funds;
    const accept=()=>{
      const q=quote(qty),before=p;
      assert(q.ok,q.reason);
      assert.equal(q.fee,45+qty*15-(depot?35:0));
      assert.equal(q.from,from);
      assert.equal(q.to,to);
      const a=order(q);
      reject({...a,offer:a.offer+'!' });
      p=next(a);
      reject(a);
      assert.equal(p.markets[to].credits,before.markets[to].credits-(kind==='sale'?q.value:0));
      assert.equal(p.enterprise.funds,before.enterprise.funds-q.fee-(kind==='buy'?q.value:0));
      assert.equal(p.day,before.day);
      assert.equal(p.enterprise.agreement.id,q.offer);
      return q;
    };
    let q=accept();
    if(i%5===0){
      const cancel={type:'enterpriseCancel',id:q.offer};
      p=next(cancel);
      reject(cancel);
      reject(order(q));
      assert.equal(p.enterprise.funds,funds);
      q=accept();
      report.cancelled++;
    }
    function dispatch(){
      const prior=p.merchant.transit.find(r=>r.from===from);
      p=next(crossing(p,from));
      if(prior)assert(p.merchant.recent.some(r=>r.id===prior.id));
      const list=p.merchant.transit.filter(r=>r.from===from);
      assert.equal(list.length,1);
      const [s]=list;
      assert.equal(s.parent,q.offer);
      assert.equal(s.id,['merchant:v1',seed,p.rev,from,to,good].join('/'));
      assert.equal(s.carrier,'carrier:v1/packet/'+s.id);
      assert.equal(s.threat,east?(p.day-p.merchant.epoch)%4===3:(p.day-p.merchant.epoch)%3===1);
      assert.equal(s.due,q.due);
      assert.equal(s.threat,q.threat);
      reject({type:'enterpriseCancel',id:q.offer});
      // One carrier visible on the lane. Neither watching nor unloading it
      // changes the next action compared with the unobserved twin.
      const network=networkChart(world),lane=directedLane(network,from,to);
      const sim={captain:p,network,career:{},pos:lane.start,tick:428};
      assert.equal(merchantTraffic(sim).filter(r=>r.id===s.id).length,1);
      assert.deepEqual(merchantTraffic({...sim,network:null}),[]);
      return s;
    }
    let s=dispatch();
    const recalled=i%11===0;
    if(recalled){
      p=next({type:'releaseEnterprise'});
      const r=terminal(p,s);
      assert.equal(r.returned,qty);
      assert.equal(p.enterprise.funds,funds-s.fee);
      report.examples.recalled??=r;
      report.recalled++;
      q=accept();
      s=dispatch();
    }
    const watch=s.threat&&(seed&128)!==0;
    if(watch){
      const job=merchantDesk(p).offers.find(o=>o.kind==='escort');
      assert.equal(job.shipment,s.id);
      assert.equal(job.reward,kind==='sale'?1150:0);
      p=next({type:'merchantBook',id:job.id});
      report.escorted++;
    }
    const leg=crossing(p,to),lost=s.threat&&!watch;
    const action=watch?guard(p,leg):leg;
    p=next(action);
    reject(action);
    const result=terminal(p,s);
    const cashDelta=kind==='sale'?s.value:kind==='buy'?-s.value:0;
    assert.equal(p.enterprise.funds,funds-(recalled?2:1)*q.fee+(lost?0:cashDelta));
    assert.equal(p.enterprise.accounts.purchases,kind==='buy'&&!lost?-q.value:0);
    assert.equal(p.enterprise.accounts.contracts,kind==='sale'&&!lost?q.value:0);
    assert.equal(p.enterprise.accounts.transport,-(recalled?2:1)*q.fee);
    if(lost){
      assert.equal(result.delivered,0);
      assert.equal(result.refund,q.value);
      assert.equal(p.industry.lost[good],result.lost);
      report.failed++;
      report.examples.failed??=result;
      if(result.salvage){
        report.partial++;
        const reclaim={type:'enterpriseRecover',id:s.id};
        reject(reclaim);
        p=next(crossing(p,from));
        const held=p.industry.hold[good]??0;
        p=next(reclaim);
        assert.equal(p.industry.hold[good],held+result.salvage);
        reject(reclaim);
        report.recovered++;
      }
    }else{
      assert.equal(result.delivered,qty);
      assert.equal(result.paid,q.value);
      const stock=kind==='sale'?p.industry.stock[to]:p.enterprise.facilities[target||id].stock;
      assert.equal(stock[good],qty);
      assert.equal(result.stockAfter-result.stockBefore,qty);
      report.delivered++;
      report.examples[kind]??=result;
      if(watch)report.examples.guarded??=result;
    }
    hash.update(JSON.stringify(p)+'\n');
  }
  return {...report,sha256:hash.digest('hex')};
}
if(import.meta.main)console.log(JSON.stringify(transportCorpus(),null,2));
