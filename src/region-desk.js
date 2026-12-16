// SPDX-License-Identifier: Apache-2.0
import {FACTIONS} from './sovereign-story.js';
import {agencies,influence,tenders} from './region.js';
import {fleetRoster} from './admiral.js';

const lead=(p,k)=>{
  const scores=influence(p,k);
  const [a,b]=[...FACTIONS].sort((l,r)=>scores[r.id]-scores[l.id]);
  return scores[a.id]-scores[b.id]<3?'Contested':a.name+' leads';
};
export function regionalAtlas(p,k){
  if(!p.regional||!Object.hasOwn(agencies,k))return '';
  const d=p.regional.districts[k],a=agencies[k],scores=influence(p,k);
  const assets=Object.values(p.enterprise.facilities).map(f=>f.id+(f.site?' · '+f.site.kind:''));
  const fleet=fleetRoster(p).map(s=>s.hull+' '+s.serial+' · '+(s.crew?.order?.phase==='deployed'?
    s.crew.order.from+' → '+s.crew.order.to:s.station));
  const offers=tenders(p).filter(o=>o.region===k);
  return `<section class="pd-card" style="overflow-wrap:anywhere" aria-label="${k} intelligence">
    <b class="pd-label">${k} · ${lead(p,k)}</b>
    <p>Confirmed · ${a.name} operates ${a.base}. ${d.funds} cr available · ${d.served} services · standing ${d.rep}.</p>
    <p>${d.traffic} arrivals last day · ${d.losses} losses to date · ${d.security} security actions.
    ${d.until>p.day?'Disruption · distribution premiums paused until day '+d.until+'.':'Distribution desk open.'}
    Gate and landing rules unchanged.</p>
    <p>Influence estimate · ${FACTIONS.map(f=>f.name+' '+scores[f.id]).join(' · ')}</p>
    <p>${offers.length?'Open tenders · '+offers.map(o=>o.kind+' '+o.fee+' cr').join(', '):'No open tenders.'}
      ${p.regional.job?.region===k?'Active · '+p.regional.job.kind+' to '+p.regional.job.to:''}</p>
    ${k==='reach'?`<p>Owned or leased · ${assets.join(', ')||'none'}</p><p>Fleet · ${fleet.join(', ')||'no additional hulls'}</p>`:''}
    <details><summary>Faction claims and relationships</summary>${FACTIONS.filter(f=>f.regions.includes(k)).map(f=>
      `<p><strong>${f.name}</strong> · ${f.relations} Campaign standing ${p.sovereignty?.rep[f.id]??0}.</p>`).join('')}</details>
  </section>`;
}
export function regionDesk({p,order}){
  const r=p.regional;
  if(!r)return `<div class="pd-card"><b class="pd-label">Sovereign Frontiers · optional</b>
    <p>Support civilian repairs and convoy security while remaining independent. Meridian funds three offices with 2,500 cr each. You pay nothing. Campaign decisions stay yours.</p>
    ${order('region-join','Open regional register',{type:'regionCharter'},'Move 7,500 cr from Meridian into three permanent service accounts. Export your prior career from Logbook.',true)}</div>`;
  const j=r.job;
  const offers=tenders(p);
  return `<section class="pd-card"><b class="pd-label">Regional tenders · day ${p.day}</b>
    ${j?`<p>${j.kind} · ${j.qty} ${j.good} to ${j.to} · ${j.fee} cr held until day ${j.due}</p>
      ${order('region-cancel','Return deposit',{type:'regionCancel',id:j.id},'Return the premium to its issuer. The packet continues.')}`:
      offers.map((o,i)=>`<p>${agencies[o.region].name} · ${o.kind} · ${o.qty} ${o.good} from ${o.from} to ${o.to}, due day ${o.due}</p>
        ${order('region-take-'+i,'Reserve '+o.fee+' cr',{type:'regionBook',offer:o.id},
          'Complete this delivery on the next commercial day. Maintain any assigned protection. Failure refunds the issuer.',true)}`).join('')||
      '<p>No funded offer. Dispatch a truss sale to an empty orbital yard, transfer stock on a safe lane or assign an escort to an at-risk convoy. Finish personal merchant bookings first.</p>'}
    <p>Recovery can be flown on Peaceful. Patrols reopen distribution after losses. These contracts never transfer your property or commit you to a faction.</p></section>
    <div class="pd-grid">${Object.keys(agencies).map(k=>regionalAtlas(p,k)).join('')}</div>
    <section class="pd-card"><b class="pd-label">Regional register · latest 24</b>
    ${r.history.map(t=>`<p>Day ${t.day} · ${t.event} ${t.kind??''} · ${t.station??t.packet??t.source??''}
      ${t.fee?'held '+t.fee:t.paid?'paid '+t.paid:t.refund?'returned '+t.refund:t.spent?'spent '+t.spent:''}</p>`).join('')||'<p>No settlements yet.</p>'}</section>`;
}
