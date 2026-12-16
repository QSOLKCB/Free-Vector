// SPDX-License-Identifier: Apache-2.0
// One read-only itinerary. All shortcuts use the same desk or command as
// their dedicated page. In particular a quote cannot deliver a shipment.
import {fleetRoster,officers} from './admiral.js';
import {service,installations} from './colony.js';
import {tenders} from './region.js';

export function itinerary({p,all,place,pageButton,order,link,tabs}){
  const crew=fleetRoster(p).filter(s=>s.crew);
  const active=crew.filter(s=>s.crew.order);
  const plots=all.filter(f=>f.site);
  const packets=p.merchant.transit.filter(t=>t.industrial);
  const job=p.regional?.job;
  const offers=tenders(p);
  const card=(name,details,button)=>`<article class="pd-card"><b class="pd-label">${name}</b>${details}${button}</article>`;
  const jump=(key,name)=>pageButton('plan-'+key,name+' →',key);
  const supply=all.find(f=>f.station===p.station&&!p.jump?.deployment&&!f.suspended&&
    f.site?.condition>0&&service(f,'dock'));
  const local=crew.find(s=>s.station===p.station&&!s.crew.order&&s.crew.fuel<4);
  const fuel=supply&&local?order('top-up','Refuel '+officers[local.crew.captain].name+' · '+6*(4-local.crew.fuel)+' cr',
    {type:'siteFuel',id:supply.id,serial:local.serial},
    'Fill the tank of '+local.serial+' from the local fleet berth. Spend operating funds and 5% site condition.'):'';
  const stock=all.reduce((n,f)=>n+Object.values(f.stock).reduce((v,x)=>v+x,0),0);
  const queued=all.reduce((n,f)=>n+f.queue.length,0);
  const paid=all.reduce((n,f)=>n+f.work.length,0);
  return `<article class="pd-card ep-live"><b class="pd-label">Flight plan · day ${p.day}</b>
    <strong>${place(p.station)} · ${active.length} active orders · ${paid} production batches</strong>
    <p>Dock to advance freight and regional services. Paid shifts advance industry and building work. The frontier waits when you leave.</p>
    <div class="pd-row">${tabs.overview?link('return','Back to flight →','overview'):''}
    ${tabs.log?link('save','Back up this pilot →','log'):''}</div></article>
    <div class="pd-grid">
    ${card('Cargo and production',packets.map(t=>`<p>${t.qty} ${t.good} → ${place(t.to)} · due ${t.due}${t.threat?' · check escort':''}</p>`).join('')||
      (p.enterprise.agreement?'<p>Reserved for loading next commercial day.</p>':
       all.length?`<p>${stock} stored lots across ${all.length} properties · ${queued} queued orders. No freight in transit. Choose a property above to inspect its warehouse.</p>`:
       '<p>Start with a local lease and fund Accounts. Four iron make two steel, enough for one truss. Leave space for the finished lot.</p>'),
      all.length?jump('stock','Open warehouse'):jump('dealer','Inspect properties'))}
    ${card('Fleet Command',crew.map(s=>`<p>${officers[s.crew.captain].name} · ${s.hull} · ${place(s.station)} ·
      ${s.crew.order?.reason||s.crew.order?.phase||'docked'} · ${s.crew.fuel}/4 fuel</p>`).join('')||
      '<p>Buy a second ship, switch back, hire a captain and assign the stored hull at this port. Add operating cash and four sorties of fuel.</p>',
      fuel+jump('command','Manage fleet'))}
    ${card('Development',plots.map(f=>`<p>${installations[f.site.kind][0]} · ${place(f.station)} · ${f.site.condition}% ·
      ${f.site.work?f.site.work.key+' · '+f.site.work.left+' shifts left':f.site.modules.length+' / 4 bays'}${f.suspended?' · suspended':''}</p>`).join('')||
      '<p>Secure a plot at a property you operate. Deliver a truss, pay labour and allow two shifts for the core.</p>',jump('development','Visit sites'))}
    ${card('Regions',job?`<p>${job.kind} · ${job.qty} ${job.good} to ${place(job.to)} · ${job.fee} cr held · day ${job.due}</p>`:
      `<p>${p.regional?offers.length+' funded opportunities.':'Registration is optional.'} Offer trusses to an empty works or cover a threatened packet. Your campaign choices remain independent.</p>`,jump('region','View tenders'))}
    </div>`;
}
