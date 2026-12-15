// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {galacticLog,restoreGalactic,preEnterpriseJournal,SLOT} from '../src/galactic-log.js';
import {newV3,transact} from '../src/career.js';
import {catalogue,statement} from '../src/enterprise-registry.js';
import {registryStudy} from '../scripts/enterprise-registry.js';

const buy={type:'acquireWorks',id:'surface/pad',tenure:'buy'};
async function register(disk=null){
  const log=galacticLog(disk,null);
  await log.open(3342);
  expect(await preEnterpriseJournal(log.snapshot)).toBeNull();
  for(const type of ['charter','industry','merchantCharter','enterpriseCharter'])
    await log.commit(log.ticket,{type});
  return log;
}
test('three generations retain their full prefix, individual accounts and title through resale',async()=>{
  expect(await registryStudy(12)).toMatchObject({sources:{v1:3,v2:3,v3:6},transitions:108});
});
test('property is optional, one title per location, operator and revision',async()=>{
  expect(transact(newV3(5),{type:'enterpriseCharter'}).ok).toBeFalse();
  const log=await register();
  for(const action of [{...buy,id:'surface/mine'},{...buy,id:'refinery/pad'},
    {...buy,tenure:'gift'}, {...buy,price:1}, {type:'enterpriseCharter'},
    ...[0,-1,1.5,2501,'1',null,2**53].map(amount=>({type:'fundEnterprise',amount}))]){
    await expect(log.commit(log.ticket,action)).rejects.toThrow();
  }
  const cash=log.snapshot.player.credits;
  await log.commit(log.ticket,buy);
  const p=log.snapshot.player;
  expect(transact(p,{type:'disposeWorks',id:buy.id},'other').ok).toBeFalse();
  expect(p.credits).toBe(cash-620);
  expect(statement(p)).toMatchObject({costs:620,revenue:0,inventory:0,profit:-620});
  for(const fn of [q=>q.player.enterprise.facilities[buy.id].owner='other',
    q=>q.player.enterprise.funds++,q=>q.entries.at(-1).enterprise.change.price--,
    q=>q.entries.at(-1).enterprise.postings[0].station='mine',q=>q.player.enterprise.through--]){
    const q=JSON.parse(log.raw);
    fn(q);
    await expect(restoreGalactic(JSON.stringify(q))).rejects.toThrow(/verification/);
  }
});
test('one durable title after a competing window and duplicate request',async()=>{
  let raw=null;
  const disk={getItem:key=>key===SLOT?raw:null,setItem:(_,v)=>raw=v};
  const a=await register(disk),b=galacticLog(disk,null);
  await b.open(0);
  const ticket=a.ticket;
  const [first,again]=await Promise.all([a.commit(ticket,buy),a.commit(ticket,buy)]);
  expect(first).toEqual(again);
  await expect(b.commit(ticket,buy)).rejects.toThrow(/Another window/);
  expect(a.raw).toBe(raw);
  expect(a.snapshot.player.enterprise.changes).toHaveLength(1);
  expect(a.snapshot.player.enterprise.facilities[buy.id].receipt).toBe(first.id);
});
test('six compatible concessions, relay and frontier sites have no dealerships',()=>{
  expect(new Set([...catalogue('pad'),...catalogue('cinderEast')].map(l=>l.type)).size).toBe(6);
  for(const id of ['lyra','veil','__proto__','constructor',''])expect(catalogue(id)).toEqual([]);
});
test('an empty account displays zero without a debit sign',async()=>{
  const log=await register();
  const account=statement(log.snapshot.player);
  for(const key of ['expenses','escrow','costs','operatingResult','profit']){
    expect(Object.is(account[key],0)).toBeTrue();
    expect(account[key].toLocaleString('en-AU')).toBe('0');
  }
});
