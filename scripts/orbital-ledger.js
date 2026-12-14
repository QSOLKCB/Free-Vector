// SPDX-License-Identifier: Apache-2.0
// Bun CLI. Synthetic receipts exercise the production journal and its
// storage protocol. Flight path and physical clearance tests run separately.
import assert from 'node:assert/strict';
import {newV3,offers} from '../src/career.js';
import {SLOT,galacticLog,restoreGalactic} from '../src/galactic-log.js';
import {stockAndCash} from '../tests/galactic-ledger.js';

// Independent endpoint model. No production table, pricing, event, freight,
// escrow or treasury helper from the game is used to compute expectations.
const value={water:22,provisions:48,rawore:60,fuel:95,alloys:130,medgel:210,
  machinery:260,crystals:315,cultures:158,circuits:420};
const expectations=[
  ['cinder','fuel','alloys','machinery','rawore'],
  ['iskra','medgel','machinery','water','fuel'],
  ['vesper','circuits','fuel','crystals','rawore'],
  ['aurelia','alloys','provisions','fuel','machinery'],
  ['pelagos','water','circuits','cultures','medgel'],
  ['brimstone','machinery','medgel','alloys','rawore'],
  ['noctis','crystals','fuel','circuits','machinery'],
];
const ports={};
for(const [world,a,b,c,d] of expectations){
  ports[world+'West']=[world+'East',a,b,c];
  ports[world+'East']=[world+'West',b,a,d];
}
const goods=Object.keys(value),ids=Object.keys(ports);
const draw=(seed,n)=>{
  const word=x=>BigInt.asUintN(32,x);
  let h=word((BigInt(seed)+0x9e3779b9n)*2654435761n)^word((BigInt(n)+0x7f4a7c15n)*2246822519n);
  h=word((h^(h>>15n))*2246822519n);
  return Number(h^(h>>13n));
};
function grant(seed,id){
  const [,product,need,imported]=ports[id],stock={};
  for(const g of goods){
    const k=draw(seed,400+10*ids.indexOf(id)+goods.indexOf(g));
    stock[g]=g===product?36+k%10:g===need?3+k%4:g===imported?0:8+k%9;
  }
  return {credits:750000,stock};
}
function price(p,g,sell){
  const id=p.station,[,product,need,imported]=ports[id];
  const basis=g===product?42:g===need?220:g===imported?250:100;
  const h=draw(p.seed+7919*p.day,25+ids.indexOf(id));
  const shock=h%5<3&&goods[(h>>>4)%10]===g?((h&512)?55:175):100;
  const pressure=Math.max(90,100-Math.trunc(p.markets[id].stock[g]/6));
  const cents=BigInt(value[g])*BigInt(basis)*BigInt(shock)*BigInt(pressure);
  const buy=(cents+500000n)/1000000n;
  return Number(sell?(buy*7n)/8n:buy);
}
function auditDispatch(p,q,r){
  const stocks={};
  for(const id of ids)stocks[id]={...p.markets[id].stock};
  const m=p.mission;
  if(m?.kind==='courier')stocks[m.to][m.good]+=m.qty;
  for(const packet of p.transit){
    if(stocks[packet.to])stocks[packet.to][packet.good]+=packet.qty;
  }
  const expected=[];
  for(const from of ids){
    const [to,good,,imported]=ports[from];
    const origin=stocks[from],destination=stocks[to];
    origin[good]+=Math.max(0,Math.min(72-origin[good],4));
    destination[good]=Math.max(0,destination[good]-3);
    origin[imported]=Math.max(0,origin[imported]-4);
    const qty=Math.max(0,Math.min(18-destination[good],origin[good],3));
    if(qty>0){
      origin[good]-=qty;
      const id=['freight:orbit1',p.seed,p.day+1,from,to,good].join('/');
      expected.push({id,from,to,good,qty});
    }
  }
  assert.equal(new Set(q.transit.map(s=>s.id)).size,q.transit.length);
  assert.deepEqual(q.transit.filter(s=>ports[s.from]||ports[s.to]),expected);
  for(const id of ids)assert.deepEqual(q.markets[id].stock,stocks[id]);
  r.orbitalShipments+=expected.length;
}

const seedAt=i=>Math.imul(i+1,0x9e3779b1)>>>0;
async function run(i,r,hash){
  const seed=seedAt(i),id=seed.toString(16).padStart(32,'0');
  const index=i%7,[world,product,,imported]=expectations[index];
  const hub=index?world+'1':'pad',west=world+'West',east=world+'East';
  const start=newV3(seed),opening=stockAndCash(start);
  const disk={value:JSON.stringify({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:start}),
    getItem(){return this.value;},setItem(k,v){
      assert.equal(k,SLOT);
      if(this.blocked)throw Error('Simulated quota failure');
      this.value=v;
    }};
  let log=galacticLog(disk,null);
  await log.open(0);
  const player=()=>log.snapshot.player;
  const flight=(to,outpost)=>({type:'flight',to,ticks:30000,kills:0,hp:player().hp,ammo:player().ammo.slice(),
    proof:player().mission?.id??null,lost:false,...(outpost?{outpost}:{})});
  const claim=()=>({kind:'salvage',id:'v1/'+player().rev+'/salvage/space|'+world+'|ark'});
  async function deny(action,why,ticket=log.ticket){
    const before=log.raw;
    await assert.rejects(log.commit(ticket,action),why);
    assert.equal(disk.value,before);
    assert.equal(log.raw,before);
    assert.equal(JSON.stringify(log.snapshot),before);
    r.refusals++;
  }
  async function send(action,delta=0,account=null,cash=delta){
    const p=player(),ticket=log.ticket,receipt=await log.commit(ticket,action);
    const q=player();
    assert.equal(receipt.id,id+'/'+(p.rev+1));
    assert.equal(receipt.delta,delta);
    assert.equal(q.credits,p.credits+delta);
    assert.equal(q.day,p.day+Number(action.type==='flight'));
    assert.equal(q.vessel,p.vessel);
    assert.equal(q.world,action.type==='transfer'?action.id:p.world);
    if(action.type==='charter'){
      assert.deepEqual(q.network,{version:1,through:p.rev});
      opening.cash+=10500000;
      for(const key of ids){
        const m=grant(seed,key);
        assert.deepEqual(q.markets[key],m);
        for(const g of goods)opening[g]+=m.stock[g];
      }
      for(const key of Object.keys(p.markets))assert.deepEqual(q.markets[key],p.markets[key]);
    }
    for(const key of Object.keys(p.markets))
      assert.equal(q.markets[key].credits,p.markets[key].credits-(key===account?cash:0));
    if(action.type==='flight'&&p.network)auditDispatch(p,q,r);
    if(action.type!=='flight')assert.deepEqual(q.transit,p.transit);
    assert.deepEqual(stockAndCash(q),opening);
    const raw=log.raw;
    assert.equal(disk.value,raw);
    assert.deepEqual(await log.commit(ticket,structuredClone(action)),receipt);
    assert.equal(log.raw,raw);
    r.orders++;
    r.retries++;
    return ticket;
  }
  if(index)await send({type:'transfer',id:world},-100-10*Math.min(index,7-index),'pad');
  // One surface export. Seven different historical hubs at the first calendar day.
  const h=draw(seed,index?7+3*(index-1):0);
  const shock=h%5<3&&goods[(h>>>4)%(index?10:7)]===imported?((h&512)?55:175):100;
  const pressure=100-Math.trunc(player().markets[hub].stock[imported]/6);
  const cost=Math.floor((value[imported]*42*shock*pressure+500000)/1000000);
  await send({type:'buy',good:imported,qty:1},-cost,hub);
  if(i%2)await send(flight(hub,'orbital:v1/'+world));
  await deny(flight(west,west),/Invalid destination/);
  disk.blocked=true;
  await deny({type:'charter'},/Could not save/);
  disk.blocked=false;
  r.interruptions++;
  await send({type:'charter'});
  await deny({type:'charter'},/unchartered/);
  await deny(flight(west),/Missing orbital/);
  await deny(flight(west,east),/Wrong orbital/);
  await deny({...flight(west,west),ticks:1},/Insufficient flight/);
  await send({...flight(west,west),events:[claim()]},320,west);
  assert.deepEqual(player().berth,{domain:'orbit',id:west});
  await deny({...flight(east,east),events:[claim()]},/Duplicate/);
  await deny({type:'transfer',id:world==='cinder'?'iskra':'cinder'},/surface port/);
  const revenue=price(player(),imported,true);
  assert(revenue>cost);
  await send({type:'sell',good:imported,qty:1},revenue,west);
  await deny({type:'buy',good:product,qty:15},/cargo space/);
  const paid=price(player(),product,false);
  await send({type:'buy',good:product,qty:1},-paid,west);
  const jobAt=kind=>offers(player()).find(o=>o.kind===kind);
  const book=async job=>{
    const fares={courier:1850,survey:1700,salvage:2150,patrol:2600};
    const issuer=world==='iskra'||world==='noctis'?'reach':'union';
    assert.equal(job.faction,issuer);
    assert.equal(job.to,east);
    assert.equal(job.reward,fares[job.kind]+240+6*player().rep[issuer]);
    if(job.kind==='courier')assert.deepEqual([job.good,job.qty],[product,4]);
    await send({type:'accept',id:job.id},0,west,job.reward);
  };
  const first=jobAt('courier');
  await book(first);
  await deny({...flight(east,east),lost:true},/No valid arrival/);
  await send({type:'abandon'},0,west,-first.reward);
  await deny({type:'accept',id:first.id},/Offer expired/);
  const kind=['courier','survey','salvage','patrol'][i%4],job=jobAt(kind);
  await book(job);
  await deny(flight(hub),/assigned gate/);
  await deny({...flight(east,east),proof:first.id},/receipt mismatch/);
  if(kind==='patrol')await deny(flight(east,east),/requires an intercept/);
  const leg={...flight(east,east),kills:Number(kind==='patrol')};
  disk.blocked=true;
  await deny(leg,/Could not save/);
  disk.blocked=false;
  r.interruptions++;
  const ticket=await send(leg,job.reward,null,0);
  assert.equal(player().stats.missions,1);
  assert.equal(player().mission,null);
  r.settled[kind]++;
  await deny({...leg,ticks:30001},/conflict/,ticket);
  await deny(leg,/No departure/);
  const received=price(player(),product,true);
  assert(received>paid);
  await send({type:'sell',good:product,qty:1},received,east);
  const raw=log.raw;
  log=galacticLog(disk,null);
  await log.open(0);
  assert.equal(log.raw,raw);
  assert.deepEqual(player().berth,{domain:'orbit',id:east});
  assert.equal(player().station,east);
  assert.equal(player().stats.missions,1);
  const copy=JSON.parse(raw);
  copy.player.markets[east].stock[product]++;
  await assert.rejects(log.restore(JSON.stringify(copy)),/verification/);
  assert.equal(log.raw,raw);
  await send(flight(hub));
  assert(!player().berth);
  assert.equal(JSON.stringify(await restoreGalactic(log.raw)),log.raw);
  r.restores+=2;
  hash.update(log.raw+'\n');
  r.worlds[world]=(r.worlds[world]??0)+1;
}

export async function corpus(n=1000){
  const hash=new Bun.CryptoHasher('sha256');
  const result={format:'free-vector.network-ledger.v1',scope:'Synthetic journal histories with independent endpoint accounting',
    histories:n,worlds:{},orders:0,retries:0,refusals:0,interruptions:0,restores:0,orbitalShipments:0,
    settled:{courier:0,survey:0,salvage:0,patrol:0},failures:[]};
  for(let i=0;i<n;i++){
    try{await run(i,result,hash);}
    catch(error){result.failures.push({index:i,seed:seedAt(i),error:error.message,where:error.stack?.split('\n').find(s=>s.includes('orbital-ledger.js'))?.trim()});}
  }
  return {...result,sha256:hash.digest('hex'),status:result.failures.length?'FAIL':'PASS'};
}
if(import.meta.main){
  const report=await corpus();
  console.log(JSON.stringify(report,null,2));
  if(report.failures.length)process.exitCode=1;
}
