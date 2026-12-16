// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {launch,duty,east,west,store,pilot,hash} from './command-voyage.js';
import {beforeCharter} from '../src/galactic-log.js';

export async function colonyVoyage(){
  const h=await launch(),{p,send,flyTo,serial,log}=h;
  const prefix=log.raw,site=()=>p().enterprise.facilities[store].site;
  await send({type:'developmentCharter'});
  await send({type:'claimPlot',id:store,kind:'platform'});
  await flyTo(west);
  await send(duty(serial,'buy',store,'truss',1));
  await flyTo(east,'turn');
  await flyTo(east);
  assert(site().history.some(e=>e.event==='arrival'&&e.carrier===serial));
  const build=module=>send({type:'construct',id:store,module});
  await build('core');
  const reserved=log.raw;
  await send({type:'buildShift',id:store});
  await send({type:'suspendWorks',id:store,suspended:true});
  await flyTo(west);
  assert.equal(site().work.left,1);
  await send({type:'suspendWorks',id:store,suspended:false});
  await flyTo(east,'turn');
  assert.deepEqual(site().modules,['core']);
  const visit=await flyTo(east);
  assert.equal(visit.dock.tick,visit.ticks);
  await build('racks');
  await send({type:'buildShift',id:store});
  await send({type:'buildShift',id:store});
  const starter=log.raw;
  await send({type:'siteFuel',id:store,serial});
  assert.equal(p().command.roster[0].fuel,4);
  assert.equal(site().condition,95);
  assert.deepEqual(site().modules,['core','racks']);
  assert.equal(await beforeCharter(log.snapshot,'development','developmentCharter'),prefix);
  assert.equal((await pilot(log.raw)).log.raw,log.raw);
  return {...h,starter,reserved};
}
if(import.meta.main){
  const {rows,starter,log}=await colonyVoyage();
  if(process.argv[2])await Bun.write(process.argv[2],starter);
  console.log(JSON.stringify({hz:120,source:'FV-012 checkpoint 398',starter:hash(starter),rows,closing:hash(log.raw)}));
}
