// SPDX-License-Identifier: Apache-2.0
// Continue the exact day-104 pilot from v1.0.0. No personal storage or fixture
// mutations. The canonical action on each row also supplies its port input.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {galacticLog,generationOneJournal} from '../src/galactic-log.js';
import {industryDesk} from '../src/industry.js';
import {merchantDesk} from '../src/merchant.js';
import {merchantTraffic,verifyGuard} from '../src/merchant-traffic.js';
import {createGame,step,HZ} from '../src/sim.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';

const hash=()=>new Bun.CryptoHasher('sha256');
const sha=raw=>hash().update(raw).digest('hex');
const sources={};
function source(path,digest){
  const text=readFileSync(new URL('../'+path,import.meta.url),'utf8');
  assert.equal(sha(text),digest);
  sources[path]=digest;
  return text;
}
const pilot=source('evidence/fv-006d/studies/return/surface.json',
  '8681138bd9553bb45e235982e036680da36b2d0c7c026ccf1fa58f72aa0060a9');
const v1=JSON.parse(source('evidence/fv-010/grand-voyage/voyage.json',
  'b9c1661e1002df3b7f8f6f264544df5fa22136a54369ac36a37ea272d2820143'));
let log=galacticLog(null,null);
const player=()=>log.snapshot.player;
await log.restore(pilot);
for(const {entry,sha256} of v1.rows){
  assert.deepEqual(await log.commit(log.ticket,entry.action),entry);
  assert.equal(sha(log.raw),sha256);
  if(player().rev===409)break;
}
const openingSha256=sha(log.raw);
assert.equal(openingSha256,'d79bb6b23e76670dfdd6f4e11798514c70040ffc3f2e3a1b8c647865415148b8');
// Use a disposable browser profile for this exact, pre-charter captain.
// Extra whitespace would invalidate the canonical save.
if(process.argv.length>2){
  assert.deepEqual(process.argv.slice(2),['--pilot']);
  await Bun.write(Bun.stdout,log.raw);
  process.exit(0);
}
const east='cinderEast',west='cinderWest';

function balance(p){
  const yard=p.markets[east],exchange=p.markets[west],refinery=p.jump?.markets.lyra;
  return {rev:p.rev,day:p.day,credits:p.credits,system:p.jump?.system??'reach',
    station:p.jump?.deployment?.mooring??p.station,hull:p.hull,vessel:p.vessel,
    cargo:p.cargo,hold:p.industry.hold,job:p.merchant?.job??null,
    east:{credits:yard.credits,machinery:yard.stock.machinery,rawore:yard.stock.rawore},
    west:{credits:exchange.credits,machinery:exchange.stock.machinery,rawore:exchange.stock.rawore},
    lyra:refinery?{credits:refinery.credits,alloys:refinery.stock.alloys,steel:refinery.materials.steel??0}:null};
}

const opening=balance(player()),rows=[],deliveries=[],restored=[];
let ticks=0;
async function order(account,action,flight=null){
  const before=account.snapshot.player,ticket=account.ticket;
  assert.equal(account.raw,JSON.stringify(account.snapshot),'Uncommitted effect on departure checkpoint');
  const entry=await account.commit(ticket,action);
  assert.equal(account.snapshot.player.rev,ticket.rev+1);
  assert.equal(account.snapshot.player.day,before.day+Number(!!flight));
  assert.equal(account.snapshot.player.credits,before.credits+entry.delta);
  assert(!account.snapshot.player.sovereignty);
  return {ticket,entry,flight,after:balance(account.snapshot.player),sha256:sha(account.raw)};
}
async function admit(action,flight=null){
  rows.push(await order(log,action,flight));
  ticks+=flight?.ticks??0;
}
async function restore(){
  const raw=log.raw;
  log=galacticLog(null,null);
  await log.restore(raw);
  assert.equal(log.raw,raw);
  restored.push({rev:player().rev,sha256:sha(raw)});
}

// Capture actual controls and sampled geometry, plus the entire per-tick
// sequence as a digest. AI and pilot positions are separate observations.
function fly(g,advance,options,held,shipment){
  const trace=hash(),events=[],actors=[];
  const ship=g.player??g;
  const point=()=>({tick:g.tick,pos:ship.pos.slice()});
  const launch=point(),convoy=g.manifest?{id:g.shipment,carrier:g.manifest.carrier}:null;
  let previous;
  while(g.status==='flying'){
    assert(g.tick<20000,'Failed to reach destination');
    previous=ship.pos.slice();
    const departure=convoy&&g.phase==='departure'?g.convoy:null;
    advance(g,{...held});
    if(departure&&g.manifest.gate&&!convoy.gate){
      const {previous,vel,q}=departure;
      convoy.gate={...g.manifest.gate,previous,vel,q};
      convoy.exit=g.manifest.exit;
    }
    if(convoy&&g.phase==='arrival'&&!convoy.rendezvous){
      assert.equal(g.convoy.id,convoy.id);
      convoy.rendezvous={tick:g.tick,pos:g.convoy.pos.slice()};
    }
    if(convoy&&g.manifest.moored===g.tick){
      assert.equal(g.convoy.id,convoy.id);
      const {previous,pos,vel}=g.convoy;
      convoy.moored={tick:g.tick,previous,pos,vel};
    }
    const actor=shipment&&merchantTraffic(g).find(a=>a.id===shipment.id);
    if(actor&&actors.at(-1)?.phase!==actor.phase)
      actors.push({id:actor.id,carrier:actor.carrier,phase:actor.phase,tick:g.tick,pos:actor.pos.slice()});
    trace.update(JSON.stringify([g.tick,held,ship.pos,ship.q,g.status,actor?.pos,actor?.phase])+'\n');
    for(const event of g.events)
      if(['laneEnter','laneExit','jump','arrive','dock'].includes(event.type))
        events.push({...point(),type:event.type,id:event.id});
  }
  assert.equal(g.status,'won',g.reason);
  return {options,held,ticks:g.tick,traceSha256:trace.digest('hex'),
    launch,events,shipment:shipment??null,actors,convoy,dock:{...point(),previous}};
}

function laneFlight(p,to,good){
  const shipment=p.merchant.transit.find(s=>s.from===p.station&&s.to===to&&s.good===good);
  if(good)assert(shipment);
  const options={to,density:'peaceful',ascension:true,deposit:null};
  const g=createGame(p.seed,'career',{...options,player:p});
  const flight=fly(g,step,options,{throttle:1,boost:true,dx:0,dy:0},shipment);
  assert.deepEqual(flight.events.map(e=>e.type),['laneEnter','laneExit']);
  return {action:g.career.action,flight,shipment};
}

// Fork after booking to demonstrate a refund without dropping the funded
// consignment. No result from this separate history enters the true voyage.
async function cancelFreight(){
  const alt=galacticLog(null,null);
  await alt.restore(log.raw);
  const {job,transit}=alt.snapshot.player.merchant;
  const refunded=await order(alt,{type:'merchantCancel'});
  const p=alt.snapshot.player;
  assert.deepEqual(transit,p.merchant.transit);
  assert.equal(refunded.entry.delta,0);
  const receipt=p.merchant.recent.find(r=>r.id===job.id);
  assert.equal(receipt.refund,job.value+job.reward);
  assert.equal(receipt.returned,job.qty);
  return {...refunded,receipt};
}

async function crossing(to,kind,good){
  const offer=merchantDesk(player()).offers.find(o=>o.kind===kind);
  assert(offer,'Missing '+kind+' opportunity');
  await admit({type:'merchantBook',id:offer.id});
  const alternate=kind==='freight'?await cancelFreight():null;
  const p=player(),{action,flight,shipment}=laneFlight(p,to,good);
  assert.deepEqual(flight.actors.map(a=>a.phase),['departure','lane','approach','moored']);
  if(kind==='escort')assert(verifyGuard(p,action),'No authenticated crossing witness');
  await admit(action,flight);
  const next=player();
  assert.equal(next.station,to);
  assert(!next.merchant.job);
  assert(rows.at(-1).entry.delta>0);
  const delivered=next.merchant.recent.find(s=>s.id===shipment.id);
  assert.equal(delivered?.delivered,shipment.qty);
  assert.equal(delivered.stockAfter-delivered.stockBefore,shipment.qty);
  assert(next.markets[to].stock[good]>p.markets[to].stock[good]);
  deliveries.push(delivered);
  return alternate;
}

// Fork only for comparison. Fly the same route without taking the watch,
// then leave both histories separate. Neither branch can claim the other.
async function unprotected(){
  const alt=galacticLog(null,null);
  await alt.restore(log.raw);
  const {action,flight,shipment}=laneFlight(alt.snapshot.player,east,'rawore');
  assert(shipment.threat&&!action.guard);
  assert.equal(flight.actors.at(-1).phase,'lost');
  const incident=await order(alt,action,flight);
  const loss=alt.snapshot.player.merchant.recent.find(s=>s.id===shipment.id);
  assert.equal(loss.delivered,0);
  assert.equal(loss.lost,1);
  assert.equal(loss.salvage,1);
  assert.equal(loss.refund,shipment.value);
  assert.equal(incident.entry.delta,0);

  // Fly empty to the salvage depot. Book exactly the recoverable fragment,
  // then deliver it alongside a different, separately funded consignment.
  const back=laneFlight(alt.snapshot.player,west);
  const ferry=await order(alt,back.action,back.flight);
  const offer=merchantDesk(alt.snapshot.player).offers.find(o=>o.kind==='recovery'&&o.shipment===shipment.id);
  assert.equal(offer.qty,1);
  const booking=await order(alt,{type:'merchantBook',id:offer.id});
  const retry=laneFlight(alt.snapshot.player,east,'rawore');
  assert.notEqual(retry.shipment.id,shipment.id);
  const returnTrip=await order(alt,retry.action,retry.flight);
  const m=alt.snapshot.player.merchant;
  const recovered=m.recent.find(s=>s.id===offer.id);
  assert.equal(recovered.parent,shipment.id);
  assert.equal(recovered.recovered,1);
  assert.equal(returnTrip.entry.delta,offer.reward);
  assert(!m.salvage.some(s=>s.id===shipment.id));
  const raw=alt.raw;
  const recovery=[ferry,booking,returnTrip];
  for(const {ticket,entry} of [incident,...recovery]){
    assert.deepEqual(await alt.commit(ticket,entry.action),entry);
    assert.equal(alt.raw,raw);
  }
  return {...incident,loss,recovery,recovered};
}

await admit({type:'jumpCharter'});
const boundary=log.raw;
await admit({type:'merchantCharter'});
const shortage=merchantDesk(player()).routes.find(r=>r.from===east);
assert.equal(shortage.destinationStock,0);
assert.equal(shortage.shortage,8);
await admit({type:'merchantDispatch'});
const cancelled=await crossing(west,'freight','machinery');
const supplied=merchantDesk(player()).routes.find(r=>r.from===east);
assert.equal(supplied.shortage,0);
assert.equal(supplied.destinationStock,8);
await restore();
const unattended=await unprotected();
await crossing(east,'escort','rawore');
assert.equal(unattended.flight.shipment.id,deliveries[1].id);
assert.equal(unattended.flight.ticks,rows.at(-1).flight.ticks);

const hold=player().industry.hold;
await admit({type:'process',good:'steel'});
await admit({type:'shift'});
await admit({type:'collect',id:industryDesk(player()).jobs[0].id});
assert.deepEqual(player().industry.hold,{iron:hold.iron-2,steel:hold.steel+1});
await admit({type:'buy',good:'alloys',qty:1});
const options={to:'lyra',site:null,assist:true,difficulty:'peaceful'};
const passage=createPassage(player(),options);
const manifest=merchantDesk(player()).jumps.find(s=>s.id===passage.shipment);
const flight=fly(passage,passageTick,options,{});
assert.equal(flight.convoy.carrier,manifest.carrier);
assert(flight.convoy.moored.tick<flight.dock.tick);
assert.equal(flight.convoy.exit.tick-flight.convoy.gate.tick,180);
assert(flight.convoy.exit.tick<passage.samples.gate.tick);
flight.shipment=manifest;
assert.deepEqual(flight.events.map(e=>e.type),['jump','arrive','dock']);
await admit({type:'jumpFlight',rev:player().rev,receipt:passageReceipt(passage)},flight);
const passageDelivery=player().merchant.recent.find(s=>s.id===manifest.id);
assert.equal(passageDelivery.carrier,manifest.carrier);
assert.equal(passageDelivery.delivered,manifest.qty);
assert.equal(passageDelivery.paid,manifest.value);
await admit({type:'jumpSell',good:'alloys',qty:1});
await admit({type:'jumpExport',good:'steel',qty:1});
await restore();

// Old tickets must resolve to their original receipts on a fresh importer.
// A conflicting issue against one of those revisions cannot replace it.
const raw=log.raw;
assert.equal(await generationOneJournal(log.snapshot),boundary);
for(const {ticket,entry} of rows){
  assert.deepEqual(await log.commit(ticket,entry.action),entry);
  assert.equal(log.raw,raw);
}
const first=rows.find(r=>r.flight);
await assert.rejects(log.commit(first.ticket,{type:'merchantCancel'}),/identity conflict/i);
assert.equal(log.raw,raw);
console.log(JSON.stringify({format:'fv-011.merchant-voyage.v1',status:'PASS',hz:HZ,sources,
  seed:log.snapshot.seed,opening,openingSha256,boundarySha256:sha(boundary),shortage,supplied,
  rows,deliveries,passageDelivery,cancelled,unattended,ticks,restored,restores:restored.length,
  duplicates:rows.length,final:balance(player()),checkpointSha256:sha(raw)}));
