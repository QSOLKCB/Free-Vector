// SPDX-License-Identifier: Apache-2.0
// Independent cash and title model. The day offset alone determines the
// eastbound hazard calendar. Vary pilot seed, shift, withdrawal and recall.
import assert from 'node:assert/strict';
import {scenario,fabricate} from './colony-histories.js';
import {treasury} from './command-histories.js';
import {landing} from './enterprise-production.js';
import {transportQuote} from '../src/enterprise-transport.js';
import {tenders} from '../src/region.js';
import {regionalAtlas} from '../src/region-desk.js';
import {transact} from '../src/career.js';
export async function regionalStudy(n=1000){
  const outcomes={recovered:0,lost:0,withdrawn:0,recalled:0};
  for(let i=0;i<n;i++){
    const h=scenario(Math.imul(i+1,2654435761)>>>0),{p,send,deny,restore}=h;
    const {shop,station}=fabricate(h,true),opening=treasury(p());
    const book={type:'regionCharter'};
    send(book);
    deny(book);
    const capital=()=>treasury(p())+Object.values(p().regional.districts)
      .reduce((v,d)=>v+d.funds,0)+(p().regional.job?.fee??0);
    const day=()=>send(landing(p(),{},station));
    const branch=i%4;
    if(branch===1){day();day();}
    const q=transportQuote(p(),shop,'sale','truss',1);
    send({type:'enterpriseSupply',id:shop,kind:'sale',good:'truss',qty:1,target:'',offer:q.offer});
    day();
    const offer=tenders(p())[0];
    assert.equal(offer.fee,180);
    const reserve={type:'regionBook',offer:offer.id};
    deny({...reserve,fee:999});
    deny({...reserve,offer:offer.id+'!'});
    send(reserve);
    deny(reserve);
    assert.equal(capital(),opening);
    const d=()=>p().regional.districts.reach;
    const initial=d().influence.mutual;
    assert.equal(d().funds,2320);
    const cancel={type:'regionCancel',id:offer.id};
    if(branch===2)send(cancel);
    if(branch===3)send({type:'releaseEnterprise'});
    const a=landing(p(),{},station);
    const unobserved=transact(p(),a,h.log.id).player;
    for(const k of ['reach','lyra','veil'])regionalAtlas(p(),k);
    send(a);
    assert.deepEqual(p(),unobserved);
    assert.equal(p().regional.job,null);
    assert.equal(p().regional.owner,h.log.id);
    assert.equal(p().enterprise.facilities[shop].owner,h.log.id);
    const paid=branch===0?180:0;
    assert.equal(d().paid,paid);
    assert.equal(d().rep,paid?2:0);
    assert.equal(d().influence.mutual,initial+Number(d().traffic>0)+(paid?4:0));
    assert.equal(d().funds+d().spent,2500-paid);
    assert.equal(p().industry.lost.truss??0,Number(branch===1));
    assert.equal(p().enterprise.facilities[shop].stock.truss??0,Number(branch===3));
    assert.equal(p().industry.consumed.truss??0,Number(branch%2===0));
    assert.equal(capital(),opening);
    deny(cancel);
    deny(reserve);
    if(i%10===0){day();assert.equal(d().paid,paid);}
    await restore();
    outcomes[Object.keys(outcomes)[branch]]++;
  }
  return {influence:n,ownership:n,funding:n,contracts:n,observerPairs:n,restores:n,outcomes,legs:'synthetic'};
}
if(import.meta.main)console.log(JSON.stringify(await regionalStudy()));
