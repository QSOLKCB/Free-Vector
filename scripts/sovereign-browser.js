// SPDX-License-Identifier: Apache-2.0
// Independently replay the browser's first assignment using only the saved
// identity, seed and actions. Do not use the browser's balances as inputs.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {galacticLog, SLOT} from '../src/galactic-log.js';
import {newV3} from '../src/career.js';

const folder=process.argv[2];
const read=name=>Bun.file(join(folder,name+'.json')).text();
const digest=value=>new Bun.CryptoHasher('sha256').update(value).digest('hex');
const run=JSON.parse(await read('browser'));
const saved=await read('first-pilot');
const {id,seed,entries}=JSON.parse(saved);
assert.deepEqual(entries.map(e=>e.action.type),['campaignStart','campaignAccept','campaignFlight']);
const log=galacticLog(null,null);
await log.restore(JSON.stringify({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)}));
for(const {action} of entries){
  const ticket=log.ticket;
  if(action.type==='campaignFlight'){
    assert.equal(action.op,'cs01');
    assert.deepEqual(action.proof,run.sortie.proof);
    assert.ok(run.cancel.ticks>0);
    assert.equal(run.cancel.before,run.cancel.after);
    assert.equal(run.cancel.before,digest(log.raw));
  }
  const receipt=await log.commit(ticket,action);
  assert.deepEqual(receipt,entries[ticket.rev]);
  assert.deepEqual(await log.commit(ticket,action),receipt);
}
assert.deepEqual(log.snapshot.player.sovereignty.receipts,[run.sortie.receipt]);
assert.equal(log.raw,saved);
assert.equal(run.sortie.after,digest(saved));
