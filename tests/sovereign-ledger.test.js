// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {newV3,newV2,newPlayer,transact} from '../src/career.js';
import {campaignStatus} from '../src/sovereignty.js';
import {OPERATIONS} from '../src/sovereign-story.js';
import {createSortie,sortieProof,guidedProof,sortieTick} from '../src/sovereign-flight.js';
import {galacticLog,restoreGalactic,SLOT} from '../src/galactic-log.js';
import {reservedLandings} from '../src/fleet-log.js';

const start={type:'campaignStart',rev:0};
const accept={type:'campaignAccept',op:'cs01',rev:1};
const captain=()=>transact(transact(newV3(42),start).player,accept).player;
const proof=p=>guidedProof(p,OPERATIONS[0]);
const flight=p=>({type:'campaignFlight',op:'cs01',rev:p.rev,proof:proof(p)});
test('only v3 captains can start the optional extension, with no market mutation or free repair',()=>{
  for(const legacy of [newV2(42),newPlayer(42)])expect(transact(legacy,start).ok).toBe(false);
  const p=newV3(42);
  const old=JSON.stringify(p);
  const {sovereignty,rev,...pilot}=transact(p,start).player;
  expect(rev).toBe(1);
  expect({...pilot,rev:0}).toEqual(p);
  expect(JSON.stringify(p)).toBe(old);
  expect(sovereignty.fund).toBe(12000);
  expect(campaignStatus(p).active).toBe(false);
});
test('only a genuine recovered flight at this berth admits the ordered objectives',()=>{
  const p=captain(),a=flight(p);
  const original=JSON.stringify(p);
  for(const bad of [null,{}, {...a.proof,ticks:0},{...a.proof,tape:''},
    {...a.proof,op:'cs02'},{...a.proof,ticks:a.proof.ticks+1},
    {...a.proof,vessel:'copy'},{...a.proof,rev:3},{...a.proof,won:true},
    {...a.proof,tape:'?'.repeat(400000)}]){
    expect(transact(p,{...a,proof:bad}).ok).toBe(false);
  }
  for(const bad of [{reward:10},{choice:'cs03-mutual'},{rev:0},{op:'cs03'}])
    expect(transact(p,{...a,...bad}).ok).toBe(false);
  expect(JSON.stringify(p)).toBe(original);
  const r=transact(p,a);
  expect(r.ok).toBe(true);
  const {sovereignty:c}=r.player;
  expect(c.receipts[0].events.map(e=>e.id)).toEqual(['cs01/field/1','cs01/field/2','cs01/extract']);
  expect(c.paid+c.fund).toBe(12000);
  expect(r.player.credits-p.credits).toBe(180);
  expect(r.player.hp).toBe(p.hp);
  expect(r.player.ammo).toEqual(p.ammo);
  expect(r.player.markets).toEqual(p.markets);
  expect(r.player.cargo).toEqual(p.cargo);
  expect(c.evidence[0].rev).toBe(r.player.rev);
  expect(transact(r.player,a).ok).toBe(false);
  expect(campaignStatus(r.player).block).toContain('Orbital Network');
  const next=transact(r.player,{type:'campaignAccept',rev:3,op:'cs02'}).player;
  expect(transact(next,{type:a.type,op:'cs02',rev:4,proof:guidedProof(next,OPERATIONS[1])}).ok).toBe(false);
});
test('observing a marker and practice cannot issue a receipt, ordinary work stays available',()=>{
  const p=captain();
  const s=createSortie(p,OPERATIONS[0],{practice:true});
  while(s.status==='flying'&&!s.stage)sortieTick(s);
  expect(s.stage).toBe(1);
  expect(sortieProof(s)).toBeNull();
  while(s.status==='flying')sortieTick(s);
  expect(sortieProof(s)).toBeNull();
  expect(p.sovereignty.receipts).toHaveLength(0);
  const traded=transact(p,{type:'buy',good:'fuel',qty:1});
  expect(traded.ok).toBe(true);
  expect(traded.player.sovereignty.observations).toHaveLength(1);
  const stale=transact(traded.player,flight(p));
  expect(stale.ok).toBe(false);
  const sale=transact(traded.player,{type:'sell',good:'fuel',qty:1}).player;
  expect(sale.sovereignty.observations).toHaveLength(1);
  expect(campaignStatus(sale).bonus).toBe(15);
});
test('sealed receipt survives interruptions and stale decisions, with its own reserved entry',async()=>{
  let raw=await Bun.file(new URL('../evidence/fv-007/playthroughs/first-decision.json',import.meta.url)).text();
  let interrupted=true;
  const store={getItem:k=>k===SLOT?raw:null,setItem:(k,x)=>{if(interrupted)throw Error('full');raw=x;}};
  const log=galacticLog(store,null),other=galacticLog(store,null);
  await Promise.all([log.open(0),other.open(0)]);
  const old=raw, ticket=log.ticket,p=log.snapshot.player;
  expect(campaignStatus(p).pending.id).toBe('cs03');
  const a={type:'campaignDecide',rev:p.rev,op:'cs03',choice:'cs03-office'};
  expect(transact(p,{...a,choice:'cs06-office'}).ok).toBe(false);
  await expect(log.commit(ticket,a)).rejects.toThrow(/Could not save/);
  expect(raw).toBe(old);
  interrupted=false;
  const receipt=await log.commit(ticket,a),saved=raw;
  expect(receipt.delta).toBe(0);
  expect(reservedLandings(log.snapshot.player)).toBe(reservedLandings(p)-1);
  expect(await log.commit(ticket,a)).toEqual(receipt);
  await expect(log.commit(ticket,{...a,choice:'cs03-bond'})).rejects.toThrow(/conflict/);
  await expect(other.commit(ticket,a)).rejects.toThrow(/Another window/);
  await expect(log.restore(old)).rejects.toThrow(/older|conflict/);
  const forged=JSON.parse(raw);
  forged.player.sovereignty.evidence[0].state='cs03-mutual';
  await expect(restoreGalactic(JSON.stringify(forged))).rejects.toThrow(/verification/);
  expect(raw).toBe(saved);
});
