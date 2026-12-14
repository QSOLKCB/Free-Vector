// SPDX-License-Identifier: Apache-2.0
// Start from the actual Ascension offline voyage export. Only ordinary
// commands after restore. No edits to pose, loadout, earnings or resources.
import { strict as assert } from 'node:assert';
import { galacticLog, restoreGalactic } from '../src/galactic-log.js';
import { createGame, step } from '../src/sim.js';
import { ALL_PORTS } from '../src/orbital-economy.js';

const digest=s=>new Bun.CryptoHasher('sha256').update(s).digest('hex');

export async function orbitalFleet(){
  const raw=await Bun.file(new URL('../evidence/fv-006a/voyage/orbital-v3.json',import.meta.url)).text();
  const store=galacticLog(null,null);
  await store.restore(raw);
  const captain=()=>store.snapshot.player;
  const opening=captain();
  assert.equal(opening.berth.id,'orbital:v1/cinder');
  assert.equal(opening.credits,8247);
  assert.deepEqual(opening.cargo,{machinery:1});
  const receipts=[],legs=[];
  async function order(action){
    const ticket=store.ticket;
    const receipt=await store.commit(ticket,action);
    receipts.push(receipt);
    // Replay the same request against the already-advanced revision.
    const snapshot=store.raw;
    assert.deepEqual(await store.commit(ticket,action),receipt);
    assert.equal(store.raw,snapshot);
    assert.equal(JSON.stringify(await restoreGalactic(snapshot)),snapshot);
  }
  async function fly(to,fire=false){
    const p=captain();
    const g=createGame(p.seed,'career',{player:p,to,density:'peaceful',ascension:true});
    const origin=g.pos.slice(),commands={boost:true,throttle:1,fire};
    const flight=new Bun.CryptoHasher('sha256');
    let distance=0,enhanced=0,standard=0;
    const crossings=[];
    while(g.status==='flying'&&g.tick<30000){
      const previous=g.pos;
      step(g,commands);
      const travelled=Math.hypot(...previous.map((v,i)=>v-g.pos[i]));
      assert(Math.abs(g.speed/120-travelled)<1e-7&&g.speed<=800);
      distance+=travelled;
      flight.update(JSON.stringify([g.pos,g.q,g.speed]));
      for(const e of g.events){
        if(e.type==='domain')crossings.push(e.to);
        if(e.type==='fire')e.emitter==='pulsar'?enhanced++:standard++;
      }
    }
    assert.equal(g.status,'won',JSON.stringify([g.status,g.reason,g.pos]));
    assert.equal(g.career.action.to,to);
    assert.equal(g.career.action.ticks,g.tick);
    assert(Math.abs(distance-Math.hypot(...origin.map((v,i)=>v-ALL_PORTS[to].pos[i])))<800/120+.0001);
    assert.equal(g.career.laneEntries,to==='pad'?0:1);
    if(fire){
      assert(enhanced>0&&standard>0);
      assert.deepEqual(crossings,['near','upper','above','cloud','surface']);
    }
    legs.push({to,hull:p.hull,origin,ticks:g.tick,distanceM:Math.round(distance),commands,
      lanes:g.career.laneEntries,crossings,enhanced,standard,sha256:flight.digest('hex')});
    await order(g.career.action);
    for(const key of ['vessel','hull','ammo','cargo','equipment','hp','locker','hangar'])
      assert.deepEqual(captain()[key],p[key]);
  }
  await order({type:'charter'});
  await fly('cinderEast');
  await order({type:'hull',id:'corsair'});
  assert.equal(captain().credits,8247-11600+3850);
  assert.notEqual(captain().vessel,opening.vessel);
  await fly('cinderWest');
  await order({type:'sell',good:'machinery',qty:1});
  await order({type:'equip',id:'pulsar'});
  await fly('pad',true);
  const p=captain();
  assert.equal(p.station,'pad');
  assert.equal(p.berth,undefined);
  assert.deepEqual(p.equipment,['fusion','pulsar']);
  assert.deepEqual(p.ammo,opening.ammo);
  assert.equal(p.credits+Object.values(p.markets).reduce((sum,m)=>sum+m.credits,0),25002500+14*750000);
  return {format:'free-vector.orbital-fleet.v1',scope:'Bun control replay on Peaceful, existing Ascension Chromium pilot, no position or balance edits.',
    initial:digest(raw),legs,receipts,final:digest(store.raw),balance:p.credits,serial:p.vessel,status:'PASS'};
}

if(import.meta.main)console.log(JSON.stringify(await orbitalFleet(),null,2));
