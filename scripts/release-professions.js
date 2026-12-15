// SPDX-License-Identifier: Apache-2.0
// Exercise independent employment from published inputs and actual game transitions.
// No pilot slot, injected arrivals, credited test rewards or campaign commands.
import assert from 'node:assert/strict';
import {createGame,step,HZ} from '../src/sim.js';
import {newV3,offers,cargoFree} from '../src/career.js';
import {galacticLog,restoreGalactic,SLOT} from '../src/galactic-log.js';
import {createBattle,battleTick,battleOrder} from '../src/capital.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';
import {jumpDesk} from '../src/jump-ledger.js';
import {SYSTEMS} from '../src/stellar.js';
import {accounts} from './jump-ledger-corpus.js';

const seed=49619;
const tape='evidence/fv-006d/voyage/voyage.json', funded='evidence/fv-006c/voyages/funded.json';
const sha=data=>new Bun.CryptoHasher('sha256').update(data).digest('hex');
async function archive(path,expected){
  const raw=await Bun.file(new URL('../'+path,import.meta.url)).text();
  assert.equal(sha(raw),expected,path);
  return raw;
}

async function captain(id,raw=JSON.stringify({format:SLOT,id:id.repeat(8),seed,migration:null,
  expansion:null,entries:[],player:newV3(seed)})){
  const log=galacticLog(null,null);
  await log.restore(raw);
  const pilot=()=>log.snapshot.player;
  const checkpoint=()=>({rev:pilot().rev,credits:pilot().credits,station:pilot().station,
    system:pilot().jump?.system??'reach',vessel:pilot().vessel,sha256:sha(log.raw)});
  async function order(action){
    const ticket=log.ticket;
    assert(!action.type.startsWith('campaign'));
    const before=accounts(pilot()),entry=await log.commit(ticket,action),saved=log.raw;
    assert(!Object.hasOwn(pilot(),'sovereignty'));
    assert.deepEqual(await log.commit(ticket,action),entry);
    assert.equal(log.raw,saved);
    // These two charters add new stations with initial inventories. Other
    // orders must conserve the existing treasuries, escrow and commodity totals.
    if(!['charter','jumpCharter'].includes(action.type))assert.deepEqual(accounts(pilot()),before);
    return entry;
  }
  async function reject(action){
    const saved=log.raw;
    await assert.rejects(log.commit(log.ticket,action));
    assert.equal(log.raw,saved);
  }
  async function path(name,exercise){
    const before=checkpoint();
    const observation=await exercise();
    assert(before.rev<pilot().rev);
    const restored=await restoreGalactic(log.raw);
    assert.equal(JSON.stringify(restored),log.raw);
    const receipts=restored.entries.slice(before.rev);
    assert.equal(receipts.reduce((n,r)=>n+r.delta,0),pilot().credits-before.credits);
    return {name,before,after:checkpoint(),observation,receipts};
  }
  return {pilot,order,path,reject};
}

function surface(player,to,density='peaceful',tape=null){
  const g=createGame(player.seed,'career',{player,to,density,ascension:true,deposit:tape?.siteId});
  const keys={KeyW:'throttle',KeyI:'scan',KeyK:'mine',KeyO:'collect',KeyU:'brake',ShiftLeft:'boost'};
  const held={};
  let at=0;
  while(g.status==='flying'&&g.tick<30000){
    let dx=0,dy=0;
    if(tape){
      // Read only key changes and mouse deltas from the Prospector pilot.
      while(tape.inputs[at]?.[0]===g.tick){
        const [,key,x,y]=tape.inputs[at++];
        if(key==='mouse'){dx+=x;dy-=y;}
        else {assert(Object.hasOwn(keys,key));held[keys[key]]=x;}
      }
      step(g,{...held,throttle:+!!held.throttle,dx:dx*.002,dy:dy*.002});
    }else{
      if(player.mission?.kind==='survey'&&g.tick%2===0){
        const [x,,z]=g.living.mark.pos;
        const yaw=Math.atan2(x-g.pos[0],g.pos[2]-z)+2*Math.atan2(g.q[1],g.q[3]);
        dx=Math.max(-4,Math.min(4,Math.round(Math.atan2(Math.sin(yaw),Math.cos(yaw))/.002)));
      }
      step(g,{boost:true,throttle:1,fire:density==='frontier',dx:dx*.002});
    }
  }
  assert.equal(g.status,'won');
  const action=g.career.action;
  assert.equal(action.to,to);
  assert.equal(action.ticks,g.tick);
  // Last-tick key releases arrive as the berth opens, after the crossing.
  if(tape)while(at<tape.inputs.length){
    const [tick,key,down]=tape.inputs[at++];
    assert(tick===g.tick&&held[keys[key]]&&down===false);
    held[keys[key]]=false;
  }
  return action;
}

export async function survey(){
  const {path,pilot,order}=await captain('001a');
  return path('survey',async()=>{
    const job=offers(pilot()).find(j=>j.kind==='survey');
    await order({type:'accept',id:job.id});
    const leg=surface(pilot(),job.to);
    assert.equal(leg.proof,job.id);
    const paid=await order(leg);
    assert.equal(paid.delta,job.reward);
    assert.equal(pilot().stats.missions,1);
    return {beacon:leg.proof,reward:paid.delta};
  });
}

function passage(player,to,defend){
  const site=defend?SYSTEMS.lyra.sites.find(s=>s.kind==='wreck').id:null;
  const b=createPassage(player,{to,site,assist:true,difficulty:defend?'frontier':'peaceful'});
  let admitted=false;
  while(b.status==='flying'&&b.tick<30000){
    passageTick(b,{fire:defend});
    if(b.phase==='transit'&&!admitted){
      assert.throws(()=>passageReceipt(b));
      admitted=true;
    }
  }
  assert(admitted);
  assert.equal(b.status,'won');
  return {type:'jumpFlight',rev:player.rev,receipt:passageReceipt(b)};
}

export async function independent(){
  const {pilot,path,order,reject}=await captain('001b');
  const results=[];
  results.push(await path('freight',async()=>{
    const job=offers(pilot()).find(j=>j.kind==='courier');
    await order({type:'accept',id:job.id});
    const sale={type:'sell',good:job.good,qty:2};
    await reject(sale); // Sealed machine parts belong to the customer.
    const purchase=await order({type:'buy',good:job.good,qty:2});
    const delivery=await order(surface(pilot(),job.to));
    assert.equal(delivery.delta,job.reward);
    assert.equal(pilot().cargo[job.good],2);
    const sold=await order(sale);
    assert(sold.delta+purchase.delta>0);
    return {sealed:job.qty,freight:delivery.delta,margin:sold.delta+purchase.delta};
  }));
  results.push(await path('bounties',async()=>{
    const flight=surface(pilot(),'pad','frontier');
    const paid=await order(flight);
    const bounties=flight.events.filter(e=>e.kind==='bounty').map(e=>e.id);
    assert.equal(new Set(bounties).size,pilot().stats.bounties);
    assert.equal(paid.delta,pilot().stats.freelance);
    assert(paid.delta>0&&bounties.length>0&&bounties.length===flight.kills);
    return {bounties,kills:flight.kills,paid:paid.delta};
  }));
  results.push(await path('mining',async()=>{
    await order({type:'charter'});
    await order({type:'industry'});
    for(const id of ['cutter','analyser','collector'])await order({type:'equip',id});
    const data=await archive(tape,'e915731b0e23d6f91bac284d08848d7ee7b8570b3a086671467a4e563492fd58');
    const leg=surface(pilot(),'cinderEast','peaceful',JSON.parse(data).legs.orbital);
    const [lot]=leg.mining.lots;
    assert.deepEqual(pilot().industry.spent,{});
    await order(leg);
    await reject(leg);
    assert.deepEqual(pilot().industry.spent,{[lot.id]:lot.cut});
    assert.equal(pilot().industry.hold.iron,lot.taken);
    assert(lot.taken>0&&lot.cut===lot.taken);
    return {tape,sha256:sha(data),lot};
  }));
  results.push(await path('production',async()=>{
    await order({type:'process',good:'steel'});
    const claim={type:'collect',id:pilot().industry.jobs[0].id};
    await reject(claim);
    await order({type:'shift'});
    await order(claim);
    await reject(claim);
    const sold=await order({type:'deliver',good:'steel',qty:1});
    const {used,made,hold,stock,mined}=pilot().industry;
    assert.equal(hold.iron+used.iron,mined.iron);
    assert.equal(stock.cinderEast.steel,made.steel);
    assert.equal(used.iron,made.steel*2);
    assert(sold.delta>0);
    return {used,made,hold,sale:sold.delta};
  }));
  results.push(await path('convoy',async()=>{
    await order({type:'jumpCharter'});
    const shipment=pilot().jump.transit.find(s=>s.from==='reach'&&s.to==='lyra');
    assert(shipment);
    const flight=passage(pilot(),'lyra',true);
    assert(flight.receipt.escort&&!flight.receipt.convoyLost);
    const paid=await order(flight);
    await reject(flight);
    const j=pilot().jump;
    assert(!j.transit.some(s=>s.id===shipment.id));
    assert.equal(j.escorts,1);
    assert.equal(flight.receipt.samples.guard.length,3);
    assert.deepEqual(j.lost,{});
    return {shipment,contacts:flight.receipt.samples.guard.length,fee:j.fees,discoveries:j.discoveries,
      net:paid.delta,escort:paid.delta+j.fees-SYSTEMS.lyra.sites.find(s=>s.id===j.discoveries[0]).reward};
  }));
  results.push(await path('interstellar',async()=>{
    const job=jumpDesk(pilot(),'reach').offers.find(o=>o.kind==='freight');
    const book={type:'jumpBook',id:job.id},free=cargoFree(pilot()),initial=pilot().jump;
    await order(book);
    assert.equal(cargoFree(pilot()),free-job.qty);
    await order({type:'jumpCancel'});
    assert.deepEqual(pilot().jump,initial);
    const next=jumpDesk(pilot(),'reach').offers.find(o=>o.kind==='freight');
    await order({type:'jumpBook',id:next.id});
    const leg=passage(pilot(),'reach',false);
    assert.equal(leg.receipt.contract,next.id);
    const paid=await order(leg);
    assert.equal(paid.delta,next.reward);
    assert.equal(pilot().jump.contract,null);
    assert.equal(cargoFree(pilot()),free);
    return {good:next.good,units:next.qty,reward:paid.delta};
  }));
  return results;
}

export async function command(){
  const raw=await archive(funded,'b64feb77012b50e7b6c74e05cb8042dc838fc383cd2a948cad512d2e53f00c49');
  const {pilot,order,path,reject}=await captain(null,raw);
  return path('command',async()=>{
    const regular=pilot();
    await order({type:'capitalBuy',id:'longhaul'});
    const serial=pilot().capital.active;
    const b=createBattle({career:pilot(),scenario:'assault',difficulty:'peaceful'});
    assert.equal(battleOrder(b),null);
    battleTick(b,{fleet:['dock']});
    while(b.tick<6500&&b.status==='flying')battleTick(b);
    assert.equal(b.status,'won');
    const flight=battleOrder(b);
    assert.equal(flight.vessel,serial);
    const settled=await order(flight);
    assert.equal(settled.delta,0);
    await reject(flight);
    await order({type:'capitalBoard',id:regular.vessel});
    assert.equal(pilot().capital.active,null);
    assert.deepEqual(pilot().capital.ships.map(s=>s.id),[serial]);
    for(const k of ['vessel','hull','equipment','cargo','ammo','hangar','locker'])assert.deepEqual(pilot()[k],regular[k]);
    return {fundedFixture:funded,serial,dock:flight.dock,ticks:b.tick};
  });
}

if(import.meta.main){
  const paths=[...await independent(),await survey(),await command()];
  console.log(JSON.stringify({format:'fv-010.professions.v1',status:'PASS',hz:HZ,seed,
    scope:'Three isolated test pilots. The heavy uses the accelerated Capital Fleet transaction fixture.',
    paths},null,2));
}
