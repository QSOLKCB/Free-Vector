// SPDX-License-Identifier: Apache-2.0
import {officers,duties,fleetRoster} from './admiral.js';
import {MATERIALS} from './industry.js';
import {ALL_PORTS} from './orbital-economy.js';

export function commandDesk({p,field,choose,order,metric,all,lot,place}){
  const c=p.command;
  const card=html=>'<article class="pd-card">'+html+'</article>';
  const pre='<b class="pd-label">Fleet Command · Independent Pilot</b>';
  if(!c)return card(pre+'<h3>Give a second ship a job</h3><p>Buy a second hull in Shipyard. Recruit a captain, assign the stored ship, fund it and load fuel. A commercial day passes when you fly. No offline pay.</p>'+
    order('commission','Open Fleet Command',{type:'commission'},'Your earlier log remains exportable. Fleet orders require v1.3.0 or later.',true));
  const roster=fleetRoster(p),ids=roster.map(x=>x.serial),serial=choose('fcHull',ids);
  const ship=roster.find(s=>s.serial===serial),r=ship?.crew;
  const people=Object.keys(officers),captain=choose('fcOfficer',people);
  const crew=officers[captain],hired=Object.hasOwn(c.experience,captain);
  const act=(type,title,detail,props={})=>order('fc-'+type,title,{type,...props},detail);
  const jobs=Object.keys(duties),duty=choose('fcDuty',jobs),cargo=['buy','sale','move'].includes(duty);
  const sites=all.map(f=>f.id),site=choose('fcSite',sites),target=choose('fcDest',sites);
  const goods=Object.keys(MATERIALS),good=choose('fcGood',goods),qty=choose('fcQty',['1','2']);
  const legs=r?.order;
  const label=id=>officers[id].name+' · '+(officers[id].heavy?'all hulls':'regular')+' · '+officers[id].wage+' cr';
  const station=id=>ALL_PORTS[id]?.name??id;
  const list=roster.map(s=>'<p><strong>'+s.hull+' · '+station(s.station)+'</strong> · '+s.hp+' HP · '+
    (s.crew?officers[s.crew.captain].name+' · '+(s.crew.order?.phase??'ready'):'stored')+
    (s.cargo?' · '+lot(s.cargo.good,s.cargo.qty):'')+'</p>').join('');
  const vessels=card(pre+'<p>Flying '+p.hull+' · '+p.vessel+' · '+place(p.station)+'</p>'+list+
    (ship?field('fcHull','Manage vessel',ids,serial,id=>roster.find(s=>s.serial===id).hull+' · '+id)+
    '<p>'+(ship.fittings.join(' · ')||'Standard fit')+' · '+ship.ammo.reduce((a,b)=>a+b,0)+' rounds</p>'+
    (!r?act(ship.heavy?'capitalBoard':'switch','Take command','Board at this port only.',{id:serial}):''):
    '<p>Buy another hull in Shipyard. The current ship stays in this hangar.</p>'));
  const personnel=card('<b class="pd-label">Crew · wage per person per sortie</b>'+
    field('fcOfficer','Captain',people,captain,label)+
    '<p>Regular ships require one officer. Heavy watches require three crew and a heavy licence.</p>'+
    (hired?metric('Completed',c.experience[captain])+
    (ship&&!r?act('assign','Assign captain',crew.name+' → '+ship.hull,{serial,captain}):'')+
    act('dismiss','Dismiss','Release this captain and their service record.',{captain}):
    act('hire','Recruit · 40 cr','Pay the local hiring office.',{captain})));
  const operations=!r?'':card('<b class="pd-label">'+officers[r.captain].name+' · '+r.crew+' crew · home '+place(r.home)+'</b>'+
    '<p>'+r.balance+' cr available · '+r.fuel+' / 4 fuel · '+r.wages+' wages · '+r.maintenance+' maintenance · '+r.bunkers+' fuel spent</p>'+
    act('provision','Deposit 250 cr','Move 250 pilot credits into this vessel.',{serial,amount:250})+
    (!r.fuel?act('bunker','Fuel · 24 cr','Purchase four sorties from the port.',{serial}):'')+
    (legs?'<p>'+duties[legs.duty]+' · '+legs.phase+' · '+(legs.reason||'due day '+legs.due)+' · day '+p.day+'</p>'+
      act('recall','Recall order','Return unsettled cargo. Spent charges remain paid.',{serial}):
      field('fcDuty','Order',jobs,duty,id=>duties[id])+
      ((cargo||duty==='recover')&&site?field('fcSite','Property',sites,site):'')+
      (duty==='move'&&target?field('fcDest','Receiving property',sites,target):'')+
      (cargo?field('fcGood','Material',goods,good,id=>MATERIALS[id].name)+field('fcQty','Lots',['1','2'],qty):'')+
      '<p>One fuel, '+(officers[r.captain].wage*r.crew)+' wages and 5 cr maintenance. Freight also uses Enterprise funds. Supply buys from your partner port. Heavy ships patrol or escort from their home yard.</p>'+
      act('dispatch','Issue order','Eligible orders depart automatically. Blocked orders wait for a port day or resupply.',{
        serial,duty,facility:cargo||duty==='recover'?site??'':'',target:duty==='move'?target??'':'',good:cargo?good:'',qty:cargo?Number(qty):0})+
      act('standDown','Stand down','Release the hull and refund its remaining cash. Unused fuel stays with the port.',{serial})));
  const log=card('<b class="pd-label">Receipts and incidents · last 24</b>'+
    c.recent.map(x=>'<p>Day '+x.day+' · '+x.serial+' · '+(duties[x.duty]??'Crew')+' · '+x.result+
      (x.shipment?' · '+x.paid+' cr paid · '+x.lost+' lost':'')+(x.fee?' · '+x.fee+' cr fee':'')+'</p>').join(''));
  return '<div class="pd-grid">'+vessels+personnel+operations+log+'</div>';
}
