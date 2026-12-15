// SPDX-License-Identifier: Apache-2.0
// Independently track title, operating cash and each side of every transfer.
// Recreate the entire v3 document from its canonical actions at every step.
import assert from 'node:assert/strict';
import {newPlayer,newV2,newV3} from '../src/career.js';
import {SLOT as V1,execute,command} from '../src/pilot-log.js';
import {SLOT as V2} from '../src/fleet-log.js';
import {SLOT,galacticLog,restoreGalactic,preEnterpriseJournal,sourceJournal} from '../src/galactic-log.js';

function source(seed){
  const i=seed%4,version=[1,2,3,3][i];
  const log={format:[V1,V2,SLOT][version-1],id:seed.toString(16).padStart(32,'0'),seed};
  if(version>1)log.migration=null;
  if(version===3)log.expansion=null;
  log.entries=[];
  log.player=[newPlayer,newV2,newV3][version-1](seed);
  const {player,receipt}=execute(log,command({type:'buy',good:'machinery',qty:1}));
  log.player=player;
  log.entries.push(receipt);
  return JSON.stringify(log);
}
export async function registryStudy(n=1000){
  const sum=new Bun.CryptoHasher('sha256'),sources={v1:0,v2:0,v3:0};
  let transitions=0;
  for(let i=0;i<n;i++){
    const seed=Math.imul(i+1,0x9e3779b1)>>>0,old=source(seed);
    let raw=null,fail=false;
    const disk={getItem:k=>k===SLOT?raw:null,setItem(k,v){
      assert.equal(k,SLOT);
      if(fail)throw Error('quota');
      raw=v;
    }};
    const log=galacticLog(disk,null);
    await log.restore(old);
    sources['v'+JSON.parse(old).player.version]++;
    const check=async action=>{
      const ticket=log.ticket;
      const entry=await log.commit(ticket,action),save=raw;
      assert.equal(entry.id,ticket.id+'/'+(ticket.rev+1));
      assert.equal(JSON.stringify(await restoreGalactic(raw)),raw);
      assert.deepEqual(await log.commit(ticket,action),entry);
      assert.equal(raw,save);
      sum.update(raw);
      transitions++;
      return entry;
    };
    for(const type of ['charter','industry','merchantCharter'])await check({type});
    const prefix=raw,opening=log.snapshot.player;
    await check({type:'enterpriseCharter'});
    const {enterprise,...rest}=log.snapshot.player;
    assert.deepEqual({...rest,rev:opening.rev},opening);
    assert.equal(enterprise.owner,log.ticket.id);
    assert.equal(await preEnterpriseJournal(log.snapshot),prefix);
    if(log.snapshot.expansion)assert.equal(sourceJournal(log.snapshot),old);
    let personal=opening.credits,port=opening.markets.pad.credits,funds=0;
    const id=i%3?'surface/pad':'warehouse/pad',title='works:v1/'+log.ticket.id+'/'+id;
    const test=async(action,pilot,dealer,till,owner)=>{
      const entry=await check(action);
      const p=log.snapshot.player,e=p.enterprise;
      personal+=pilot;port+=dealer;funds+=till;
      assert.equal(entry.delta,pilot);
      assert.equal(p.credits,personal);
      assert.equal(p.markets.pad.credits,port);
      assert.equal(e.funds,funds);
      assert.equal(pilot+dealer+till,0);
      assert.equal(e.facilities[id]?.owner??null,owner);
      assert.deepEqual(Object.keys(e.facilities),owner?[id]:[]);
      if(owner)assert.equal(e.facilities[id].serial,title);
      for(const [station,market] of Object.entries(opening.markets))
        if(station!=='pad')assert.deepEqual(p.markets[station],market);
    };
    const amount=1+seed%500,draw=1+seed%amount;
    await test({type:'fundEnterprise',amount},-amount,0,amount,null);
    const stale=log.ticket;
    const lease=seed%5===0;
    const price=i%3?(lease?120:620):(lease?140:740);
    const buy={type:'acquireWorks',id,tenure:lease?'lease':'buy'};
    const before=raw;
    fail=true;
    await assert.rejects(log.commit(stale,buy),/Could not save/);
    fail=false;
    assert.equal(raw,before);
    assert.equal(log.raw,before);
    await test(buy,-price,price,0,stale.id);
    const actual=raw;
    await assert.rejects(log.commit(stale,{type:'drawEnterprise',amount:1}),/conflict/);
    await assert.rejects(log.commit(log.ticket,buy),/already/);
    await assert.rejects(log.commit(log.ticket,{type:'drawEnterprise',amount:amount+1}),/funds/);
    assert.equal(raw,actual);
    await test({type:'drawEnterprise',amount:draw},draw,0,-draw,stale.id);
    const sale=lease?0:Math.floor(price*3/5);
    await test({type:'disposeWorks',id},sale,-sale,0,null);
    await test(buy,-price,price,0,stale.id);
    const reopened=galacticLog(disk,null);
    await reopened.open(0);
    assert.equal(reopened.raw,raw);
    assert.equal(await preEnterpriseJournal(reopened.snapshot),prefix);
    assert.deepEqual(reopened.snapshot.player.enterprise.changes.map(c=>c.serial),[title,title,title]);
    await assert.rejects(reopened.restore(prefix),/older/);
  }
  return {format:'fv.enterprise.registry.v1',status:'PASS',ownership:n,finance:n,migration:n,
    transitions,sources,sha256:sum.digest('hex')};
}
if(import.meta.main)console.log(JSON.stringify(await registryStudy(),null,2));
