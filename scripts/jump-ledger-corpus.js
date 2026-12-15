// SPDX-License-Identifier: Apache-2.0
// Synthetic transaction histories. Frame samples here are constructed test
// inputs. The flight corpus and packaged voyage exercise actual flight ticks.
import assert from 'node:assert/strict';
import {newPlayer,newV2,newV3,transact} from '../src/career.js';
import {SLOT as V1} from '../src/pilot-log.js';
import {SLOT as V2} from '../src/fleet-log.js';
import {SLOT,galacticLog,restoreGalactic,sourceJournal} from '../src/galactic-log.js';
import {activeCapital} from '../src/capital-ledger.js';
import {jumpDesk} from '../src/jump-ledger.js';
import {SYSTEMS,gateFor,mapFrame} from '../src/stellar.js';
import {stockAndCash} from '../tests/galactic-ledger.js';

export function apply(p,action){
  const result=transact(p,action);
  assert.ok(result.ok,action.type+' · '+result.text);
  return result.player;
}
export const toYard=p=>({type:'flight',to:'cinderEast',outpost:'cinderEast',ticks:30000,
  hp:p.hp,ammo:p.ammo.slice(),kills:0,proof:null,lost:false});
export function establish(seed){
  let p=apply(newV3(seed),{type:'charter'});
  p=apply(p,toYard(p));
  return apply(p,{type:'jumpCharter'});
}

export function arrival(p,to,{site=null,danger=null}={}){
  const from=p.jump.system,gate=gateFor(from,to),exit=gateFor(to,from);
  const n=gate.normal,ship=activeCapital(p);
  const crossing={tick:5000,pos:gate.pos.map((x,i)=>x+n[i]/2),previous:gate.pos.map((x,i)=>x-n[i]/2),
    vel:n.map(x=>x*120),q:n[0]?[0,-1/Math.sqrt(5),0,2/Math.sqrt(5)]:[0,0,0,1],fuel:100};
  const samples={
    launch:{tick:0,pos:[0,0,0]},clear:{tick:600,pos:[0,0,-605]},
    gate:crossing,exit:{tick:5180,...mapFrame(gate,crossing),fuel:100},
    released:{tick:5700,pos:exit.pos.map((x,i)=>x-700*exit.normal[i])},
    discoveries:site?[{tick:9000,pos:[...site.pos]}]:[],
    dock:{tick:13000,pos:[0,0,.5],previous:[0,0,-.5],vel:[0,0,120],q:[0,1,0,0],fuel:100}
  };
  if(danger)samples.guard=danger==='escort'?[1150,1190,1230].map(t=>({
    tick:samples.exit.tick+t,pos:[0,0,-3500],q:[0,Math.SQRT1_2,0,Math.SQRT1_2]})):[];
  const receipt={version:1,rev:p.rev,from,to,vessel:ship?.id??p.vessel,hp:(ship??p).hp,
    discoveries:site?[site.id]:[],escort:danger==='escort',convoyLost:danger==='lost',
    contract:p.jump.contract?.id??null,difficulty:danger?'frontier':'peaceful',
    gate:gate.id,exit:exit.id,berth:SYSTEMS[to].station.id,samples};
  return {type:'jumpFlight',rev:p.rev,receipt};
}

// Extend the independent FV-006 stock/treasury oracle to count all physical
// custodians once, adding losses back and including prepaid funds in escrow.
export function accounts(p){
  const total=stockAndCash(p),j=p.jump;
  total.cash+=p.industry?.contract?.pay??0;
  if(!j)return total;
  for(const market of Object.values(j.markets)){
    total.cash+=market.credits;
    for(const [good,qty] of Object.entries(market.stock))total[good]+=qty;
  }
  for(const [good,qty] of Object.entries(j.lost))total[good]+=qty;
  for(const lot of j.transit){
    total.cash+=lot.value;
    total[lot.good]+=lot.qty;
  }
  if(j.contract){
    const {reward,value,good,qty}=j.contract;
    total.cash+=reward+value;
    if(qty)total[good]+=qty;
  }
  return total;
}

const market=(p,id)=>id==='reach'?p.markets.cinderEast:p.jump.markets[id];
const fee={reach:{lyra:40},lyra:{reach:0,veil:60},veil:{lyra:0}};
const valuation={alloys:130,fuel:95,circuits:420};
function economics(seed,report,trace){
  let p=establish(seed);
  const initial=accounts(p),ids=new Set();
  function step(action){
    p=apply(p,action);
    assert.deepEqual(accounts(p),initial);
  }
  function trade(type,good,qty){
    const pilot=p,here=p.jump.system,row=jumpDesk(p,here).goods.find(r=>r.good===good);
    const amount=type==='jumpBuy'?qty:-qty,delta=amount*(amount>0?row.buy:row.sell);
    step({type,good,qty});
    assert.equal(p.credits,pilot.credits-delta);
    assert.equal(market(p,here).credits,market(pilot,here).credits+delta);
    assert.equal(market(p,here).stock[good],row.stock-amount);
    assert.equal(p.cargo[good]??0,row.held+amount);
  }
  function book(to,kind,cancel=false){
    const before=p,from=p.jump.system;
    const job=jumpDesk(p,to).offers.find(o=>o.kind===kind);
    assert.ok(job);
    step({type:'jumpBook',id:job.id});
    assert.equal(market(p,to).credits,market(before,to).credits-job.reward-job.value);
    if(job.qty)assert.equal(market(p,from).stock[job.good],market(before,from).stock[job.good]-job.qty);
    if(cancel){
      step({type:'jumpCancel'});
      assert.deepEqual(p.jump,before.jump);
      assert.deepEqual(p.markets,before.markets);
      report.cancellations++;
    }else report[kind]++;
  }
  function cross(to,site=null,danger=null){
    const before=p,{system:from,transit,contract}=before.jump;
    const balance={};
    for(const id in SYSTEMS)balance[id]=market(before,id).credits;
    balance[from]+=fee[from][to]+(contract?.value??0);
    const survey=(site?.reward??0)+(danger==='escort'?460:0);
    balance[to]-=survey;
    let lost=0;
    for(const lot of transit){
      assert.ok(!ids.has(lot.id));
      ids.add(lot.id);
      assert.equal(lot.value,valuation[lot.good]*lot.qty);
      const failed=danger==='lost'&&lot.from===from&&lot.to===to;
      balance[failed?lot.to:lot.from]+=lot.value;
      if(failed)lost++;
    }
    const ticket=arrival(p,to,{site,danger});
    step(ticket);
    assert.equal(p.jump.contract,null);
    assert.equal(p.credits,before.credits-fee[from][to]+(contract?.reward??0)+survey);
    assert.equal(p.jump.delivered-before.jump.delivered,transit.length-lost);
    assert.equal(p.jump.arrivals,before.jump.arrivals+1);
    assert.equal(p.jump.escorts,before.jump.escorts+Number(danger==='escort'));
    assert.equal(p.day,before.day+1);
    assert.deepEqual(p.cargo,before.cargo);
    assert.deepEqual(p.ammo,before.ammo);
    for(const lot of p.jump.transit){
      assert.ok(!ids.has(lot.id));
      balance[lot.to]-=lot.value;
    }
    for(const id in SYSTEMS)assert.equal(market(p,id).credits,balance[id]);
    assert.equal(transact(p,ticket).ok,false);
    report.refused++;
    report.shipments+=transit.length;
    report.losses+=lost;
    report.escorts+=Number(danger==='escort');
    trace.update(JSON.stringify([seed,p.rev,p.jump,p.credits,p.cargo]));
  }
  const alloys=1+seed%5,fuel=1+(seed>>>8)%4,circuits=1+(seed>>>16)%3;
  trade('jumpBuy','alloys',alloys);
  if(seed%2)book('lyra','freight',true);
  book('lyra',seed%3?'freight':'courier');
  cross('lyra',SYSTEMS.lyra.sites[(seed>>>5)%5]);
  trade('jumpSell','alloys',alloys);
  trade('jumpBuy','fuel',fuel);
  book('veil',seed%2?'freight':'courier');
  cross('veil',SYSTEMS.veil.sites[(seed>>>10)%5],[null,'lost','escort'][seed%3]);
  trade('jumpSell','fuel',fuel);
  trade('jumpBuy','circuits',circuits);
  cross('lyra');
  trade('jumpSell','circuits',circuits);
  cross('reach');
  assert.equal(p.jump.system,'reach');
  assert.equal(p.jump.discoveries.length,2);
  report.economicHistories++;
}

function genesis(seed,format){
  const id=seed.toString(16).padStart(32,'0');
  return JSON.stringify(format===V1?{format,id,seed,entries:[],player:newPlayer(seed)}:
    format===V2?{format,id,seed,migration:null,entries:[],player:newV2(seed)}:
    {format,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)});
}
async function interruption(seed,report,trace){
  // Native v3, original and fleet slots all use their historical reader.
  const format=[SLOT,V1,V2][seed%3],start=genesis(seed,format);
  const disk={
    value:format===SLOT?start:null,
    getItem(key){return key===SLOT?this.value:key===format?start:null;},
    setItem(key,s){
      assert.equal(key,SLOT);
      if(this.blocked)throw Error('Simulated write failure');
      this.value=s;
      report.writes++;
    }
  };
  const reopen=async()=>{
    const journal=galacticLog(disk,null);
    await journal.open(0);
    report.reopened++;
    return journal;
  };
  const rejected=async(promise,why)=>{
    const before=disk.value;
    await assert.rejects(promise,why);
    assert.equal(disk.value,before);
    report.refused++;
  };
  let log=await reopen();
  const p=()=>log.snapshot.player;
  const commit=a=>log.commit(log.ticket,a);
  await commit({type:'charter'});
  await commit(toYard(p()));
  await commit({type:'jumpCharter'});
  await commit({type:'jumpBuy',good:'alloys',qty:1+seed%4});
  await commit({type:'jumpBook',id:jumpDesk(p(),'lyra').offers[seed%2].id});
  const saved=log.raw,ticket=log.ticket;
  const action=arrival(p(),'lyra',{site:SYSTEMS.lyra.sites[seed%5]});
  const interrupted=structuredClone(action);
  if(seed%2)delete interrupted.receipt.samples.dock;
  else delete interrupted.receipt.samples.exit;
  await rejected(commit(interrupted),/Invalid gate/);
  disk.blocked=true;
  await rejected(commit(action),/Could not save/);
  disk.blocked=false;
  assert.equal(log.raw,saved);
  const stale=log;
  log=await reopen();
  assert.equal(log.raw,saved);
  const [first,again]=await Promise.all([commit(action),commit(action)]);
  assert.deepEqual(first,again);
  assert.equal(p().rev,ticket.rev+1);
  await rejected(stale.commit(ticket,action),/Another window/);
  const frontier=log.raw;
  log=await reopen();
  assert.equal(log.raw,frontier);
  assert.deepEqual(await log.commit(ticket,action),first);
  await rejected(log.commit(ticket,interrupted),/identity conflict/);
  await rejected(log.restore(saved),/older or conflicts/);
  const forged=JSON.parse(frontier);
  forged.entries.at(-1).action.receipt.samples.exit.vel[0]+=5;
  await rejected(restoreGalactic(JSON.stringify(forged)),/verification failed/);
  assert.equal(log.raw,frontier);
  const imported=galacticLog(null,null);
  await imported.restore(frontier);
  assert.equal(imported.raw,frontier);
  await commit(arrival(p(),'reach'));
  log=await reopen();
  assert.equal(p().jump.system,'reach');
  assert.equal(p().jump.arrivals,2);
  if(format!==SLOT){
    assert.equal(sourceJournal(log.snapshot),start);
    report.legacy++;
  }
  trace.update(log.raw);
  report.restorationHistories++;
}

export async function ledgerCorpus(histories=1000){
  const trace=new Bun.CryptoHasher('sha256');
  const report={format:'free-vector.jump-ledger.v1',status:'PASS',economicHistories:0,restorationHistories:0,
    shipments:0,losses:0,escorts:0,freight:0,courier:0,cancellations:0,refused:0,legacy:0,writes:0,reopened:0};
  for(let i=1;i<=histories;i++)economics(Math.imul(i,0x9e3779b1)>>>0,report,trace);
  for(let i=1;i<=histories;i++)await interruption(Math.imul(i,0x85ebca6b)>>>0,report,trace);
  return {...report,sha256:trace.digest('hex')};
}
if(import.meta.main)console.log(JSON.stringify(await ledgerCorpus(),null,2));
