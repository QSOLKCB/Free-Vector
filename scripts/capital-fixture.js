// SPDX-License-Identifier: Apache-2.0
// Accelerated transaction fixture. No simulation or human time claim. Extends
// the public Orbital Network v3 export without changing an existing entry.
import assert from 'node:assert/strict';
import {galacticLog,restoreGalactic} from '../src/galactic-log.js';
import {maxBuy,offers} from '../src/career.js';
import {stockAndCash} from '../tests/galactic-ledger.js';

export async function funded(target=400000){
  assert(Number.isSafeInteger(target)&&target>=0&&target<=1250000);
  const source=await Bun.file(new URL('../evidence/fv-006b/voyage/traded.json',import.meta.url)).text();
  const log=galacticLog(null,null);
  await log.restore(source);
  const initial=log.snapshot,balance=stockAndCash(initial.player);
  const order=async action=>{
    await log.commit(log.ticket,action);
    assert.deepEqual(stockAndCash(log.snapshot.player),balance);
  };
  for(let i=0;i<600;i++){
    const p=log.snapshot.player;
    if(p.credits>=target&&p.station==='cinderEast')break;
    const east=p.station==='cinderEast';
    const to=east?'cinderWest':'cinderEast',good=east?'alloys':'fuel';
    const job=offers(p).find(x=>x.kind==='salvage');
    await order({type:'accept',id:job.id});
    const qty=maxBuy(log.snapshot.player,good);
    if(qty)await order({type:'buy',good,qty});
    await order({type:'flight',to,outpost:to,ticks:30000,hp:p.hp,ammo:p.ammo.slice(),
      kills:0,proof:job.id,lost:false});
    if(qty)await order({type:'sell',good,qty});
  }
  const checked=await restoreGalactic(log.raw);
  assert.deepEqual(checked.entries.slice(0,initial.entries.length),initial.entries);
  assert(checked.player.credits>=target&&checked.player.station==='cinderEast'&&!checked.player.capital);
  assert.equal(checked.player.vessel,initial.player.vessel);
  return log;
}

if(import.meta.main){
  const target=process.argv[2]===undefined?undefined:Number(process.argv[2]);
  process.stdout.write((await funded(target)).raw);
}
