// SPDX-License-Identifier: Apache-2.0
// Independent reference for the Independent Pilot v1 accounting boundary.
// bun scripts/economy-corpus.js > economy.json
// Uses synthetic dock results. Actual ring crossings are tested separately.
import {newPlayer, offers, priceAt, transact} from '../src/career.js';

// Freeze the expected catalogue here. A runtime reordering must be visible.
const ports=['pad','outpost','yard','reach','pool','magma','ruin'];
const spec={
  water:[22n,'pool','magma'],provisions:[48n,'outpost','pool'],
  rawore:[60n,'ruin','yard'],fuel:[95n,'magma','ruin'],
  alloys:[130n,'yard','reach'],medgel:[210n,'reach','pad'],
  machinery:[260n,'pad','outpost'],
};
const goods=Object.keys(spec);
function check(ok,reason){if(!ok)throw Error(reason)}
function count(n){
  check(Number.isSafeInteger(n)&&n>=0,'Expected a nonnegative exact integer, got '+n);
  return BigInt(n);
}
function minimum(...args){return args.reduce((a,b)=>a<b?a:b)}

// Model the event mixer as unsigned integers modulo 2^32. No runtime
// price table, event generator, floating-point rounding or Math.imul.
export function quote(p,port,good){
  const [value,source,dest]=spec[good],mask=0xffffffffn;
  const a=(count(p.seed)+count(p.day)*7919n+0x9e3779b9n)*2654435761n;
  const b=(count(ports.indexOf(port))+0x7f4a7c15n)*2246822519n;
  const x=(a^b)&mask,y=((x^(x>>15n))*2246822519n)&mask,h=y^(y>>13n);
  const affected=h%5n<3n && goods[Number((h/16n)%7n)]===good;
  const percent=affected?(h&512n?55n:175n):100n;
  const pressure=100n-minimum(10n,count(p.markets[port].stock[good])/6n);
  const basis=port===source?42n:port===dest?220n:100n;
  const price=(value*pressure*basis*percent+500000n)/1000000n;
  return {buy:price,sell:price*7n/8n,percent};
}

// INV-012. For each commodity track the initial endowment reconstructed
// from all disjoint accounts, subtracting lifetime production and adding
// lifetime consumption. Credits, including escrow, form a separate system.
export function endowment(p){
  const totals={credits:count(p.credits)+count(p.mission?.reward??0)};
  for(const g of goods)
    totals[g]=count(p.cargo[g]??0)-count(p.produced[g])+count(p.consumed[g]);
  if(p.mission?.good)totals[p.mission.good]+=count(p.mission.qty);
  for(const t of p.transit)totals[t.good]+=count(t.qty);
  for(const m of Object.values(p.markets)){
    totals.credits+=count(m.credits);
    for(const [g,n] of Object.entries(m.stock))totals[g]+=count(n);
  }
  return totals;
}

// A second check independently enumerates each closing endpoint. A
// duplicate transfer, wrong counterparty or reused proof can conserve totals.
function accounts(p){
  check(Object.keys(p.cargo).every(k=>goods.includes(k)),'Unrecognised cargo');
  const a={pilot:count(p.credits),escrow:count(p.mission?.reward??0)};
  for(const port of ports)a[port]=count(p.markets[port].credits);
  for(const g of goods){
    a['hold/'+g]=count(p.cargo[g]??0);
    a['sealed/'+g]=count(p.mission?.good===g?p.mission.qty:0);
    a['made/'+g]=count(p.produced[g]);
    a['used/'+g]=count(p.consumed[g]);
    a['enroute/'+g]=0n;
    for(const port of ports)a[port+'/'+g]=count(p.markets[port].stock[g]);
  }
  const ids=new Set();
  for(const t of p.transit){
    const [,from,to]=spec[t.good];
    check(t.from===from&&t.to===to&&t.qty>0&&a['enroute/'+t.good]===0n,'Incorrect freight route');
    check(t.id===['freight:v1',p.seed,p.day,t.good].join('/')&&!ids.has(t.id),
      'Incorrect freight identity');
    ids.add(t.id);
    a['enroute/'+t.good]=count(t.qty);
  }
  return a;
}

function nextDay(a){
  // End-of-day worksheet, one row per independently supplied lane.
  for(const [g,[,from,to]] of Object.entries(spec)){
    const src=from+'/'+g,dst=to+'/'+g,way='enroute/'+g;
    const delivered=a[dst]+a[way];
    const made=a[src]>=72n?0n:minimum(4n,72n-a[src]);
    const used=minimum(3n,delivered);
    const remaining=delivered-used;
    const sent=minimum(3n,a[src]+made,remaining>18n?0n:18n-remaining);
    a[dst]=remaining;
    a[src]+=made-sent;
    a[way]=sent;
    a['made/'+g]+=made;
    a['used/'+g]+=used;
  }
}

function compare(expected,actual,label){
  for(const k of Object.keys(expected))check(expected[k]===actual[k],
    label+' '+k+' expected '+expected[k]+', got '+actual[k]);
}

export function verify(p,cmd,q,offer=null){
  const a=accounts(p),port=p.station,job=p.mission;
  const change=(src,dst,n)=>{
    check(src!==dst&&n>0n&&n<=a[src],'Invalid transfer from '+src+' to '+dst);
    a[src]-=n;
    a[dst]+=n;
  };
  check(q.rev===p.rev+1&&q.seed===p.seed,'Incorrect revision or world');
  check(q.station===(cmd.type==='flight'?cmd.to:port),'Incorrect destination');
  check(q.day===p.day+Number(cmd.type==='flight'),'Incorrect market day');
  check(q.stats.missions===p.stats.missions+Number(Boolean(job)&&cmd.type==='flight'),
    'Incorrect number of settled jobs');
  switch(cmd.type){
    case 'buy':
    case 'sell':{
      const g=cmd.good,n=count(cmd.qty),sale=cmd.type==='sell';
      const station=port+'/'+g,hold='hold/'+g;
      change(sale?hold:station,sale?station:hold,n);
      change(sale?port:'pilot',sale?'pilot':port,n*quote(p,port,g)[cmd.type]);
      break;
    }
    case 'accept':
      check(!job&&offer.id===cmd.id&&q.mission?.id===cmd.id&&offer.from===port&&
        offer.to===q.mission.to,'Unrecognised contract');
      change(port,'escrow',count(offer.reward));
      if(offer.good)change(port+'/'+offer.good,'sealed/'+offer.good,count(offer.qty));
      break;
    case 'abandon':
      change('escrow',port,count(job.reward));
      if(job.good)change('sealed/'+job.good,port+'/'+job.good,count(job.qty));
      break;
    case 'flight':
      check(cmd.proof===(job?.id??null)&&(!job||job.to===cmd.to),'Incorrect proof');
      if(job){
        change('escrow','pilot',count(job.reward));
        if(job.good)change('sealed/'+job.good,cmd.to+'/'+job.good,count(job.qty));
      }
      nextDay(a);
      break;
    default:throw Error('No oracle for '+cmd.type);
  }
  if(cmd.type==='abandon'||cmd.type==='flight')check(q.mission===null,'Contract still active');
  compare(endowment(p),endowment(q),'Nonconservation');
  compare(a,accounts(q),'Endpoint');
}

export function corpus(seeds=1000,enduranceDays=1000){
  const report={format:'free-vector.economy.v1',status:'FAIL',seeds,enduranceDays,transactions:0,
    refusals:0,contracts:0,prices:0,dispatches:0,deliveries:0,failures:[]};
  const digest=new Bun.CryptoHasher('sha256');
  function run(seed,days){
    let p=newPlayer(seed);
    const shipped=new Set(),settled=new Set();
    function send(cmd,expect=true,offer=null){
      const prior=JSON.stringify(p),out=transact(p,cmd);
      check(JSON.stringify(p)===prior,'Changed input for '+cmd.type);
      check(out.ok===expect,'rev '+p.rev+' '+cmd.type+' expected '+expect+', got '+out.text);
      if(!expect){
        check(JSON.stringify(out.player)===prior,'Failed action changed state');
        report.refusals++;
        return;
      }
      const q=out.player;
      verify(p,cmd,q,offer);
      if(cmd.type==='flight'){
        if(cmd.proof){
          check(!settled.has(cmd.proof),'Duplicate settlement '+cmd.proof);
          settled.add(cmd.proof);
          report.contracts++;
        }
        for(const t of q.transit){
          check(!shipped.has(t.id),'Reused freight '+t.id);
          shipped.add(t.id);
          report.dispatches++;
        }
        report.deliveries+=p.transit.length;
      }
      digest.update(JSON.stringify([cmd,q])+'\n');
      p=q;
      report.transactions++;
    }
    function flight(to){
      return {type:'flight',to,proof:p.mission?.id??null,hp:p.hp,ammo:p.ammo.slice(),
        lost:false,ticks:36000,kills:0};
    }
    function checkPrices(){
      for(const port of ports)for(const g of goods){
        const expected=quote(p,port,g),actual=priceAt(p,port,g);
        check(expected.buy===count(actual.buy)&&expected.sell===count(actual.sell),
          'Quote disagreement '+port+' '+g+' day '+p.day);
        report.prices++;
      }
    }
    if(days){
      // Trade around the seven supplier lanes. Stop trading for the last
      // half to observe producer saturation and steady-state NPC freight.
      for(let i=1;i<=days;i++){
        const good=goods.find(g=>spec[g][1]===p.station),qty=1+i%4;
        if(i<=days/2)send({type:'buy',good,qty});
        send(flight(spec[good][2]));
        if(i<=days/2)send({type:'sell',good,qty});
        if(i%10===0)checkPrices();
      }
      return;
    }
    checkPrices();
    const trade={type:'buy',good:'machinery',qty:1+seed%4};
    send({...trade,qty:99},false);
    send(trade);
    const offer=offers(p)[0],accept={type:'accept',id:offer.id};
    send(accept,true,offer);
    send(accept,false);
    const deliver=flight(offer.to);
    send({...deliver,proof:offer.id+'-stale'},false);
    send(deliver);
    send(deliver,false);
    send({...trade,type:'sell'});
    checkPrices();
    const second=offers(p)[0];
    send({type:'accept',id:second.id},true,second);
    send({type:'abandon'});
    send({type:'abandon'},false);
    send(flight('pad'));
    send(accept,false);
    send(deliver,false); // right port again, but no outstanding job
  }
  for(let seed=0;seed<=seeds;seed++){
    const days=seed===seeds?enduranceDays:0;
    try{run(seed,days)}
    catch(e){report.failures.push({seed,days,message:e.message})}
  }
  report.sha256=digest.digest('hex');
  if(!report.failures.length)report.status='PASS';
  return report;
}

if(import.meta.main){
  const report=corpus();
  console.log(JSON.stringify(report,null,2));
  if(report.status!=='PASS')process.exitCode=1;
}
