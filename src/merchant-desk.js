// SPDX-License-Identifier: Apache-2.0
// Commercial planning reads only the current revision. Quotes on other
// berths never change a booking, buy inventory or advance commercial time.
import {merchantDesk} from './merchant.js';
import {transact,cargoFree,FACTIONS} from './career.js';
import {COMMODITIES} from './network.js';
import {ALL_PORTS as PORTS,NETWORK_PORTS} from './orbital-economy.js';
import {WORLDS} from './worlds.js';
import {SYSTEMS,planRoute} from './stellar.js';
import {jumpDesk} from './jump-ledger.js';
import {activeCapital} from './capital-ledger.js';
import {MATERIALS,RECIPES,industryDesk} from './industry.js';
import {confirmOrder} from './confirm.js';

const money=n=>n.toLocaleString('en-AU')+' cr';
const place=id=>SYSTEMS[id]?.station.name??PORTS[id].name;
const lot=(id,qty)=>qty+' × '+(COMMODITIES[id]??MATERIALS[id]).name;
const lane=s=>place(s.from)+' → '+place(s.to);
const identity=s=>s.carrier+' · '+s.id+(s.parent?' · Related '+s.parent:'');
const type=s=>({escort:'Convoy escort',refinery:'Refinery supply',freight:'Pilot freight',recovery:'Recovery',
  sale:'Funded works delivery',buy:'Input supply',move:'Warehouse transfer',reclaim:'Industrial salvage',
  recall:'Carrier recall',jump:'Interstellar convoy'}[s.kind]??(NETWORK_PORTS[s.from]?'Carrier':'Scheduled depot · off-screen'));
const departure=rev=>rev==null?'Inherited · revision unknown':'Departure revision '+rev;

const guidance='Use full throttle and boost immediately. Hold the starting bearing within 1 km of the carrier through both lane rings. Reach the exit within 12.625 s, then dock.';

export const merchantNav=`<style>
#port .pd-tabs.cs-tabs #port-tab-merchant{color:#95f6c4}
#port .pd-tabs.cs-tabs[data-count="14"] button{letter-spacing:.02em;font-size:clamp(10px,.8vw,11px)}
#port .pd-tabs.cs-tabs[data-count="14"] svg{display:none}
@media(max-width:1140px){
 #port .pd-tabs.cs-tabs[data-count="14"]{grid-template-columns:repeat(7,minmax(0,1fr))}
}
@media(max-width:760px){
 #port .pd-tabs.cs-tabs[data-count="14"],#port .pd-tabs.cs-tabs[data-count="6"]{grid-template-columns:repeat(3,minmax(0,1fr))}
 #port .pd-tabs.cs-tabs[data-count="14"] button:first-child{grid-column:span 2}
 #port .pd-tabs.cs-tabs[data-count="4"]{grid-template-columns:repeat(2,minmax(0,1fr))}
}
</style>`;

const style=`<style>
.mn{display:grid;gap:14px;min-width:0}
.mn :is(.pd-card,.pd-grid,.pd-call,.pd-label,select,.pd-row>*){
 min-width:0;overflow-wrap:anywhere}
.mn .pd-card{gap:11px}
.mn .mn-path{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);
 align-items:center;gap:10px;padding:14px 0;border-block:1px solid var(--line)}
.mn-path>div:last-child{text-align:right}
.mn-path i{font:700 1.5em monospace;color:#8ff5bf}
.mn .mn-live{border-top:2px solid #70e8ad;background:linear-gradient(135deg,#114141a0,#071c2c)}
.mn .mn-ref{font:11px/1.4 monospace;color:#98bacb;overflow-wrap:anywhere}
.mn .pd-row{gap:9px}
#port .mn button{white-space:normal;height:auto;padding-block:6px}
#port .mn button[aria-pressed=true]{background:#15413f;color:#a5ffcf;border-color:#72f3ac}
#port .mn strong{font-size:1.1em}
.mn .pd-journal{max-height:42vh;display:grid;gap:10px;padding:3px}
.mn .pd-journal p{margin:0}
#port .mn .pd-journal:focus-visible{outline:2px solid var(--ice)}
.mn .mn-sites{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
@media(max-width:800px){.mn :is(.pd-grid,.mn-sites){grid-template-columns:minmax(0,1fr)}}
</style>`;

export function merchantBrief(job,text,button,review){
  return `<div class="pd-call"><b class="pd-label">Traders · ${text(job.name)} · ${money(job.reward)}</b>
    <strong>${place(job.to)}</strong>
    <p>${text(job.objective)} ${job.kind==='escort'?guidance:''}</p>
    <p>The bearing is fixed. Returning to the origin ends the job unpaid.</p>
    ${button('mn-review','Review or cancel →',review)}</div>`;
}

function custody(job){
  return job.qty?lot(job.good,job.qty)+(job.kind==='refinery'?' reserved in hold':' sealed'):'';
}

function balance(s){
  if(s.privateWatch)return 'Private watch · no pilot fee';
  if(s.kind==='escort')return s.fee?'Escort paid':'Escort fee returned to buyer';
  const rows=[['delivered',s.delivered],['returned',s.returned],['lost',s.lost],
    ['in salvage',s.salvage]];
  return rows.filter(([,n])=>n).map(([key,n])=>n+' '+key).join(' · ')+
    (s.recovered?' (including '+s.recovered+' recovered)':'');
}

export function merchantArrival(p,receipt,text){
  if(!['flight','jumpFlight','capitalFlight','campaignFlight'].includes(receipt.action.type))return '';
  const here=p.jump&&p.jump.system!=='reach'?p.jump.system:p.station;
  // Restrict feedback to this landing. A cancelled booking or earlier
  // shipment may still be in the same commercial day's receipt window.
  const fresh=p.merchant.recent.filter(s=>s.receipt===p.rev&&(s.to===here||s.to==='reach'&&here==='cinderEast'));
  const leg=receipt.action;
  const row=leg.type==='jumpFlight'?fresh.find(s=>s.kind==='jump'&&s.from===leg.receipt.from):
    fresh.find(s=>!s.kind&&NETWORK_PORTS[s.from])??fresh.find(s=>s.qty&&s.kind&&s.kind!=='jump');
  return row?`<div class="pd-ice">Traders · ${text(lot(row.good,row.qty))} · ${balance(row)} · Stock ${row.stockBefore} → ${row.stockAfter}${row.refund?' · '+money(row.refund)+' refunded':''} · See receipts</div>`:'';
}

export function merchantPanel({p,prefs,root,to,button,select,selectTab,perform,text,metric,tabs,canBookOrbit,surfaceOnly}){
  const desk=merchantDesk(p),heavy=activeCapital(p),system=p.jump?.system??'reach';
  const launch=system==='reach'&&!heavy&&tabs.overview&&!p.mission&&!surfaceOnly;
  const short=(id,...args)=>button('mn-'+id,...args);
  const why=reason=>reason?`<p class="pd-sun">${text(reason)}</p>`:'';
  const go=(id,name,tab,choose=()=>{})=>short(id,name,()=>{choose();selectTab(tab,to);});
  function order(id,label,action,dialog,reason='',target='merchant',dest=to){
    const trial=!reason&&transact(p,action);
    const block=reason||(trial.ok?'':trial.text);
    return short(id,label,()=>confirmOrder(root,...dialog,()=>{
      if(action.type==='merchantCharter')prefs.merchantPage='board';
      prefs.pendingFocus='port-mn-'+id;
      perform(action,target,dest);
    }),block,'primary')+why(block);
  }

  if(!desk.active)return `${style}<section class="mn pd-grid">
    <div class="pd-card mn-live">
      <b class="pd-label">Optional charter · Generation II</b>
      <strong>The Merchant Network</strong>
      <p>Follow identified carriers between orbital exchanges and yards. Deliver sealed freight, fly escort or meet a shortage with your own stock.</p>
      <p>A dock advances the markets. Pausing or closing the game leaves the schedule untouched.</p>
    </div>
    <div class="pd-card"><b class="pd-label">Permanent for this pilot · Free</b>
      <p>Keep the current ship, accounts and contracts. Older versions can read the pre-charter checkpoint through Logbook → Export Generation I.</p>
      ${order('join','Join merchants',{type:'merchantCharter'},['Activate the Merchant Network?',
        'Future commercial days will include funded merchant shipments. Keep the original checkpoint through Export Generation I. Only this edition reads the new orders.','Activate'],desk.blocked)}
    </div></section>`;

  const pages={board:['Freight',freight],convoys:['Convoys',convoys],quotes:['Compare',quotes],works:['Supply',works],history:['Receipts',history]};
  const page=Object.hasOwn(pages,prefs.merchantPage)?prefs.merchantPage:'board';
  function nav(id){
    return short(id,pages[id][0],()=>{prefs.merchantPage=id;selectTab('merchant',to);},'','',id===page);
  }
  return `${style}<section class="mn" aria-label="Merchant Network">
    <div class="pd-row"><div class="pd-row" role="group" aria-label="Merchant services">${Object.keys(pages).map(nav).join('')}</div>
      ${metric('Active loads',desk.transit.length+desk.jumps.length+desk.feeds.length)}
      ${metric(heavy?'Command':'Free hold',heavy?'Heavy':cargoFree(p))}
    </div>
    ${desk.job?booked():''}
    ${pages[page][1]()}
  </section>`;

  function booked(){
    const job=desk.job;
    return `<div class="pd-call">
      <b class="pd-label">Booked · ${text(job.name)} · ${money(job.reward)} pilot fee</b>
      <strong>${lane(job)}${job.qty?' · '+custody(job):''}</strong>
      <p>${text(job.objective)} ${job.kind==='escort'?guidance:''}</p>
      <p>Other travel is locked. Cancel here or return to origin to release the booking without pay.</p>
      <span class="mn-ref">${text(job.id)}</span>
      <div class="pd-row">
        ${launch?short('ready','Review flight →',()=>selectTab('overview',job.to)):''}
        ${order('cancel','Cancel booking',{type:'merchantCancel'},['Cancel booking?',
          'Release the reserved funds and any sealed lots. No fee will be paid.','Cancel booking'],'','merchant',job.to)}
      </div></div>`;
  }
  function freight(){
    const routes=desk.routes;
    const route=routes.find(r=>r.from===prefs.merchantLane)??routes.find(r=>r.from===p.station)??
      routes.find(r=>PORTS[r.from].world===p.world)??routes[0];
    const choices=routes.map(r=>[r.from,WORLDS[PORTS[r.from].world].name+' · '+lane(r)+' · '+r.shortage+' short']);
    const atOrigin=system==='reach'&&route?.from===p.station;
    const target=route&&(atOrigin?route.to:route.from);
    const setBearing=route&&launch&&!desk.job&&PORTS[target].world===p.world;
    const scheduled=route&&desk.transit.find(s=>s.from===route.from);
    const laneCard=route?`<div class="pd-card mn-live">
      ${select('merchantLane','Supply lane · Current day',choices,route.from)}
      <div class="pd-row"><strong>${COMMODITIES[route.good].name}</strong>
        <span class="pd-sun">${route.shortage?'Shortage · '+route.shortage:'Demand covered'}</span></div>
      <div class="mn-path">${metric(place(route.from),route.stock+' in stock')}<i aria-hidden="true">→</i>${metric(place(route.to),route.destinationStock+' in stock')}</div>
      <div class="pd-row">${metric('Buy now',money(route.buy))}${metric('Buyer bid now',money(route.sell))}${metric('Lane toll',money(route.cost))}</div>
      <p>Personal cargo estimate at today’s rates · ${money(route.sell-route.buy)} per lot before costs. Stock and bids may change on arrival. Shortage excludes inbound loads.</p>
      ${scheduled?`<p class="pd-ice">Under way · ${lot(scheduled.good,scheduled.qty)} · Due day ${scheduled.due}</p>`:''}
      ${setBearing?short('route','Plot '+place(target)+' →',()=>selectTab('overview',target)):''}
    </div>`:'';
    const inOrbit=system==='reach'&&NETWORK_PORTS[p.station]&&!heavy;
    const local=routes.find(r=>r.from===p.station);
    const reserve=inOrbit&&local?.qty?lot(local.good,local.qty)+' · '+place(local.to)+' reserves '+money(local.qty*local.unit)+'. ':'';
    const dispatch=desk.job?'':inOrbit&&!desk.transit.some(s=>s.from===p.station)?
      order('dispatch','Dispatch local convoy',{type:'merchantDispatch'},['Dispatch a carrier?',
        reserve+'Release available stock for the next settlement. This reserves no pilot fee.','Dispatch'],desk.dispatchBlocked):'';
    return `<div class="pd-grid">${laneCard}
      <div class="pd-card"><b class="pd-label">Your berth · ${system==='reach'?PORTS[p.station].name:place(system)}</b>
      <strong>${desk.offers.length} funded offers</strong>
      <p>${heavy?'Local routes use regular ships. Carry contracted cargo between Reach and Lyra via Atlas.':inOrbit?
      'Book at this berth. Dispatch is a separate order for a merchant vessel. Cross a docking ring to settle the day.':
      'For local contracts, dock at an orbital exchange or yard in Reach. For interstellar work, choose Atlas.'}</p>
      ${dispatch&&reserve?'<p>'+reserve+'</p>':''}
      ${dispatch}
      ${tabs.jump?go('jobs','Atlas dispatch →','jump',()=>{prefs.jgMode='jobs';}):''}
      ${tabs.market?go('market','Local market →','market'):''}
      </div></div>
      <div class="pd-grid">${desk.offers.map((o,index)=>`<div class="pd-card">
        <div class="pd-row"><b class="pd-label">${text(FACTIONS[o.issuer]?.name??o.issuer)}</b><strong class="pd-sun">${money(o.reward)}</strong></div>
        <strong>${text(o.name)} · ${place(o.to)}</strong>
        <p>${text(o.objective)} ${o.kind==='escort'?guidance:''}</p>
        <p>${o.qty?custody(o)+' · ':''}${place(o.to)} funds ${money((o.value??0)+o.reward)} including your fee. Due day ${o.expires}. Cancel unpaid before departure.</p>
        <span class="mn-ref">${text(o.id)}${o.shipment?'<br>Related '+text(o.shipment):''}</span>
        ${order('book-'+index,'Book '+text(o.name),{type:'merchantBook',id:o.id},['Book '+o.name+'?',
          lane(o)+' · '+money(o.reward)+' for completion. Return to the origin or cancel to release the booking without payment.','Book'],
          canBookOrbit?'':'Logbook near capacity. Keep room to deliver and descend.','overview',o.to)}
      </div>`).join('')}</div>`;
  }
  function convoys(){
    const stock=[...desk.transit,...desk.jumps,...desk.feeds];
    function row(s,salvage=false){
      const operation=s.industrial?(salvage?'Industrial salvage · claim via Enterprise':type(s)):salvage?'Salvage':desk.feeds.includes(s)?'Scheduled depot · off-screen':
        SYSTEMS[s.from]?'Interstellar convoy':'Orbital carrier';
      return `<article class="pd-card">
        <b class="pd-label">${operation} · ${departure(s.rev)}</b>
        <div class="pd-row"><strong>${lane(s)}</strong><b class="pd-label">${lot(s.good,s.qty)}</b></div>
        <p>${salvage?'In salvage custody':`Due day ${s.due} · ${money(s.value)} buyer escrow${s.threat?' · At risk':''}`}</p>
        <span class="mn-ref">${text(identity(s))}</span>
      </article>`;
    }
    return `<p>Departures with a funded manifest carry real stock. Passing traffic and mission ships have separate duties. Deliveries settle at the next commercial day even outside view.</p>
      <div class="pd-grid"><div class="pd-courseplan">
        <b class="pd-label">In transit · ${stock.length}</b>
        <div class="pd-journal" aria-label="Merchant manifests" tabindex="0">
          ${stock.map(s=>row(s)).join('')||'No funded departures.'}
        </div>
      </div>
      <div class="pd-courseplan"><b class="pd-label">Recoverable · ${desk.salvage.length}</b>
        <div class="pd-journal" aria-label="Recovery manifests" tabindex="0">
          ${desk.salvage.map(s=>row(s,true)).join('')||'No goods in salvage custody.'}
        </div>
        <p>Choose Freight for trade recovery or Enterprise for industrial salvage at the source berth. Cargo marked lost cannot be claimed.</p>
      </div></div>`;
  }
  function history(){
    return `<p>Up to 33 recent settlements · Stock immediately before and after cargo settlement. Further daily consumption or production can change the next quote.</p>
      <div class="pd-journal" tabindex="0" aria-label="Merchant settlements">
        ${desk.recent.map(s=>`<article class="pd-card">
          <div class="pd-row"><b class="pd-label">Day ${s.day} · ${lane(s)}</b><strong>${type(s)}${s.qty?' · '+lot(s.good,s.qty):''}</strong></div>
          <div class="pd-row"><span class="pd-ice">${balance(s)}</span>${s.qty?`<span>${s.kind==='reclaim'?'Hold':s.kind==='recall'?'Source':s.kind==='move'||s.kind==='buy'?'Warehouse':'Buyer stock'} ${s.stockBefore} → ${s.stockAfter}</span>`:''}</div>
          <div class="pd-row">${metric('Supplier',money(s.paid))}${metric('Buyer refund',money(s.refund))}${metric('Pilot fee',money(s.fee))}</div>
          <span class="mn-ref">${departure(s.departure)} · Settled at ${s.receipt}<br>${text(identity(s))}</span>
        </article>`).join('')||'No settlements yet. Fly a route and dock to close the day.'}
      </div>`;
  }
  function quotes(){
    const good=Object.hasOwn(COMMODITIES,prefs.merchantGood)?prefs.merchantGood:'alloys';
    const goods=Object.entries(COMMODITIES).map(([id,g])=>[id,g.name]);
    const rows=regionalQuotes(p,good);
    return `${select('merchantGood','Commodity · One lot',goods,good)}
      <p>${p.jump?'Current quotes at day '+p.day+'. Your estimated margin uses your system hub’s ask and each buyer’s bid before tolls. Arrival prices may change.':
        'Preview only · Frontier markets show charter opening stock. Sign the jump charter at Sawtooth Yards to start trade.'}
      Toll estimates begin at your system’s gate hub.</p>
      <div class="mn-sites">${rows.map(({id,stock,bid,spread,cost,reason})=>`<article class="pd-card${id===system?' mn-live':''}">
        <b class="pd-label">${SYSTEMS[id].name} · ${stock} in stock</b>
        <strong>${place(id)}</strong>
        <div class="pd-row">${metric('Bid now',money(bid))}${id===system?metric('Buy now',money(bid-spread)):metric('Est. margin',money(spread))}</div>
        ${reason?why(reason):`<p>${id===system?'Current system hub':'Gate toll · '+money(cost)}</p>`}
        ${id!==system&&tabs.jump?go('gate-'+id,'Plot in Atlas →','jump',()=>{
          prefs.jgMode='jobs';prefs.jgTarget=id;prefs.jgVisit=p.jump?.arrivals??0;delete prefs.jgSite;
        }):''}
      </article>`).join('')}</div>
      <p>Personal margins assume a regular ship at the current hub. Reach ↔ Lyra supports heavy ships on contract. Lyra ↔ Veil requires a regular ship. A multi-hop booking covers only the next gate.</p>`;
  }
  function works(){
    const good=Object.hasOwn(RECIPES,prefs.merchantWork)?prefs.merchantWork:'steel';
    const recipe=RECIPES[good],inputs=Object.entries(recipe.input);
    const local=p.industry&&tabs.industry?industryDesk(p):null;
    return `<div class="pd-grid"><div class="pd-card mn-live">
      ${select('merchantWork','Refinery and manufacturing',Object.keys(RECIPES).map(id=>[id,MATERIALS[id].name]),good)}
      <strong>${inputs.map(([id,n])=>lot(id,n)).join(' + ')} → ${lot(good,recipe.qty)}</strong>
      <div class="pd-row">${metric('Processing fee',money(recipe.fee))}${metric('Industrial days',recipe.days)}</div>
      ${local?`<p>In your hold · ${inputs.map(([id])=>lot(id,p.industry.hold[id]??0)).join(' · ')}</p>
      <p>${local.capacity-local.used} free processing slots. Deliver materials for the current bid or use Supply contracts to reserve a fee.</p>`:''}
    </div><div class="pd-card">
      <b class="pd-label">Industrial requirements</b>
      ${local?[...inputs.map(([id])=>id),good].map(id=>`<div class="pd-row"><strong>${MATERIALS[id].name}</strong>
        <span>${local.demand[id]} wanted · ${money(local.prices[id])} per lot</span></div>`).join(''):
        '<p>Use Industry at a surface market or orbital exchange or yard in Reach. You need a regular ship and the industrial charter to start work.</p>'}
      ${tabs.industry?go('production',local?'Start an order →':'Industry →','industry',()=>{prefs.workbench='works';}):''}
      ${local?go('supply','Supply contracts →','industry',()=>{prefs.workbench='pledges';}):''}
      ${system!=='reach'&&tabs.jump?go('export','Atlas exchange →','jump',()=>{prefs.jgMode='market';}):''}
    </div></div>`;
  }
}

// Never manufacture frontier quotes from a duplicate price formula. The
// selling price at the inspected market is the existing Atlas column.
export function regionalQuotes(p,good){
  const current=p.jump?.system??'reach';
  return Object.keys(SYSTEMS).map(id=>{
    const {markets,goods}=jumpDesk(p,id);
    const quote=goods.find(r=>r.good===good);
    const route=planRoute(current,id,!!activeCapital(p));
    return {id,stock:markets[id].stock[good],bid:quote.there,spread:quote.there-quote.buy,
      cost:route.ok?route.cost:null,reason:route.reason};
  });
}
