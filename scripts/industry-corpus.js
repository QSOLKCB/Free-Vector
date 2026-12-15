// SPDX-License-Identifier: Apache-2.0
// Synthetic journal histories, not physical flights. Each seed goes through
// extraction, two refining jobs, manufacturing, delivery and NPC consumption.
// Fixed integer recipe and route oracles below are independent of the game.
import assert from 'node:assert/strict';
import {newV3} from '../src/career.js';
import {galacticLog,SLOT} from '../src/galactic-log.js';
import {depositsFor} from '../src/deposits.js';
import {industryDesk} from '../src/industry.js';
import {stockAndCash} from '../tests/galactic-ledger.js';

const ring=['cinder','iskra','vesper','aurelia','pelagos','brimstone','noctis'];
const raws=['iron','ice','cobalt','crystal'];
const intermediate=['steel','coolant','cathode','lens'],processFees=[64,70,96,145];
const products=['truss','pump','cell','array'],factoryFees=[140,190,230,380];
const inputs=[[0,0],[0,1],[1,2],[3,2]];
const hash=raw=>new Bun.CryptoHasher('sha256').update(raw).digest('hex');
const tally=(table,key,n=1)=>table[key]=(table[key]??0)+n;
const counters=keys=>Object.fromEntries(keys.map(k=>[k,0]));

async function run(n,result,trace){
  const seed=Math.imul(n+1,0x9e3779b1)>>>0, id=seed.toString(16).padStart(32,'0');
  const disk={
    value:JSON.stringify({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)}),
    getItem(key){assert.equal(key,SLOT);return this.value;},
    setItem(key,s){assert.equal(key,SLOT);if(this.blocked)throw Error('Quota');this.value=s;}
  };
  let journal=galacticLog(disk,null);
  await journal.open(0);
  const player=()=>journal.snapshot.player;
  const book=()=>player().industry;
  const send=a=>journal.commit(journal.ticket,a);
  const no=async (action,pattern,ticket=journal.ticket)=>{
    const raw=journal.raw,before=player();
    await assert.rejects(journal.commit(ticket,action),pattern);
    assert.equal(disk.value,raw);
    assert.equal(journal.raw,raw);
    assert.equal(player(),before);
    result.refusals++;
  };
  await send({type:'charter'});
  await send({type:'industry'});
  await send({type:'equip',id:'cutter'});
  const w=n%7,world=ring[w],orbital=n%2===0;
  const hub=w?world+'1':'pad',station=orbital?world+'East':hub;
  const next=orbital?world+'West':w?world+'2':'outpost';
  const focus=(orbital?[0,0,2,0,2,0,2]:[0,3,2,1,0,3,2])[w];
  if(w)await send({type:'transfer',id:world});
  result.worlds[world]++;
  const opening=stockAndCash(player());
  const step=async (action,delta=0,escrow=0,interrupt=false)=>{
    const before=player(),ticket=journal.ticket;
    if(interrupt){
      disk.blocked=true;
      await no(action,/Could not save/);
      disk.blocked=false;
      tally(result.interruptions,action.type);
    }
    const receipt=await send(action);
    assert.equal(receipt.id,id+'/'+(before.rev+1));
    assert.equal(receipt.delta,delta);
    assert.equal(player().credits-before.credits,delta);
    for(const k of Object.keys(before.markets))
      assert.equal(before.markets[k].credits-player().markets[k].credits,k===before.station?delta+escrow:0);
    const totals=stockAndCash(player());
    totals.cash+=book().contract?.pay??0;
    assert.deepEqual(totals,opening);
    const raw=journal.raw;
    assert.deepEqual(await journal.commit(ticket,structuredClone(action)),receipt);
    assert.equal(disk.value,raw);
    assert.equal(journal.raw,raw);
    result.retries++;
    return ticket;
  };

  const flight=()=>({type:'flight',to:station,ticks:100000,hp:player().hp,ammo:player().ammo.slice(),
    lost:false,kills:0,proof:null,...(orbital?{outpost:station}:{}),...(player().station===station?{returned:true}:{})});
  const sites=depositsFor(world,seed).filter(s=>s.domain===(orbital?'orbit':'surface'));
  const pair=inputs[focus],extra=[0,1,2].find(x=>!pair.includes(x));
  const cuts={};
  for(const index of pair)tally(cuts,raws[index],3);
  const last=raws[extra],finalCut=[3,6,9,9][n%4],lost=[0,3,1,3][n%4];
  cuts[last]=finalCut;
  const lots=Object.entries(cuts).map(([good,cut])=>{
    const site=sites.find(s=>s.mineral===good);
    assert.ok(site.initial>=cut);
    return {id:site.id,cut,taken:cut-(good===last?lost:0)};
  });
  const {rev,vessel}=player();
  const landing={...flight(),mining:{rev,vessel,lots}};
  await no({...landing,mining:{rev,vessel,lots:[lots[0],lots[0]]}},/repeated/);
  await no({...landing,mining:{rev,vessel,lots:[{...lots[0],taken:lots[0].cut+1}]}},/Invalid cut/);
  const origin=await step(landing,0,0,true);
  await no(landing,/launch|return marker|departure/);
  await no({...landing,ticks:99999},/conflict/,origin);
  const expected={...cuts,[last]:finalCut-lost};
  assert.deepEqual(book().spent,Object.fromEntries(lots.map(l=>[l.id,l.cut])));
  assert.deepEqual(book().mined,cuts);
  assert.deepEqual(book().hold,expected);
  assert.deepEqual(book().lost,lost?{[last]:lost}:{});
  result.extractionHistories++;
  if(lost===1)result.partial++;
  result.writtenOff+=lost;

  const good=products[focus];
  result.products[good]++;
  const offer=industryDesk(player()).offers.find(o=>o.good===good);
  const due=offer.pay;
  assert.equal(offer.qty,1);
  await step({type:'pledge',id:offer.id},0,due);
  const fulfil={type:'fulfil',id:offer.id};
  await no(fulfil,/Complete/);
  const output={},used={};
  for(const index of pair){
    await step({type:'process',good:intermediate[index]},-processFees[index],0,true);
    expected[raws[index]]-=2;
    assert.deepEqual(book().hold,expected);
    tally(used,raws[index],2);
    tally(output,intermediate[index]);
  }
  if(!orbital)await no({type:'process',good:intermediate[extra]},/occupied/);
  const collect=id=>({type:'collect',id});
  await no(collect(book().jobs[0].id),/production/);
  await step({type:'shift'},-40);
  for(const job of book().jobs.slice().reverse()){
    const claim=collect(job.id);
    await step(claim,0,0,true);
    await no(claim,/Unknown/);
    tally(expected,job.good);
    assert.deepEqual(book().hold,expected);
  }
  assert.deepEqual(book().made,output);
  assert.deepEqual(book().used,used);
  await step({type:'process',good},-factoryFees[focus],0,true);
  for(const item in output)delete expected[item];
  assert.deepEqual(book().hold,expected);
  const claim=collect(book().jobs[0].id);
  await step({type:'shift'},-40);
  await no(claim,/production/);
  await step({type:'shift'},-40);
  await step(claim,0,0,true);
  assert.deepEqual(book().used,{...used,...output});
  assert.deepEqual(book().made,{...output,[good]:1});
  assert.deepEqual(book().hold,{...expected,[good]:1});
  assert.equal(book().jobs.length,0);
  result.productionHistories++;

  await step(fulfil,due,-due,true);
  await no(fulfil,/Expired/);
  assert.equal(book().contract,null);
  assert.deepEqual(book().hold,expected);
  const unit=industryDesk(player()).prices[last];
  await step({type:'deliver',good:last,qty:1},unit,0,true);
  if(!--expected[last])delete expected[last];
  assert.deepEqual(book().hold,expected);
  const sold={[good]:1,[last]:1};
  assert.deepEqual(book().stock,{[station]:sold});
  await step(flight());
  assert.deepEqual(book().stock,{});
  assert.deepEqual(book().transit,[good,last].map(g=>({
    id:['works:v1',seed,5,station,next,g].join('/'),from:station,to:next,good:g,qty:1
  })));
  await step(flight());
  assert.deepEqual(book().transit,[]);
  assert.deepEqual(book().consumed,sold);
  assert.deepEqual(book().hold,expected);
  result.economicHistories++;
  const raw=journal.raw;
  journal=galacticLog(disk,null);
  await journal.open(0);
  await journal.commit(origin,landing);
  assert.equal(journal.raw,raw);
  assert.equal(disk.value,raw);
  result.restored++;
  trace.push(hash(raw));
}

export async function corpus(count=1000){
  const trace=[],result={seeds:count,kind:'synthetic journal receipts',worlds:counters(ring),
    products:counters(products),extractionHistories:0,productionHistories:0,economicHistories:0,
    partial:0,writtenOff:0,interruptions:{},retries:0,refusals:0,restored:0};
  for(let i=0;i<count;i++)await run(i,result,trace);
  return {...result,traceSha256:hash(trace.join('\n')+'\n')};
}
if(import.meta.main)console.log(JSON.stringify(await corpus(),null,2));
