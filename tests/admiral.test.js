// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {commandVoyage,duty,pilot,east,west} from '../scripts/command-voyage.js';
import {checkpoint} from '../scripts/enterprise-voyage.js';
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

async function rendezvousPilot(){
  const h=await pilot(await checkpoint(398)),{p,send}=h;
  expect(p().station).toBe(east);
  const original=p().vessel;
  await send({type:'buyShip',id:'pathfinder'});
  const serial=p().vessel;
  await send({type:'switch',id:original});
  await send({type:'commission'});
  await send({type:'hire',captain:'lina'});
  await send({type:'assign',serial,captain:'lina'});
  return {...h,serial};
}
test('queued rendezvous retains dispatch port across travel, restore and refuelling',async()=>{
  const {log,p,send,flyTo,serial}=await rendezvousPilot();
  await send({type:'provision',serial,amount:250});
  await send(duty(serial,'meet'));
  expect(p().command.roster[0].order.phase).toBe('queued');
  await flyTo(west);
  expect(p().station).toBe(west);
  const resumed=await pilot(log.raw);
  await resumed.send({type:'bunker',serial});
  const order=resumed.p().command.roster[0].order;
  expect(order.phase).toBe('deployed');
  expect(order.to).toBe(east);
  expect(order.from).toBe(east);
  expect(p().command.roster[0].order.to).toBe(east);
  await resumed.flyTo(east,'turn');
  expect(resumed.p().station).toBe(west);
  expect(resumed.p().command.roster[0].order).toBeNull();
  expect(resumed.p().hangar.find(s=>s.vessel===serial).station).toBe(east);
  expect(resumed.p().command.recent[0].result).toBe('missed rendezvous');
  expect((await restoreGalactic(resumed.log.raw)).player).toEqual(resumed.p());
});

test('queued rendezvous retains destination when wages are funded after travel',async()=>{
  const {p,send,flyTo,serial}=await rendezvousPilot();
  await send({type:'provision',serial,amount:24});
  await send({type:'bunker',serial});
  await send(duty(serial,'meet'));
  const roster=()=>p().command.roster[0];
  expect(roster().order.phase).toBe('queued');
  expect(roster().order.to).toBe(east);
  expect(roster().fuel).toBe(4);
  await flyTo(west);
  expect(p().station).toBe(west);
  expect(roster().order.to).toBe(east);
  await send({type:'provision',serial,amount:17});
  expect(roster().order.phase).toBe('deployed');
  expect(roster().order.to).toBe(east);
  expect(roster().fuel).toBe(3);
  await send({type:'recall',serial});
  await send({type:'provision',serial,amount:17});
  await send(duty(serial,'meet'));
  expect(roster().order.to).toBe(west);
});

test('Enterprise deposits retry queued freight and reserve the lot exactly once',async()=>{
  const {log,p,send,serial}=await rendezvousPilot();
  const shop='workshop/'+east;
  const roster=()=>p().command.roster[0];
  const stock=()=>p().enterprise.facilities[shop].stock.truss??0;
  await send({type:'provision',serial,amount:250});
  await send({type:'bunker',serial});
  await send({type:'drawEnterprise',amount:p().enterprise.funds});
  const initial=stock(),cash=roster().balance;
  await send(duty(serial,'sale',shop,'truss',1));
  expect(roster().order.phase).toBe('queued');
  expect(roster().order.reason).toBe('Add operating funds for freight and any purchases.');
  expect(p().enterprise.agreement).toBeNull();
  await send({type:'fundEnterprise',amount:1});
  expect(roster().order.phase).toBe('queued');
  expect(stock()).toBe(initial);
  expect(roster().fuel).toBe(4);
  await send({type:'fundEnterprise',amount:99});
  expect(roster().order.phase).toBe('reserved');
  const agreement=p().enterprise.agreement;
  expect(agreement.operator).toBe(serial);
  expect(stock()).toBe(initial-1);
  expect(roster().fuel).toBe(3);
  expect(roster().balance).toBe(cash-17);
  await send({type:'fundEnterprise',amount:100});
  expect(p().enterprise.agreement).toEqual(agreement);
  expect(stock()).toBe(initial-1);
  expect(roster().fuel).toBe(3);
  expect(roster().balance).toBe(cash-17);
  expect((await restoreGalactic(log.raw)).player).toEqual(p());
});
