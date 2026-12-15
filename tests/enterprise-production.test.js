// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import {galacticLog,restoreGalactic,SLOT} from '../src/galactic-log.js';
import {journalSlot,reservedLandings,landingBytes} from '../src/fleet-log.js';
import {industryDesk} from '../src/industry.js';
import {occupied,supports} from '../src/enterprise-production.js';
import {plan,transfer,purchase,shift,landing,corpus} from '../scripts/enterprise-production.js';

const id='surface/pad',shed='warehouse/pad',shop='workshop/pad';
const upgrade=(module,target=id)=>({type:'upgradeWorks',id:target,module});
const suspend=(suspended,target=id)=>({type:'suspendWorks',id:target,suspended});
const stop=(order,target=id)=>({type:'stopOrder',id:target,order});
const fund=amount=>({type:'fundEnterprise',amount});
const release={type:'releaseEnterprise'};
function controls(log){
  const p=()=>log.snapshot.player,f=(key=id)=>p().enterprise.facilities[key];
  const send=a=>log.commit(log.ticket,a);
  const deny=async(a,re,ticket=log.ticket)=>{
    const before=log.raw;
    await expect(log.commit(ticket,a)).rejects.toThrow(re);
    expect(log.raw).toBe(before);
    expect(JSON.stringify(log.snapshot)).toBe(before);
  };
  return {log,p,f,send,deny};
}
async function start({raw={iron:9},budget=2500,tenure='buy'}={}){
  const h=controls(galacticLog(null,null)),{log,send,p}=h;
  await log.open(49619);
  await send({type:'charter'});
  await send({type:'industry'});
  await send({type:'equip',id:'cutter'});
  await send(landing(p(),raw,'pad',12));
  await send({type:'merchantCharter'});
  await send({type:'enterpriseCharter'});
  await send(purchase(id,tenure));
  if(budget)await send(fund(budget));
  return h;
}

test('independent recipe columns across seven worlds and both service domains',async()=>{
  const result=await corpus(16,false);
  expect(result).toMatchObject({productionHistories:16,warehouseHistories:16,
    batches:{steel:12,coolant:8,cathode:8,lens:4,truss:4,pump:4,cell:4,array:4}});
});

test('partial transfers preserve the unrequested remainder and a full store rejects overflow',async()=>{
  const {f,send,deny,p,log}=await start({tenure:'lease'});
  const move=transfer('hold',id,'iron',5),ticket=log.ticket;
  for(const qty of [0,6.5,-2,2**53,'4',true,null,10])await deny({...move,qty});
  for(const good of ['rawore','machinery','constructor','__proto__',null])await deny({...move,good});
  for(const to of ['hold',null,'constructor','surface/yard','__proto__'])await deny({...move,to});
  await deny(move,/invalid order/,{id:'other',rev:ticket.rev});
  const receipt=await send(move);
  expect(f().stock).toEqual({iron:5});
  expect(p().industry.hold).toEqual({iron:4});
  expect(await log.commit(ticket,move)).toEqual(receipt);
  await deny({...move,qty:2},/conflict/,ticket);
  await deny({...move,qty:2},/full/);
  await send({...move,qty:1});
  expect(occupied(f())).toBe(6);
  await deny({...move,qty:1},/full/);
  expect(p().industry.hold).toEqual({iron:3});
  const funds=p().enterprise.funds;
  await send(plan(id,'steel'));
  expect(f().status).toBe('output blocked');
  expect(f().stock).toEqual({iron:6});
  expect(p().enterprise.funds).toBe(funds);
  await send(transfer(id,'hold','iron',1));
  expect(f().status).toBe('processing');
  expect(f().stock).toEqual({iron:3});
  expect(occupied(f())).toBe(6);
  await deny({...move,qty:1},/full/);
  await send(release);
  expect(f().stock).toEqual({iron:5});
  expect(p().industry.hold).toEqual({iron:4});
  expect(p().enterprise.funds).toBe(funds-64);
  await deny(release);
  await send({type:'buy',good:'machinery',qty:10});
  await deny(transfer(id,'hold','iron',1),/hold space/);
  await send(landing(p(),{},'yard'));
  await deny(move,/shared service/);
});

test('orders wait for both inputs and funds, reserve inputs once, and respect an output ceiling',async()=>{
  const {f,send,deny,p,log}=await start({budget:63});
  await send(plan(id,'steel',2,{reserve:1,limit:1}));
  expect(f().status).toBe('awaiting materials');
  await send(transfer('hold',id,'iron',2));
  expect(f().status).toBe('awaiting materials');
  await send(transfer('hold',id,'iron',3));
  expect(f().status).toBe('awaiting funds');
  expect(f().stock).toEqual({iron:5});
  await deny(upgrade('storage'),/funds/);
  await send(fund(1));
  expect(f().work[0].input).toEqual({iron:2});
  expect(f().stock).toEqual({iron:3});
  expect(p().industry.used).toEqual({});
  expect(p().enterprise.funds).toBe(0);
  await deny(shift(id),/funds/);
  await send(fund(200));
  const before=p(),ticket=log.ticket;
  const receipt=await send(shift(id));
  expect(p().day).toBe(before.day);
  expect(p().merchant).toEqual(before.merchant);
  expect(f().stock).toEqual({iron:3,steel:1});
  expect(f().status).toBe('output blocked');
  expect(receipt.enterprise.batches).toEqual([{id:before.enterprise.facilities[id].work[0].id,
    good:'steel',result:'completed'}]);
  const reopened=galacticLog(null,null);
  await reopened.restore(log.raw);
  expect(await reopened.commit(ticket,shift(id))).toEqual(receipt);
  expect(reopened.raw).toBe(log.raw);
  await deny(shift(id));
  await send(transfer(id,'hold','steel',1));
  expect(f().work).toHaveLength(1);
  expect(f().stock).toEqual({iron:1});
  await send(shift(id));
  expect(f().status).toBe('completed');
  expect(p().industry.used).toEqual({iron:4});
  expect(p().industry.made).toEqual({steel:2});
  expect(p().enterprise.funds).toBe(56);
  expect(f().condition).toBe(90);
  await deny(shift(id));
});

test('suspension freezes work, priority selects available inputs and cancellation returns only its own batch',async()=>{
  const {f,send,deny,p,log}=await start({raw:{iron:6,ice:3}});
  await send(transfer('hold',id,'iron',6));
  await send(transfer('hold',id,'ice',3));
  await send(suspend(true));
  for(const [good,priority] of [['steel',1],['lens',9],['coolant',5],['steel',1]])
    await send(plan(id,good,1,{priority}));
  expect(f().work).toHaveLength(0);
  await deny(plan(id,'steel'),/four/);
  await deny(transfer(id,'hold','ice',1),/Resume/);
  await send(suspend(false));
  expect(f().work[0].good).toBe('coolant');
  const order=f().work[0].order;
  await send(suspend(true));
  const before=f();
  await send(landing(p()));
  expect(f()).toEqual(before);
  expect((await restoreGalactic(log.raw)).player).toEqual(p());
  await deny(shift(id));
  await send(stop(order));
  expect(f().stock).toEqual({iron:6,ice:3});
  expect(f().recent[0].result).toBe('cancelled');
  await deny(stop(order));
  await send(suspend(false));
  const selected=f().queue[1].id;
  expect(f().work[0].order).toBe(selected);
  await send(shift(id));
  expect(f().work[0].order).not.toBe(selected);
  expect(f().condition).toBe(95);
  await send(suspend(true));
  await send({type:'serviceWorks',id});
  expect(f().condition).toBe(100);
  expect(f().work[0].input).toEqual({iron:2});
  expect(p().enterprise.accounts.maintenance).toBe(-10);
  await deny({type:'serviceWorks',id});
  await send(release);
  expect(f().queue).toEqual([]);
  expect(f().stock).toEqual({iron:4,ice:3,steel:1});
  expect(p().industry.used).toEqual({iron:2});
});

test('capacity and efficiency upgrades leave running work unchanged and pay the proper port',async()=>{
  const {f,send,deny,p}=await start();
  const serial=f().serial,credit=p().markets.pad.credits;
  await send(transfer('hold',id,'iron',6));
  await send(plan(id,'steel',3));
  await send(upgrade('storage'));
  await send(upgrade('efficiency'));
  await send(upgrade('capacity'));
  for(const key of ['storage','capacity','efficiency','free','toString'])await deny(upgrade(key));
  expect(f().serial).toBe(serial);
  expect(f().capacity).toBe(2);
  expect(f().storage).toBe(24);
  expect(f().work.map(w=>w.fee)).toEqual([64,48]);
  expect(p().markets.pad.credits).toBe(credit+240+320+480+64+48);
  await send(shift(id));
  expect(f().stock).toEqual({steel:2});
  expect(f().work[0].fee).toBe(48);
  await send(shift(id));
  expect(f().stock).toEqual({steel:3});
  expect(p().industry.used).toEqual({iron:6});
  expect(p().enterprise.accounts.processing).toBe(-160);
  await send(purchase(shed));
  await send(purchase(shop));
  await deny(upgrade('capacity',shed));
  expect(supports(f(shop),'truss')).toBeTrue();
  await deny(plan(shed,'steel'));
  await deny(plan(shop,'steel'));
  await deny(plan(id,'truss'));
  for(const extra of [{qty:0},{qty:33},{priority:10},{priority:'1'},{limit:25},{limit:0},
    {reserve:-1},{reserve:25},{good:'__proto__'},{good:null},{days:0}])await deny(plan(id,'steel',1,extra));
  await send(transfer(id,shop,'steel',2));
  await send(plan(shop,'truss'));
  await send(shift(shop));
  expect(f(shop).work[0].left).toBe(1);
  await send(suspend(true,shop));
  await send(landing(p()));
  expect(f(shop).work[0].left).toBe(1);
  await send(suspend(false,shop));
  await send(shift(shop));
  expect(f(shop).stock).toEqual({truss:1});
});

test('public and private bins advance on the same paid shift while retaining distinct title and fee accounts',async()=>{
  const {f,p,send,deny}=await start();
  const offer=industryDesk(p()).offers.find(o=>o.good==='steel');
  await send({type:'pledge',id:offer.id});
  await send({type:'process',good:'steel'});
  await send(transfer('hold',id,'iron',2));
  await send(plan(id,'steel'));
  const before=p();
  await send({type:'shift'});
  expect(f().stock).toEqual({steel:1});
  expect(p().industry.jobs).toEqual(before.industry.jobs);
  expect(p().industry.contract.made).toBe(1);
  expect(p().day).toBe(before.day);
  expect(p().credits).toBe(before.credits-40);
  expect(p().enterprise.funds).toBe(before.enterprise.funds);
  await deny({type:'fulfil',id:offer.id});
  await send(transfer(id,'hold','steel',1));
  await send({type:'fulfil',id:offer.id});
  expect(p().credits).toBe(before.credits-40+offer.pay);
  await send({type:'collect',id:p().industry.jobs[0].id});
  expect(p().industry.hold).toEqual({iron:5,steel:1});
  expect(p().industry.used).toEqual({iron:4});
});

test('the last reserved receipt can unwind all queues with no operating funds, even while suspended',async()=>{
  const {log,p,send}=await start({budget:128});
  await send(transfer('hold',id,'iron',6));
  await send(plan(id,'steel',2));
  await send(plan(id,'steel'));
  await send(suspend(true));
  await send({type:'drawEnterprise',amount:64});
  expect(reservedLandings(p())).toBe(1);
  const bytes=new TextEncoder().encode(log.raw).length;
  for(const byBytes of [true,false]){
    const tiny=controls(journalSlot(null,null,{SLOT,previous:[],restore:restoreGalactic,
      MAX_BYTES:byBytes?bytes+landingBytes(p()):3000000,MAX_ENTRIES:byBytes?8800:p().rev+1}));
    await tiny.log.restore(log.raw);
    await tiny.deny(fund(1),/reserved/);
    await tiny.send(release);
    expect(tiny.f().stock).toEqual({iron:6});
    expect(tiny.f().work).toEqual([]);
    expect(tiny.f().queue).toEqual([]);
    expect(tiny.p().enterprise.funds).toBe(0);
    expect(reservedLandings(tiny.p())).toBe(0);
    expect((await restoreGalactic(tiny.log.raw)).player).toEqual(tiny.p());
  }
});

test('post-activation public work retains one terminal return to the original bin',async()=>{
  const {p,log,send}=await start({raw:{iron:3}});
  const raw=log.raw,base=p().rev;
  const limited=async extra=>{
    const slot=journalSlot(null,null,{SLOT,previous:[],restore:restoreGalactic,
      MAX_BYTES:3000000,MAX_ENTRIES:base+extra});
    await slot.restore(raw);
    return controls(slot);
  };
  const process={type:'process',good:'steel'};
  await (await limited(1)).deny(process,/reserved/);
  const tiny=await limited(2);
  await tiny.send(process);
  const job=tiny.p().industry.jobs[0];
  expect(reservedLandings(tiny.p())).toBe(1);
  await tiny.send(release);
  expect(tiny.p().industry.jobs[0].returned).toBeTrue();
  expect(reservedLandings(tiny.p())).toBe(0);
  await log.restore(tiny.log.raw);
  await send({type:'collect',id:job.id});
  expect(p().industry.hold).toEqual({iron:3});
  expect(p().industry.made).toEqual({});
  expect(p().industry.jobs).toHaveLength(0);
  await expect(send({type:'collect',id:job.id})).rejects.toThrow();
});
