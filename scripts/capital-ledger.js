// SPDX-License-Identifier: Apache-2.0
// Synthetic commerce histories. The fixture in the browser voyage is funded
// separately by commodity and recorder runs. No browser timing enters here.
import assert from 'node:assert/strict';
import {newV3} from '../src/career.js';
import {SLOT,galacticLog} from '../src/galactic-log.js';
import {stockAndCash} from '../tests/galactic-ledger.js';
import {funded} from './capital-fixture.js';

const worlds=['cinder','iskra','vesper','aurelia','pelagos','brimstone','noctis'];
// Independent integer oracle. No production quote, price, serial, capacity,
// combat or journal-accounting helper supplies the expected deltas.
const designs=[['shrike',150000,390,48],['longhaul',200000,500,168],['resolute',275000,680,94]];
const fittings=[['shield',12000],['turret',16000],['reactor',9000],['hold',10000]];
const hash=s=>new Bun.CryptoHasher('sha256').update(s).digest('hex');
async function run(i,result,trace){
  const seed=Math.imul(0x9e3779b1,i+1)>>>0;
  const id=seed.toString(16).padStart(32,'0');
  const at=i%7,world=worlds[at],station=world+'East';
  const [hull,price,hp,hold]=designs[i%3],[kit,cost]=fittings[i%4];
  result.worlds[world]++;
  result.hulls[hull]++;
  const disk={value:JSON.stringify({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)}),
    getItem(k){assert.equal(k,SLOT);return this.value;},
    setItem(k,s){assert.equal(k,SLOT);if(this.blocked)throw Error('Quota');this.value=s;}};
  let log=galacticLog(disk,null);
  await log.open(0);
  const player=()=>log.snapshot.player;
  const send=a=>log.commit(log.ticket,a);
  if(at)await send({type:'transfer',id:world});
  await send({type:'charter'});
  const opening=stockAndCash(player());
  const good=Object.keys(player().markets[player().station].stock).find(k=>player().markets[player().station].stock[k]);
  await send({type:'buy',good,qty:1});
  const flight=to=>({type:'flight',to,outpost:to,ammo:player().ammo.slice(),ticks:30000,lost:false,
    proof:null,kills:0,hp:player().hp});
  const buy={type:'capitalBuy',id:hull};
  const deny=async(a,pattern,ticket=log.ticket)=>{
    const raw=log.raw;
    await assert.rejects(log.commit(ticket,a),pattern);
    assert.equal(log.raw,raw);
    assert.equal(disk.value,raw);
    result.refusals++;
  };
  // Public synthetic ledger evidence only. A full packet exercises 64 bounded
  // historical awards with launch-scoped subjects on successive orbital legs.
  await send(flight(world+'West'));
  await deny(buy,/orbital yard/);
  await send(flight(station));
  await deny(buy,/enough credits/);
  for(let j=0;j<12;j++){
    const events=Array.from({length:64},(_,n)=>({kind:'bounty',id:'v1/'+player().rev+'/bounty/synthetic-'+n}));
    const before=player().credits;
    await send({...flight(j%2?station:world+'West'),kills:64,events});
    assert.equal(player().credits-before,64*450);
  }
  const fighter=player(),saved=log.raw;
  assert.deepEqual(stockAndCash(fighter),opening);
  const admit=async(a,expected)=>{
    const before=player(),ticket=log.ticket;
    const receipt=await send(a),after=player();
    assert.equal(receipt.id,id+'/'+(before.rev+1));
    assert.equal(after.rev,before.rev+1);
    assert.equal(receipt.delta,expected);
    assert.equal(after.credits-before.credits,expected);
    for(const port of Object.keys(before.markets))
      assert.equal(before.markets[port].credits-after.markets[port].credits,port===station?expected:0);
    assert.deepEqual(stockAndCash(after),opening);
    assert.equal(after.day,before.day+Number(a.type==='capitalFlight'));
    assert.equal(after.station,station);
    if(a.type!=='capitalFlight')assert.deepEqual(after.transit,before.transit);
    for(const k of ['hull','vessel','cargo','equipment','ammo','hangar','locker','hp','berth'])
      assert.deepEqual(after[k],fighter[k]);
    result.orders++;
    const raw=log.raw;
    assert.deepEqual(await log.commit(ticket,structuredClone(a)),receipt);
    assert.equal(log.raw,raw);
    assert.equal(disk.value,raw);
    result.retries++;
    return ticket;
  };
  const interrupted=async action=>{
    disk.blocked=true;
    await deny(action,/Could not save/);
    disk.blocked=false;
    result.interruptions++;
  };
  await interrupted(buy);
  await admit(buy,-price);
  const serial='capital:v1/'+(fighter.rev+1);
  assert.equal(player().capital.active,serial);
  const ship=()=>player().capital.ships[0];
  assert.deepEqual(ship(),{id:serial,hull,station,hp,upgrades:[]});
  await deny(buy,/Already/);
  await deny({type:'capitalFit',id:'fusion'},/specialist/);
  const fit={type:'capitalFit',id:kit};
  await admit(fit,-cost);
  await deny(fit,/installed/);
  assert.deepEqual(ship().upgrades,[kit]);
  const rev=player().rev,claim='wreck/'+rev+'/raider0';
  const escort=!!(seed&16),damage=1+seed%(hp-1),qty=seed%3;
  const action={type:'capitalFlight',rev,vessel:serial,station,dock:'slip/'+station,diverted:false,
    scenario:'escort',difficulty:['cadet','standard','ace'][i%3],ticks:3500+seed%11001,kills:1,
    hp:hp-damage,escort,salvage:[claim,'wreck/'+rev+'/raider1'].slice(0,qty)};
  const expected=2400*qty+(escort?5000+30*(kit==='hold'?hold*3/2:hold):0);
  await deny({...action,dock:'watch/ark'},/berth/);
  await deny({...action,vessel:fighter.vessel},/launch/);
  await deny({...action,salvage:[claim,claim]},/duplicate/);
  await deny({...action,salvage:['wreck/'+(rev-1)+'/raider0']},/Stale/);
  await interrupted(action);
  const departure=await admit(action,expected);
  result.credited+=expected;
  result.salvage+=qty;
  result.escorts+=Number(escort);
  await deny(action,/launch/);
  await deny({...action,hp:0},/conflict/,departure);
  await deny(action,/invalid order/,{id:'f'.repeat(32),rev});
  await assert.rejects(log.restore(saved),/older/);
  result.refusals++;
  assert.equal(ship().hp,hp-damage);
  const checkpoint=log.raw;
  log=galacticLog(disk,null);
  await log.open(0);
  assert.equal(log.raw,checkpoint);
  assert.equal(player().capital.active,serial);
  assert.deepEqual(ship(),{id:serial,hull,station,hp:hp-damage,upgrades:[kit]});
  const replay=await log.commit(departure,action);
  assert.equal(replay.delta,expected);
  assert.equal(log.raw,checkpoint);
  result.restores++;
  result.reopenedRetries++;
  await admit({type:'capitalRepair'},-6*damage);
  await admit({type:'capitalSell',id:kit},cost*7/10);
  assert.deepEqual(ship().upgrades,[]);
  await admit({type:'capitalBoard',id:fighter.vessel},0);
  assert.equal(player().capital.active,null);
  await admit({type:'capitalBoard',id:serial},0);
  await admit({type:'capitalBoard',id:fighter.vessel},0);
  trace.update(log.raw+'\n');
}

export async function capitalCorpus(count=1000){
  const trace=new Bun.CryptoHasher('sha256');
  const fixture=await funded(),p=fixture.snapshot.player;
  const result={format:'free-vector.capital-ledger.v1',
    scope:'Synthetic receipts, including 12 historical bounty packets per opening. No simulated flight or human time claim.',
    fixture:{source:'evidence/fv-006b/voyage/traded.json',syntheticTradeLegs:90,revision:p.rev,credits:p.credits,
      vessel:p.vessel,station:p.station,bytes:new TextEncoder().encode(fixture.raw).length,sha256:hash(fixture.raw)},
    histories:count,worlds:Object.fromEntries(worlds.map(w=>[w,0])),hulls:Object.fromEntries(designs.map(([h])=>[h,0])),
    orders:0,retries:0,refusals:0,interruptions:0,restores:0,reopenedRetries:0,credited:0,salvage:0,escorts:0};
  for(let i=0;i<count;i++)await run(i,result,trace);
  result.traceSha256=trace.digest('hex');
  result.status='PASS';
  return result;
}
if(import.meta.main)console.log(JSON.stringify(await capitalCorpus(),null,2));
