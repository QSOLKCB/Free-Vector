// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import {checkpoint,fly} from './enterprise-voyage.js';
import {beforeCharter,galacticLog} from '../src/galactic-log.js';
export const east='cinderEast',west='cinderWest',store='warehouse/'+east,shop='workshop/'+east;
export const duty=(serial,duty,facility='',good='',qty=0,target='')=>({type:'dispatch',serial,duty,facility,good,qty,target});
export const hash=raw=>new Bun.CryptoHasher('sha256').update(raw).digest('hex');
export async function pilot(raw){
  const log=galacticLog(null,null),rows=[];
  await log.restore(raw);
  const p=()=>log.snapshot.player;
  async function send(action,flight){
    const ticket=log.ticket;
    const entry=await log.commit(ticket,action);
    const after=log.raw;
    assert.deepEqual(await log.commit(ticket,action),entry);
    assert.equal(log.raw,after);
    rows.push({entry,flight,sha256:hash(after)});
  }
  async function flyTo(to,kind='cruise'){
    const {action,flight}=fly(p(),to,kind);
    await send(action,flight);
    return flight;
  }
  return {log,p,send,flyTo,rows};
}
export async function launch(){
  const h=await pilot(await checkpoint(398)),{log,send,p,flyTo}=h;
  const original=p().vessel,heavy=p().capital.ships[0].id;
  await send({type:'buyShip',id:'pathfinder'});
  const serial=p().vessel;
  await send({type:'switch',id:original});
  const prefix=log.raw;
  await send({type:'commission'});
  for(const [id,captain] of [[serial,'lina'],[heavy,'oru']]){
    await send({type:'hire',captain});
    await send({type:'assign',serial:id,captain});
    await send({type:'provision',serial:id,amount:250});
    await send({type:'bunker',serial:id});
  }
  await send({type:'fundEnterprise',amount:4000});
  await send(duty(serial,'sale',shop,'truss',1));
  assert.equal(p().enterprise.agreement.operator,serial);
  await flyTo(west,'turn');
  assert.equal(p().merchant.transit.find(s=>s.operator)?.carrier,serial);
  await send(duty(heavy,'escort'));
  assert.equal(await beforeCharter(log.snapshot,'command','commission'),prefix);
  return {...h,serial,heavy};
}
export async function commandVoyage(){
  const h=await launch(),{send,flyTo,p,serial,log}=h;
  const starter=log.raw;
  const crossing=await flyTo(west);
  assert(crossing.track.some(s=>s.carrier===serial));
  assert(p().command.recent.some(r=>r.paid>0));
  await send({type:'acquireWorks',id:'warehouse/'+west,tenure:'lease'});
  await send(duty(serial,'buy',store,'truss',1));
  assert.equal(p().enterprise.agreement?.kind,'buy');
  await flyTo(east,'turn');
  await flyTo(east);
  assert.equal(p().enterprise.facilities[store].stock.truss,1);
  assert.equal(p().hangar[0].station,east);
  await send({type:'standDown',serial});
  await send({type:'switch',id:serial});
  assert.equal((await pilot(log.raw)).log.raw,log.raw);
  return {...h,starter};
}
if(import.meta.main){
  const {rows,starter,log}=await commandVoyage();
  if(process.argv[2])await Bun.write(process.argv[2],starter);
  console.log(JSON.stringify({hz:120,source:'FV-012 checkpoint 398',starter:hash(starter),rows,closing:hash(log.raw)}));
}
