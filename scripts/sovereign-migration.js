// SPDX-License-Identifier: Apache-2.0
// Repeat the fixed preflight panel on the candidate reader. Compare every
// non-campaign field, including old migration boundaries and journal bytes.
import assert from 'node:assert/strict';
import {galacticLog, sourceJournal} from '../src/galactic-log.js';
import {restoreFleet, sourceJournal as original} from '../src/fleet-log.js';

const read=path=>Bun.file(new URL('../'+path,import.meta.url)).text();
const sha=text=>new Bun.CryptoHasher('sha256').update(text).digest('hex');
const index=await read('evidence/fv-007/foundation/journals.json');
assert.equal(sha(index),'077af798d26a72ebd4b903eb1fccdf37f1d5f1ea11edb42a9d40504d24bf35cd');
const v2='tests/fixtures/shipyard-v2.json';
const fixture=(await read(v2)).trim();
const v1=original(await restoreFleet(fixture));
const cases=JSON.parse(index).rows;
const results=[];
for(const item of cases){
  const {name,source,restored,format,rev}=item;
  const raw=name==='legacy-prefix'?v1:name===v2?fixture:await read(name);
  assert.equal(sha(raw),source,name);
  const pilot=galacticLog(null,null);
  await pilot.restore(raw);
  assert.equal(sha(pilot.raw),restored,name);
  const initial=JSON.parse(pilot.raw);
  assert.ok(!Object.hasOwn(initial.player,'sovereignty'));
  if(format!==initial.format)assert.equal(sourceJournal(initial),raw,name);
  const checkpoints=[];
  for(const type of ['campaignStart','campaignAccept','campaignDecline']){
    const ticket=pilot.ticket;
    const order={type,rev:ticket.rev};
    if(type!=='campaignStart')order.op='cs01';
    const receipt=await pilot.commit(ticket,order);
    assert.equal(receipt.delta,0,name);
    const saved=pilot.raw;
    assert.deepEqual(await pilot.commit(ticket,order),receipt);
    assert.equal(pilot.raw,saved);
    const {player,entries,...header}=pilot.snapshot;
    const {sovereignty,...independent}=player;
    assert.equal(sovereignty.through,rev,name);
    assert.equal(sovereignty.accepted,type==='campaignAccept'?'cs01':null);
    assert.equal(sovereignty.receipts.length+sovereignty.evidence.length+sovereignty.decisions.length,0);
    assert.equal(sovereignty.paid,0);
    assert.equal(player.rev,rev+checkpoints.length+1);
    independent.rev=rev;
    // All detached values must reproduce the exact pre-campaign JSON.
    assert.equal(sha(JSON.stringify({...header,entries:entries.slice(0,rev),player:independent})),restored,name);
    checkpoints.push(sha(saved));
  }
  const restoredPilot=galacticLog(null,null);
  await restoredPilot.restore(pilot.raw);
  assert.equal(restoredPilot.raw,pilot.raw);
  if(format!==initial.format)assert.equal(sourceJournal(restoredPilot.snapshot),raw,name);
  await assert.rejects(restoredPilot.restore(raw));
  assert.equal(restoredPilot.raw,pilot.raw);
  results.push({name,checkpoints});
}
const distinct=new Set(results.map(r=>r.checkpoints.at(-1))).size;
assert.equal(results.length,118);
assert.equal(distinct,89);
console.log(JSON.stringify({status:'PASS',source:sha(index),observations:results.length,distinct,results},null,2));
