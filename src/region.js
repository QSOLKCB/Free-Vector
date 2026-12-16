// SPDX-License-Identifier: Apache-2.0
// Regional settlement follows the existing day close. Only a named receipt
// can draw on a tender. Neither the atlas nor proximity closes a watch.
import {FACTIONS} from './sovereign-story.js';
import {add,industryDesk} from './industry.js';
import {post} from './enterprise-registry.js';
import {convoyCover} from './admiral.js';

export const regionFields=Object.freeze({regionCharter:[],regionBook:['offer'],regionCancel:['id']});
export const agencies=Object.freeze({
  reach:{name:'Rivet Mutual',sponsor:'mutual',base:'Meridian repair berth'},
  lyra:{name:'Brass Relay',sponsor:'bond',base:'Lyra bonded stores'},
  veil:{name:'Night Register',sponsor:'office',base:'Veil registry'}
});
const systems=Object.keys(agencies),grant=2500;
const clamp=v=>Math.max(-100,Math.min(100,v));
const at=(p,k)=>p.regional.districts[k];
const scores=()=>Object.fromEntries(FACTIONS.map(f=>[f.id,0]));
const count=n=>Number.isSafeInteger(n)&&n>=0;
const award=(d,f,n)=>{d.influence[f]=clamp(d.influence[f]+n);};
const activity=(p,event,details)=>{
  const a=p.regional.history;
  a.unshift({rev:p.rev+1,day:p.day,event,...details});
  if(a.length>24)a.length=24;
};
function open(p,check){
  check(!p.regional&&p.markets.cinderWest.credits>=systems.length*grant,'Need an unregistered pilot and funded Meridian exchange.');
  const districts={};
  // One clearing house. A desk may spend on remote freight only when a
  // real interstellar manifest exists. No new inventory or market balance.
  for(const k of systems){
    p.markets.cinderWest.credits-=grant;
    districts[k]={funds:grant,spent:0,paid:0,served:0,security:0,rep:0,
      traffic:0,losses:0,until:0,influence:scores()};
  }
  p.regional={owner:p.enterprise.owner,version:1,through:p.rev,epoch:p.day,districts,history:[],job:null};
  return 'Regional register opened · three accounts funded from Meridian. No faction pledge.';
}
export function influence(p,k){
  const out=scores();
  for(const f of FACTIONS){
    const historic=p.sovereignty?.regions[k]?.influence[f.id]??0;
    out[f.id]=clamp(historic+at(p,k).influence[f.id]+Number(f.regions.includes(k)));
  }
  return out;
}
export function tenders(p){
  const r=p.regional;
  if(!r||r.job||p.merchant.job)return [];
  const d=at(p,'reach'),offers=[];
  function offer(s,kind,fee){
    if(d.funds<fee)return;
    offers.push({id:['tender',p.rev,kind,s.id].join('/'),region:'reach',kind,fee,packet:s.id,
      due:s.due,good:s.good,qty:s.qty,to:s.to,from:s.from});
  }
  for(const s of p.merchant.transit){
    if(s.industrial&&s.kind==='sale'&&s.good==='truss'&&!p.industry.stock[s.to]?.truss)
      offer(s,'recovery',180);
    if(s.threat&&convoyCover(p,s))offer(s,'protection',110);
    else if(!s.threat&&d.until<=p.day&&s.operator&&s.kind==='move')offer(s,'distribution',60);
  }
  return offers;
}
function close(p,check,success,why){
  const r=p.regional,j=r.job,d=at(p,j.region);
  if(success){
    post(p,'contracts',j.fee,null,check,j.id);
    d.paid+=j.fee;
    d.rep=clamp(d.rep+2);
    award(d,agencies[j.region].sponsor,4);
    if(j.kind==='protection')d.security++;
  }else d.funds+=j.fee;
  activity(p,why,{id:j.id,packet:j.packet,kind:j.kind,paid:success?j.fee:0,refund:success?0:j.fee});
  r.job=null;
}
export function regionOrder(p,a,check){
  if(a.type==='regionCharter')return open(p,check);
  const r=p.regional;
  check(r,'Open the regional register first.');
  if(a.type==='regionCancel'){
    check(r.job&&a.id===r.job.id,'No matching tender.');
    close(p,check,false,'withdrawn');
    return 'Tender deposit returned. Underlying shipment unchanged.';
  }
  const job=tenders(p).find(t=>t.id===a.offer);
  check(job,'Offer expired, underfunded or no longer eligible.');
  at(p,job.region).funds-=job.fee;
  r.job=job;
  activity(p,'reserved',{id:job.id,packet:job.packet,fee:job.fee});
  return 'Reserved '+job.fee+' cr against '+job.packet+'.';
}
function maintain(p,station){
  const d=at(p,'reach'),bin=p.industry.stock[station];
  if(!bin?.truss)return;
  const price=industryDesk(p,station).prices.truss;
  if(d.funds<price)return;
  add(bin,'truss',-1);
  add(p.industry.consumed,'truss',1);
  p.markets[station].credits+=price;
  d.funds-=price;
  d.spent+=price;
  d.served++;
  award(d,'bond',1);
  activity(p,'berth repaired',{station,spent:price});
}
export function regionAdvance(before,p,a,check){
  const r=p.regional;
  if(!r||!before.regional)return;
  const j=r.job,local=at(p,'reach');
  if(j){
    check(!p.merchant.job,'Close the regional tender before taking a personal freight contract.');
    if(!p.merchant.transit.some(s=>s.id===j.packet)||
       (j.kind==='protection'&&!convoyCover(p,{id:j.packet}))){
      const t=p.merchant.recent.find(s=>s.receipt===p.rev+1&&s.id===j.packet);
      const success=p.day===j.due&&t?.delivered===j.qty&&t.to===j.to&&t.good===j.good&&
        (j.kind!=='protection'||!!convoyCover(before,t));
      close(p,check,success,success?'fulfilled':t?.lost?'lost':'recalled');
    }
  }
  for(const f of Object.values(p.enterprise.facilities)){
    if(f.site?.modules.length>(before.enterprise.facilities[f.id]?.site?.modules.length??0)){
      award(local,'bond',2);
      activity(p,'expansion',{station:f.station});
    }
  }
  if(p.day===before.day)return;
  const incoming=p.merchant.recent.filter(t=>t.receipt===p.rev+1);
  for(const k of systems){
    const d=at(p,k),lane=incoming.filter(t=>t.kind==='jump'?t.to===k:k==='reach');
    const delivered=lane.filter(t=>t.delivered),lost=lane.filter(t=>t.lost).length;
    d.traffic=delivered.length;
    d.losses+=lost;
    if(delivered.length)award(d,agencies[k].sponsor,1);
    if(lost){
      d.until=p.day+1;
      award(d,'office',1);
    }
    // Each remote agency can pay handling only on a received interstellar lot.
    if(k!=='reach'&&delivered.length&&d.funds>=25){
      p.jump.markets[k].credits+=25;
      d.funds-=25;
      d.spent+=25;
      d.served++;
    }
  }
  const patrol=before.command?.roster.some(r=>r.order?.duty==='patrol'&&r.order.phase==='deployed'&&r.order.due===p.day);
  if(patrol||a.type==='capitalFlight'&&(a.escort||a.kills>0)){
    local.security++;
    local.until=0;
    award(local,'office',2);
    activity(p,'secured',{source:patrol?'patrol':'capital'});
  }
  const supply=incoming.find(t=>t.delivered&&t.kind==='sale'&&t.good==='truss');
  if(supply)maintain(p,supply.to);
}
export function checkRegion(p,check){
  const r=p.regional;
  if(!r)return;
  check(r.version===1&&r.owner===p.enterprise.owner&&count(r.through)&&r.through<p.rev&&
    count(r.epoch)&&r.epoch<=p.day&&r.history.length<=24&&Object.keys(r.districts).length===3,'Invalid regional register.');
  for(const k of systems){
    const d=at(p,k),reserved=r.job?.region===k?r.job.fee:0;
    check([d.funds,d.paid,d.spent,d.served,d.traffic,d.losses,d.security,d.until,reserved].every(count)&&
      d.funds+d.paid+d.spent+reserved===grant&&[d.rep,...FACTIONS.map(f=>d.influence[f.id])].every(
        n=>Number.isInteger(n)&&Math.abs(n)<=100),'Regional accounts out of balance.');
  }
  if(r.job)check(r.job.region==='reach'&&r.job.due===p.day+1&&
    p.merchant.transit.some(s=>s.id===r.job.packet&&s.qty===r.job.qty&&s.good===r.job.good),'Dangling tender.');
}
