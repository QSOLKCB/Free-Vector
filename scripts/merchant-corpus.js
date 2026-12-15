// SPDX-License-Identifier: Apache-2.0
// Synthetic ledger actions, no claimed physical flights in this experiment.
// An independent stock sum covers all source and destination accounts. The
// 120 Hz voyage and actor tests exercise actual contact and guard capture.
import assert from 'node:assert/strict';
import {newV3,transact} from '../src/career.js';
import {merchantDesk} from '../src/merchant.js';
import {networkChart,directedLane} from '../src/orbital-layout.js';
import {merchantTraffic} from '../src/merchant-traffic.js';
import {stockAndCash} from '../tests/galactic-ledger.js';

export function admit(p,a){
  const r=transact(p,a);
  assert.ok(r.ok,r.text);
  return r.player;
}

export function crossing(p,to){
  return {type:'flight',ticks:2100,kills:0,hp:p.hp,ammo:p.ammo.slice(),lost:false,
    to,outpost:to,proof:null,...(to===p.station?{returned:true}:{})};
}

export function guard(p,leg){
  const job=p.merchant.job;
  const lane=directedLane(networkChart(p.world),job.from,job.to);
  return {...leg,guard:{shipment:job.shipment,entry:[469,...lane.start],exit:[1399,...lane.end]}};
}

export function pilot(seed){
  const p=admit(newV3(seed),{type:'charter'});
  const yard=admit(p,{...crossing(p,'cinderEast'),ticks:18000});
  return admit(yard,{type:'merchantCharter'});
}

// Exclude cumulative, non-custodial metrics. A recovery cache on the job
// holds only cancellation metadata and must not also appear as loose stock.
export function accounts(p){
  const acc=stockAndCash(p), m=p.merchant;
  const unique=new Set();
  for(const lot of [...m.transit,...m.feeds,...m.salvage]){
    assert.ok(!unique.has(lot.id));
    unique.add(lot.id);
    acc[lot.good]+=lot.qty;
    if(lot.custody==='transit')acc.cash+=lot.value;
  }
  if(m.job){
    const j=m.job;
    if(j.kind==='recovery')assert.ok(!unique.has(j.shipment));
    if(j.kind!=='refinery')acc[j.good]+=j.qty;
    acc.cash+=j.value+j.reward;
  }
  for(const [k,n] of Object.entries(m.lostByGood))acc[k]+=n;
  return acc;
}

function project(p,leg,seed){
  const network=networkChart(p.world),lane=directedLane(network,p.station,leg.to);
  const pos=lane.start.map((v,i)=>(v+lane.end[i])/2);
  const sim={captain:p,network,pos,career:{}};
  for(const tick of [0,469,seed%1300+100,1399,1515,1516,1789,1790,leg.ticks]){
    sim.tick=tick;
    if(leg.guard&&tick>=1399)sim.career.guard=leg.guard;
    const actors=merchantTraffic(sim);
    assert.deepEqual(actors,merchantTraffic(sim));
    assert.deepEqual(merchantTraffic({...sim,network:null}),[]);
    if(tick===1790)for(const actor of actors){
      const saved=leg.guard?.shipment===actor.id;
      assert.equal(actor.phase,actor.threat&&!saved?'lost':'moored');
    }
  }
}

export function corpus(size=1000,days=4096){
  const hash=new Bun.CryptoHasher('sha256');
  const report={format:'fv.merchant.corpus.v1',status:'PASS',shipments:0,equivalence:0,
    contracts:0,transitions:0,closures:0,losses:0,partial:0,recovered:0,
    declined:0,cancelled:0,repeated:0,protected:0,examples:{}};
  const digest=p=>hash.update(JSON.stringify(p));
  const east='cinderEast',west='cinderWest';
  for(let i=0;i<size;i++){
    const seed=Math.imul(i+1,0x9e3779b1)>>>0;
    let seen=pilot(seed),away=pilot(seed);
    const total=accounts(seen),closed=new Set();
    function send(action){
      const prev=seen;
      if(action.type==='flight')project(seen,action,seed);
      seen=admit(seen,action);
      away=admit(away,structuredClone(action));
      report.transitions++;
      assert.deepEqual(accounts(seen),total);
      assert.equal(JSON.stringify(away),JSON.stringify(seen));
      if(action.type!=='flight')return;
      for(const s of [...prev.merchant.transit,...prev.merchant.feeds]){
        assert.ok(!closed.has(s.id));
        closed.add(s.id);
        const records=seen.merchant.recent.filter(r=>r.id===s.id);
        assert.equal(records.length,1);
        const [r]=records;
        assert.equal(r.day,s.due);
        assert.equal(r.carrier,s.carrier);
        assert.equal(r.stockAfter-r.stockBefore,r.delivered);
        assert.equal(r.paid+r.refund,s.value);
        const lose=s.threat&&action.guard?.shipment!==s.id;
        assert.equal(r.delivered,lose?0:s.qty);
        assert.equal(r.refund,lose?s.value:0);
        // Partition each original unit into mutually exclusive states.
        let units=0;
        for(const n of [r.delivered,r.returned,r.lost,r.salvage]){
          assert.ok(Number.isSafeInteger(n)&&n>=0);
          units+=n;
        }
        assert.equal(units,s.qty);
        report.closures++;
        if(r.lost)report.losses++;
        if(r.salvage){report.partial++;report.examples.disabled??=r;}
        if(!r.lost)report.examples.delivered??=r;
      }
    }
    function book(kind){
      const job=merchantDesk(seen).offers.find(o=>o.kind===kind);
      assert.ok(job,kind);
      const action={type:'merchantBook',id:job.id},credits=seen.markets[job.to].credits;
      send(action);
      assert.equal(seen.markets[job.to].credits,credits-job.reward-job.value);
      assert.equal(transact(seen,action).ok,false);
      report.repeated++;
      return job;
    }
    send({type:'merchantDispatch'});
    const job=book('freight'),initial=seen.credits;
    if(seed&1){
      send({type:'merchantCancel'});
      assert.equal(transact(seen,{type:'merchantCancel'}).ok,false);
      assert.equal(transact(seen,{type:'merchantBook',id:job.id}).ok,false);
      report.cancelled++;
      report.examples.cancelled??=seen.merchant.recent[0];
    }
    send(crossing(seen,west));
    assert.equal(seen.credits,initial+((seed&1)?0:job.reward));
    const watch=book('escort');
    const leg=crossing(seen,east),protectedLeg=guard(seen,leg),start=seen.credits;
    if(seed&2){
      send(protectedLeg);
      assert.equal(seen.credits,start+watch.reward);
      assert.equal(transact(seen,protectedLeg).ok,false);
      report.protected++;
    }else{
      send(leg);
      assert.equal(seen.credits,start);
      report.declined++;
      send(crossing(seen,west));
      if(seed&4){
        book('recovery');
        send({type:'merchantCancel'});
      }
      const recovery=book('recovery');
      send(crossing(seen,east));
      assert.equal(seen.credits,start+recovery.reward);
      assert.equal(seen.merchant.recent[0].recovered,recovery.qty);
      assert.ok(!seen.merchant.salvage.some(r=>r.id===recovery.shipment));
      report.recovered++;
      report.examples.recovery??=seen.merchant.recent[0];
    }
    digest(seen);
    report.shipments++;
    report.equivalence++;
    report.contracts++;
  }
  // One transaction per logical day. Refuelling or opening a chart cannot
  // take this shortcut. The journal limit remains higher than this history.
  let p=pilot(49619);
  const total=accounts(p);
  let maxBytes=0,peakActive=0,peakRecent=0;
  for(let n=0;n<days;n++){
    p=admit(p,crossing(p,p.station===east?west:east));
    assert.deepEqual(accounts(p),total);
    const m=p.merchant;
    maxBytes=Math.max(maxBytes,Buffer.byteLength(JSON.stringify(m)));
    peakActive=Math.max(peakActive,m.transit.length+m.feeds.length);
    peakRecent=Math.max(peakRecent,m.recent.length);
    assert.ok(maxBytes<=40000&&peakActive<=28&&peakRecent<=33);
  }
  digest(p);
  return {...report,logical:{days,seed:49619,maxBytes,peakActive,peakRecent,
    loaded:p.merchant.loaded,lost:p.merchant.lost,delivered:p.merchant.delivered},
    hash:hash.digest('hex')};
}
if(import.meta.main)console.log(JSON.stringify(corpus(),null,2));
