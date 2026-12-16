// SPDX-License-Identifier: Apache-2.0
import {itinerary} from './frontier-desk.js';
import {regionDesk} from './region-desk.js';
import {developmentDesk} from './colony-desk.js';
import {commandDesk} from './admiral-desk.js';
// A projection of one journal revision. Every priced order is checked again
// against the same ticket when the player confirms it in career-desk.
import {transact,cargoFree} from './career.js';
import {WORLDS} from './worlds.js';
import {ALL_PORTS as PORTS,NETWORK_PORTS} from './orbital-economy.js';
import {MATERIALS,RECIPES,SHIFT_FEE,industryDesk} from './industry.js';
import {catalogue,statement,resale} from './enterprise-registry.js';
import {occupied,supports,batchCost,serviceCost,MODULES} from './enterprise-production.js';
import {transportQuote} from './enterprise-transport.js';
import {confirmOrder} from './confirm.js';

const money=n=>n.toLocaleString('en-AU')+' cr';
const material=id=>MATERIALS[id].name;
const lot=(id,n)=>n+' × '+material(id);
const lots=bin=>Object.entries(bin).map(([id,n])=>lot(id,n)).join(' · ')||'Empty';
const place=id=>PORTS[id].name;
const type=f=>catalogue(f.station).find(spec=>spec.id===f.id);
const label=f=>type(f).name+' · '+place(f.station);
const title=s=>s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,c=>c.toUpperCase());
const recipe=good=>lots(RECIPES[good].input)+' → '+lot(good,RECIPES[good].qty);
const shifts=n=>n===1?'1 shift':n+' shifts';
const quantity=(min,max)=>Array.from({length:max-min+1},(_,n)=>n+min);
const goods=Object.keys(MATERIALS);

// Keep Campaign and Traders adjacent at the end of the shoulder sequence.
export const enterpriseNav=`<style>
#port .pd-tabs.cs-tabs #port-tab-enterprise{color:#ffbc7c}
#port .pd-deck .pd-tabs.cs-tabs[data-count="15"]{grid-template-columns:repeat(8,minmax(0,1fr))}
#port .pd-deck .pd-tabs.cs-tabs[data-count="14"]{grid-template-columns:repeat(7,minmax(0,1fr))}
#port .pd-tabs.cs-tabs[data-count="15"] #port-tab-enterprise{grid-column:span 2}
#port .pd-deck .pd-tabs.cs-tabs:is([data-count="14"],[data-count="15"]) button{min-height:38px}
#port-message{overflow-wrap:anywhere}
@media(max-width:1140px){
 #port .pd-tabs.cs-tabs[data-count="15"] svg{display:none}
 #port .pd-tabs.cs-tabs[data-count="15"] button{font-size:11px;letter-spacing:.02em}
}
@media(max-width:760px){
 #port .pd-deck .pd-tabs.cs-tabs:is([data-count="15"],[data-count="14"],[data-count="7"]){grid-template-columns:repeat(3,minmax(0,1fr))}
 #port .pd-tabs.cs-tabs[data-count="15"] #port-tab-enterprise{grid-column:auto}
 #port .pd-tabs.cs-tabs:is([data-count="5"],[data-count="6"],[data-count="7"]) svg{display:none}
 #port .pd-tabs.cs-tabs[data-count] button{font-size:10px;letter-spacing:.01em}
}
</style>`;

const style=`<style>
.ep{display:grid;gap:14px;color:#dcecf5;--warm:#ffc082}
.ep :is(.pd-grid,.pd-row>*,.pd-card,.pd-call,select){min-width:0;overflow-wrap:anywhere}
.ep .pd-card{gap:10px}
.ep .pd-row{gap:8px}
.ep :is(button,select,summary):focus-visible{outline:3px solid #8ef1d7;outline-offset:3px}
.ep .ep-nav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
#port .ep button{white-space:normal;height:auto;padding:6px 10px}
#port .ep .ep-nav button{min-width:0;overflow-wrap:anywhere;min-height:38px}
@media(max-width:900px){.ep .ep-nav{grid-template-columns:repeat(2,minmax(0,1fr))}}
#port .ep button[aria-pressed="true"]{background:#573822;color:var(--warm);border-color:var(--warm)}
#port .ep strong{font-size:1.1em}
#port .ep .pd-sun{color:var(--warm)}
.ep .ep-bar{display:flex;align-items:center;flex-wrap:wrap;gap:14px 26px}
.ep-bar>label{min-width:0;flex:1 1 240px}
.ep .ep-live{border-top:2px solid var(--warm);background:linear-gradient(130deg,#49312788,#0c2231 74%)}
.ep .ep-ref{font:12px/1.4 monospace;color:#add0df;overflow-wrap:anywhere}
.ep .ep-list{display:grid;gap:8px}
.ep .ep-list>div{border-top:1px solid var(--line);padding-top:8px}
.ep .ep-map{width:100%;background:#031725;border:1px solid var(--line)}
.ep .ep-map text{font:bold 12px monospace;fill:#e7faf9}
.ep .pd-journal{max-height:42vh;overflow-y:auto;padding:4px}
.ep .pd-journal:focus-visible{outline:2px solid var(--ice)}
.ep .ep-level{display:block;height:5px;background:#071520}
.ep .ep-level i{display:block;height:100%;background:var(--warm)}
@media(max-width:780px){.ep .pd-grid{grid-template-columns:minmax(0,1fr)}}
</style>`;

// North-up surface coordinates fitted to the chart. The orbit inset depicts
// the fixed West/East chord separately, never a shortcut between regions.
function map(region,selected,owned){
  const surface=region.ports,orbit=[region.id+'West',region.id+'East'];
  const bounds=axis=>{
    const coords=surface.map(id=>PORTS[id].pos[axis]);
    return [Math.min(...coords),Math.max(...coords)];
  };
  const [west,east]=bounds(0),[north,south]=bounds(2);
  const scale=Math.min(200/(east-west),142/(south-north));
  function point(id,x,y,n){
    const color=id===selected?'#ff9955':owned.some(f=>f.station===id)?'#78efef':'#678ca1';
    return `<g transform="translate(${x} ${y})">
      <circle r="9" fill="#0d2531" stroke="${color}" stroke-width="2"/>
      <text y="4" text-anchor="middle">${n}</text></g>`;
  }
  return `<svg class="ep-map" role="img" aria-label="${region.name} surface ports and orbital lane. Numbers match the station selector." viewBox="0 0 390 184">
    <defs><pattern id="ep-grid" width="26" height="26" patternUnits="userSpaceOnUse">
      <path d="M0 26V0H26" fill="none" stroke="#8cceff24"/></pattern></defs>
    <rect width="390" height="184" fill="url(#ep-grid)"/>
    <path d="M236 0V184M268 98H358" stroke="#97bcce" stroke-dasharray="4 4"/>
    <text x="12" y="18">↑ N   SURFACE</text><text x="248" y="18">ORBIT</text>
    <text x="250" y="131">WEST</text><text x="340" y="131">EAST</text>
    ${surface.map((id,n)=>{
      const [x,,z]=PORTS[id].pos;
      return point(id,118+(x-(west+east)/2)*scale,100+(z-(north+south)/2)*scale,n+1);
    }).join('')}
    ${orbit.map((id,n)=>point(id,268+n*90,98,surface.length+n+1)).join('')}
  </svg>`;
}

export function bindEnterprise(root,prefs,redraw){
  for(const field of root.querySelectorAll('.ep select'))field.onchange=()=>{
    const key=field.id.slice('port-'.length);
    prefs[key]=field.value;
    redraw();
  };
}

export function enterprisePanel({p,prefs,root,to,button,select,selectTab,perform,text,metric,tabs,receipts=[],surfaceOnly}){
  const e=p.enterprise;
  const btn=(id,...args)=>button('ep-'+id,...args);
  const why=reason=>reason?`<p class="pd-sun">${text(reason)}</p>`:'';
  const link=(id,name,target,dest=to)=>btn(id,name,()=>selectTab(target,dest));
  function order(id,name,action,detail,primary=false){
    const trial=transact(p,action);
    const block=trial.ok?'':trial.text;
    return btn(id,name,()=>confirmOrder(root,name+'?',detail,'Confirm',()=>{
      if(action.type==='acquireWorks')prefs.epFacility=action.id;
      prefs.pendingFocus='port-ep-'+id;
      perform(action,'enterprise',to);
    }),block,primary?'primary':'')+why(block);
  }
  if(!e)return `${style}<section class="ep pd-grid" aria-label="Enterprise charter">
    <div class="pd-card ep-live">
      <b class="pd-label">Optional charter · Independent Pilot</b>
      <strong>The Industrial Empire</strong>
      <p>Turn four iron lots into two steel and a dock truss. Store the cargo, pay a works crew and ship the finished component to a funded buyer.</p>
      <p>Start small with a lease. Owning a facility pays nothing on its own. Fleet Command, Development and Regions are optional. Start with Flight plan after registering.</p>
    </div><div class="pd-card">
      <b class="pd-label">Enterprise register · Free</b>
      ${!p.industry?(tabs.industry?link('industry','Sign the Industry charter →','industry'):'<p>Sign the Industry charter at a surface market or orbital trading port in a regular ship.</p>'):'<p>✓ Industrial charter</p>'}
      ${!p.merchant?link('traders','Join the Merchant Network →','merchant'):'<p>✓ Merchant Network</p>'}
      <p>Logbook can export your exact pre-enterprise pilot for v1.1.0. Keep a full save for newer charters.</p>
      ${order('join','Open enterprise',{type:'enterpriseCharter'},'Add a permanent operating account to this pilot for free. You choose whether to buy property or start production.',true)}
    </div></section>`;

  const all=Object.values(e.facilities);
  const here=!p.jump?.deployment&&(!p.berth||p.berth.id===p.station)?p.station:null;
  if(prefs.epHere!==here||prefs.epOwner!==e.owner){
    prefs.epHere=here;
    prefs.epOwner=e.owner;
    prefs.epFacility=all.find(f=>f.station===here)?.id;
    prefs.epRegion=p.world;
    prefs.epStation=here;
  }
  const f=e.facilities[prefs.epFacility]??all.find(row=>row.station===here)??all[0];
  const account=statement(p);
  const pages={grand:['Flight plan',()=>itinerary({p,all,place,pageButton,order,link,tabs})],
    overview:['Overview',overview],dealer:['Properties',dealer],stock:['Warehouse',stock],
    work:['Production',work],shipping:['Freight',shipping],accounts:['Accounts',accounts],
    region:['Regions',()=>regionDesk({p,order})],
    development:['Development',()=>developmentDesk({p,f,all,route,field,choose,order,place,lots})],
    command:['Fleet Command',()=>commandDesk({p,field,choose,order,metric,all,lot,place})]};
  const page=Object.hasOwn(pages,prefs.epPage)?prefs.epPage:all.length?'overview':'dealer';
  const pageButton=(id,name,target,current)=>btn(id,name,()=>{prefs.epPage=target;selectTab('enterprise',to);},'','',current);
  const choose=(key,ids,fallback=ids[0])=>ids.includes(prefs[key])?prefs[key]:fallback;
  const field=(key,name,list,value,display=String)=>select(key,name,list.map(id=>[String(id),display(id)]),String(value));
  const number=(key,list,defaultValue)=>list.includes(Number(prefs[key]))?Number(prefs[key]):defaultValue;
  const local=f&&f.station===here;
  const usage=site=>occupied(site)+' / '+site.storage;
  const standBy=()=>`<div class="pd-call"><strong>No active property</strong><p>Inspect local terms first. Leases cost less up front and provide half the shelves, rounded up.</p>
    ${pageButton('inspect','Inspect properties →','dealer')}</div>`;
  return `${style}<section class="ep" aria-label="Enterprise">
    <div class="ep-nav" role="group" aria-label="Enterprise services">${Object.entries(pages).map(([id,[name]])=>pageButton(id,name,id,page===id)).join('')}</div>
    <div class="ep-bar">
      ${f?field('epFacility','Active property',all.map(row=>row.id),f.id,id=>label(e.facilities[id])):metric('Properties','0')}
      ${metric('Operating funds',money(e.funds))}${metric('Revenue',money(account.revenue))}${metric('Industrial shift',p.industry.day)}
    </div>
    ${pages[page][1]()}
  </section>`;

  function status(){
    return `<div class="pd-row"><strong>${label(f)}</strong><b class="pd-label">${title(f.status)}</b></div>
      <span class="ep-ref">${text(f.serial)} · ${local?'Docked here':WORLDS[PORTS[f.station].world].name}</span>
      <div class="pd-row">${metric('Condition',f.condition+'%')}${metric('Space claimed',usage(f))}${metric('Running',f.work.length+' / '+f.capacity)}</div>
      <span class="ep-level" aria-hidden="true"><i style="width:${100*occupied(f)/f.storage}%"></i></span>`;
  }
  function route(id,station){
    if(station===here)return '<p class="pd-ice">At this service gate</p>';
    if(p.merchant.job||p.mission||!tabs.overview)return '<p>Use a regular ship with a free bearing to visit this gate.</p>';
    if(PORTS[station].world!==p.world){
      if(p.berth||!tabs.system)return '<p>Descend to a surface port to book a carrier.</p>';
      return btn(id,'Plan carrier passage →',()=>{prefs.world=PORTS[station].world;selectTab('system',to);});
    }
    if(surfaceOnly&&NETWORK_PORTS[station])return '<p>Logbook near capacity. Surface routes only.</p>';
    return link(id,'Plot '+place(station)+' →','overview',station);
  }

  function overview(){
    if(!f)return standBy();
    return `<div class="pd-grid"><div class="pd-card ep-live">
      ${status()}
      <p>${f.tenure==='lease'?'Leased':'Owned'} · ${text(f.receipt)}</p>
      <p>In store · ${lots(f.stock)}</p>
      <p>Modules · ${f.modules.map(id=>MODULES[id].name).join(' · ')||'Standard fit'}</p>
      ${route('visit',f.station)}
      <div class="pd-row">${pageButton('stock-view','Move lots →','stock')}${pageButton('queue-view','Run production →','work')}</div>
    </div><div class="pd-card">
      <b class="pd-label">Your industrial network · ${all.length} properties</b>
      <div class="pd-journal ep-list" tabindex="0" aria-label="Facility conditions">
        ${all.map(site=>`<div><div class="pd-row"><strong>${label(site)}</strong><span class="pd-sun">${title(site.status)}</span></div>
          <p>${WORLDS[PORTS[site.station].world].name} · ${site.condition}% · ${usage(site)} shelves · ${site.queue.length} queued orders</p></div>`).join('')}
      </div>
      <p>Select a property above to manage it. See Properties for regional maps and the local dealer.</p>
      ${pageButton('map','Regional map →','dealer')}
    </div></div>
    <div class="pd-grid"><div class="pd-card">
      <b class="pd-label">Upgrades · Paid from operating funds</b>
      ${Object.entries(MODULES).filter(([id])=>id==='storage'||f.capacity).map(([id,m])=>f.modules.includes(id)?
        `<p>✓ ${m.name} installed</p>`:
        order('upgrade-'+id,m.name+' · '+money(m.price),{type:'upgradeWorks',module:id,id:f.id},
          'Fit '+m.name+' at '+place(f.station)+' for '+money(m.price)+' from operating funds.')).join('')}
    </div><div class="pd-card">
      <b class="pd-label">Maintenance and ownership</b>
      ${order('suspend',f.suspended?'Resume operations':'Suspend operations',{type:'suspendWorks',id:f.id,suspended:!f.suspended},
        f.suspended?'Resume eligible orders with the same reserved inputs.':'Freeze work in progress. Keep all stock and reservations.')}
      ${order('service','Service · '+money(serviceCost(f)),{type:'serviceWorks',id:f.id},'Restore condition at '+place(f.station)+' for '+money(serviceCost(f))+' from operating funds.')}
      ${order('dispose',f.tenure==='lease'?'End lease':'Sell for '+money(resale(f)),{type:'disposeWorks',id:f.id},
        'Relinquish '+label(f)+' and its modules. '+(f.tenure==='lease'?'Prepaid rent is not refundable.':'Resale value is '+money(resale(f))+'.'))}
    </div></div>`;
  }

  function dealer(){
    const region=WORLDS[choose('epRegion',Object.keys(WORLDS),p.world)];
    const sites=[...region.ports,region.id+'West',region.id+'East'];
    const site=choose('epStation',sites,sites.includes(here)?here:sites[0]);
    const offers=catalogue(site);
    const spec=offers.find(row=>row.id===prefs.epOffer)??offers[0];
    function purchase(tenure){
      const buy=tenure==='buy',cost=buy?spec.price:spec.lease;
      const verb=buy?'Buy':'Lease';
      return order(tenure,verb+' · '+money(cost),{type:'acquireWorks',id:spec.id,tenure},
        verb+' '+spec.name+' at '+place(site)+' for '+money(cost)+' from personal credits. '+
        (buy?'Empty the facility before resale.':'Prepaid, non-refundable. '+Math.ceil(spec.storage/2)+' shelves. No resale.'));
    }
    const options=spec?`${field('epOffer','Inspect local facility',offers.map(row=>row.id),spec.id,id=>offers.find(row=>row.id===id).name)}
      <p>${text(spec.description)}</p>
      <div class="pd-row">${metric('Parallel jobs',spec.capacity)}${metric('Buy · shelves',spec.storage)}${metric('Lease · shelves',Math.ceil(spec.storage/2))}</div>
      <p>${spec.capacity?'Processing costs depend on the recipe. An extra shift costs '+money(SHIFT_FEE)+'.':'Freight charges apply to each booked load.'} Idle facilities earn nothing.</p>
      ${e.facilities[spec.id]?`<p class="pd-ice">Registered · ${text(e.facilities[spec.id].serial)}</p>
        ${btn('manage','Manage property →',()=>{prefs.epFacility=spec.id;prefs.epPage='overview';selectTab('enterprise',to);})}`:
        `<p>Buy with personal credits or lease with a single non-refundable payment. Fund operations separately in Accounts.</p>
        ${purchase('buy')}${purchase('lease')}`}`:'<p>No industrial properties here.</p>';
    return `<div class="pd-grid"><div class="pd-card">
      ${field('epRegion','Regional map',Object.keys(WORLDS),region.id,id=>WORLDS[id].name)}
      ${map(region,site,all)}
      ${field('epStation','Service gate · Amber selected · Cyan registered',sites,site,
        id=>(sites.indexOf(id)+1)+' · '+place(id)+(all.some(site=>site.station===id)?' · Registered':''))}
      ${route('plot',site)}
    </div><div class="pd-card ep-live">
      <b class="pd-label">Dealer · ${place(site)}</b>${options}
    </div></div>
    <div class="pd-card">
      <b class="pd-label">Property comparison · ${place(site)}</b>
      <div class="ep-list">${offers.map(row=>`<div class="pd-row"><strong>${row.name}</strong>
        <span>${row.capacity} jobs · ${row.storage} shelves</span>
        <span>Buy ${money(row.price)} · Lease ${money(row.lease)}</span></div>`).join('')}</div>
    </div>`;
  }
  function stock(){
    if(!f)return standBy();
    const other=all.filter(site=>site.station===f.station&&site!==f);
    const stockAt=[...Object.keys(p.industry.hold),...Object.keys(f.stock)];
    const good=choose('epGood',goods,stockAt[0]??goods[0]);
    const peers=['hold',...other.map(site=>site.id)];
    const peer=choose('epPeer',peers);
    const name=id=>id==='hold'?'Ship hold':label(e.facilities[id]);
    const amounts=quantity(1,Math.max(1,f.storage));
    const qty=number('epQty',amounts,1);
    const desk=industryDesk(p,f.station);
    const price=desk.prices[good]*qty;
    const transfer=(id,from,dest,verb)=>order(id,verb,{type:'storeLots',from,to:dest,good,qty},
      lot(good,qty)+' · '+name(from)+' → '+name(dest)+'.');
    return `<div class="pd-grid"><div class="pd-card ep-live">
      ${status()}
      <b class="pd-label">Warehouse stock</b>
      <p>${lots(f.stock)}</p>
      <p>Reserved inputs · ${f.work.map(w=>lots(w.input)).join(' · ')||'None'}</p>
      <p>Output space · ${f.work.length} reserved</p>
      <p>Freight space · ${lots(f.inbound)}</p>
      <b class="pd-label">Industrial hold · ${cargoFree(p)} free</b>
      <p>${lots(p.industry.hold)}</p>
      <p>Sealed cargo and commercial loads remain in separate custody.</p>
    </div><div class="pd-card">
      ${field('epPeer','Transfer partner',peers,peer,name)}
      ${field('epGood','Material · Partner / warehouse',goods,good,id=>material(id)+' · '+((peer==='hold'?p.industry.hold:e.facilities[peer].stock)[id]??0)+' / '+(f.stock[id]??0))}
      ${field('epQty','Whole lots',amounts,qty)}
      ${transfer('in',peer,f.id,'Deposit '+qty+' → '+type(f).name)}
      ${transfer('out',f.id,peer,'Withdraw '+qty+' → '+name(peer))}
      <p>${place(f.station)} works bid · ${money(desk.prices[good])} per lot · ${desk.demand[good]} wanted</p>
      ${order('sell','Sell '+qty+' from store · '+money(price),{type:'enterpriseSale',id:f.id,good,qty},
        lot(good,qty)+' to '+place(f.station)+' for '+money(price)+' paid to the operating account.')}
    </div></div>`;
  }

  function work(){
    if(!f)return standBy();
    const recipes=Object.keys(RECIPES).filter(good=>supports(f,good));
    if(!recipes.length)return `<div class="pd-card">${status()}<p>This facility handles storage and distribution. Select a works, refinery, workshop or integrated complex for production.</p>
      ${pageButton('add-line','Compare properties →','dealer')}</div>`;
    const good=choose('epProduct',recipes);
    const units=quantity(1,32),range=quantity(1,f.storage),priorities=quantity(0,9);
    const qty=number('epGoal',units,1),priority=number('epPriority',priorities,1);
    const reserve=number('epFloor',[0,...range],0),limit=number('epLimit',range,f.storage);
    const action={type:'schedule',id:f.id,good,qty,priority,reserve,limit};
    const cost=batchCost(f,good);
    function needs(good,floor){
      return Object.entries(RECIPES[good].input).map(([key,n])=>{
        const held=f.stock[key]??0;
        return material(key)+' · '+held+' stored'+(held<n+floor?' · '+(n+floor-held)+' short':'');
      }).join(' / ');
    }
    function pending(j,n){
      const running=f.work.filter(w=>w.order===j.id);
      return `<div><div class="pd-row"><strong>${material(j.good)} · ${j.done}/${j.qty} complete</strong>
          <span>Priority ${j.priority}</span></div>
        <p>Keep ${j.reserve} of each input · Output limit ${j.limit}</p>
        ${j.done+running.length<j.qty?`<p>${needs(j.good,j.reserve)}</p>`:''}
        ${running.map(w=>`<p class="pd-ice">${lots(w.input)} reserved · ${shifts(w.left)} left · ${money(w.fee)} paid</p>`).join('')}
        <p class="ep-ref">${text(j.id)}</p>
        ${order('stop-'+n,'Stop '+material(j.good),{type:'stopOrder',id:f.id,order:j.id},
          'Return the unfinished inputs to storage. Processing fees already paid stay with the port.')}</div>`;
    }
    return `<div class="pd-grid"><div class="pd-card ep-live">
      ${status()}
      ${field('epProduct','Select recipe',recipes,good,material)}
      <strong>${recipe(good)}</strong>
      <p>Next batch · ${needs(good,reserve)}</p>
      <p>${money(cost)} · ${shifts(RECIPES[good].days)} per batch · ${f.storage-occupied(f)} free output shelves</p>
      <div class="pd-grid">${field('epGoal','Desired output',units,qty)}
        ${field('epPriority','Priority · 9 first',priorities,priority)}
        ${field('epFloor','Keep per ingredient',[0,...range],reserve)}
        ${field('epLimit','Max stored output',range,limit)}</div>
      ${order('schedule','Schedule '+lot(good,qty),action,
        'Start as soon as stock, space and funds allow. Each batch costs '+money(cost)+' at current rates. Stop at '+qty+' completed or cancel the order. Extra shifts cost more.',true)}
    </div><div class="pd-card">
      <div class="pd-row"><b class="pd-label">Production queue · ${f.queue.length} / 4</b>
        ${metric('New order estimate',money(cost*qty))}</div>
      <p>Every successful flight advances one shift. Pay for an extra industrial shift here to advance all running works without moving the market day.</p>
      ${order('shift','Advance shift · '+money(SHIFT_FEE),{type:'worksShift',id:f.id},
        'Charge '+money(SHIFT_FEE)+' to operating funds. All active works, public work orders and industrial deadlines advance one shift.')}
      <div class="ep-list">${f.queue.map(pending).join('')||'<p>Queue empty. A new batch needs an extra shelf for its output.</p>'}</div>
      ${pageButton('supply','Manage input stock →','stock')}
    </div></div>
    ${f.recent?.length?`<div class="pd-card"><b class="pd-label">Recent batches · Latest eight</b>
      <div class="pd-journal ep-list" tabindex="0" aria-label="Production history">
        ${f.recent.map(w=>`<div><strong>${title(w.result)} · ${recipe(w.good)}</strong>
          <p>${money(w.fee)} · Revisions ${w.start}–${w.end}</p>
          <span class="ep-ref">${text(w.id)}</span></div>`).join('')}
      </div></div>`:''}`;
  }

  function shipping(){
    const partner=NETWORK_PORTS[f?.station]?.partner;
    const active=e.agreement??p.merchant.transit.find(s=>s.industrial);
    const lane=s=>place(s.from)+' → '+place(s.to);
    const kinds={sale:'Sell to partner works',buy:'Buy from partner works',move:'Move between properties'};
    const stranded=p.merchant.salvage.filter(s=>s.industrial);
    const closed=p.merchant.recent.filter(s=>['sale','move','buy','recall','reclaim'].includes(s.kind));
    function offer(){
      if(!f)return standBy();
      if(!partner)return `<div class="pd-card"><strong>Orbital dispatch only</strong>
        <p>Load cargo aboard a regular ship and fly it to an orbital property. Each commercial station has a paired carrier route.</p>
        ${pageButton('orbital','Compare orbital properties →','dealer')}</div>`;
      const kind=choose('epKind',Object.keys(kinds));
      const buy=kind==='buy',move=kind==='move';
      const targets=all.filter(site=>site.station===partner).map(site=>site.id);
      const target=move?choose('epTarget',targets,''):'';
      const source=buy?p.industry.stock[partner]??{}:f.stock;
      const good=choose('epCargo',goods,Object.keys(source)[0]??goods[0]);
      const qty=number('epLoad',[1,2],1);
      const quote=transportQuote(p,f.id,kind,good,qty,target);
      const action={type:'enterpriseSupply',id:f.id,kind,good,qty,target,offer:quote.offer};
      return `<div class="pd-card ep-live">
        <b class="pd-label">Carrier booking · ${place(buy?partner:f.station)} → ${place(buy?f.station:partner)}</b>
        ${field('epKind','Agreement',Object.keys(kinds),kind,key=>kinds[key])}
        ${move&&targets.length?field('epTarget','Destination property',targets,target,id=>label(e.facilities[id])):''}
        ${field('epCargo','Material · Available at source',goods,good,key=>material(key)+' · '+(source[key]??0))}
        ${field('epLoad','Packet capacity · Two lots',[1,2],qty)}
        ${quote.ok?`<div class="pd-row">${metric('Freight',money(quote.fee))}${metric(buy?'Purchase cost':'Sale proceeds',money(quote.value))}${metric('Delivery day',quote.due)}</div>
          <p>${quote.threat?'At risk · Check Traders for an escort after departure.':'Scheduled passage · No incident forecast.'}</p>
          ${order('book','Reserve shipment',action,lot(good,qty)+' · '+lane(quote)+'. Reserve '+money(quote.fee+(buy?quote.value:0))+' from operating funds. The carrier keeps its fee once loaded.',true)}`:
          why(quote.reason)}
      </div>`;
    }
    const booked=!!e.agreement;
    return `<div class="pd-grid">
      ${active?`<div class="pd-card ep-live">
        <b class="pd-label">${booked?'Reserved · Loading on day '+active.load:'In merchant custody · Due day '+active.due}</b>
        <strong>${lane(active)}</strong><p>${kinds[active.kind]} · ${lot(active.good,active.qty)}</p>
        <p>Freight ${money(active.fee)} · Buyer escrow ${money(active.value)}</p>
        <span class="ep-ref">${text(active.id)}</span>
        ${booked?order('cancel','Cancel agreement',{type:'enterpriseCancel',id:active.id},'Return the reserved lots and release deposits before loading.'):
          `<span class="ep-ref">${text(active.carrier)}</span><p>${active.threat?'At risk · Check Traders for an escort.':'In transit'}</p>`}
      </div>`:offer()}
      <div class="pd-card"><b class="pd-label">Merchant Network · Day ${p.day}</b>
        <p>Reserve one load at a time. The next commercial day loads the packet. The following day settles it. Industrial shifts leave transport unchanged.</p>
        <p>Loss returns buyer funds. Any surviving private lot can be claimed at the origin with room aboard a regular ship.</p>
        ${btn('manifest','Traders · Convoys →',()=>{prefs.merchantPage='convoys';selectTab('merchant',to);})}
        ${btn('escort','Traders · Assignments →',()=>{prefs.merchantPage='board';selectTab('merchant',to);})}
        ${stranded.map((s,n)=>`<span class="ep-ref">${text(s.id)}</span>${order('recover-'+n,'Recover '+lot(s.good,s.qty)+' at '+place(s.from),
          {type:'enterpriseRecover',id:s.id},'Transfer the surviving lot from salvage to the ship’s industrial hold.') }`).join('')}
      </div>
    </div>
    <div class="pd-card"><b class="pd-label">Recent industrial deliveries</b>
      <div class="ep-list">${closed.map(s=>`<div><strong>${lane(s)} · ${lot(s.good,s.qty)}</strong>
        <p>Day ${s.day} · ${s.delivered} delivered · ${s.lost} lost · ${s.salvage} salvage · ${s.returned} returned</p>
        <p>${money(s.paid)} paid · ${money(s.refund)} refunded</p><span class="ep-ref">${text(s.id)} · ${text(s.parent)}</span></div>`).join('')||'<p>No recent deliveries.</p>'}</div>
    </div>`;
  }

  function accounts(){
    const amounts=[...new Set([1,10,50,100,250,500,1000,2500,5000,10000,e.funds,p.credits].filter(n=>n>0))].sort((a,b)=>a-b);
    const amount=number('epAmount',amounts,500);
    const entries=receipts.slice(e.through).reverse();
    const pageSize=10;
    const offset=Math.min(prefs.epOffset??0,Math.floor(Math.max(0,entries.length-1)/pageSize)*pageSize);
    const turn=(id,name,step,reason)=>btn(id,name,()=>{prefs.epOffset=offset+step;selectTab('enterprise',to);},reason);
    function entry(row){
      const {postings,change,batches,shipments}=row.enterprise;
      return `<div><span class="ep-ref">${text(row.id)}</span><p>${text(row.text)}</p>
        ${change?`<p class="ep-ref">${text(change.serial)} · ${text(change.from)} → ${text(change.to)}</p>`:''}
        ${postings.map(x=>`<p>${title(x.category)} · ${money(x.delta)} ${x.station?place(x.station):''}</p><span class="ep-ref">${text(x.ref)}</span>`).join('')}
        ${(shipments??[]).map(s=>`<p>${lot(s.good,s.qty)} · ${place(s.from)} → ${place(s.to)} · ${s.delivered} delivered · ${s.lost} lost · ${s.salvage} salvage · ${s.returned} returned</p>
          <p>${money(s.paid)} paid · ${money(s.refund)} refunded</p>
          <span class="ep-ref">${text(s.id)} · ${text(s.parent)}</span>`).join('')}
        ${(batches??[]).map(w=>`<p>${title(w.result)} · ${recipe(w.good)}</p><span class="ep-ref">${text(w.id)}</span>`).join('')}
      </div>`;
    }
    return `<div class="pd-grid"><div class="pd-card ep-live">
      <div class="pd-row">${metric('Operating balance',money(account.funds))}${metric('In escrow',money(account.escrow))}</div>
      <div class="pd-row">${metric('Running costs',money(account.expenses))}${metric('Operating result',money(account.operatingResult))}</div>
      <div class="pd-row">${metric('All costs',money(account.costs))}${metric('Net after asset trades',money(account.profit))}</div>
      <p>Warehouse estimate · ${money(account.inventory)} at catalogue prices. Revenue includes settled deliveries, regional premiums and sales.</p>
      ${field('epAmount','Transfer credits',amounts,amount,money)}
      ${order('fund','Deposit '+money(amount),{type:'fundEnterprise',amount},'Transfer personal credits to operations. Waiting jobs may start immediately.')}
      ${order('draw','Withdraw '+money(amount),{type:'drawEnterprise',amount},'Transfer unreserved funds back to the pilot. Pending work may wait for funds.')}
    </div><div class="pd-card">
      <b class="pd-label">Cumulative cash movements</b>
      <p>Property costs and resale use personal credits. Recruitment and vessel deposits also use personal credits. Wages come from vessel accounts.</p>
      <div class="ep-list">${Object.entries(e.accounts).filter(([,value])=>value).map(([key,value])=>`<div class="pd-row">
        <span>${title(key)}</span><strong class="${value<0?'pd-sun':'pd-ice'}">${money(value)}</strong></div>`).join('')||'<p>No cash movements yet.</p>'}</div>
    </div></div>
    <div class="pd-card"><div class="pd-row"><b class="pd-label">Journal since activation · ${entries.length} receipts</b>
      <div class="pd-row">${turn('newer','Newer',-pageSize,offset?'':'Latest receipts')}
      ${turn('older','Older',pageSize,offset+pageSize<entries.length?'':'First receipts')}</div></div>
      <div class="pd-journal ep-list" tabindex="0" aria-label="Enterprise journal">
        ${entries.slice(offset,offset+pageSize).map(entry).join('')}
      </div></div>
    <div class="pd-card">
      <b class="pd-label">Logbook recovery</b>
      <p>Release all jobs, cargo and tender deposits in one receipt. Crew stand down and return spare cash. Unfinished construction returns its reserved part. Cancel merchant assignments first. Unfinished public orders placed since activation return inputs to their original bins. Paid processing and departed freight fees stay paid.</p>
      ${order('release',p.command?'Recall fleet and close schedules':'Close all schedules and recall freight',{type:'releaseEnterprise'},
        'Close private orders and unfinished new public batches. Reclaim public inputs at their original works. Return private inputs and reserved cargo to their sources. Stand down crews, cancel construction and return tender deposits. Paid fees remain spent.')}
    </div>`;
  }
}
