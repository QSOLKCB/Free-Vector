// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {colonyVoyage} from './colony-voyage.js';
import {duty,east,west,shop,pilot,hash} from './command-voyage.js';
import {beforeCharter} from '../src/galactic-log.js';
import {tenders,influence} from '../src/region.js';

export async function regionVoyage(){
  const h=await colonyVoyage(),{p,send,flyTo,serial,heavy,log}=h;
  const prefix=log.raw;
  await send({type:'regionCharter'});
  await send(duty(serial,'sale',shop,'truss',1));
  await flyTo(west,'turn');
  await send(duty(heavy,'escort'));
  const starter=log.raw,offer=tenders(p()).find(t=>t.kind==='recovery');
  assert(offer);
  const initial=influence(p(),'reach').mutual;
  await send({type:'regionBook',offer:offer.id});
  const reserved=log.raw;
  const passage=await flyTo(west);
  assert(passage.track.some(t=>t.carrier===serial));
  const d=p().regional.districts.reach;
  assert.equal(d.paid,180);
  assert.equal(d.served,1);
  assert.equal(d.rep,2);
  assert(influence(p(),'reach').mutual>initial);
  assert.equal(p().regional.job,null);
  assert.equal(await beforeCharter(log.snapshot,'regional','regionCharter'),prefix);
  assert.equal((await pilot(log.raw)).log.raw,log.raw);
  await flyTo(east);
  assert.equal(p().regional.districts.reach.paid,180);
  return {...h,starter,reserved};
}
if(import.meta.main){
  const {log,rows,starter}=await regionVoyage();
  if(process.argv[2])await Bun.write(process.argv[2],starter);
  console.log(JSON.stringify({source:'FV-012 checkpoint 398',hz:120,starter:hash(starter),rows,
    ledger:log.snapshot.player.regional,closing:hash(log.raw)}));
}
