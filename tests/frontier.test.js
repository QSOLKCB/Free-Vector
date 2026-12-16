// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {integrationStudy} from '../scripts/frontier-histories.js';
import {frontierVoyage,balance} from '../scripts/frontier-voyage.js';
import {transact} from '../src/career.js';
import {regionalAtlas} from '../src/region-desk.js';
import {journalSlot,reservedLandings,landingBytes} from '../src/fleet-log.js';
import {SLOT,restoreGalactic} from '../src/galactic-log.js';
import pin from '../qualification/020/frontier-voyage.json';
test('compatible exports follow activation time, even in reverse order',async()=>{
  const r=await integrationStudy(18);
  expect(r.versions).toEqual([6,6,6]);
  expect(Object.values(r.orders)).toEqual(Array(6).fill(3));
  expect(r.activationExports).toBe(90);
},30000);
test('Grand Voyage, disjoint custody, remote refusal and one final close',async()=>{
  const {receipt,starter,captures}=await frontierVoyage();
  expect(receipt).toEqual(pin);
  expect(receipt.rows.filter(x=>x.flight)).toHaveLength(17);
  const log=await restoreGalactic(starter),p=log.player;
  const service={type:'siteFuel',id:'warehouse/cinderEast',serial:p.command.roster[0].serial};
  expect(transact(p,service).ok).toBe(false);
  const local=transact(p,{...service,serial:p.command.roster[1].serial});
  expect(local.ok).toBe(true);
  expect(local.player.enterprise.funds).toBe(p.enterprise.funds-12);
  expect(balance(local.player)).toEqual(balance(p));
  expect(local.player.command.roster[0]).toEqual(p.command.roster[0]);
  for(const k of ['reach','lyra','veil'])expect(regionalAtlas(p,k)).toContain('Influence estimate');
  expect(JSON.stringify(log)).toBe(starter);
  const raw=captures.tender,original=JSON.parse(raw).player,slots=reservedLandings(original);
  const full=journalSlot(null,null,{SLOT,create:null,previous:[],restore:restoreGalactic,
    MAX_ENTRIES:original.rev+slots,MAX_BYTES:new TextEncoder().encode(raw).length+slots*landingBytes(original)});
  await full.restore(raw);
  const ticket=full.ticket,act={type:'releaseEnterprise'};
  await expect(full.commit(ticket,{type:'drawEnterprise',amount:1})).rejects.toThrow(/reserved/);
  const close=await full.commit(ticket,act);
  expect(await full.commit(ticket,act)).toEqual(close);
  const restored=await restoreGalactic(full.raw);
  expect(balance(restored.player)).toEqual(balance(original));
  expect(restored.player.regional.job).toBeNull();
  expect(restored.player.command.roster).toEqual([]);
},60000);
