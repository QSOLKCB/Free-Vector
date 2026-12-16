// SPDX-License-Identifier: Apache-2.0
// Historical readers own their own prefixes. Exercise all six permutations
// of the optional final charters, with a cut write in each career.
import assert from 'node:assert/strict';
import {newPlayer,newV2,newV3} from '../src/career.js';
import {SLOT as V1,execute,command} from '../src/pilot-log.js';
import {SLOT as V2} from '../src/fleet-log.js';
import {SLOT,galacticLog,sourceJournal,restoreGalactic,beforeCharter,
  preEnterpriseJournal,generationOneJournal} from '../src/galactic-log.js';
import {readerEpochs} from '../src/reader-epochs.js';
import {balance} from './frontier-voyage.js';
import {hash} from './command-voyage.js';

function origin(seed,version){
  const log={format:[V1,V2,SLOT][version-1],id:seed.toString(16).padStart(32,'0'),seed};
  if(version>1)log.migration=null;
  if(version===3)log.expansion=null;
  Object.assign(log,{entries:[],player:[newPlayer,newV2,newV3][version-1](seed)});
  const {player,receipt}=execute(log,command({type:'buy',good:'machinery',qty:1}));
  log.player=player;
  log.entries.push(receipt);
  return JSON.stringify(log);
}

export async function integrationStudy(n=1000){
  const charters=[['command','commission'],['development','developmentCharter'],['regional','regionCharter']];
  const permutations=['012','021','102','120','201','210'],orders={},versions=[0,0,0];
  const combined=new Bun.CryptoHasher('sha256');
  for(let i=0;i<n;i++){
    const version=1+Math.floor(i/6)%3,seed=Math.imul(i+1,0x9e3779b1)>>>0;
    const old=origin(seed,version);
    let raw=null,fail=false;
    const disk={getItem:k=>k===SLOT?raw:null,setItem:(k,v)=>{
      assert.equal(k,SLOT);
      if(fail)throw Error('quota');
      raw=v;
    }};
    const log=galacticLog(disk,null);
    await log.restore(old);
    const send=a=>log.commit(log.ticket,a);
    for(const type of ['charter','industry'])await send({type});
    if(i%5===0)await send({type:'campaignStart',rev:log.ticket.rev});
    const first=raw;
    await send({type:'merchantCharter'});
    const merchant=raw;
    await send({type:'enterpriseCharter'});
    const p=()=>log.snapshot.player;
    const baseline=balance(p());
    const stages=[],order=permutations[i%6];
    for(const index of order){
      const [key,type]=charters[index],a={type},ticket=log.ticket,start=raw;
      if(Number(index)===Math.floor(i/18)%3){
        fail=true;
        await assert.rejects(log.commit(ticket,a),/save/);
        fail=false;
        assert.equal(raw,start);
        assert.equal(log.raw,start);
      }
      const receipt=await log.commit(ticket,a);
      const saved=raw;
      assert.deepEqual(await log.commit(ticket,a),receipt);
      assert.equal(raw,saved);
      assert.deepEqual(balance(p()),baseline);
      stages.push({key,type,start});
    }
    const labels=readerEpochs(p());
    for(const [i,version] of ['1.2','1.3','1.4'].entries()){
      const earliest=stages.find(s=>charters.slice(i).some(([key])=>key===s.key));
      assert.deepEqual(Object.keys(labels).filter(k=>labels[k].includes(version)),[earliest.key]);
    }
    const current=await restoreGalactic(raw);
    assert.equal(JSON.stringify(current),raw);
    if(version<3)assert.equal(sourceJournal(current),old);
    assert.equal(await generationOneJournal(current),first);
    assert.equal(await preEnterpriseJournal(current),merchant);
    for(const {key,type,start} of stages)assert.equal(await beforeCharter(current,key,type),start);
    const bad=JSON.parse(raw);
    bad.player.regional.districts.reach.funds++;
    await assert.rejects(restoreGalactic(JSON.stringify(bad)));
    const prior=raw;
    await assert.rejects(log.restore(merchant),/older|conflict/);
    assert.equal(raw,prior);
    combined.update(hash(raw));
    versions[version-1]++;
    orders[order]=(orders[order]??0)+1;
  }
  return {histories:n,versions,orders,activationExports:5*n,interrupted:n,retry:3*n,tamper:n,rollback:n,
    digest:combined.digest('hex')};
}
if(import.meta.main)console.log(JSON.stringify(await integrationStudy()));
