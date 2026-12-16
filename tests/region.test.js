// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {regionalStudy} from '../scripts/region-histories.js';
import {regionVoyage} from '../scripts/region-voyage.js';
import {pilot,duty,shop} from '../scripts/command-voyage.js';
import {checkpoint} from '../scripts/enterprise-voyage.js';
import {returnLeg} from '../scripts/command-histories.js';
import {journalSlot,reservedLandings,landingBytes} from '../src/fleet-log.js';
import {restoreGalactic,SLOT} from '../src/galactic-log.js';
import {tenders} from '../src/region.js';
import {transact} from '../src/career.js';

test('region model covers withdrawal, recall, loss and peaceful service',async()=>{
  expect((await regionalStudy(8)).outcomes).toEqual({recovered:2,lost:2,withdrawn:2,recalled:2});
});
test('one protected packet, one security payment, no campaign allegiance',async()=>{
  const {send,p,log}=await pilot(await checkpoint(398));
  const serial=p().capital.ships[0].id,prior=structuredClone(p().sovereignty);
  await send({type:'regionCharter'});
  await send({type:'commission'});
  await send({type:'hire',captain:'oru'});
  await send({type:'assign',serial,captain:'oru'});
  await send({type:'provision',serial,amount:160});
  await send({type:'bunker',serial});
  const start=p().vessel;
  await send({type:'buyShip',id:'mule'});
  const freighter=p().vessel;
  await send({type:'switch',id:start});
  await send({type:'hire',captain:'lina'});
  await send({type:'assign',serial:freighter,captain:'lina'});
  await send({type:'provision',serial:freighter,amount:160});
  await send({type:'bunker',serial:freighter});
  await send(duty(freighter,'sale',shop,'truss',1));
  await send(returnLeg);
  await send(duty(serial,'escort'));
  const job=tenders(p()).find(o=>o.kind==='protection');
  expect(job.fee).toBe(110);
  const a={type:'regionBook',offer:job.id};
  await send(a);
  const fork=await pilot(log.raw);
  await fork.send({type:'recall',serial});
  await fork.send(returnLeg);
  expect(fork.p().industry.lost.truss).toBe(1);
  expect(fork.p().regional.districts.reach.paid).toBe(0);
  await send(returnLeg);
  expect(p().regional.districts.reach.paid).toBe(110);
  expect(p().industry.lost.truss).toBeUndefined();
  expect(transact(p(),a).ok).toBe(false);
  await send(duty(serial,'patrol'));
  await send(returnLeg);
  expect(p().regional.districts.reach.security).toBe(2);
  expect(p().regional.districts.reach.until).toBe(0);
  expect(p().sovereignty).toEqual(prior);
},30000);
test('forged standing, interrupted close and final enterprise slot',async()=>{
  const {reserved:raw}=await regionVoyage();
  const bad=JSON.parse(raw),original=JSON.parse(raw).player;
  bad.player.regional.districts.reach.rep++;
  await expect(restoreGalactic(JSON.stringify(bad))).rejects.toThrow();
  const slots=reservedLandings(original);
  let data=null,fail=false;
  const slot=journalSlot({getItem:()=>data,setItem:(_,v)=>{if(fail)throw Error('quota');data=v;}},null,
    {SLOT,create:null,previous:[],restore:restoreGalactic,MAX_ENTRIES:original.rev+slots,
      MAX_BYTES:new TextEncoder().encode(raw).length+slots*landingBytes(original)});
  await slot.restore(raw);
  const t=slot.ticket,a={type:'releaseEnterprise'};
  await expect(slot.commit(t,{type:'drawEnterprise',amount:1})).rejects.toThrow(/reserved/);
  fail=true;
  await expect(slot.commit(t,a)).rejects.toThrow(/save/);
  expect(data).toBe(raw);
  fail=false;
  const receipt=await slot.commit(t,a);
  expect(await slot.commit(t,a)).toEqual(receipt);
  const {player:p}=await restoreGalactic(data);
  expect(p.regional.job).toBeNull();
  expect(p.regional.districts.reach.funds).toBe(2500);
  expect(p.enterprise.facilities[shop].stock.truss).toBe(1);
},30000);
