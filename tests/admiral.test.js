// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {commandVoyage,duty,pilot,west} from '../scripts/command-voyage.js';
import {galacticLog,restoreGalactic} from '../src/galactic-log.js';
import {reservedLandings} from '../src/fleet-log.js';
import {transact} from '../src/career.js';
import {createGame} from '../src/sim.js';
import {wingTraffic} from '../src/merchant-traffic.js';

const saved=await commandVoyage();
test('two serials, a guarded carrier and an independently observed wing',async()=>{
  const player=(await restoreGalactic(saved.starter)).player;
  const g=createGame(player.seed,'career',{player,to:west,ascension:true,density:'peaceful'});
  expect(wingTraffic(g).map(s=>s.serial)).toEqual([saved.heavy]);
  expect(transact(player,{type:'capitalBoard',id:saved.heavy}).ok).toBe(false);
  expect(transact(player,{type:'switch',id:saved.serial}).ok).toBe(false);
  expect(saved.p().vessel).toBe(saved.serial);
  expect(saved.p().command.experience.lina).toBe(2);
  expect(saved.p().command.experience.oru).toBe(1);
  expect(saved.p().enterprise.facilities['warehouse/cinderEast'].stock.truss).toBe(1);
});
test('every non-freight duty is recalled once or left queued, depot recovery returns cash',async()=>{
  const {send,p}=await pilot(saved.starter);
  await send({type:'recall',serial:saved.serial});
  for(const job of ['hold','dock','home','meet','patrol','form','escort','recover']){
    await send(duty(saved.serial,job,job==='recover'?'warehouse/cinderEast':''));
    await send({type:'recall',serial:saved.serial});
    expect(transact(p(),{type:'recall',serial:saved.serial}).ok).toBe(false);
  }
  const pending=reservedLandings(p());
  await send({type:'releaseEnterprise'});
  expect(p().command.roster).toEqual([]);
  expect(reservedLandings(p())).toBe(pending-1);
  expect(transact(p(),{type:'releaseEnterprise'}).ok).toBe(false);
});
test('restore rejects drift, a failed write preserves the deployed packet and ticket',async()=>{
  const draft=JSON.parse(saved.starter);
  draft.player.command.roster[0].balance++;
  await expect(restoreGalactic(JSON.stringify(draft))).rejects.toThrow();
  let data=null,fail=false;
  const log=galacticLog({getItem:()=>data,setItem:(_,v)=>{if(fail)throw Error();data=v;}},null);
  await log.restore(saved.starter);
  const ticket=log.ticket,a={type:'recall',serial:saved.serial};
  fail=true;
  await expect(log.commit(ticket,a)).rejects.toThrow();
  expect(log.raw).toBe(saved.starter);
  fail=false;
  const entry=await log.commit(ticket,a);
  expect(await log.commit(ticket,a)).toEqual(entry);
  expect((await restoreGalactic(data)).player.command.roster[0].order).toBeNull();
});
