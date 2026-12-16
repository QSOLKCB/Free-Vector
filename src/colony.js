// SPDX-License-Identifier: Apache-2.0
// A development occupies the upper gallery of one registered property.
// Its host stock is the only warehouse. A reserved part also claims its
// original shelf until completion, so cancellation never requires free room.
import {owned,post} from './enterprise-registry.js';
import {NETWORK_PORTS} from './orbital-economy.js';
import {add,industrialDay,SHIFT_FEE} from './industry.js';
import {fitStats} from './fleet.js';

export const installations=Object.freeze({
  mine:['Mining outpost','Reduced refining fees at surface works'],
  plant:['Surface compound','One more production line'],
  exchange:['Commercial warehouse','Twelve extra shelves'],
  research:['Research installation','Reduced processing fees'],
  platform:['Orbital logistics platform','Fleet refuelling'],
  station:['Frontier service station','Pilot repair']
});
export const blueprints=Object.freeze({
  core:['Main structure','truss',180],racks:['Eight shelves','iron',80],
  power:['Heat exchange','steel',130],dock:['Fleet berth','truss',160],
  repair:['Repair pad','steel',120]
});
export const colonyFields=Object.freeze({
  developmentCharter:[],claimPlot:['id','kind'],construct:['id','module'],buildShift:['id'],
  stopBuild:['id'],siteFuel:['id','serial'],siteRepair:['id'],siteMaintain:['id']
});
const local=(p,f)=>p.station===f.station&&!p.jump?.deployment;
export function choices(f){
  const orbit=Object.hasOwn(NETWORK_PORTS,f.station);
  return Object.keys(installations).filter(k=>{
    if(k==='mine')return f.type==='surface';
    if(k==='plant')return !orbit&&f.capacity>0;
    if(k==='research')return f.capacity>0;
    if(k==='platform')return orbit;
    return true;
  });
}
const built=(s,key)=>!!s?.modules.includes(key);
export const service=(f,key)=>built(f.site,'core')&&
  (built(f.site,key)||f.site.kind===({dock:'platform',repair:'station'}[key]));
export const addedRooms=f=>Number(built(f.site,'racks'))*8+Number(f.site?.kind==='exchange'&&built(f.site,'core'))*12;
export const addedLines=f=>Number(f.site?.kind==='plant'&&built(f.site,'core'));
export const economy=f=>built(f.site,'power')||built(f.site,'core')&&['research','mine'].includes(f.site.kind);

function log(p,f,event,detail={}){
  const s=f.site;
  s.history.unshift({event,rev:p.rev+1,shift:p.industry.day,...detail});
  s.history.length=Math.min(16,s.history.length);
}
function abort(p,f){
  const w=f.site.work;
  add(f.stock,w.good,1);
  log(p,f,'returned',{job:w.job,good:w.good});
  f.site.work=null;
}
export function colonyOrder(p,a,check){
  if(a.type==='developmentCharter'){
    check(!p.development,'Development already registered.');
    p.development={version:1,through:p.rev,owner:p.enterprise.owner};
    return 'Development enabled. Choose an owned plot at this port.';
  }
  check(p.development,'Register Development first.');
  const f=owned(p,a.id,check),s=f.site;
  if(a.type==='claimPlot'){
    check(!s&&local(p,f)&&choices(f).includes(a.kind),'Select a vacant compatible property here.');
    const id='site/'+f.serial+'/'+(p.rev+1);
    post(p,'upgrades',-100,f.station,check,id);
    f.site={id,owner:f.owner,station:f.station,kind:a.kind,modules:[],work:null,condition:100,history:[]};
    log(p,f,'title');
    return 'Plot secured · 100 cr. Deliver a dock truss for the foundation.';
  }
  check(s,'Secure this site first.');
  if(a.type==='stopBuild'){
    check(s.work,'No active construction.');
    abort(p,f);
    return 'Part returned. Labour charge retained.';
  }
  check(!f.suspended,'Resume this property first.');
  if(a.type==='construct'){
    const key=a.module;
    check(typeof key==='string'&&Object.hasOwn(blueprints,key)&&!s.work&&s.modules.length<4&&
      !built(s,key)&&!service(f,key)&&(!s.modules.length)===(key==='core')&&
      (key!=='power'||f.capacity>0&&!economy(f)),'Build the core first. Choose a new compatible module and an open bay.');
    const [,good,fee]=blueprints[key];
    check(f.stock[good]>0,'Deliver one '+good+' to this property first.');
    const job=s.id+'/'+(p.rev+1);
    post(p,'upgrades',-fee,f.station,check,job);
    add(f.stock,good,-1);
    s.work={job,key,good,left:2};
    log(p,f,'reserved',{job,good,fee});
    return 'Material secured. Two industrial shifts to completion.';
  }
  check(local(p,f),'Dock at this site’s physical service gate.');
  if(a.type==='buildShift'){
    check(s.work,'No active construction.');
    post(p,'shift',-SHIFT_FEE,f.station,check,s.id);
    industrialDay(p);
    return 'Construction shift advanced.';
  }
  if(a.type==='siteMaintain'){
    check(s.condition<100&&f.stock.iron>0,'Maintenance needs local iron and wear.');
    post(p,'maintenance',-20,f.station,check,s.id);
    add(f.stock,'iron',-1);
    add(p.industry.used,'iron',1);
    s.condition=100;
    log(p,f,'maintained');
    return 'Installation serviced · one iron and 20 cr.';
  }
  check(s.condition>0,'Service the installation first.');
  if(a.type==='siteFuel'){
    const r=p.command?.roster.find(r=>r.serial===a.serial);
    const ship=p.hangar.find(x=>x.vessel===a.serial)??p.capital?.ships.find(x=>x.id===a.serial);
    check(service(f,'dock')&&r&&!r.order&&ship?.station===f.station&&r.fuel<4,'Select a local idle crew with tank space and a fleet berth.');
    const units=4-r.fuel;
    post(p,'maintenance',-6*units,f.station,check,s.id);
    r.fuel=4;
    log(p,f,'fuel',{serial:r.serial,units});
  }else{
    const damage=fitStats(p).hp-p.hp;
    check(service(f,'repair')&&damage>0,'Repair pad and a damaged hull required.');
    post(p,'maintenance',-2*damage,f.station,check,s.id);
    p.hp+=damage;
    log(p,f,'repair',{damage});
  }
  s.condition-=5;
  return 'Service complete · '+s.condition+'% installation condition.';
}
export function colonyAdvance(before,p,a){
  if(!p.development)return;
  for(const f of Object.values(p.enterprise.facilities)){
    const s=f.site;
    if(!s)continue;
    for(const t of p.merchant.recent){
      if(t.receipt===p.rev+1&&t.to===f.station&&t.delivered&&
        (t.kind==='buy'||t.kind==='move')&&before.merchant.transit.some(row=>
          row.id===t.id&&(row.kind==='buy'?row.facility:row.target)===f.id))
        log(p,f,'arrival',{carrier:t.carrier,good:t.good,qty:t.delivered});
    }
    const w=s.work;
    if(!w)continue;
    if(a.type==='releaseEnterprise'){abort(p,f);continue;}
    if(f.suspended||before.industry.day===p.industry.day||--w.left)continue;
    const rooms=addedRooms(f),lines=addedLines(f);
    add(p.industry.used,w.good,1);
    s.modules.push(w.key);
    f.storage+=addedRooms(f)-rooms;
    f.capacity+=addedLines(f)-lines;
    log(p,f,'installed',{job:w.job,module:w.key});
    s.work=null;
  }
}
export function checkColonies(p,check){
  const ids=new Set();
  for(const f of Object.values(p.enterprise.facilities)){
    const s=f.site;
    if(!s)continue;
    check(p.development?.owner===f.owner&&s.owner===f.owner&&s.station===f.station&&
      !ids.has(s.id)&&choices(f).includes(s.kind)&&s.history.length<=16&&
      s.condition>=0&&s.condition<=100&&s.condition%5===0&&s.modules.length<=4&&
      (!s.modules.length||s.modules[0]==='core')&&new Set(s.modules).size===s.modules.length&&
      (!s.work||!built(s,s.work.key)&&[1,2].includes(s.work.left)&&s.work.good===blueprints[s.work.key][1]),
      'Invalid construction ledger.');
    ids.add(s.id);
  }
}
