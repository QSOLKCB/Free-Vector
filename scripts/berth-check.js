// SPDX-License-Identifier: Apache-2.0
// Bun CLI. Synthetic swept-arrival receipts isolate journal and ledger
// semantics. The browser and flight corpora test real trajectories separately.
import assert from 'node:assert/strict';
import { newV3, offers } from '../src/career.js';
import { galacticLog, restoreGalactic, SLOT } from '../src/galactic-log.js';
import { stockAndCash, verify } from '../tests/galactic-ledger.js';

const worlds=['cinder','iskra','vesper','aurelia','pelagos','brimstone','noctis'];
const kits=['echo','ripple','nova','surge','aegis','ember','vortex'];
const seedAt=i=>Math.imul(i+1,2654435761)>>>0;
const event=(p,kind,subject)=>({kind,id:'v1/'+p.rev+'/'+kind+'/'+subject});
const arrive=p=>({type:'flight',to:p.station,hp:p.hp,ammo:p.ammo.slice(),ticks:12000,
  kills:0,lost:false,proof:null});

async function scenario(index,r,trace){
  const seed=seedAt(index), id=seed.toString(16).padStart(32,'0');
  const world=worlds[index%7], hub=index%7?world+'1':'pad', outpost='orbital:v1/'+world;
  const disk={getItem(){return this.value;},setItem(k,v){
    if(this.blocked)throw Error('Simulated quota exhaustion');
    assert.equal(k,SLOT); this.value=v;
  }};
  // Supply only the deterministic public genesis. The actual reader
  // reconstructs and compares it before any commands may run.
  disk.value=JSON.stringify({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)});
  let log=galacticLog(disk,null);
  await log.open(seed);
  const current=()=>log.snapshot.player, opening=stockAndCash(current());
  assert.equal(opening.cash,25002500);
  function check(){
    const p=current();
    assert.equal(p.vessel,'airframe:v2/0');
    assert.equal(p.hull,'kestrel');
    assert.equal(log.snapshot.id,id);
    assert.deepEqual(stockAndCash(p),opening);
    assert.equal(Object.keys(p.markets).length,25);
    assert.equal(disk.value,log.raw);
  }
  async function refused(ticket,order,why){
    const before=log.raw;
    await assert.rejects(log.commit(ticket,order),why);
    assert.equal(log.raw,before);
    check();
    r.refusals++;
  }
  // Independent endpoint model. Production, consumption and every freight
  // ID are checked by the historical oracle after removing just the flight's
  // payment and damage from an independent copy of the closing accounts.
  async function send(order,delta,account){
    const p=current(), ticket=log.ticket;
    const receipt=await log.commit(ticket,order);
    const q=current(), saved=log.raw;
    assert.equal(receipt.id,id+'/'+(p.rev+1));
    assert.equal(q.rev,p.rev+1);
    if(delta!==undefined){
      assert.equal(q.credits,p.credits+delta);
      assert.equal(receipt.delta,delta);
      for(const port in p.markets)
        assert.equal(q.markets[port].credits,p.markets[port].credits-(port===account?delta:0));
    }
    if(order.type==='flight'){
      const normal=structuredClone(q);
      normal.credits-=delta;
      normal.markets[account].credits+=delta;
      normal.hp=p.hp;
      normal.ammo=p.ammo;
      verify(p,order,normal);
      assert.equal(q.hp,order.hp);
      assert.deepEqual(q.ammo,order.ammo);
      r.flights++;
    }else if(order.type==='repair'||order.type==='resupply'){
      assert.equal(q.day,p.day);
      assert.deepEqual(q.transit,p.transit);
      assert.deepEqual(q.cargo,p.cargo);
      assert.deepEqual(q.berth,p.berth);
      r.services++;
    }else verify(p,order,q);
    check();
    assert.deepEqual(await log.commit(ticket,structuredClone(order)),receipt);
    assert.equal(log.raw,saved);
    r.retries++;
    return ticket;
  }

  const qty=1+index%4;
  await send({type:'buy',good:'machinery',qty});
  if(index%7)await send({type:'transfer',id:world});
  const p=current(), damage=1+index%57, rounds=1+index%30;
  const staticClaim=(p,kind)=>event(p,kind,'space|'+world+'|'+kind);
  const intercept=event(p,'bounty','patrol:'+index);
  const events=[intercept,event(p,'salvage','wreck:patrol:'+index),
    ...['survey','salvage','cache'].map(kind=>staticClaim(p,kind))];
  const climb={...arrive(p),outpost,hp:100-damage,kills:1,events};
  climb.ammo[4]-=rounds;
  await refused(log.ticket,{...climb,ticks:1},/Insufficient flight/);
  await refused(log.ticket,{...climb,outpost:'orbital:v1/'+worlds[(index+1)%7]},/Wrong orbital/);
  await refused(log.ticket,{...climb,events:[...events,intercept]},/Duplicate/);
  disk.blocked=true;
  await refused(log.ticket,climb,/Could not save/);
  disk.blocked=false;
  r.interruptions++;
  const ticket=await send(climb,450+320+1100+320,hub);
  const checkpoint=log.raw;
  log=galacticLog(disk,null);
  await log.open(0);
  assert.equal(log.raw,checkpoint);
  const orbit=current();
  assert.equal(orbit.station,hub);
  assert.deepEqual(orbit.berth,{domain:'orbit',id:outpost});
  assert.deepEqual(orbit.discoveries,['survey','salvage','cache'].map(k=>'space|'+world+'|'+k));
  assert.deepEqual(orbit.recovered,[kits[index%7]]);
  assert.deepEqual(offers(orbit),[]);
  assert.equal(orbit.stats.flights,1);
  assert.equal(orbit.stats.kills,1);
  assert.deepEqual(await log.commit(ticket,climb),log.snapshot.entries.at(-1));
  assert.equal(log.raw,checkpoint);
  r.retries++;
  r.restores++;
  await refused(ticket,{...climb,kills:2},/conflict/);
  await refused(log.ticket,{...arrive(orbit),events:[staticClaim(orbit,'cache')]},/Duplicate/);
  await refused(log.ticket,{type:'sell',good:'machinery',qty},/Surface service/);
  await refused(log.ticket,{type:'transfer',id:'iskra'},/Surface service/);
  await send({type:'repair'},-4*damage,hub);
  await send({type:'resupply'},-4*rounds,hub);
  assert.equal(current().hp,100);
  assert.equal(current().ammo[4],30);
  const back=arrive(current());
  await send(back,0,hub);
  assert(!Object.hasOwn(current(),'berth'));
  assert.equal(current().day,2);
  assert.equal(current().station,hub);
  assert.deepEqual(current().cargo,{machinery:qty});
  assert.equal(JSON.stringify(await restoreGalactic(log.raw)),disk.value);
  r.restores++;
  trace.update(log.raw+'\n');
  r.worlds[world]=(r.worlds[world]??0)+1;
}

export async function corpus(n=1000){
  const trace=new Bun.CryptoHasher('sha256');
  const r={format:'free-vector.berth.v1',scope:'synthetic settlement and journal replay',scenarios:n,
    worlds:{},flights:0,services:0,refusals:0,retries:0,interruptions:0,restores:0,failures:[]};
  for(let i=0;i<n;i++){
    try{await scenario(i,r,trace);}
    catch(e){r.failures.push({index:i,seed:seedAt(i),reason:e.message});}
  }
  return {...r,sha256:trace.digest('hex'),status:r.failures.length?'FAIL':'PASS'};
}
if(import.meta.main){
  const result=await corpus();
  console.log(JSON.stringify(result,null,2));
  if(result.failures.length)process.exitCode=1;
}
