// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {galacticLog,SLOT,restoreGalactic} from '../src/galactic-log.js';
import {journalSlot,reservedLandings,landingBytes} from '../src/fleet-log.js';
import {landing,plan,purchase,shift,transfer} from '../scripts/enterprise-production.js';

const bytes=raw=>new TextEncoder().encode(raw).length;

// A single deposit can start all 48 lines at once. Exercise the largest
// posting set and both terminal choices from the same real save. These
// synthetic flight receipts fund the pilot and debit actual mineral sites.
test('twelve complexes, 48 simultaneous batches and exactly two receipts left',async()=>{
  const log=galacticLog(null,null);
  await log.open(123);
  const send=a=>log.commit(log.ticket,a),p=()=>log.snapshot.player;
  await send({type:'charter'});
  await send({type:'industry'});
  await send({type:'equip',id:'cutter'});
  for(let i=0;i<2;i++)await send(landing(p(),{},'pad',64));
  await send({type:'merchantCharter'});
  await send({type:'enterpriseCharter'});
  await send({type:'fundEnterprise',amount:12*480});
  const ids=[];
  for(const world of ['cinder','iskra','vesper','aurelia','pelagos','brimstone']){
    if(world!=='cinder'){
      await send(landing(p(),{},p().world==='cinder'?'pad':p().world+'1'));
      await send({type:'transfer',id:world});
    }
    for(const side of ['East','West']){
      const station=world+side,id='complex/'+station;
      await send(landing(p(),{iron:9},station));
      await send(purchase(id,'lease'));
      await send({type:'upgradeWorks',id,module:'capacity'});
      await send(transfer('hold',id,'iron',9));
      ids.push(id);
    }
  }
  expect(p().industry.mined).toEqual({iron:108});
  expect(p().enterprise.funds).toBe(0);
  for(const id of ids)await send(plan(id,'steel',4));
  const priorBytes=bytes(log.raw);
  const deposit=await send({type:'fundEnterprise',amount:6000});
  expect(deposit.enterprise.postings).toHaveLength(49);
  expect(deposit.enterprise.postings[0].category).toBe('capital');
  const batches=deposit.enterprise.postings.slice(1).map(x=>x.ref);
  expect(new Set(batches).size).toBe(48);
  expect(p().enterprise.funds).toBe(6000-48*64);
  expect(bytes(log.raw)-priorBytes).toBeLessThan(landingBytes(p()));
  expect(reservedLandings(p())).toBe(2);

  for(const complete of [false,true]){
    const limited=journalSlot(null,null,{SLOT,previous:[],restore:restoreGalactic,
      MAX_BYTES:bytes(log.raw)+2*landingBytes(p()),MAX_ENTRIES:p().rev+2});
    await limited.restore(log.raw);
    const ticket=limited.ticket;
    await expect(limited.commit(ticket,{type:'drawEnterprise',amount:1})).rejects.toThrow(/reserved/);
    const action=complete?shift(ids.at(-1)):{type:'releaseEnterprise'};
    const receipt=await limited.commit(ticket,action);
    expect(receipt.enterprise.batches).toHaveLength(48);
    expect(receipt.enterprise.batches.every(w=>w.result===(complete?'completed':'cancelled'))).toBeTrue();
    expect(receipt.enterprise.batches.map(w=>w.id).sort()).toEqual([...batches].sort());
    const saved=limited.raw;
    expect(await limited.commit(ticket,action)).toEqual(receipt);
    expect(limited.raw).toBe(saved);
    const restored=(await restoreGalactic(saved)).player;
    expect(restored).toEqual(limited.snapshot.player);
    expect(restored.industry.used).toEqual(complete?{iron:96}:{});
    expect(restored.industry.made).toEqual(complete?{steel:48}:{});
    expect(restored.enterprise.funds).toBe(6000-48*64-(complete?40:0));
    for(const id of ids){
      const f=restored.enterprise.facilities[id];
      expect(f.stock).toEqual(complete?{iron:1,steel:4}:{iron:9});
      expect(f.work).toHaveLength(0);
      expect(f.queue).toHaveLength(0);
    }
    expect(reservedLandings(restored)).toBe(1);
    expect(limited.canDepart).toBeTrue();
    await limited.commit(limited.ticket,landing(restored,{},'brimstone1'));
    expect(limited.canDepart).toBeFalse();
    const landed=(await restoreGalactic(limited.raw)).player;
    expect(landed.station).toBe('brimstone1');
    expect(reservedLandings(landed)).toBe(0);
  }
});
