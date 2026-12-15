// SPDX-License-Identifier: Apache-2.0
// The terminal owns navigation only. Quotes use a dry run against the same
// captain and receipt revision as the command handed back to career-desk.
import {transact,cargoFree} from './career.js';
import {confirmOrder} from './confirm.js';
import {MATERIALS,RECIPES,industryDesk,SHIFT_FEE} from './industry.js';
import {miningRig,INDUSTRIAL_HULLS,INDUSTRIAL_KITS} from './fleet.js';
import {depositsFor} from './deposits.js';
import {ALL_PORTS as ports,NETWORK_PORTS} from './orbital-economy.js';
import {WORLDS} from './worlds.js';

const money=n=>n.toLocaleString('en-AU')+' cr';
const name=id=>MATERIALS[id].name;
const place=id=>ports[id].name+' / '+WORLDS[ports[id].world].name;
const recipe=id=>Object.entries(RECIPES[id].input).map(([key,n])=>n+' × '+name(key)).join(' + ');
const amount=stock=>Object.entries(stock).map(([id,n])=>name(id)+' × '+n).join(' · ');
const distance=(a,b)=>Math.hypot(...a.map((x,n)=>x-b[n]));
const km=n=>(n/1000).toFixed(1)+' km';
const area=site=>site.domain==='orbit'?'Belt':'Surface';

export function industryCargo(p){
  return Object.entries(p.industry.hold).map(([id,n])=>`<span class="pd-ice">${name(id)} × ${n}</span>`).join('');
}

// North-up projection of the selected stratum, in the world's local frame.
// Only previously worked sites reveal their grade and remaining quantity.
function plot(sites,site,spent){
  const group=sites.filter(s=>s.domain===site.domain);
  const bounds=axis=>{
    const values=group.map(s=>s.pos[axis]);
    const low=Math.min(...values),high=Math.max(...values);
    return [(low+high)/2,high-low];
  };
  const [cx,width]=bounds(0),[cz,height]=bounds(2);
  const scale=Math.min(360/width,146/height);
  const x=s=>220+(s.pos[0]-cx)*scale,y=s=>99+(s.pos[2]-cz)*scale;
  return `<svg aria-hidden="true" class="in-plot" viewBox="0 0 440 198">
    <path d="M220 0v198M0 99h440" fill="none" stroke="#88ceef40"/>
    <text x="15" y="19">↑ N</text><text x="15" y="181">${area(site).toUpperCase()} / ${group.length} SIGNALS</text>
    <path d="M339 176v6h80v-6" fill="none" stroke="currentColor"/>
    <text x="379" text-anchor="middle" y="171">${km(80/scale)}</text>
    ${group.map(s=>`<circle cx="${x(s)}" cy="${y(s)}" r="4.5" stroke="#a7e5ed" fill="${spent[s.id]===s.initial?'#091621':'#78efef'}"/>`).join('')}
    <g transform="translate(${x(site)} ${y(site)})" fill="none" stroke="#ff9159" stroke-width="2">
      <circle r="13"/><path d="M0-20v11 M0 20v-11 M-20 0h11 M20 0h-11"/>
    </g>
  </svg>`;
}

export function industryPanel({p,key,to,prefs,root,button,select,selectTab,perform,metric,text,markets,surfaceOnly}){
  const i=p.industry;
  const submit=(id,label,action,whyConfirm,cls='')=>{
    const trial=transact(p,action);
    const send=()=>{
      prefs.pendingFocus='port-'+id;
      perform(action,'industry',to);
    };
    return button(id,label,whyConfirm?()=>confirmOrder(root,...whyConfirm,send):send,trial.ok?'':trial.text,cls);
  };
  if(!i){
    prefs.workbench='survey';
    return `<div class="pd-grid">
      <div class="pd-card in-intro">
        <b class="pd-label">Industrial charter · Seven worlds / Seven belts</b>
        <h3>The Prospector</h3>
        <p>Survey a surface seam or cut into an asteroid. Every lot you remove permanently reduces that deposit when you dock.</p>
        <p>Sell ore here or pay a refinery to turn it into components. Take a supply contract for a guaranteed buyer.</p>
      </div>
      <div class="pd-card">
        <strong>Your first haul</strong>
        <p>Keep your ship. Install a field cutter at the Outfitter for ${money(INDUSTRIAL_KITS.cutter.price)}. Leave room in the hold and launch without a flight contract.</p>
        <p>Export a copy in Logbook before joining if you want to keep flying in older editions.</p>
        ${submit('industry','Sign free charter',{type:'industry'},['Join the industrial network?',
          'Add finite deposits and production orders to this pilot. This permanent charter is free. Previous game versions cannot read the new logbook.','Join free'],'primary')}
      </div>
    </div>`;
  }

  const desk=industryDesk(p), contract=desk.contract, held=id=>i.hold[id]??0;
  const panels={survey,exchange,works,pledges};
  const active=Object.hasOwn(panels,prefs.workbench)?prefs.workbench:'survey';
  function nav(id,title){
    return button(id,title,()=>{prefs.workbench=id;selectTab('industry',to);},'',active===id?'in-on':'',active===id);
  }
  function route(id,label){
    if(id===p.station)return '';
    const remote=ports[id].world!==p.world;
    const reason=p.mission?'Complete your flight contract first.':remote&&p.berth?'Descend for a carrier transfer.':
      surfaceOnly&&NETWORK_PORTS[id]?'Logbook near capacity. Surface destinations only.':'';
    return button('plot-'+id,label,()=>{
      if(remote){prefs.world=ports[id].world;selectTab('system',to);}
      else selectTab('overview',id);
    },reason);
  }
  return `<div class="pd-row in-bar">
    <div class="pd-row pd-links" role="group" aria-label="Industry services">
      ${nav('survey','Survey')}${nav('exchange','Sell lots')}
      ${nav('works','Works · '+desk.used+'/'+desk.capacity)}${nav('pledges',contract?'Delivery due · '+contract.expires:'Supply contracts')}
    </div>
    ${metric('Industrial day',i.day)}
    ${metric('Free hold',cargoFree(p))}
  </div>
  ${panels[active]()}
  <div class="pd-row pd-hold pd-journal in-cargo" tabindex="0" aria-label="Industrial cargo">
    <b class="pd-label">Industrial cargo</b>${industryCargo(p)||'No lots aboard'}
    ${active==='survey'&&Object.keys(i.lost).length?`<span>Lost on docking · ${amount(i.lost)}</span>`:''}
  </div>`;

  function survey(){
    const sites=depositsFor(p.world,p.seed);
    const rig=miningRig(p), here=ports[p.station].pos;
    const range=s=>distance(s.pos,here);
    const options=sites.map(s=>[s.id,area(s)+' · '+s.name+(s.initial===i.spent[s.id]?' · depleted':'')]);
    const site=sites.find(s=>s.id===prefs.deposit)??sites.filter(s=>s.initial!==i.spent[s.id]).sort((a,b)=>range(a)-range(b))[0]??sites[0];
    const spent=i.spent[site.id]??0;
    const lock=p.mission?'Complete or cancel your flight contract first.':
      surfaceOnly&&(!p.berth||site.domain==='orbit')?'Logbook near capacity. An unrestricted launch is required.':
      !rig?'Install a field cutter or board a mining ship.':spent===site.initial?'Deposit depleted. Choose another signal.':'';
    const link=(item,hull)=>button('see-'+item.id,item.name+' →',()=>{
      prefs[hull?'inspect':'item']=item.id;
      selectTab(hull?'shipyard':'outfit',to);
    });
    const keys=['brake','scan','mine','collect'].map(id=>text(key?.(id)??({brake:'U',scan:'I',mine:'K',collect:'O'})[id]));
    return `<div class="pd-grid in-grid">
      <div class="pd-card">
        ${select('deposit','Local targets · '+WORLDS[p.world].name,options,site.id)}
        ${plot(sites,site,i.spent)}
        <div class="pd-row">
          ${metric('Direct range',km(range(site)))}${metric('Altitude',km(site.pos[1]))}
          ${metric(spent?name(site.mineral)+' · grade '+site.grade:'Ore reserve',spent?site.initial-spent+' / '+site.initial:'Scan on site')}
        </div>
        ${lock?`<p class="pd-sun">${lock}</p>`:''}
        ${button('plot-deposit','Mark for launch →',()=>{
          prefs.marker={pilot:p,site};
          selectTab('overview',to);
        },lock,'primary')}
      </div>
      <div class="pd-card">
        <b class="pd-label">Mining rig · ${rig?'online':'offline'}</b>
        ${rig?`<p>Scan ×${rig.scan.toFixed(1)} · Cut ×${rig.rate.toFixed(1)} · Cooling ×${rig.cooling.toFixed(1)} · ${rig.drone?'Collector drone':'Manual collection'}</p>`:
          `<p>Start with the ${INDUSTRIAL_KITS.cutter.name} · ${money(INDUSTRIAL_KITS.cutter.price)}. All industrial hulls include a cutter.</p>`}
        <div class="pd-row pd-links">${Object.values(INDUSTRIAL_KITS).map(k=>link(k,false)).join('')}</div>
        <b class="pd-label">Shipyard · Inspect specialist craft</b>
        <div class="pd-row pd-links">${Object.values(INDUSTRIAL_HULLS).map(h=>link(h,true)).join('')}</div>
        <div class="pd-call">
          <b class="pd-label">On approach · hold controls</b>
          <p>Face the deposit. Scan within ${km(2500*(rig?.scan??1))}. Brake below 90 m/s within 900 m to cut. Collect fragments before docking.</p>
          <div class="in-keys">
            ${['Brake','Scan','Cut','Collect'].map((label,n)=>`<div><b class="pd-label">${label}</b>
              <b>${keys[n]}</b> · R3 + ${['LT','↑','→','←'][n]}</div>`).join('')}
          </div>
        </div>
      </div>
    </div>`;
  }

  function exchange(){
    const buyer=markets.find(s=>s.id===prefs.buyer)??markets.find(s=>s.id===to)??markets[0];
    const other=industryDesk(p,buyer.id);
    const qty=Number(prefs.lots??1);
    return `<div class="pd-row pd-title">
      ${metric('Local funds',money(p.markets[p.station].credits))}
      ${select('lots','Sell quantity',Array.from({length:24},(_,n)=>[String(n+1),String(n+1)]),String(qty))}
      ${select('buyer','Compare other bids',markets.map(s=>[s.id,s.name]),buyer.id)}
      ${route(buyer.id,'Plot buyer →')}
    </div>
    <div class="pd-table pd-journal in-bids" tabindex="0" aria-label="Price list · Scroll with left or right"><table>
      <thead><tr><th>Material</th><th>Held</th><th>Local demand</th><th>Local bid</th><th>Sell × ${qty}</th><th>${buyer.name}</th></tr></thead>
      <tbody>${Object.entries(MATERIALS).map(([id,good])=>`<tr>
        <td>${good.name}</td><td data-title="Held" class="pd-ice">${held(id)}</td>
        <td data-title="Demand">${desk.demand[id]}</td><td data-title="Local">${money(desk.prices[id])}</td>
        <td>${submit('deliver-'+id,'Sell '+money(desk.prices[id]*qty),{type:'deliver',good:id,qty})}</td>
        <td data-title="${buyer.name}" class="${other.demand[id]&&other.prices[id]>desk.prices[id]?'pd-ice':''}">${other.demand[id]?money(other.prices[id]):'Full'}</td>
      </tr>`).join('')}</tbody>
    </table></div>
    <p>Bids are per lot before travel. Local demand excludes reserved contracts. Selling cargo here does not fulfil a supply contract.</p>
    <div class="pd-hold"><b class="pd-label">Industrial freight · in transit</b>
      ${i.transit.map(t=>`<span>${ports[t.from].name} → ${ports[t.to].name} · ${name(t.good)} × ${t.qty}</span>`).join('')||'None'}
    </div>`;
  }

  function works(){
    const remote=i.jobs.filter(job=>job.station!==p.station);
    const warn=contract&&contract.expires===i.day?['Advance past deadline?',
      'Your supply contract expires after this shift. The buyer will recover the reserved funds.','Advance']:null;
    const output=job=>job.returned?'Reclaim '+Object.entries(RECIPES[job.good].input)
      .map(([id,n])=>name(id)+' × '+n).join(' + '):name(job.good)+' × '+job.qty;
    function batch(job,n){
      const ready=job.ready<=i.day;
      return `<div class="pd-row in-batch">
        <div><b class="pd-label">Bin ${n+1} · ${ready?'Ready':'Due day '+job.ready}</b>
          <strong>${output(job)}</strong></div>
        ${submit('collect-'+n,'Collect',{type:'collect',id:job.id})}
      </div>`;
    }
    return `<div class="pd-grid in-grid">
      <div class="pd-card pd-journal in-jobs" tabindex="0" aria-label="Recipes · Scroll with left or right">
        <b class="pd-label">Refinery &amp; manufacturing · One batch</b>
        ${Object.entries(RECIPES).map(([good,r])=>`<div class="in-recipe">
          <div><b>${name(good)} × ${r.qty}</b> · ${r.days} day${r.days===1?'':'s'}
            <p>${recipe(good)}</p>
          </div>
          ${submit('process-'+good,'Start '+money(r.fee),{type:'process',good})}
        </div>`).join('')}
      </div>
      <div class="pd-card pd-journal in-jobs" tabindex="0" aria-label="Production orders · Scroll with left or right">
        <div class="pd-row">
          ${metric('Local bins',desk.used+' / '+desk.capacity)}
          ${submit('shift','Advance +1 day · '+money(SHIFT_FEE),{type:'shift'},warn)}
        </div>
        ${desk.jobs.map(batch).join('')||'<p>No local batches. Start an order with the listed inputs from your hold.</p>'}
        <p>A market day advances industry too. Pay for an extra industrial day while work is pending here. This also advances delivery deadlines.</p>
        <p>Inputs and fees leave your ship at the start. Finished batches stay here until you collect them with room in the hold.</p>
        ${remote.length?`<b class="pd-label">Other works</b>
          ${remote.map(j=>`<p>${place(j.station)} · ${output(j)} · ${j.ready<=i.day?'Ready':'Due day '+j.ready}</p>`).join('')}`:''}
      </div>
    </div>`;
  }

  function pledges(){
    const rows=contract?[contract]:desk.offers;
    return `<div class="pd-row pd-title">
      <strong>${contract?'Reserved order · '+place(contract.station):'Supply contracts · '+ports[p.station].name}</strong>
      ${contract?route(contract.station,'Plot delivery →'):''}
    </div>
    <div class="in-orders">${rows.map((o,n)=>`<div class="pd-card">
      <div class="pd-row"><b class="pd-label">Through day ${o.expires}</b><strong class="pd-sun">${money(o.pay)}</strong></div>
      <strong>${name(o.good)} × ${o.qty}</strong>
      <p>${RECIPES[o.good]?'Make from '+recipe(o.good):'Extract from a surface seam or asteroid.'}</p>
      ${contract?`<p>Produced ${o.made} / ${o.qty} · Aboard ${held(o.good)} / ${o.qty}</p>
        <div class="pd-row">
          ${submit('fulfil','Deliver · '+money(o.pay),{type:'fulfil',id:o.id})}
          ${submit('cancel-pledge','Cancel order',{type:'cancelPledge',id:o.id},
            ['Cancel supply contract?','Return the reserved payment to '+ports[o.station].name+'. Keep the cargo.','Cancel order'])}
        </div>`:submit('pledge-'+n,'Accept contract',{type:'pledge',id:o.id})}
    </div>`).join('')||'<p>No funded orders. Check another market.</p>'}</div>
    <p>Accept one order, then mine or collect new lots from the works. Return with the required cargo and deliver here by the industrial deadline. Expiry and cancellation return the payment to the buyer.</p>`;
  }
}
