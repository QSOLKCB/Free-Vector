// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {cargoFree,cargoUsed,newPlayer,newV2,newV3,transact} from '../src/career.js';
import {journalSlot,reservedLandings} from '../src/fleet-log.js';
import {galacticLog,generationOneJournal,restoreGalactic,sourceJournal,SLOT} from '../src/galactic-log.js';
import {campaignStatus} from '../src/sovereignty.js';
import {beginProspecting} from '../src/prospect-flight.js';
import {merchantDesk} from '../src/merchant.js';
import {crossing} from '../scripts/merchant-corpus.js';
import {migrationCorpus} from '../scripts/merchant-migrations.js';

const read=name=>Bun.file(new URL('../'+name,import.meta.url)).text();
const charter={type:'merchantCharter'};
const send=(log,a)=>log.commit(log.ticket,a);

test('Migration panel exercises all three source readers and one-way activation',async()=>{
  expect(await migrationCorpus(12)).toMatchObject({
    histories:12,sources:{v1:3,v2:3,v3:6},restored:12,prefix:12,interrupted:12,duplicate:12,conflicts:12
  });
});

test('No activation without Orbital Network or by changing an exported checkpoint',async()=>{
  for(const p of [newPlayer(23),newV2(23),newV3(23)]){
    expect(transact(p,charter).ok).toBeFalse();
    expect(p.merchant).toBeUndefined();
  }
  const log=galacticLog(null,null);
  const fixture=(await read('tests/fixtures/shipyard-v2.json')).trim();
  await log.restore(fixture);
  await send(log,{type:'charter'});
  expect(await generationOneJournal(log.snapshot)).toBeNull();
  const old=log.raw;
  await send(log,charter);
  const saved=log.raw;
  expect(await generationOneJournal(log.snapshot)).toBe(old);
  expect(sourceJournal(log.snapshot)).toBe(fixture);
  await expect(send(log,charter)).rejects.toThrow();
  for(const damage of [
    q=>q.player.merchant.through--,q=>q.player.merchant.version++,
    q=>q.entries.at(-1).action.paid=1,q=>q.entries.at(-1).delta++,
    q=>q.entries.pop(),q=>q.player.markets.cinderEast.credits++
  ]){
    const fake=JSON.parse(saved);
    damage(fake);
    await expect(log.restore(JSON.stringify(fake))).rejects.toThrow(/verification/);
    expect(log.raw).toBe(saved);
  }
  await expect(log.restore(old)).rejects.toThrow(/older/);
  expect(log.raw).toBe(saved);
});

test('A failed durable write and a competing window cannot claim the same merchant revision',async()=>{
  let raw=await read('evidence/fv-006e/voyage/orbital.json'),interrupted=true;
  const disk={getItem:k=>k===SLOT?raw:null,setItem:(k,v)=>{if(interrupted)throw Error('quota');raw=v;}};
  const a=galacticLog(disk,null),b=galacticLog(disk,null);
  await Promise.all([a.open(0),b.open(0)]);
  const before=raw,ticket=a.ticket;
  await expect(a.commit(ticket,charter)).rejects.toThrow(/Could not save/);
  expect(raw).toBe(before);
  expect(a.snapshot.player.merchant).toBeUndefined();
  interrupted=false;
  const [first,again]=await Promise.all([a.commit(ticket,charter),a.commit(ticket,charter)]);
  expect(first).toEqual(again);
  expect(a.ticket.rev).toBe(ticket.rev+1);
  await expect(b.commit(ticket,charter)).rejects.toThrow(/Another window/);
  const restored=await restoreGalactic(raw);
  expect(await generationOneJournal(restored)).toBe(before);
  expect(restored.player.industry).toEqual(JSON.parse(before).player.industry);
});

test('A pending hearing and its mandate survive activation with distinct decision authority',async()=>{
  const old=await read('evidence/fv-007/playthroughs/first-decision.json');
  const log=galacticLog(null,null);
  await log.restore(old);
  const ticket=log.ticket;
  await send(log,charter);
  const stale={type:'campaignDecide',rev:ticket.rev,op:'cs03',choice:'cs03-office'};
  await expect(send(log,stale)).rejects.toThrow(/case file changed/);
  expect(campaignStatus(log.snapshot.player).pending.id).toBe('cs03');
  await send(log,{...stale,rev:log.ticket.rev});
  const after=await restoreGalactic(log.raw);
  expect(after.player.sovereignty.decisions.at(-1).choice).toBe(stale.choice);
  expect(await generationOneJournal(after)).toBe(old);
  expect(reservedLandings(after.player)).toBe(reservedLandings(JSON.parse(old).player)-1);
});

for(const ending of ['mutual','office','bond']){
  test('Generation I '+ending+' campaign, ships and funded frontier consignments remain recoverable',async()=>{
    const old=await read('evidence/fv-007/playthroughs/'+ending+'-pilot.json');
    const initial=JSON.parse(old);
    const log=galacticLog(null,null);
    await log.restore(old);
    expect(initial.player.jump.transit.length).toBeGreaterThan(0);
    await send(log,charter);
    const after=await restoreGalactic(log.raw);
    const {merchant,...player}=after.player;
    player.rev=merchant.through;
    expect(JSON.stringify(player)).toBe(JSON.stringify(initial.player));
    expect(await generationOneJournal(after)).toBe(old);
  });
}

test('One reserved cancellation entry and no second hold charge for an industrial pledge',async()=>{
  // Inspect the hold meter and the flight's independent extraction ceiling
  // with an isolated job fixture. This test cannot book or award any goods.
  const p=(await restoreGalactic(await read('evidence/fv-006e/voyage/orbital.json'))).player;
  const used=cargoUsed(p),free=cargoFree(p),reserve=reservedLandings(p);
  expect(used).toBe(9);
  for(const kind of ['refinery','freight']){
    const pilot={...p,merchant:{job:{kind,qty:2}}};
    const extra=kind==='refinery'?0:2;
    expect(reservedLandings(pilot)).toBe(reserve+1);
    expect(cargoUsed(pilot)).toBe(used+extra);
    const g={captain:pilot,network:{},orbit:{},worldId:pilot.world,seed:p.seed};
    beginProspecting(g);
    expect(g.prospect.free).toBe(free-extra);
  }
});

test('A booking in the last three slots can still fly or cancel, then descend',async()=>{
  // Same reader, writer and transactions as the production v3 slot. Lower
  // only the test entry cap to reach the boundary in six real receipts.
  for(const outcome of ['deliver','return','cancel']){
    const log=journalSlot(null,null,{SLOT,MAX_ENTRIES:6,MAX_BYTES:3000000,
      create:(id,seed)=>({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)}),
      restore:restoreGalactic,previous:[]});
    const p=()=>log.snapshot.player;
    await log.open(49619);
    await send(log,{type:'charter'});
    await send(log,{...crossing(p(),'cinderEast'),ticks:18000});
    await send(log,charter);
    expect(log.canBookOrbit).toBeTrue();
    const order=merchantDesk(p()).offers.find(o=>o.kind==='freight');
    await send(log,{type:'merchantBook',id:order.id});
    const checkpoint=log.raw;
    expect(log.canStage).toBeTrue();
    expect(log.canBookOrbit).toBeFalse();
    await expect(send(log,{type:'repair'})).rejects.toThrow();
    expect(log.raw).toBe(checkpoint);
    if(outcome==='cancel')await send(log,{type:'merchantCancel'});
    else await send(log,crossing(p(),outcome==='deliver'?order.to:order.from));
    expect(p().merchant.job).toBeNull();
    expect(p().merchant.recent.find(s=>s.id===order.id).fee).toBe(outcome==='deliver'?order.reward:0);
    expect(log.canStage).toBeFalse();
    expect(log.canDepart).toBeTrue();
    await send(log,{type:'flight',to:'pad',ticks:30000,kills:0,hp:p().hp,ammo:p().ammo.slice(),lost:false,proof:null});
    expect(p().berth).toBeFalsy();
    expect(log.canDepart).toBeFalse();
    expect((await restoreGalactic(log.raw)).player).toEqual(p());
  }
});
