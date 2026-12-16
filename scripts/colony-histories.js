// SPDX-License-Identifier: Apache-2.0
// No direct grants. Synthetic mining and bounty legs use the original
// Prospector fixture. Rebuild the whole canonical journal for each seed.
import assert from 'node:assert/strict';
import {newV3,transact} from '../src/career.js';
import {execute,command} from '../src/pilot-log.js';
import {SLOT,restoreGalactic} from '../src/galactic-log.js';
import {landing,transfer,plan,purchase,shift} from './enterprise-production.js';
import {treasury} from './command-histories.js';
export function scenario(seed){
  const log={format:SLOT,id:seed.toString(16).padStart(32,'0'),seed,migration:null,
    expansion:null,entries:[],player:newV3(seed)};
  const p=()=>log.player;
  const send=a=>{
    const {player,receipt}=execute(log,command(a));
    log.entries.push(receipt);
    log.player=player;
    return player;
  };
  const deny=a=>{
    const before=JSON.stringify(log);
    assert(!transact(p(),a,log.id).ok);
    assert.equal(JSON.stringify(log),before);
  };
  const restore=async()=>{
    const raw=JSON.stringify(log);
    assert.equal(JSON.stringify(await restoreGalactic(raw)),raw);
  };
  return {p,send,deny,restore,log};
}
export function fabricate(h,orbit){
  const {p,send}=h,station=orbit?'cinderEast':'pad';
  const works=(orbit?'refinery/':'surface/')+station,shop='workshop/'+station,store='warehouse/'+station;
  send({type:'charter'});
  send({type:'industry'});
  send({type:'equip',id:'cutter'});
  send(landing(p(),{iron:6},station,20));
  send({type:'merchantCharter'});
  send({type:'enterpriseCharter'});
  for(const id of [works,shop,store])send(purchase(id,'lease'));
  send({type:'fundEnterprise',amount:2100});
  send(transfer('hold',works,'iron',4));
  send(plan(works,'steel',2));
  while(p().enterprise.facilities[works].work.length)send(shift(works));
  send(transfer(works,shop,'steel',2));
  send(plan(shop,'truss'));
  send(shift(shop));
  send(shift(shop));
  return {works,shop,store,station};
}
export async function colonyStudy(n=1000){
  const counts={},claimants=new Set();
  let cancelled=0,labour=0;
  for(let i=0;i<n;i++){
    const h=scenario(Math.imul(i+1,0x9e3779b1)>>>0),{send,deny,p,restore}=h;
    const kind=['mine','plant','exchange','research','platform','station'][i%6];
    const {works,shop,store}=fabricate(h,i%6>=3);
    const id=['mine','plant','research'].includes(kind)?works:store;
    const f=()=>p().enterprise.facilities[id];
    send(transfer(shop,id,'truss',1));
    send(transfer('hold',id,'iron',1));
    const balance=p().enterprise.funds,cash=treasury(p());
    send({type:'developmentCharter'});
    assert.equal(p().industry.hold.iron,1);
    const claim={type:'claimPlot',id,kind};
    send(claim);
    deny(claim);
    deny({type:'disposeWorks',id});
    assert.equal(f().site.owner,h.log.id);
    assert(!claimants.has(f().site.id));
    claimants.add(f().site.id);
    const core={type:'construct',id,module:'core'};
    send(core);
    assert.equal(f().stock.truss,undefined);
    assert.equal(f().site.work.good,'truss');
    assert.equal(p().industry.used.truss,undefined);
    deny(core);
    if(i%4===0){
      send({type:'stopBuild',id});
      assert.equal(f().stock.truss,1);
      deny({type:'stopBuild',id});
      send(core);
      cancelled++;
    }
    send({type:'buildShift',id});
    send({type:'suspendWorks',id,suspended:true});
    deny({type:'buildShift',id});
    assert.equal(f().site.work.left,1);
    send({type:'suspendWorks',id,suspended:false});
    send({type:'buildShift',id});
    deny(core);
    deny({type:'buildShift',id});
    const first=f().storage;
    send({type:'construct',id,module:'racks'});
    for(let j=0;j<2;j++)send({type:'buildShift',id});
    assert.deepEqual(f().site.modules,['core','racks']);
    assert.equal(f().storage,first+8);
    assert.deepEqual(p().industry.used,{iron:5,steel:2,truss:1});
    assert.deepEqual(p().industry.made,{steel:2,truss:1});
    const wages=180+80+(i%4===0?180:0);
    assert.equal(p().enterprise.funds,balance-100-wages-4*40);
    assert.equal(treasury(p()),cash);
    labour+=wages;
    await restore();
    counts[kind]=(counts[kind]??0)+1;
  }
  return {ownership:n,custody:n,construction:n,settlement:n,restore:n,labour,cancelled,counts,legs:'synthetic'};
}
if(import.meta.main)console.log(JSON.stringify(await colonyStudy()));
