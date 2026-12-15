// SPDX-License-Identifier: Apache-2.0
// Validate the published geometry and rebuild the complete legal transaction
// chain. The separate grand-voyage --check command also reflies every tick.
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {galacticLog} from '../src/galactic-log.js';
import {gateFor,SYSTEMS} from '../src/stellar.js';
import {HULLS} from '../src/capital-hulls.js';
import {CAPTAIN_ENVELOPES} from '../src/fleet-geometry.js';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const sha=raw=>new Bun.CryptoHasher('sha256').update(raw).digest('hex');
const load=id=>read('evidence/fv-010/grand-voyage/'+id+'.json');
const index=JSON.parse(load('index'));
const pilot=read('evidence/fv-006d/studies/return/surface.json');
const voyage=JSON.parse(load('voyage'));
const deployment=JSON.parse(load('deployment'));

// Disc intersection from successive centres, independent of the flight code.
// Only local ports allow either direction. Heavy slips use a fixed +Z ingress.
function sweep({previous,pos},port,radius=0,direction=0){
  const side=p=>p.reduce((sum,x,i)=>sum+(x-port.pos[i])*port.normal[i],0);
  const a=side(previous),b=side(pos);
  assert(a!==0&&a*b<=0&&(!direction||direction*a<0),'No admitted crossing');
  const hit=pos.map((x,i)=>previous[i]+(x-previous[i])*a/(a-b)-port.pos[i]);
  assert(Math.hypot(...hit)+radius<port.radius,'Rim overlap');
}

function checkFlight(p,{flight,input,entry}){
  const {action}=entry;
  assert.match(flight.traceSha256,/^[0-9a-f]{64}$/);
  if(input.kind==='local'){
    assert.equal(action.type,'flight');
    assert.equal(action.to,input.options.to);
    assert.equal(action.ticks,flight.ticks);
    assert.equal(flight.dock.tick,flight.ticks);
    sweep(flight.dock,flight.dock.aperture);
  }else if(input.kind==='fleet'){
    assert.equal(action.type,'capitalFlight');
    const [dock]=flight.events.filter(e=>e.type==='dock');
    assert(dock.tick===flight.ticks&&flight.cleared<dock.tick&&dock.vel[2]>0&&dock.vel[2]<=200);
    assert.equal(dock.id,p.capital.active);
    assert.equal(dock.dock,'slip/cinderEast');
    sweep(dock,{pos:dock.gate,normal:[0,0,1],radius:dock.radius},dock.craftRadius,1);
  }else{
    assert.equal(action.type,'jumpFlight');
    const {from,to,samples:s,vessel}=action.receipt;
    const heavy=p.capital.ships.find(h=>h.id===p.capital.active);
    const radius=heavy?HULLS[heavy.hull].radius:CAPTAIN_ENVELOPES[p.hull].radius;
    assert.equal(vessel,heavy?.id??p.vessel);
    assert.equal(s.exit.tick-s.gate.tick,180);
    assert.equal(s.dock.tick,flight.ticks);
    assert(s.clear.tick<s.gate.tick&&s.exit.tick<s.released.tick&&s.released.tick<s.dock.tick);
    sweep(s.gate,gateFor(from,to),radius,1);
    sweep(s.dock,SYSTEMS[to].station,radius,-1);
  }
}

for(const [id,route] of [['voyage',voyage],['deployment',deployment]]){
  test('Grand Voyage · '+id+' receipts reconstruct every checkpoint',async()=>{
    const summary=index.routes[id];
    assert.equal(sha(load(id)),summary.sha256);
    assert.deepEqual(route.sources,index.sources);
    for(const [file,digest] of Object.entries(route.sources))assert.equal(sha(read(file)),digest);
    assert.equal(route.hz,120);
    let log=galacticLog(null,null),orders=0,ticks=0;
    await log.restore(pilot);
    for(const row of route.rows){
      const {input,entry,flight,after}=row;
      const before=log.snapshot.player;
      if(input.kind==='restore'){
        assert(!entry&&!flight);
        const raw=log.raw;
        log=galacticLog(null,null);
        await log.restore(raw);
        assert.equal(log.raw,raw);
      }else{
        if(input.kind==='order')assert.deepEqual(input.action,entry.action);
        else{
          checkFlight(before,row);
          ticks+=flight.ticks;
        }
        const ticket=log.ticket;
        assert.deepEqual(await log.commit(ticket,entry.action),entry);
        assert.equal(log.snapshot.player.credits,before.credits+entry.delta);
        orders++;
      }
      const p=log.snapshot.player;
      assert(!p.sovereignty);
      assert.equal(p.rev,after.rev);
      assert.equal(p.credits,after.credits);
      assert.equal(p.jump?.deployment?.mooring??p.station,after.station);
      assert.deepEqual(p.cargo,after.cargo);
      assert.equal(sha(log.raw),row.sha256);
      if(['jumpExport','jumpSell'].includes(entry?.action.type)){
        const {type,good,qty}=entry.action,key=type==='jumpExport'?'materials':'stock';
        const src=before.jump.markets.lyra,dst=p.jump.markets.lyra;
        assert.equal(src.credits-dst.credits,entry.delta);
        assert.equal(dst[key][good]-(src[key][good]??0),qty);
      }
    }
    const p=log.snapshot.player;
    assert.equal(orders,summary.orders);
    assert.equal(ticks,summary.ticks);
    assert.equal(sha(log.raw),summary.checkpointSha256);
    for(const [key,value] of Object.entries(route.ownership))
      assert.deepEqual(key==='deployment'?p.jump.deployment:p[key],value);
    assert.equal(p.jump.deployment,null);
    assert.equal(p.capital.active,null);
    assert.equal(p.capital.ships[0].station,'cinderEast');
  });
}

test('Grand Voyage · no campaign subsidy, repeated survey or missing ore',()=>{
  const rows=voyage.rows;
  assert.equal(rows[0].entry.delta,1100);
  assert.equal(rows.at(-2).entry.delta,0);
  assert.deepEqual(voyage.discoveries.interstellar,['survey:v1/lyra/distress','survey:v1/reach/beacon']);
  assert.deepEqual(voyage.industry,{mined:{iron:12},made:{steel:4,truss:1},used:{iron:8,steel:2},
    spent:{'rock:v1/cinder/49619/11/-1/-1':9,'seam:v1/cinder/49619/0':3},lost:{}});
  assert.deepEqual(rows.at(-1).after.hold,{iron:4});
  assert.equal(rows.at(-1).after.credits,217222);
  assert.equal(deployment.rows.at(-1).after.credits,242485);
  assert.equal(rows.filter(r=>r.entry?.action.escort).length,1);
  assert.equal(rows.filter(r=>r.flight?.events.some(e=>e.type==='laneExit')).length,2);
});

test('Grand Voyage · reject an unswept slip and a substituted gate sample',async()=>{
  const dock=deployment.rows.find(r=>r.input.kind==='fleet').flight.events.find(e=>e.type==='dock');
  assert.throws(()=>sweep({...dock,previous:dock.pos},{pos:dock.gate,normal:[0,0,1],radius:dock.radius},
    dock.craftRadius,1),/No admitted crossing/);
  const log=galacticLog(null,null);
  await log.restore(pilot);
  for(const row of deployment.rows){
    const action=structuredClone(row.entry.action);
    if(action.type==='jumpFlight'){
      const raw=log.raw;
      const gate=action.receipt.samples.gate;
      gate.previous=gate.pos;
      await assert.rejects(log.commit(log.ticket,action),/Invalid gate or mooring receipt/);
      assert.equal(log.raw,raw);
      return;
    }
    await log.commit(log.ticket,action);
  }
  assert.fail('Expected an outbound jump');
});
