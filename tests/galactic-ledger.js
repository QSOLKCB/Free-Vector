// SPDX-License-Identifier: Apache-2.0
// Independent endpoint oracle for FV-006. Uses the public event calendar
// but no production, lane, carrier, freight or quote functions from the game.
// Flights here are synthetic transaction receipts. Physical routes are
// qualified separately. Run with bun tests/galactic-ledger.js.
import {newV2,promoteFleet,transact,offers,marketEvent} from '../src/career.js';

const ring=['cinder','iskra','vesper','aurelia','pelagos','brimstone','noctis'];
const value={water:22,provisions:48,rawore:60,fuel:95,alloys:130,medgel:210,machinery:260,
  crystals:315,cultures:158,circuits:420};
const specialties={
  iskra:['water','fuel','rawore'],vesper:['crystals','rawore','provisions'],
  aurelia:['fuel','machinery','provisions'],pelagos:['cultures','medgel','provisions'],
  brimstone:['alloys','rawore','fuel'],noctis:['circuits','machinery','rawore'],
};
const imports={yard:'circuits',iskra1:'machinery',iskra2:'machinery',vesper1:'alloys',
  aurelia1:'water',aurelia2:'circuits',pelagos1:'fuel',brimstone1:'cultures',
  noctis1:'crystals',noctis2:'medgel'};
const route={
  pad:['machinery','outpost'],outpost:['provisions','pool'],pool:['water','magma'],
  magma:['fuel','ruin'],ruin:['rawore','yard'],yard:['alloys','reach'],reach:['medgel','pad'],
};
for(const [world,[a,b,c]] of Object.entries(specialties)){
  route[world+1]=[a,world+2];
  route[world+2]=[b,world+3];
  route[world+3]=[c,world+1];
}
function require(ok,message){if(!ok)throw Error(message);}
function same(actual,expected,label){
  require(JSON.stringify(actual)===JSON.stringify(expected),label+' disagrees');
}
function ticket(p,id){
  const d=Math.abs(ring.indexOf(p.world)-ring.indexOf(id));
  return [0,110,120,130,130,120,110][d]+2*Object.values(p.cargo).reduce((s,x)=>s+x,0);
}
function quote(p,good,buy){
  const s=p.station,stock=p.markets[s].stock[good];
  const percent=imports[s]===good?250:route[s][0]===good?42:
    Object.values(route).some(([g,to])=>g===good&&to===s)?220:100;
  const event=marketEvent(p.seed,s,p.day);
  const daily=event?.good===good?event.percent:100;
  const pressure=Math.max(90,100-Math.trunc(stock/6));
  const price=(BigInt(value[good])*BigInt(percent)*BigInt(daily)*BigInt(pressure)+500000n)/1000000n;
  return Number(buy?price:price*7n/8n);
}
export function stockAndCash(p){
  const balance={cash:p.credits+(p.mission?.reward??0)};
  for(const g in value)balance[g]=(p.cargo[g]??0)+p.consumed[g]-p.produced[g];
  if(p.mission?.kind==='courier')balance[p.mission.good]+=p.mission.qty;
  for(const lot of p.transit)balance[lot.good]+=lot.qty;
  for(const m of Object.values(p.markets)){
    balance.cash+=m.credits;
    for(const g in value)balance[g]+=m.stock[g];
  }
  return balance;
}

function rollDay(p,after){
  p.day++;
  for(const {good,to,qty} of p.transit)p.markets[to].stock[good]+=qty;
  const scheduled=new Map();
  for(const [port,[good,to]] of Object.entries(route)){
    const producer=p.markets[port].stock;
    const consumer=p.markets[to].stock;
    const made=producer[good]>72?0:Math.min(72-producer[good],4);
    const eaten=consumer[good]>=3?3:consumer[good];
    p.produced[good]+=made;
    p.consumed[good]+=eaten;
    producer[good]+=made;
    consumer[good]-=eaten;
    const qty=Math.max(0,Math.min(18-consumer[good],producer[good],3));
    if(!qty)continue;
    producer[good]-=qty;
    const key=/[123]$/.test(port)?['freight:v3',p.seed,p.day,port,to,good]:['freight:v1',p.seed,p.day,good];
    scheduled.set(key.join('/'),[port,to,good,qty]);
  }
  for(const [port,good] of Object.entries(imports)){
    const stock=p.markets[port].stock;
    const used=Math.min(stock[good],4);
    p.consumed[good]+=used;
    stock[good]-=used;
  }
  for(const {id,from,to,good,qty} of after.transit){
    same([from,to,good,qty],scheduled.get(id),'freight '+id);
    scheduled.delete(id);
  }
  require(!scheduled.size,'missing dispatch');
}
export function verify(before,action,after,job){
  const p=structuredClone(before),here=p.markets[p.station];
  const {type,id,good,qty}=action;
  if(type==='buy'||type==='sell'){
    const change=type==='buy'?qty:-qty;
    const price=quote(p,good,type==='buy');
    p.credits-=change*price;
    here.credits+=change*price;
    p.cargo[good]=(p.cargo[good]??0)+change;
    if(!p.cargo[good])delete p.cargo[good];
    here.stock[good]-=change;
  }else if(type==='transfer'){
    const cost=ticket(p,id);
    here.credits+=cost;
    p.credits-=cost;
    p.world=id;
    p.station=id==='cinder'?'pad':id+1;
  }else if(type==='accept'){
    const [product,dest]=route[p.station];
    require(job.kind==='courier'&&job.good===product&&job.to===dest,'nonlocal freight job');
    p.mission=job;
    here.credits-=job.reward;
    here.stock[job.good]-=job.qty;
  }else if(type==='flight'){
    p.station=action.to;
    if(p.mission){
      p.markets[p.station].stock[p.mission.good]+=p.mission.qty;
      p.credits+=p.mission.reward;
      p.mission=null;
    }
    rollDay(p,after);
  }else throw Error('Unexpected command');
  if(type!=='flight')same(after.transit,p.transit,'premature dispatch');
  require(after.rev===before.rev+1,'revision');
  for(const key of ['station','world','credits','day','mission','cargo','markets','vessel','hp','ammo',
    'equipment','hangar','locker','produced','consumed'])same(after[key],p[key],key);
}
export const flight=(p,to)=>({type:'flight',to,ticks:7200,proof:p.mission?.id??null,
  hp:p.hp,ammo:p.ammo.slice(),kills:0,lost:false,...(to===p.station?{returned:true}:{})});

export function corpus(n=1000){
  const report={seeds:n,orders:0,refusals:0,transfers:0,arrivals:0,scheduled:0,worlds:{},failures:[]};
  for(let i=0;i<n;i++){
    const seed=Math.imul(i,0x9e3779b1)>>>0;
    try{
      const old=newV2(seed);
      const v2=transact(old,flight(old,'pad')).player;
      require(v2.transit.length===7,'legacy freight');
      let p=promoteFleet(v2);
      const opening=stockAndCash(p);
      require(opening.cash===25002500,'initial cash');
      function send(order,job){
        const result=transact(p,order);
        require(result.ok,result.text);
        verify(p,order,result.player,job);
        p=result.player;
        same(stockAndCash(p),opening,'conservation');
        report.orders++;
        if(order.type==='transfer')report.transfers++;
        if(order.type==='flight'){
          report.arrivals++;
          report.scheduled+=p.transit.length;
        }
      }
      function refuse(order){
        const before=JSON.stringify(p),result=transact(p,order);
        require(!result.ok&&result.player===p&&JSON.stringify(p)===before,'refusal mutated state');
        report.refusals++;
      }
      const world=ring[1+i%6],next=ring[(i+2)%7]===world?'cinder':ring[(i+2)%7];
      report.worlds[world]=(report.worlds[world]??0)+1;
      const qty=1+i%6;
      send({type:'buy',good:'machinery',qty});
      send({type:'transfer',id:world});
      refuse({type:'transfer',id:world});
      send({type:'sell',good:'machinery',qty});
      const good=specialties[world][0];
      send({type:'buy',good,qty:2});
      const job=offers(p).find(j=>j.kind==='courier');
      send({type:'accept',id:job.id},job);
      refuse({type:'transfer',id:next});
      refuse(flight(p,'pad'));
      const leg=flight(p,job.to);
      send(leg);
      refuse(leg);
      send({type:'sell',good,qty:2});
      send({type:'transfer',id:next});
      send(flight(p,p.station));
    }catch(error){
      report.failures.push({seed,message:error.message});
    }
  }
  report.status=report.failures.length?'FAIL':'PASS';
  return report;
}
if(import.meta.main){
  const report=corpus();
  console.log(JSON.stringify(report,null,2));
  if(report.failures.length)process.exitCode=1;
}
