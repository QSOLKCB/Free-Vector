// SPDX-License-Identifier: Apache-2.0
// The roster references the Shipyard and capital yard by serial. An assignment
// locks the existing hull. A packet, never its display row, owns the cargo.
import {NETWORK_PORTS} from './orbital-economy.js';
import {MATERIALS,add} from './industry.js';
import {transportOrder,transportQuote,releaseTransport} from './enterprise-transport.js';
import {occupied} from './enterprise-production.js';
import {record} from './merchant-packet.js';
import {fitStats} from './fleet.js';

export const officers=Object.freeze({
  lina:{name:'Lina Vale',wage:12,heavy:false},oru:{name:'Oru Penn',wage:17,heavy:true},
  sen:{name:'Sen Kade',wage:15,heavy:true},kim:{name:'Kim Ives',wage:10,heavy:false}
});
export const duties=Object.freeze({hold:'Hold position',dock:'Dock',home:'Return home',
  move:'Transport materials',sale:'Deliver freight',buy:'Supply facility',patrol:'Patrol route',
  escort:'Escort convoy',recover:'Recover cargo',form:'Form up',meet:'Rendezvous'});
export const admiralFields=Object.freeze({
  commission:[],hire:['captain'],dismiss:['captain'],assign:['serial','captain'],standDown:['serial'],
  provision:['serial','amount'],bunker:['serial'],recall:['serial'],
  dispatch:['serial','duty','facility','target','good','qty']
});
const freight=k=>['move','sale','buy'].includes(k);
const find=(p,id)=>p.hangar.find(s=>s.vessel===id)??p.capital?.ships.find(s=>s.id===id&&s.id!==p.capital.active);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const crew=(p,id)=>p.command?.roster.find(r=>r.serial===id);
const active=(p,r)=>[p.enterprise.agreement,...p.merchant.transit].find(s=>s?.operator===r.serial);
export function commanded(p,serial){return !!crew(p,serial);}
export function fleetRoster(p){
  return [...p.hangar,...(p.capital?.ships??[]).filter(s=>s.id!==p.capital.active)].map(s=>{
    const serial=s.vessel??s.id,r=crew(p,serial);
    return {serial,hull:s.hull,hp:s.hp,station:s.station,heavy:!!s.id,owner:p.enterprise.owner,
      fittings:s.equipment??s.upgrades,ammo:s.ammo??[],crew:r,cargo:r&&active(p,r)};
  });
}
function report(p,r,result,detail={}){
  const log=p.command.recent;
  log.unshift({rev:p.rev+1,day:p.day,serial:r.serial,captain:r.captain,order:r.order?.id??null,
    duty:r.order?.duty??null,result,...detail});
  log.length=Math.min(24,log.length);
}
function finish(p,r,result,detail){
  report(p,r,result,detail);
  if(result==='complete')p.command.experience[r.captain]++;
  r.order=null;
}
function pay(p,r,station,category,amount){
  r.balance-=amount;
  r[category]+=amount;
  p.markets[station].credits+=amount;
}
function start(p,r,check){
  const s=find(p,r.serial),a=r.order,from=s.station,partner=NETWORK_PORTS[from]?.partner;
  const here=p.station===from&&!p.jump?.deployment;
  const wage=officers[r.captain].wage*r.crew;
  const wait=reason=>{a.reason=reason;return reason;};
  if(!r.fuel)return wait('Refuel at the current port.');
  if(r.balance<wage+5)return wait('Fund wages and maintenance.');
  let to=from;
  if(freight(a.duty)){
    const q=transportQuote(p,a.facility,a.duty,a.good,a.qty,a.target);
    if(!q.ok)return wait(q.reason);
    if(q.from!==from||s.id)return wait('Position a regular ship at the loading port.');
    if(fitStats(s).cargo<a.qty)return wait('Insufficient hold space.');
    transportOrder(p,{type:'enterpriseSupply',...q},check);
    p.enterprise.agreement.operator=r.serial;
    a.packet=q.offer;
    a.fee=q.fee;
    to=q.to;
  }else if(a.duty==='recover'){
    const f=p.enterprise.facilities[a.facility];
    const c=p.merchant.salvage.find(c=>c.industrial&&c.from===from);
    if(!c||!f||f.station!==from||f.suspended||occupied(f)>=f.storage)return wait('Need local salvage and warehouse space.');
    a.cache=c.id;
  }else if(a.duty==='home'||a.duty==='meet'){
    to=a.duty==='home'?r.home:a.to;
    if(!to||(to!==from&&(s.id||partner!==to)))
      return wait('Destination outside this ship’s orbital pair.');
  }else if(a.duty==='form'&&!here)return wait('Return to the same port to form up.');
  else if(a.duty==='escort'){
    const packet=p.merchant.transit.find(t=>t.from===from);
    if(!packet)return wait('Awaiting a convoy at this station.');
    a.packet=packet.id;
  }else if(a.duty==='patrol'&&!partner)return wait('An orbital lane is required.');
  pay(p,r,from,'wages',wage);
  pay(p,r,from,'maintenance',5);
  r.fuel--;
  Object.assign(a,{phase:freight(a.duty)?'reserved':'deployed',from,to,due:p.day+1+Number(freight(a.duty)),reason:''});
  report(p,r,'departing',{from,to,wage,maintenance:5,fee:a.fee??0});
  return duties[a.duty]+' · due day '+a.due;
}
export function admiralOrder(p,a,check){
  if(a.type==='commission'){
    check(!p.command,'Fleet Command already active.');
    p.command={version:1,through:p.rev,owner:p.enterprise.owner,experience:{},roster:[],recent:[]};
    return 'Fleet Command online. Hire a captain and assign a stored hull.';
  }
  const c=p.command;
  check(c,'Open Fleet Command first.');
  if(['hire','dismiss','assign'].includes(a.type)){
    const id=a.captain;
    check(typeof id==='string'&&Object.hasOwn(officers,id)&&!c.roster.some(r=>r.captain===id),'Invalid or assigned captain.');
    if(a.type==='hire'){
      check(!Object.hasOwn(c.experience,id)&&p.credits>=40,'Already recruited or short of 40 cr.');
      p.credits-=40;
      p.markets[p.station].credits+=40;
      c.experience[id]=0;
      return officers[id].name+' recruited · 40 cr.';
    }
    check(Object.hasOwn(c.experience,id),'Recruit this captain first.');
    if(a.type==='dismiss'){
      delete c.experience[id];
      return 'Captain released.';
    }
    const s=find(p,a.serial);
    check(s&&!crew(p,a.serial)&&s.station===p.station,'Choose an unassigned ship docked here.');
    check(!s.id||officers[id].heavy,'Heavy licence required.');
    c.roster.push({serial:a.serial,home:s.station,captain:id,crew:s.id?3:1,order:null,balance:0,
      funded:0,wages:0,maintenance:0,bunkers:0,fuel:0});
    return 'Crew assigned · fund and refuel before departure.';
  }
  const r=crew(p,a.serial);
  check(r,'Assign a local vessel first.');
  const s=find(p,a.serial);
  if(a.type==='provision'){
    check(count(a.amount)&&a.amount>0&&p.credits>=a.amount,'Choose an affordable positive operating deposit.');
    p.credits-=a.amount;
    r.balance+=a.amount;
    r.funded+=a.amount;
    return 'Operating account credited.';
  }
  if(a.type==='bunker'){
    check(!r.fuel&&r.balance>=24&&(!r.order||r.order.phase==='queued'),'Need an empty docked tank and 24 cr.');
    pay(p,r,s.station,'bunkers',24);
    r.fuel=4;
    return 'Four sorties fuelled · 24 cr.';
  }
  if(a.type==='recall'){
    check(r.order,'No active order.');
    if(active(p,r))releaseTransport(p,check);
    finish(p,r,'recalled');
    return 'Recalled to departure port. Spent costs retained.';
  }
  check(!r.order,'Recall or finish the current order.');
  if(a.type==='standDown'){
    p.credits+=r.balance;
    report(p,r,'stood down',{returned:r.balance});
    c.roster.splice(c.roster.indexOf(r),1);
    return 'Ship released at its current port. Unspent credits returned.';
  }
  check(typeof a.duty==='string'&&Object.hasOwn(duties,a.duty),'Unknown duty.');
  const cargo=freight(a.duty),validSite=id=>typeof id==='string'&&Object.hasOwn(p.enterprise.facilities,id);
  check((cargo||a.duty==='recover'?validSite(a.facility):a.facility==='')&&
    (a.duty==='move'?validSite(a.target):a.target==='')&&
    (cargo?typeof a.good==='string'&&Object.hasOwn(MATERIALS,a.good)&&[1,2].includes(a.qty):a.good===''&&a.qty===0),
    'Select valid facilities and a one or two lot manifest.');
  // Capture the rendezvous once, before any funding or fuel checks. An
  // off-system pilot has no reachable local rendezvous; recall to reissue.
  r.order={...a,id:'duty/'+(p.rev+1),phase:'queued',
    ...(a.duty==='meet'?{to:p.jump?.deployment?null:p.station}:{})};
  return start(p,r,check);
}
export const convoyCover=(p,s)=>p.command?.roster.find(r=>r.order?.duty==='escort'&&r.order.packet===s.id);
export function admiralAdvance(before,p,action,check){
  const c=p.command;
  if(!c)return;
  if(action.type==='releaseEnterprise'){
    for(const r of c.roster){
      p.credits+=r.balance;
      report(p,r,'recalled',{returned:r.balance});
    }
    c.roster=[];
    return;
  }
  for(const r of c.roster){
    const a=r.order;
    if(!a)continue;
    if(a.phase==='queued'){
      const vesselFunded=['provision','bunker'].includes(action.type)&&action.serial===r.serial;
      const freightFunded=action.type==='fundEnterprise'&&freight(a.duty);
      if(p.day!==before.day||vesselFunded||freightFunded)start(p,r,check);
      continue;
    }
    const s=find(p,r.serial);
    if(freight(a.duty)){
      const packet=active(p,r);
      if(packet){
        if(packet.custody==='transit')a.phase='deployed';
        continue;
      }
      const receipt=p.merchant.recent.find(t=>t.parent===a.packet&&t.receipt===p.rev+1);
      if(receipt?.delivered)s.station=a.to;
      else if(receipt?.lost)s.hp=Math.max(1,s.hp-8);
      finish(p,r,receipt?.delivered?'complete':receipt?.lost?'incident':'recalled',
        {shipment:receipt?.id??a.packet,paid:receipt?.paid??0,lost:receipt?.lost??0});
      continue;
    }
    if(a.duty==='escort'&&!p.merchant.transit.some(t=>t.id===a.packet)&&
       !p.merchant.recent.some(t=>t.id===a.packet&&t.delivered)){
      finish(p,r,'convoy recalled');
      continue;
    }
    if(p.day<a.due)continue;
    if(a.duty==='recover'){
      const f=p.enterprise.facilities[a.facility],m=p.merchant;
      const cache=m.salvage.find(t=>t.id===a.cache);
      if(!cache||!f||f.suspended||occupied(f)>=f.storage){finish(p,r,'missed salvage');continue;}
      m.salvage.splice(m.salvage.indexOf(cache),1);
      add(f.stock,cache.good,1);
      m.returned++;
      record(p,{...cache,carrier:r.serial,id:a.id},{kind:'reclaim',parent:cache.id,returned:1});
    }
    s.station=a.to;
    const missed=a.duty==='meet'&&(p.station!==a.to||p.jump?.deployment);
    finish(p,r,missed?'missed rendezvous':'complete',{station:s.station,packet:a.packet??null});
  }
}
export function checkAdmiral(p,check){
  const c=p.command;
  if(!c)return;
  const ids=new Set(),people=new Set();
  check(c.owner===p.enterprise.owner&&c.version===1&&c.through<p.rev&&c.recent.length<=24,'Invalid command ledger.');
  for(const r of c.roster){
    const s=find(p,r.serial);
    check(s&&!ids.has(r.serial)&&!people.has(r.captain)&&count(c.experience[r.captain])&&
      (!s.id||officers[r.captain].heavy),'Stand down the crew before boarding.');
    ids.add(r.serial);
    people.add(r.captain);
    check([r.funded,r.wages,r.maintenance,r.bunkers,r.balance,r.fuel].every(count)&&r.fuel<=4&&
      r.funded===r.balance+r.wages+r.maintenance+r.bunkers,'Unbalanced vessel account.');
  }
  for(const t of [p.enterprise.agreement,...p.merchant.transit]){
    if(t?.operator)check(t.industrial&&crew(p,t.operator)?.order?.packet===(t.parent??t.id)&&
      (t.custody==='reserved'||t.carrier===t.operator),'Orphaned cargo.');
  }
}
