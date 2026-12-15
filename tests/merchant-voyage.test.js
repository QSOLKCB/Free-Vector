// SPDX-License-Identifier: Apache-2.0
// Independently read the route. The extended suite also simulates every tick.
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {galacticLog,generationOneJournal} from '../src/galactic-log.js';
import {networkChart,directedLane} from '../src/orbital-layout.js';
import {verifyGuard} from '../src/merchant-traffic.js';
import {gateFor,mapFrame,SYSTEMS} from '../src/stellar.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const sha=value=>new Bun.CryptoHasher('sha256').update(value).digest('hex');
const route=JSON.parse(read('evidence/fv-011/merchant-voyage.json'));
const local=route.rows.filter(r=>r.entry.action.type==='flight');
const chart=networkChart('cinder');
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));

function crosses({previous,pos},port){
  const side=p=>p.reduce((sum,x,i)=>sum+(x-port.pos[i])*port.normal[i],0);
  const a=side(previous),b=side(pos);
  assert(a!==0&&a*b<=0,'No physical crossing');
  const hit=previous.map((x,i)=>x+(pos[i]-x)*a/(a-b));
  assert(distance(hit,port.pos)<port.radius,'Outside aperture');
}

test('Merchant voyage · reconstruct the captain, payments and pre-activation checkpoint',async()=>{
  for(const [source,digest] of Object.entries(route.sources))assert.equal(sha(read(source)),digest);
  const history=JSON.parse(read('evidence/fv-010/grand-voyage/voyage.json'));
  let log=galacticLog(null,null);
  await log.restore(read('evidence/fv-006d/studies/return/surface.json'));
  for(const row of history.rows){
    assert.deepEqual(await log.commit(log.ticket,row.entry.action),row.entry);
    if(row.after.rev===409)break;
  }
  assert.equal(sha(log.raw),route.openingSha256);
  assert.equal(route.openingSha256,history.rows.find(row=>row.after.rev===409).sha256);
  let ticks=0,boundary,alternate;
  for(const {ticket,entry,after,sha256,flight} of route.rows){
    const p=log.snapshot.player;
    const {action}=entry;
    assert.deepEqual(ticket,log.ticket);
    if(action.type==='merchantCharter')boundary=log.raw;
    if(action.type==='merchantBook'&&p.station==='cinderWest'){
      // A second, isolated importer chooses to decline the escort.
      const alt=galacticLog(null,null),u=route.unattended;
      await alt.restore(log.raw);
      assert.deepEqual(u.ticket,alt.ticket);
      assert.deepEqual(await alt.commit(u.ticket,u.entry.action),u.entry);
      assert.equal(sha(alt.raw),u.sha256);
      const loss=alt.snapshot.player.merchant.recent.find(s=>s.id===u.flight.shipment.id);
      assert.deepEqual(loss,u.loss);
      assert.equal(loss.delivered,0);
      assert.equal(loss.refund,u.flight.shipment.value);
      assert.equal(u.entry.delta,0);
      for(const row of u.recovery){
        assert.deepEqual(alt.ticket,row.ticket);
        assert.deepEqual(await alt.commit(row.ticket,row.entry.action),row.entry);
        assert.equal(sha(alt.raw),row.sha256);
      }
      const {merchant}=alt.snapshot.player;
      assert.deepEqual(merchant.recent.find(s=>s.parent===loss.id),u.recovered);
      assert(!merchant.salvage.some(s=>s.id===loss.id));
      alternate=alt.raw;
    }
    if(p.merchant?.job?.kind==='freight'){
      const cancelled=route.cancelled,alt=galacticLog(null,null);
      await alt.restore(log.raw);
      assert.deepEqual(await alt.commit(cancelled.ticket,cancelled.entry.action),cancelled.entry);
      assert.equal(sha(alt.raw),cancelled.sha256);
      const returned=alt.snapshot.player;
      assert.deepEqual(returned.merchant.recent[0],cancelled.receipt);
      assert.deepEqual(returned.merchant.transit,p.merchant.transit);
      assert.equal(returned.credits,p.credits);
      assert.equal(returned.markets.cinderWest.credits-p.markets.cinderWest.credits,2730);
      assert.equal(returned.markets.cinderEast.stock.machinery-p.markets.cinderEast.stock.machinery,6);
    }
    if(action.guard){
      assert(verifyGuard(p,action));
      const bad=structuredClone(action);
      bad.guard.exit=bad.guard.entry;
      assert(!verifyGuard(p,bad));
    }
    assert.deepEqual(await log.commit(ticket,action),entry);
    const next=log.snapshot.player;
    assert.equal(sha(log.raw),sha256);
    assert.equal(next.rev,after.rev);
    assert.equal(next.day,p.day+Number(Boolean(flight)));
    assert.equal(next.credits,p.credits+entry.delta);
    assert.equal(next.credits,after.credits);
    assert.deepEqual(next.cargo,after.cargo);
    assert.deepEqual(next.industry.hold,after.hold);
    assert(!next.sovereignty);
    if(flight)ticks+=flight.ticks;
    if(action.type==='flight'){
      const shipment=flight.shipment;
      assert.deepEqual(p.merchant.transit.find(s=>s.id===shipment.id),shipment);
      assert.deepEqual(p.merchant.job.kind==='escort',!!action.guard);
      const settled=next.merchant.recent.find(s=>s.id===shipment.id);
      assert.deepEqual(route.deliveries.find(s=>s.id===shipment.id),settled);
      assert.equal(settled.stockAfter-settled.stockBefore,shipment.qty);
      assert.equal(settled.delivered,shipment.qty);
      assert.equal(settled.paid,shipment.value);
      assert(!next.merchant.transit.some(s=>s.id===shipment.id));
      assert(!next.merchant.job&&entry.delta>0);
    }
    if(action.type==='jumpExport'||action.type==='jumpSell'){
      const before=p.jump.markets.lyra,current=next.jump.markets.lyra;
      const bin=action.type==='jumpExport'?'materials':'stock';
      assert.equal(current[bin][action.good]-(before[bin][action.good]??0),action.qty);
      assert.equal(current.credits+entry.delta,before.credits);
      assert(entry.delta>0);
    }
    const checkpoint=route.restored.find(c=>c.rev===next.rev);
    if(checkpoint){
      const raw=log.raw;
      assert.equal(checkpoint.sha256,sha(raw));
      log=galacticLog(null,null);
      await log.restore(raw);
      assert.equal(log.raw,raw);
    }
  }
  assert.equal(ticks,route.ticks);
  assert.equal(route.restores,2);
  assert.equal(route.duplicates,route.rows.length);
  assert.equal(await generationOneJournal(log.snapshot),boundary);
  assert.equal(sha(boundary),route.boundarySha256);
  for(const {ticket,entry} of route.rows){
    assert.deepEqual(await log.commit(ticket,entry.action),entry);
    assert.equal(sha(log.raw),route.checkpointSha256);
  }
  assert(alternate);
  await assert.rejects(log.restore(alternate),/history/);
  await assert.rejects(log.commit(local[0].ticket,local[1].entry.action),/identity conflict/i);
  assert.equal(sha(log.raw),route.checkpointSha256);
});

test('Merchant voyage · two ships accompany the pilot across opposite lane directions',()=>{
  assert.equal(local.length,2);
  assert.equal(new Set(local.map(r=>r.flight.shipment.id)).size,2);
  for(const {entry,flight} of local){
    const {actors,events,shipment,launch,dock,ticks}=flight;
    const {from,to}=shipment;
    const start=chart.stations.find(s=>s.id===from),end=chart.stations.find(s=>s.id===to);
    const lane=directedLane(chart,from,to);
    assert.deepEqual(launch.pos,start.pos);
    assert.deepEqual(events.map(e=>e.type),['laneEnter','laneExit']);
    assert(events.every(e=>e.id===lane.id));
    assert.deepEqual(actors.map(a=>a.phase),['departure','lane','approach','moored']);
    let previous=0;
    actors.forEach(({id,carrier,tick,pos},i)=>{
      assert.equal(id,shipment.id);
      assert.equal(carrier,shipment.carrier);
      assert(previous<tick&&tick<ticks);
      previous=tick;
      const hoop=[start.pos,lane.start,lane.end,end.pos][i];
      assert(distance(pos,hoop)<lane.radius,'Merchant missed its assigned route');
    });
    assert.equal(dock.tick,ticks);
    assert.equal(ticks,entry.action.ticks);
    crosses(dock,end);
    assert.throws(()=>crosses({...dock,previous:dock.pos},end),/No physical crossing/);
  }
  const reverse=local[1],guard=reverse.entry.action.guard;
  const alternative=route.unattended.flight;
  assert.equal(alternative.shipment.id,guard.shipment);
  assert.deepEqual(alternative.held,reverse.flight.held);
  assert.deepEqual(alternative.dock,reverse.flight.dock);
  assert.equal(alternative.actors.at(-1).phase,'lost');
  assert.equal(guard.shipment,reverse.flight.shipment.id);
  assert.deepEqual([guard.entry[0],guard.exit[0]],reverse.flight.events.map(e=>e.tick));
});

test('Merchant voyage · two funded shipments and one recovered fragment cannot pay twice',()=>{
  const [freight,escorted]=route.deliveries;
  const {loss,recovered,recovery}=route.unattended;
  const sealed=route.rows.find(r=>r.after.job?.kind==='freight').after.job;
  assert.equal(route.shortage.shortage,8);
  assert.equal(route.supplied.shortage,0);
  assert.equal(route.supplied.destinationStock-route.shortage.destinationStock,freight.qty+sealed.qty);
  assert.equal(sealed.qty,6);
  assert.equal(sealed.value+sealed.reward,route.cancelled.receipt.refund);
  assert.equal(freight.qty+sealed.qty,local[0].after.west.machinery);
  assert.equal(escorted.id,loss.id);
  assert.equal(escorted.paid,loss.refund);
  assert.equal(loss.lost+loss.salvage,escorted.delivered);
  assert.equal(recovered.parent,loss.id);
  assert.equal(recovered.recovered,loss.salvage);
  assert.equal(recovered.stockAfter-recovered.stockBefore,1);
  assert.equal(recovered.paid,60);
  assert.equal(recovered.fee,recovery.at(-1).entry.delta);
  assert.notEqual(recovery.at(-1).flight.shipment.id,loss.id);
  assert.equal(recovery.at(-1).after.east.rawore,3);
});

test('Merchant voyage · consumed ore and real interstellar commerce',()=>{
  const jump=route.rows.find(r=>r.entry.action.type==='jumpFlight');
  const {samples,from,to}=jump.entry.action.receipt;
  assert.equal(from,'reach');
  assert.equal(to,'lyra');
  const {convoy,shipment}=jump.flight;
  assert.equal(convoy.id,shipment.id);
  assert.equal(convoy.carrier,shipment.carrier);
  const {passageDelivery:delivery}=route;
  assert.equal(delivery.id,shipment.id);
  assert.equal(delivery.departure,shipment.rev);
  assert.equal(delivery.stockAfter-delivery.stockBefore,shipment.qty);
  assert.equal(delivery.paid,shipment.value);
  crosses(convoy.gate,gateFor(from,to));
  assert.deepEqual(mapFrame(gateFor(from,to),convoy.gate),
    {q:convoy.exit.q,vel:convoy.exit.vel,pos:convoy.exit.pos});
  assert.equal(convoy.exit.tick-convoy.gate.tick,180);
  assert(convoy.exit.tick<samples.gate.tick);
  assert.equal(convoy.rendezvous.tick,samples.exit.tick);
  crosses(convoy.moored,SYSTEMS[to].station);
  assert(convoy.moored.tick>samples.exit.tick&&convoy.moored.tick<samples.dock.tick);
  assert(Math.hypot(...convoy.moored.vel)<=200);
  crosses(samples.gate,gateFor(from,to));
  crosses(samples.dock,SYSTEMS[to].station);
  assert.equal(samples.exit.tick-samples.gate.tick,180);
  assert.deepEqual(route.opening.hold,{iron:4,steel:1});
  assert.deepEqual(route.rows.find(r=>r.entry.action.type==='collect').after.hold,{iron:2,steel:2});
  assert.deepEqual(route.final.hold,{iron:2,steel:1});
  assert.equal(route.final.lyra.steel,1);
  assert.equal(route.final.vessel,route.opening.vessel);
  assert.equal(route.final.station,'lyraSpindle');
});
