// SPDX-License-Identifier: Apache-2.0
// The atlas only quotes and previews. A route can name several gates, but
// the launch control authorises one physical departure from the saved berth.
import {regionalAtlas} from './region-desk.js';
import {SYSTEMS,planRoute} from './stellar.js';
import {jumpDesk} from './jump-ledger.js';
import {activeCapital} from './capital-ledger.js';
import {transact} from './career.js';
import {COMMODITIES} from './network.js';
import {WORLDS} from './worlds.js';
import {PLANETS} from './planets.js';
import {confirmOrder} from './confirm.js';

const systems=Object.values(SYSTEMS);
const money=n=>n.toLocaleString('en-AU')+' cr';
const km=n=>(n/1000).toFixed(1)+' km';
const pathName=(start,legs)=>[start,...legs.map(g=>g.to)].map(id=>SYSTEMS[id].name).join(' → ');
const known=(p,id)=>!!p.jump?.discoveries.includes(id);
const label=(s,p)=>s.name+(known(p,s.id)?' · logged':' · up to '+money(s.reward));
const points={reach:[99,149],lyra:[278,70],veil:[455,158]};

const style=`<style>
#port .jg {display:grid;gap:12px;min-width:0}
.jg .pd-plot,.jg .pd-courseplan{min-width:0;align-self:start}
.jg .pd-plot{width:100%}
.jg .pd-courseplan{gap:11px}
.jg-rail{display:flex;gap:1px;background:#03141d}
#port .jg-rail button{flex:1;min-height:38px;padding:4px 6px;color:#a5c6d6;letter-spacing:.09em;border:none;border-bottom:2px solid transparent}
#port .jg-rail button[aria-pressed=true]{background:#16333d;color:var(--ice);border-color:var(--ice)}
#port .jg-tools button[aria-pressed=true]{background:#462c29;color:#ffb192;border-color:var(--hot)}
.jg .pd-chart{background:radial-gradient(ellipse at 68% 84%,#23315399,transparent 52%),linear-gradient(135deg,#0d2432,#040c19 72%)}
.jg .pd-chart text{font:700 14px Arial,sans-serif;stroke-width:3px;letter-spacing:.015em}
.jg .pd-chart .jg-unit{font:700 11px monospace;letter-spacing:.07em}
.jg .pd-chart .jg-large{font-size:17px}
.jg-star[data-jump-star]{cursor:pointer}
.jg-star[data-jump-star]:hover{color:#ffb192}
.jg-star[data-jump-star]:hover .jg-hover{stroke:#fff}
.jg-info{padding:12px 14px;display:grid;gap:5px;border-top:1px solid var(--line)}
.jg-info .pd-row,.jg .pd-call .pd-row{gap:6px}
.jg .pd-call{gap:5px;padding:10px 14px}
.jg .pd-inline{grid-template-columns:repeat(2,minmax(0,1fr))}
.jg label,.jg select{min-width:0}
#port .jg select{letter-spacing:.01em}
#port .jg strong{font-size:1.12em}
#port .jg p.pd-sun{color:#ffb192}
.jg .pd-rates{font-size:.95em;gap:8px}
#port .jg td button{min-width:86px;width:100%;padding:3px 6px}
#port .jg .pd-table :is(td,th){padding:3px 8px}
.jg .pd-table{font-variant-numeric:tabular-nums}
.jg-sales{min-width:0}
.jg-sales caption{text-align:left;font-weight:bold;padding:10px 0;color:#c9e6ed}
#port .jg td button[id^=port-jump-buy-]{color:var(--ice);background:#093542}
#port .jg td button:disabled{opacity:.67;border-style:dashed}
.jg-action{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}
.jg-notes{display:grid;gap:6px}
@media(max-width:1100px){
 #port .jg .pd-table :is(td,th){padding-inline:3px}
 #port .jg td button{min-width:62px;padding-inline:2px}
 #port .jg td:first-child{white-space:normal}
}
@media(min-width:761px){
 .jg-sales{grid-column:1;grid-row:1}
}
@media(max-height:740px){
 .pd-deck:has(.jg) .pd-stats{gap:15px}
 .pd-deck:has(.jg) .pd-body{gap:8px;padding-block:10px}
 .pd-deck:has(.jg) #port-message{padding-block:7px}
 .jg .pd-courseplan{gap:7px}
 .jg-info{padding-block:8px}
}
@media(max-width:760px){
 .jg .pd-plot{max-width:none}
 #port .jg-rail button{letter-spacing:.025em}
}
</style>`;

// A fixed schematic backdrop. Sky samples never consume the simulation RNG.
const stars=Array.from({length:44},(_,i)=>
  `<circle cx="${i*79%157}" cy="${(i*i*3+47*i+13)%137}" r="${i%7===0?1:.55}" fill="#cde7ff" opacity="${.16+(i%9)*.06}"/>`).join('');
function chart(title,drawing){
  return `<svg class="pd-chart" role="img" aria-label="${title}" viewBox="0 0 556 264">
    <defs>
      <pattern id="jg-stars" width="157" height="137" patternUnits="userSpaceOnUse">${stars}</pattern>
      <pattern id="jg-lines" width="46" height="46" patternUnits="userSpaceOnUse" x="2" y="17">
        <path d="M46 0H0V46" fill="none" stroke="#6aa3c4" opacity=".13"/>
      </pattern>
      ${systems.map(s=>`<radialGradient id="jg-${s.id}">
        <stop stop-color="#fff"/><stop offset=".18" stop-color="${s.color}"/>
        <stop offset=".45" stop-color="${s.color}" stop-opacity=".33"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/>
      </radialGradient>`).join('')}
    </defs>
    <rect width="556" height="264" fill="url(#jg-stars)"/><rect width="556" height="264" fill="url(#jg-lines)"/>
    <path d="M15 29V15h14 M527 15h14v14 M15 235v14h14 M527 249h14v-14" fill="none" stroke="#82bfd5" opacity=".55"/>
    ${drawing}
  </svg>`;
}
function star(s,r){
  return `<circle r="${r*5}" fill="url(#jg-${s.id})"/>
    <circle r="${r}" fill="${s.color}"/><circle r="${r*.62}" fill="#fff"/>
    <path stroke="#fff" opacity=".68" d="M${-r*2.4} 0h${r*4.8} M0 ${-r*2.4}v${r*4.8}"/>`;
}
function galactic(from,target,route,locked){
  const traces=systems.flatMap(s=>s.gates.filter(g=>g.from<g.to).map(g=>{
    const leg=route.gates.find(l=>l.from===g.from&&l.to===g.to||l.to===g.from&&l.from===g.to);
    const [x,y]=points[leg?.from??g.from],[u,v]=points[leg?.to??g.to];
    const angle=Math.atan2(v-y,u-x)*180/Math.PI;
    const colour=leg?'#ffa176':'#7795b8';
    return `<g stroke="${colour}" fill="none">
      <path d="M${x} ${y}L${u} ${v}" opacity=".16" stroke-width="8"/>
      <path d="M${x} ${y}L${u} ${v}" stroke-width="2" stroke-dasharray="${g.heavy?'none':'6 6'}"/>
      ${leg?`<path transform="translate(${(x+u)/2} ${(y+v)/2}) rotate(${angle})" d="M-7 -6 0 0-7 6M0-6 7 0 0 6" stroke-width="2.5"/>`:''}
    </g>`;
  })).join('');
  const nodes=systems.map(s=>{
    const [x,y]=points[s.id],here=s.id===from,selected=s.id===target;
    return `<g class="jg-star" transform="translate(${x} ${y})" ${locked?'':`data-jump-star="${s.id}"`} text-anchor="middle">
      <circle r="72" fill="url(#jg-${s.id})" opacity=".6"/>
      <ellipse rx="54" ry="18" transform="rotate(-17)" fill="none" stroke="${s.color}" stroke-opacity=".47"/>
      ${star(s,11)}
      <circle class="jg-hover" r="31" stroke="${here?'#87eeed':selected?'#ffa176':'#8ca8bb'}" stroke-width="${here||selected?2:1}"
        fill="none" stroke-dasharray="${here?'none':'36 12.7'}"/>
      <text class="jg-large" y="51">${s.name}</text>
      <text class="jg-unit" y="67" style="fill:${here?'#87eeed':selected?'#ffa176':'#98b4c5'}">${here?'HERE':selected?'DESTINATION':s.security.toUpperCase()}</text>
      <rect x="-80" y="-34" width="160" height="110" fill="transparent"/>
    </g>`;
  }).join('');
  return chart('Galactic routes',`<text x="27" y="32" class="jg-unit">JUMP NETWORK</text>
    <text x="529" y="32" text-anchor="end" class="jg-unit">SCHEMATIC</text>
    ${traces}${nodes}`);
}

// Show the legacy bodies as well as each frontier station's anchor body.
// Anchors belong to the catalogue. Positions on this layer are illustrative.
function systemView(s){
  const bodies=s.bodies.map(({id,name},i)=>{
    const n=s.bodies.length;
    const rx=n===1?288:95+i*(355/(n-1)),ry=41+i*12;
    const x=67+rx*Math.cos(.4),y=132+(i%2?1:-1)*ry*Math.sin(.4);
    const r=n===1?34:(n<=3?18:8)+i%4*2;
    const selected=name===s.body||id===s.body;
    const colour=PLANETS[WORLDS[id]?.sky]?.land??s.color;
    return `<ellipse cx="67" cy="132" rx="${rx}" ry="${ry}" fill="none" stroke="#a0cbee" opacity=".19"/>
      <g transform="translate(${x} ${y})">
        <circle r="${r}" fill="${colour}"/>
        <path d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}Q${r*.6} 0 0 ${-r}" fill="#051528" opacity=".75"/>
        ${selected?'<ellipse rx="'+(r+7)+'" ry="'+(r+5)+'" fill="none" stroke="#ffa176" stroke-width="2"/>':''}
        <text text-anchor="middle" y="${n===1?59:i%2?44:-34}">${name}</text>
      </g>`;
  }).join('');
  return chart(s.name+' system',`<text x="27" y="34" class="jg-unit">${s.name.toUpperCase()} · SYSTEM</text>
    <g transform="translate(67 132)">${star(s,21)}</g>
    ${bodies}
    <text x="27" y="233">${s.star}</text>
    <text x="529" y="233" text-anchor="end" class="jg-unit">SCHEMATIC</text>`);
}

function orbitalView(s,p,site,entry){
  const objects=[s.station,...s.gates,...s.sites,...s.rocks];
  const bounds=axis=>{
    const values=objects.map(o=>o.pos[axis]);
    const min=Math.min(...values),max=Math.max(...values);
    return [(min+max)/2,max-min];
  };
  const [cx,width]=bounds(0),[cz,height]=bounds(2);
  const scale=Math.min(382/width,175/height);
  const at=([x,,z])=>[278+(x-cx)*scale,132+(z-cz)*scale];
  const marks=s.rocks.map(r=>`<circle transform="translate(${at(r.pos)})" r="${Math.max(1,r.radius*scale)}" fill="#e29977" opacity=".7"/>`);
  const track=entry?`<path d="M${at(entry.pos)}${site?'L'+at(site.pos):''}L${at(s.station.pos)}" stroke="#ffc883" stroke-dasharray="5 4" fill="none"/>`:'';
  const gates=s.gates.map(g=>`<g transform="translate(${at(g.pos)})">
    <path d="M-6-10H6L12 0 6 10H-6L-12 0Z" stroke="${g===entry?'#ffc883':'#d2b7ff'}" stroke-width="2.5" fill="#102239"/>
    <text text-anchor="middle" y="-17">↔ ${SYSTEMS[g.to].name}</text></g>`);
  const signals=s.sites.map((o,i)=>`<g transform="translate(${at(o.pos)})">
    <path d="M0-6 6 0 0 6-6 0Z" fill="${known(p,o.id)?'#8ff0cc':'#a9bbcc'}"/>
    ${o===site?'<circle r="11" fill="none" stroke="#ffb283" stroke-width="2"/>':''}
    <text x="12" y="4" class="jg-unit">${i+1}</text></g>`);
  return chart(s.name+' approach corridor',`<text x="27" y="32" class="jg-unit">↑ N</text>
    <path d="M26 228h${1000*scale}" stroke="#bdeeff" stroke-width="2"/><text x="26" y="242" class="jg-unit">1 KM</text>
    <path d="M${at(s.convoy.from)}L${at(s.convoy.to)}" stroke="#7fdaff" stroke-width="2" stroke-dasharray="2 5"/>
    ${marks.join('')}${track}${gates.join('')}${signals.join('')}
    <g transform="translate(${at(s.station.pos)})">
      <circle r="9" fill="#102334" stroke="#87eeed" stroke-width="3"/>
      <text y="26" text-anchor="middle">${s.station.name}</text>
    </g>`);
}

const layers=[['atlas','Galactic'],['system','System'],['orbit','Local orbit']];
const modes=[['route','Route'],['market','Exchange'],['jobs','Dispatch']];
const amounts=['1','2','3','4','5','10'];
const risks=[['peaceful','Peaceful'],['frontier','Frontier']];
const pilots=[['yes','Auto'],['no','Manual']];

export function jumpPanel({root,p,prefs,to,button,select,selectTab,perform,jump,canJump,canLaunch=true,metric,text}){
  const from=p.jump?.system??'reach',origin=SYSTEMS[from],heavy=activeCapital(p);
  const chartered=!!p.jump,job=p.jump?.contract;
  // Keep a multi-hop destination after the first landing. Once there, show
  // a route back instead. Inspecting the current star is still possible.
  const choice=Object.hasOwn(SYSTEMS,prefs.jgTarget)&&(prefs.jgTarget!==from||prefs.jgVisit===(p.jump?.arrivals??0));
  const planned=choice?prefs.jgTarget:from==='reach'?'lyra':'reach';
  const target=job?.to??planned;
  const selected=SYSTEMS[target],route=planRoute(from,target,!!heavy);
  const first=route.gates[0],next=first?SYSTEMS[first.to]:selected;
  const entry=next.gates.find(g=>g.id===first?.arrivalId);
  const desk=jumpDesk(p,next.id);
  const local=p.station==='cinderEast'&&p.berth?.id==='cinderEast';
  const reserve='Journal near capacity · reserve room for a safe return. Export your save.';
  const layer=prefs.jgLayer??'atlas',mode=prefs.jgMode??'route';
  const journal=first&&!canJump(first.to,mode==='jobs'&&!job)?reserve:'';
  const blocked=route.reason||(!first?'Already here. Choose another system.':desk.blocked||journal);
  const site=prefs.jgSite==='direct'?null:next.sites.find(s=>s.id===prefs.jgSite)??next.sites[0];
  const difficulty=prefs.jgDensity==='frontier'?'frontier':'peaceful',assist=prefs.jgAssist!=='no';
  const press=(id,...args)=>button('jump-'+id,...args);
  const choose=(id,...args)=>select('jump-'+id,...args);
  function rail(items,key,active){
    return `<div class="jg-rail${key==='jgMode'?' jg-tools':''}">${items.map(([id,name])=>press(id,name,()=>{
      prefs[key]=id;
      selectTab('jump',to);
    },'','',id===active)).join('')}</div>`;
  }
  function order(id,title,action,confirmation,cls='',why=''){
    const reason=why||(!local?'Fly to Sawtooth Yards first.':'');
    const trial=reason?null:transact(p,action);
    const save=()=>{
      prefs.pendingFocus='port-jump-'+id;
      perform(action,'jump',to);
    };
    return press(id,title,confirmation?()=>confirmOrder(root,...confirmation,save):save,
      reason||(trial.ok?'':trial.text),cls);
  }
  function diagram(){
    if(layer==='orbit')return `${orbitalView(next,p,site,entry)}
      <div class="jg-info"><b class="pd-label">${next.name} · ${next.station.name} approach</b>
        <p>Hexagon · gate &nbsp; Ring · berth &nbsp; Diamond · signal &nbsp; Amber · rocks &nbsp; Blue · convoy</p>
        <p>${next.sites.map((o,i)=>(i+1)+' '+o.name+(known(p,o.id)?' ✓':'')).join(' · ')}</p>
        ${site?`<p class="pd-ice">${site.name} · ${site.kind} · ${km(site.pos[1]).replace('-','−')} relative height</p>`:''}
      </div>`;
    if(layer==='system')return `${systemView(selected)}
      <div class="jg-info"><b class="pd-label">${selected.body} · ${selected.station.name}</b>
        <p>${selected.description}</p><p class="pd-ice">${selected.resources.join(' · ')}</p>
      </div>`;
    return `${galactic(from,target,route,!!job)}${regionalAtlas(p,target)}
      <div class="jg-info">
        <div class="pd-row"><b class="pd-label">${selected.name} · ${selected.body}</b><span>${selected.security}</span></div>
        <p>${selected.description}</p><p>Solid · all hulls &nbsp; / &nbsp; Dashed · regular ships only</p>
      </div>`;
  }

  function charter(){
    if(!local){
      const home=p.world==='cinder',world=WORLDS[p.world];
      const help=heavy?'Board your regular ship in Fleet first.':p.mission?'Complete or cancel your local contract first.':
        home?!canLaunch?reserve:'Set a bearing to Sawtooth Yards and fly through its orbital ring.':
        p.berth?'Descend to book the carrier to Cinder Reach.':'Book a carrier to Cinder Reach, then fly to Sawtooth Yards.';
      return `<div class="pd-call"><b class="pd-label">Jump terminal · Cinder Reach</b>
        <strong>Travel to Sawtooth Yards</strong><p>${help}</p></div>
        ${heavy?press('board','Open Fleet',()=>selectTab('fleet',to)):
          p.mission?press('contract','View contract',()=>selectTab('contracts',to)):
          home?press('bearing','Set bearing · Sawtooth Yards',()=>selectTab('overview','cinderEast'),canLaunch?'':reserve,'primary'):
          p.berth?press('descend','Plan descent',()=>selectTab('overview',world.hub)):
          press('carrier','Review carrier',()=>{prefs.world='cinder';selectTab('system',to);})}`;
    }
    return `<div class="pd-call"><b class="pd-label">Free jump charter</b>
      <p>Open two frontier markets and accept gate contracts. Export a backup in Logbook first. Earlier builds cannot read the new receipts.</p>
      ${desk.charterBlocked?`<p class="pd-sun">${text(desk.charterBlocked)}</p>`:''}</div>
      ${order('charter','Sign jump charter',{type:'jumpCharter'},['Open the jump network?',
        'Keep your current ship, cargo and berth. This free, permanent charter adds new receipts to this pilot’s save. Export first to retain an older copy.',
        'Sign for free'],'primary')}`;
  }

  function routePanel(){
    function launch(){
      // Carry the chosen end point through an intermediate docking, including
      // an implicit homeward route or a booking for just the first leg.
      prefs.jgTarget=planned;
      prefs.jgVisit=p.jump.arrivals;
      jump({to:next.id,site:site?.id??null,difficulty,assist});
    }
    const course=first?`<div class="pd-call">
        <div class="pd-row"><b class="pd-label">${pathName(from,route.gates)}</b><b>${money(route.cost)} total</b></div>
        <strong>${next.station.name} · ${next.body}</strong>
        <p>${first.heavy?'All hulls':'Regular ships only'} · ${money(first.cost)} on docking${route.gates.length>1?' · Dock here before continuing to '+selected.name+'.':''}</p>
        ${job?`<p class="pd-ice">${job.name} · booked · +${money(job.reward)}</p>`:''}
      </div>`:'';
    if(!chartered||!local)return course+(route.reason?`<p class="pd-sun">${text(route.reason)}</p>`:'')+charter();
    const options=next.sites.map((s,i)=>[s.id,(i+1)+' · '+label(s,p)]);
    options.push(['direct','Direct to berth']);
    return course+(first?`
      ${choose('site','On arrival · '+next.name,options,site?.id??'direct')}
      <div class="pd-inline">
        ${choose('assist','Guidance',pilots,assist?'yes':'no')}
        ${choose('density','Encounters',risks,difficulty)}
      </div>
      <p>${assist?'Centre controls for guidance.':'Clear 600 m and cross at ≤350 m/s within 15°. Dock at ≤200 m/s.'} Only docking saves your trip.</p>`:'')+
      (blocked?`<p class="pd-sun" role="status">${text(blocked)}</p>`:'')+
      press('launch','Launch'+(first?' → '+next.name:''),launch,blocked,'primary');
  }

  function marketPanel(){
    const qty=Number(amounts.includes(prefs.jgQty)?prefs.jgQty:'1');
    const lots=prefs.jgStock==='industry',list=lots?desk.exports:desk.goods;
    const reason=heavy?'Personal cargo stays at Sawtooth Yards. Heavy ships can carry sealed freight.':
      !desk.canTrade?'Visit the jump terminal with a signed charter to trade.':'';
    const table=list.map(row=>{
      const {good,name,held,there}=row,offer=lots?row.bid:row.sell;
      const rate=(verb,n)=>`<span class="jg-action">${verb} ${qty} × ${name} at </span>${money(n)}`;
      const buy=lots?'':order('buy-'+good,rate('Buy',row.buy),{type:'jumpBuy',good,qty},null,'',reason);
      const sell=offer?order('sell-'+good,rate('Sell',offer),{type:lots?'jumpExport':'jumpSell',good,qty},null,'',reason):'—';
      return `<tr><td>${name}</td><td>${held}</td>
        ${lots?'':`<td>${row.stock}</td><td>${buy}</td>`}
        <td>${sell}</td>
        <td class="${!lots&&there>row.buy?'pd-ice':''}">${there?money(there):'—'}</td></tr>`;
    }).join('');
    const controls=`<div class="pd-inline">
        ${choose('stock','Manifest',[['goods','Trade goods'],['industry','Industrial lots']],lots?'industry':'goods')}
        ${choose('qty','Lots per order',amounts.map(n=>[n,n]),String(qty))}
      </div>
      <div class="pd-row pd-rates">
        ${metric('Hold free',desk.free)}${metric('Treasury',money(desk.credits))}${metric('Your funds',money(p.credits))}
      </div>
      <div class="pd-call">
        <b class="pd-label">${origin.station.name} · ${origin.name}</b>
        <p>${lots?'Sell personal industrial lots at a frontier berth.':'Choose a buy or sell price to place one order.'}
          Prices are per lot. Bids may change before arrival.</p>
        ${first?`<p>${next.name} is the next stop · ${money(first.cost)} toll.</p>`:''}
      </div>
      ${reason?`<p class="pd-sun">${reason}</p>`:''}
      ${route.reason?`<p class="pd-sun">${text(route.reason)}</p>`:''}`;
    const sales=`<div class="pd-table jg-sales"><table>
      <caption>${origin.station.name} · ${qty} ${qty===1?'lot':'lots'} per order</caption>
      <thead><tr><th>Goods</th><th>Held</th>${lots?'':'<th>Stock</th><th>Buy</th>'}
        <th>Sell</th><th>${next.name} bid</th></tr></thead><tbody>${table}</tbody></table></div>`;
    return {controls,sales};
  }

  function dispatchPanel(){
    const card=j=>`<div class="pd-call">
      <div class="pd-row"><b class="pd-label">${j.kind} · ${SYSTEMS[j.to].name}</b><b>+${money(j.reward)}</b></div>
      <strong>${j.name}${j.qty?' × '+j.qty:''}</strong>
      <p>${j.qty?j.qty+' hold spaces':'No hold space needed'} · Paid on docking at ${SYSTEMS[j.to].station.name}.</p>
      ${job?order('cancel','Cancel job',{type:'jumpCancel'},['Return this booking?',
        'Release sealed freight and return the reserved funds to the buyer. No payment is due.','Return booking']):
      order('book-'+j.kind,'Book '+j.kind,{type:'jumpBook',id:j.id},
        ['Book '+j.kind+'?',j.name+' to '+SYSTEMS[j.to].station.name+'. Payment of '+money(j.reward)+' on docking. This locks the next gate destination.','Book '+j.kind],'',journal)}
    </div>`;
    return `${job?card(job):desk.offers.length?desk.offers.map(card).join(''):
      `<p class="pd-sun">${text(blocked||'No funded jobs on this route right now.')}</p>`}
      ${!job&&journal&&desk.offers.length?`<p class="pd-sun">${journal}</p>`:''}
      <div class="jg-notes"><b class="pd-label">Funded shipments</b>
        ${desk.transit.map(t=>`<p>${SYSTEMS[t.from].name} → ${SYSTEMS[t.to].name} · ${COMMODITIES[t.good].name} × ${t.qty} · ${money(t.value)}</p>`).join('')||'<p>No shipments under way.</p>'}
        <p>Choose Frontier to protect a convoy under fire. Peaceful keeps the trade route open without hostiles.</p>
      </div>`;
  }
  const destinations=systems.map(s=>[s.id,s.name+' · '+s.body+(s===origin?' · here':'')]);
  const here=from==='reach'?WORLDS[p.world].name:origin.body;
  const market=mode==='market'?marketPanel():null;
  return `${style}<section class="jg" data-jump-visit="${p.jump?.arrivals??0}">
    <div class="pd-overview">
      ${market?'':`<div class="pd-plot">${rail(layers,'jgLayer',layer)}${diagram()}</div>`}
      <div class="pd-courseplan">
        ${rail(modes,'jgMode',mode)}
        ${choose('target','Destination from '+origin.name+' / '+here,destinations,target,!!job)}
        ${market?market.controls:mode==='jobs'?dispatchPanel():routePanel()}
      </div>
      ${market?.sales??''}
    </div>
  </section>`;
}

// Preserve ordinary controller focus and a single source of truth for
// pointer and selector input. None of these changes acts on the journal.
export function bindJump(root,prefs,redraw){
  const visit=Number(root.querySelector('[data-jump-visit]').dataset.jumpVisit);
  function inspect(id){
    prefs.jgTarget=id;
    prefs.jgVisit=visit;
    delete prefs.jgSite;
    redraw();
  }
  for(const dot of root.querySelectorAll('[data-jump-star]'))dot.onclick=()=>inspect(dot.dataset.jumpStar);
  for(const key of ['target','assist','density','site','stock','qty']){
    const field=root.querySelector('#port-jump-'+key);
    if(field)field.onchange=()=>{
      if(key==='target')return inspect(field.value);
      prefs['jg'+key[0].toUpperCase()+key.slice(1)]=field.value;
      redraw();
    };
  }
}
