// SPDX-License-Identifier: Apache-2.0
import {installations,blueprints,choices,economy,service} from './colony.js';
import {MATERIALS} from './industry.js';

export function developmentDesk({p,f,all,route,field,choose,order,place,lots}){
  if(!p.development)return '<div class="pd-card"><h3>Development</h3><p>Start with a property and one dock truss. Each site shares its port’s gate, warehouse and treasury. No passive income.</p>'+
    order('develop','Register Development',{type:'developmentCharter'},'Enable the construction book. Export the earlier pilot from Logbook.',true)+'</div>';
  if(!f)return '<p>Buy or lease a property at this station first.</p>';
  const id=f.id,s=f.site;
  const act=(type,name,detail,fields={})=>order('dev-'+type,name,{type,id,...fields},detail);
  const roster=all.filter(v=>v.site).map((v,i)=>'<p>'+place(v.station)+' · '+installations[v.site.kind][0]+' · '+
    v.site.modules.length+' / 4 bays</p>'+route('site-'+i,v.station)).join('');
  const card=content=>'<div class="pd-card">'+content+'</div>';
  const list=choices(f),kind=choose('devClass',list);
  const types=Object.keys(blueprints).filter(k=>k!=='core'&&!s?.modules.includes(k)&&!service(f,k)&&(k!=='power'||f.capacity&&!economy(f)));
  const module=s?.modules.length?choose('devModule',types):'core';
  const caption=k=>blueprints[k][0]+' · '+MATERIALS[blueprints[k][1]].name+' + '+blueprints[k][2]+' cr';
  const status=card('<b class="pd-label">Development · '+place(f.station)+'</b><p>Available here · '+lots(f.stock)+'</p>'+
    (s?'<strong>'+installations[s.kind][0]+'</strong><p>'+installations[s.kind][1]+' · '+s.condition+'% · '+(4-s.modules.length)+' free bays</p>'+
      '<p>'+(s.modules.map(k=>blueprints[k][0]).join(' · ')||'Surveyed')+'</p>':
      field('devClass','Installation',list,kind,k=>installations[k][0])+
      '<p>'+installations[kind][1]+'</p>'+act('claimPlot','Secure plot · 100 cr','Permanently attach this site to the active property. Its title cannot be sold.',{kind})));
  const work=s?card('<b class="pd-label">Construction</b><p>One listed part and labour paid at reservation. Flights and industrial shifts advance work.</p>'+
    (s.work?'<p>'+blueprints[s.work.key][0]+' · '+s.work.left+' of 2 shifts left · '+s.work.good+' reserved</p>'+
      act('buildShift','Work shift · 40 cr','Advance all industrial operations one shift.')+
      act('stopBuild','Cancel build','Return reserved goods. Labour stays paid.'):
      module&&s.modules.length<4?(module==='core'?'<p>'+caption(module)+'</p>':field('devModule','Expand',types,module,caption))+
        act('construct','Reserve and build',caption(module),{module}):'<p>No compatible bays left.</p>')+
      act('suspendWorks',f.suspended?'Resume':'Suspend','Applies to production and construction.',{suspended:!f.suspended})):'';
  const ids=p.command?.roster.map(r=>r.serial)??[],serial=choose('devShip',ids);
  const services=s?.modules.length?card('<b class="pd-label">Services · physical berth required</b>'+
    (service(f,'dock')&&serial?field('devShip','Crewed ship',ids,serial)+act('siteFuel','Fill tank · 6 cr per unit','Charge the enterprise for missing fuel.',{serial}):'')+
    (service(f,'repair')?act('siteRepair','Repair pilot · 2 cr per HP','Restore the active ship from operating funds.'):'')+
    act('siteMaintain','Maintain · iron + 20 cr','Restore service condition.')):'';
  return '<div class="pd-grid">'+status+work+services+card('<b class="pd-label">My sites</b>'+roster+
    (s?.history.map(h=>'<p>Shift '+h.shift+' · '+h.event+' '+(h.module??h.good??'')+' '+(h.carrier??'')+'</p>').join('')??''))+'</div>';
}
