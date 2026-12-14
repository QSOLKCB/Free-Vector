// SPDX-License-Identifier: Apache-2.0
// A dock is a view over a validated captain. Requests leave through perform()
// or depart(). Nothing in this module edits the captain, even for previews.
import { PORTS } from './ports.js';
import { PLANETS } from './planets.js';
import { REGIONS } from './atlas.js';
import { createWorld } from './terrain.js';
import { confirmOrder } from './confirm.js';
import { portControls } from './port-controls.js';
import { DISCOVERIES } from './discoveries.js';
import { EVENT_PAY, MAX_EVENTS } from './career-data.js';
import {
  GOODS, HULLS, GEAR, FACTIONS, LANES, cargoUsed, cargoFree, netWorth, levelOf,
  nextLevelAt, standing, priceAt, offers, repairCost, resupplyCost, hullQuote,
  equipmentPrice, transact,
} from './career.js';

const TABS = {
  overview: ['Concourse', 'M12 2 3 21l9-5 9 5Z'],
  intel: ['Rumours', 'M12 12 21 3M15 3A9.5 9.5 0 1 0 21 9M11 7a5 5 0 1 0 6 6'],
  contracts: ['Contracts', 'M7 5H4v16h16V5h-3M8 3h8v4H8zM8 12h8M8 16h6'],
  market: ['Market', 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5V14'],
  shipyard: ['Shipyard', 'M2 17l8-10 2-5 2 5 8 10-7-1 1 5-4-2-4 2 1-5z'],
  outfit: ['Outfitter', 'M3 6h6m4 0h8M9 4h4v4H9zM3 17h11m4 0h3M14 15h4v4h-4z'],
  log: ['Logbook', 'M4 3h16v18H4zM8 3v18M11 8h6M11 12h4'],
};
const ports = Object.values(PORTS);
const sites = Object.values(DISCOVERIES);
const activity = {survey:'Survey',cache:'Gear cache',salvage:'Salvage',bounty:'Bounty'};
function eventSummary(events) {
  if(!events?.length)return '';
  return Object.entries(activity).map(([kind,name])=>{
    const n=events.filter(e=>e.kind===kind).length;
    return n?name+' × '+n:'';
  }).filter(Boolean).join(' · ');
}
function dealers(product) {
  return product.ports.length===ports.length?'Every port':product.ports.map(id=>PORTS[id].name).join(' · ');
}
const preferences = new WeakMap();
const fmt = n => n.toLocaleString('en-AU');
const credits = n => fmt(n) + ' cr';
const signed = n => (n > 0 ? '+' : '') + fmt(n);
const metric = (label, value) => `<div><b class="pd-label">${label}</b><strong>${value}</strong></div>`;
const text = str => String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const distance = (a,b) => (Math.hypot(...PORTS[a].pos.map((v,i) => v-PORTS[b].pos[i])) / 1000).toFixed(1) + ' km';
function select(id,label,items,value,locked = false) {
  const options = items.map(([key,name]) => `<option value="${key}" ${key === value ? 'selected' : ''}>${name}</option>`).join('');
  return `<label class="pd-label">${label}<select id="port-${id}" ${locked?'disabled':''}>${options}</select></label>`;
}

// The same seven destinations can be previewed repeatedly while trading.
// Paint each miniature lazily, with its flight palette and a private noise
// field. No renderer, animation clock or pilot state is needed at the dock.
const portraits = new Map();
function portrait(id) {
  if (portraits.has(id)) return portraits.get(id);
  const {sky,zenith,horizon,accent,land,style}=PLANETS[id];
  const sheet=document.createElement('canvas');
  sheet.width=600;
  sheet.height=240;
  const c=sheet.getContext('2d');
  let seed=ports.findIndex(p=>p.id===id)+1;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const field=Float32Array.from({length:4096},random);
  const mix=(a,b,t)=>a+(b-a)*t;
  const at=(x,y)=>field[(x&63)+64*(y&63)];
  function noise(x,y) {
    const i=Math.floor(x),j=Math.floor(y),f=x-i;
    return mix(mix(at(i,j),at(i+1,j),f),mix(at(i,j+1),at(i+1,j+1),f),y-j);
  }
  const x=368,y=194,r=176;
  const glow=c.createRadialGradient(x,y,r,x,y,335);
  glow.addColorStop(0,horizon);
  glow.addColorStop(.09,sky);
  glow.addColorStop(.56,zenith);
  glow.addColorStop(1,'#051222');
  c.fillStyle=glow;
  c.fillRect(0,0,sheet.width,sheet.height);
  c.fillStyle='white';
  for(let i=0;i<210;i++){
    c.globalAlpha=random();
    const size=.7+random()*2;
    c.fillRect(random()*sheet.width,random()*sheet.height,size,size);
  }
  c.globalAlpha=1;
  function rings(start){
    c.save();
    c.translate(x,y);
    c.rotate(-.27);
    c.scale(1,.21);
    c.strokeStyle=horizon;
    for(let n=205;n<283;n+=3){
      if(n>250&&n<260)continue;
      c.lineWidth=2.7;
      c.globalAlpha=.16+random()*.61;
      c.beginPath();c.arc(0,0,n,start,start+Math.PI);c.stroke();
    }
    c.restore();
  }
  if(style==='rings')rings(Math.PI);
  if(style==='twins'||style==='eclipse'){
    for(const [u,v,radius] of style==='twins'?[[510,47,25],[551,72,13]]:[[490,65,46]]){
      const light=c.createRadialGradient(u+radius*.28,v+radius*.36,0,u,v,radius);
      light.addColorStop(0,'#030918');
      light.addColorStop(.94,style==='twins'?accent:'#120916');
      light.addColorStop(1,horizon);
      c.fillStyle=light;
      c.beginPath();c.arc(u,v,radius,0,2*Math.PI);c.fill();
    }
  }
  const colours=[land,sky,accent,horizon].map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
  const frame=c.getImageData(0,0,sheet.width,sheet.height);
  for(let j=y-r;j<sheet.height;j++)for(let i=x-r;i<=x+r;i++){
    const a=(i-x)/r,b=(j-y)/r;
    const z=Math.sqrt(1-a*a-b*b);
    if(!(z>0))continue;
    // Project bands on a sphere and light the upper left limb.
    const u=4*a+z,v=7*b-2*a+noise(u,5*b);
    const f=noise(u,v)*.5+noise(3*u,4*v)*.25+noise(8*u,14*v)*.16+random()*.09;
    const clouds=Math.min(1,Math.max(0,5*(f-.48)));
    const light=Math.max(0,-.7*a-.56*b+.13*z);
    const rim=(1-z)**4;
    const pixel=4*(i+j*sheet.width);
    for(let k=0;k<3;k++){
      const rock=mix(colours[0][k],colours[1][k],f);
      const vapour=mix(rock,colours[2][k],clouds);
      frame.data[pixel+k]=vapour*(.09+1.5*light)+rim*colours[3][k]*(.35+light);
    }
  }
  c.putImageData(frame,0,0);
  if(style==='rings')rings(0);
  const url=sheet.toDataURL();
  portraits.set(id,url);
  return url;
}

function preview(id) {
  const planet=PLANETS[id];
  return `<div class="pd-world" data-world="${id}" aria-live="polite">
    <img alt="" src="${portrait(id)}">
    <div><b class="pd-label">Launch world</b>
      <strong class="pd-world-name">${text(planet.name)}</strong>
      <p>${text(planet.description)}</p>
    </div>
  </div>`;
}

// One north-up, non-authoritative shaded relief per seed, using the tactical
// map sampler. All positions and distances come from the flight registry.
const plot = ([x,,z]) => [272+x*.0076,176+z*.0076];
let relief;
function terrainImage(seed) {
  if (relief?.seed === seed) return relief.src;
  const sheet = document.createElement('canvas');
  const w = sheet.width = 272, h = sheet.height = 160;
  const ctx = sheet.getContext('2d'), img = ctx.createImageData(w,h);
  const {mapHeight} = createWorld(seed);
  const prior = new Float32Array(w);
  let k=0;
  for(let j=0;j<h;j++){
    let last=0;
    for(let i=0;i<w;i++){
      const y=mapHeight((i-136)/.0038,(j-88)/.0038);
      const grad=(i?y-last:0)+(j?y-prior[i]:0);
      const light=y===0?0:Math.max(.03,Math.min(1,.18+y/1600+grad/1450));
      img.data[k++]=6+light*57;
      img.data[k++]=23+light*85;
      img.data[k++]=36+light*93;
      img.data[k++]=255;
      prior[i]=last=y;
    }
  }
  ctx.putImageData(img,0,0);
  relief={seed,src:sheet.toDataURL()};
  return relief.src;
}

function chart(p,to) {
  const [x,y]=plot(PORTS[p.station].pos), [u,v]=plot(PORTS[to].pos);
  function mark(port) {
    const [a,b]=plot(port.pos), here=port.id===p.station, next=port.id===to;
    const left=port.id==='yard';
    return `<g transform="translate(${a} ${b})" class="${here?'pd-ice':next?'pd-sun':''}" ${!p.mission&&!here?'data-stop="'+port.id+'"':''}>
      ${here||next?'<circle r="10" stroke="currentColor" fill="none"/>':''}
      <path d="M0 -6 6 0 0 6-6 0Z" stroke="#04111c" fill="currentColor"/>
      <text x="${left?-14:14}" y="4" text-anchor="${left?'end':'start'}">${port.name}</text>
    </g>`;
  }
  // Only reveal coordinates after the captain has physically found a site.
  const found=sites.filter(site=>p.discoveries.includes(site.id)).map(site=>{
    const [a,b]=plot(site.pos);
    return `<path transform="translate(${a} ${b})" d="M-4 0 0 4 5-4" stroke="#89ffbb" stroke-width="2" fill="none"><title>${text(site.name)}</title></path>`;
  });
  return `<svg aria-hidden="true" viewBox="0 0 544 320" class="pd-chart">
    <defs><pattern id="pd-grid" width="38" height="38" patternUnits="userSpaceOnUse">
      <path d="M38 0H0V38" stroke="#96ffff" opacity=".21" fill="none"/></pattern></defs>
    <image href="${terrainImage(p.seed)}" width="544" height="320"/>
    <rect width="544" height="320" fill="url(#pd-grid)"/>
    <path stroke="#a8f7fc" opacity=".44" fill="none" stroke-dasharray="2 4"
      d="${Object.values(LANES).map(lane=>'M'+lane.map(id=>plot(PORTS[id].pos).join(' ')).join('L')).join('')}"/>
    <path stroke="#ff9664" stroke-width="2.5" stroke-dasharray="7 3" d="M${x} ${y}L${u} ${v}" class="pd-course"/>
    ${found.join('')}${ports.map(mark).join('')}
    <g class="pd-ice"><path fill="currentColor" d="M23 31l7-19 7 19-7-4z"/><text x="44" y="28">N</text>
      <path d="M20 293v5h38v-5" stroke="currentColor" fill="none"/><text x="67" y="300">5 km</text></g>
    </svg>`;
}

// All three refits use the same flight envelope and colour key as the HUD.
function profile(id) {
  const accent={kestrel:'#ff4815',swift:'#13dfed',atlas:'#ffb629'}[id];
  // Schematic markings distinguish the equipment racks and freight holds.
  const detail={
    kestrel:'',
    swift:'<path fill="#223644" d="M38 67 40 39 46 70 46 86 38 82Z M54 77 56 56 61 80 60 90 54 88Z"/><path stroke="#13dfed" d="M41 56 42 80M57 67 58 87"/>',
    atlas:'<path fill="#1c303f" d="M27 59 36 55 47 66 49 100 29 104Z"/><path fill="#ffb629" d="M30 63 43 67 45 73 31 71Z M31 74 45 76 45 85 31 83Z M31 86 45 88 45 96 31 99Z"/>',
  }[id];
  const wing = `<path fill="#6c8798" d="M12 35 28 51 32 45 37 46 42 59 86 91 87 100 30 93 22 110 9 109Z"/>
    <path fill="#d0e6ec" d="M30 58 81 90 48 88 27 73Z"/>
    <path fill="${accent}" d="M30 71 69 93 39 89 24 79Z"/>
    <path fill="#142936" d="M16 43 25 54 27 101 11 111Z"/>
    <path fill="#607a85" d="M19 32 29 51 25 102 13 100Z"/>
    <path fill="${accent}" d="M19 32 24 42 22 95 16 89Z"/>
    <path fill="#baecf9" d="M13 100 25 102 22 110H13Z"/>
    <path fill="#fff" d="M5 48 16 59 13 85 6 88Z"/>${detail}`;
  return `<svg viewBox="-100 0 200 124" class="pd-ship" aria-hidden="true">
    <g fill="none" stroke="#b8e8ff40"><circle cy="62" r="52"/><circle cy="62" r="47" stroke-dasharray="1 6"/><path d="M-100 62H100M0 0V124"/></g>
    <g stroke="#051321" stroke-width="1">${wing}<g transform="scale(-1 1)">${wing}</g>
    <path fill="#c1d3dd" d="M0 4 14 51 9 97 0 104-9 97-14 51Z"/>
    <path fill="#152532" d="M0 20 9 55 3 73-3 73-9 55Z"/>
    <path fill="${accent}" d="M0 66 4 79 0 96-4 79Z"/>
    <path fill="#55d9eb" d="M0 32 6 54 0 62-6 54Z"/></g>
  </svg>`;
}

export function showPort(root,{
  player:p, tab='overview', to='outpost', message='', busy=false, volatile=false,
  perform, depart, leave, selectTab, download, restore, reset, backup, recover, receipts=[], portKey='N',
}) {
  const here=PORTS[p.station], hull=HULLS[p.hull], job=p.mission, board=job?[]:offers(p);
  const destinations=ports.filter(stop=>stop!==here);
  to=job?.to??(destinations.some(s=>s.id===to)?to:destinations[0].id);
  const prefs=preferences.get(root)??{density:'frontier',handling:'fv004',qty:'1'};
  // Restore focus after the save operation temporarily sets the panel inert.
  const prev=prefs.pendingFocus||(root.contains(document.activeElement)?document.activeElement.id:'');
  delete prefs.pendingFocus;
  preferences.set(root,prefs);
  const actions=new Map();
  function button(id,label,action,why='',cls='') {
    actions.set(id,action);
    const hint=why?`title="${text(why)}"`:'';
    return `<button type="button" class="${cls}" id="port-${id}" ${hint} ${busy||why?'disabled':''}>${label}</button>`;
  }
  function order(id,label,action,cls='',target=tab,route=to) {
    const trial=transact(p,action);
    return button(id,label,()=>{
      prefs.pendingFocus='port-'+id;
      perform(action,target,route);
    },trial.ok?'':trial.text,cls);
  }
  const destination=()=>select('destination',job?'Contract destination':tab==='market'?'Compare resale at':'First bearing · '+text(portKey)+' cycles ports in flight',
    destinations.map(s=>[s.id,s.name+' · '+PLANETS[s.id].name+' · '+distance(here.id,s.id)]),to,!!job);

  function overview() {
    const next=PORTS[to];
    const rumours=sites.filter(s=>!p.discoveries.includes(s.id));
    const lead=rumours.find(s=>s.port===here.id)??rumours.find(s=>s.port===to)??rumours[0];
    let cargo='';
    for(const [id,n] of Object.entries(p.cargo))if(n)cargo+=`<span>${GOODS[id].name} × ${n}</span>`;
    if(job?.qty)cargo+=`<span class="pd-sun">${GOODS[job.good].name} × ${job.qty} · sealed</span>`;
    return `<div class="pd-overview">
      <div class="pd-plot">
        ${preview(to)}
        ${chart(p,to)}
        <div class="pd-row pd-trace">
          ${metric('Docked',here.name)}<span class="pd-route">➝</span>${metric(REGIONS[next.region],next.name)}
          ${metric('Distance',distance(here.id,to))}
        </div>
      </div>
      <div class="pd-courseplan">
        ${destination()}
        <div class="pd-inline">
          ${select('density','Encounters',[['peaceful','Peaceful'],['frontier','Frontier'],['hostile','Hostile'],['warzone','Warzone']],prefs.density)}
          ${select('handling','Handling',[['fv004','FV-004 · fixed'],['classic-v1','Classic Atmospheric']],prefs.handling)}
        </div>
        ${job?`<div class="pd-call"><b class="pd-label">${job.kind} · booked · ${credits(job.reward)}</b>
          <strong>${job.name}</strong><p>${job.description} ${job.kind==='patrol'?'Includes a hostile even in Peaceful.':''}</p></div>`:
          `<div class="pd-call">
            <b class="pd-label">${lead?PORTS[lead.port].name+' · '+activity[lead.kind]:'Independent Pilot'}</b>
            <p>${lead?text(lead.hint):'All known sites found. Hunt raiders or compare trade routes.'}</p>
            <div class="pd-row pd-links">${button('intel','Rumours →',()=>{prefs.source=lead?.port;selectTab('intel',to);})}
            ${button('board','Contracts →',()=>selectTab('contracts',to))}</div>
          </div>
          <div class="pd-row pd-rates">${metric('Bounty',credits(EVENT_PAY.bounty))}${metric('Salvage',credits(EVENT_PAY.salvage))}${metric('Survey',credits(EVENT_PAY.survey))}</div>`}
        <p>${job?'Fly through the destination ring to dock and save. '+(job.kind!=='courier'?'Clear the objective first.':''):'Your first bearing sets the world for this flight. Dock at any ring to cash in and save.'}</p>
        ${button('depart',(job?'Launch · '+next.name:'Take off &amp; roam')+'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 18 6M7 6h11v11"/></svg>',()=>depart(to,prefs.density,prefs.handling),'','primary')}
      </div>
    </div>
    <div class="pd-row pd-hold"><b class="pd-label">Manifest</b>${cargo||'Hold empty'}<span>${cargoFree(p)} free</span></div>`;
  }

  function intel() {
    const source=PORTS[prefs.source]??here;
    const reports=sites.filter(site=>site.port===source.id);
    const found=site=>p.discoveries.includes(site.id);
    const count=reports.filter(found).length;
    return `<div class="pd-row pd-title">
      <div><strong>${source.name} · ${count} / ${reports.length} found</strong>
        <p>${REGIONS[source.region]} · Fly through a signal to claim it in open flight.</p></div>
      <div class="pd-row">${select('source','Rumours from',ports.map(s=>[s.id,s.name+' · '+PLANETS[s.id].name]),source.id)}
        ${!job?button('plot',source===here?'Prepare flight →':'Set bearing →',()=>selectTab('overview',source===here?to:source.id)):''}
      </div>
    </div>
    <div class="pd-grid pd-rumours">${reports.map(site=>{
      const done=found(site);
      const prize=site.gear?(done?GEAR[site.gear].name:'Equipment'):credits(EVENT_PAY[site.kind]);
      return `<div class="pd-card ${done?'pd-fitted':''}">
        <div class="pd-row"><b class="pd-label">${done?'Found · '+text(site.name):activity[site.kind]}</b>
          <b class="${done?'pd-ice':'pd-sun'}">${prize}</b></div>
        <p>${text(site.hint)}</p>
      </div>`;
    }).join('')}</div>
    <p>Fly without a contract for bounties and salvage. Dock to bank up to ${MAX_EVENTS} finds per flight, subject to port funds. Fit recovered gear free at any compatible dealer. Each named site pays once.</p>`;
  }

  function contracts() {
    const list=job?[job]:board;
    if(!list.length)return '<p>No funded jobs here. Trade with the station or try another port.</p>';
    return `<div class="pd-row pd-title"><strong>${job?'Active contract':'Local contracts'}</strong>
      <span>${job?'The route is reserved until delivery or cancellation.':'One assignment per flight. Payment follows docking.'}</span></div>
      <div class="pd-grid">${list.map((j,i)=>{
        const take={type:'accept',id:j.id}, reason=!job&&transact(p,take);
        return `<div class="pd-card">
          <div class="pd-row"><b class="pd-label">${j.kind} · ${FACTIONS[j.faction].name}</b><strong class="pd-sun">${credits(j.reward)}</strong></div>
          <strong>${j.name}</strong>
          <p>${j.description} ${j.kind==='patrol'?'Includes combat in Peaceful.':''}</p>
          <div class="pd-row pd-last"><span>${PORTS[j.to].name} · ${PLANETS[j.to].name} · ${distance(here.id,j.to)}</span>
            ${job?button('abandon','Cancel job',()=>{
              confirmOrder(root,'Cancel job?',j.name+' · Forfeit payment and lose up to 4 reputation with '+FACTIONS[j.faction].name+'.',
                'Cancel job',()=>perform({type:'abandon'},tab,to),'Keep job');
            }):button('accept-'+i,'Accept',()=>perform(take,'overview',j.to),reason.ok?'':reason.text)}
          </div>${reason&&!reason.ok?'<p class="pd-sun">'+text(reason.text)+'</p>':''}
        </div>`;
      }).join('')}</div>
      ${job?button('ready','Review flight →',()=>selectTab('overview',to),'','primary'):''}`;
  }

  function market() {
    const qty=Number(prefs.qty);
    return `<div class="pd-row pd-title"><div><strong>Commodity exchange</strong>
      <p>${credits(p.markets[here.id].credits)} station funds · ${cargoFree(p)} free hold</p></div>
      <div class="pd-row">${destination()}${select('qty','Trade size',['1','2','5','10'].map(n=>[n,n+' unit'+(n==='1'?'':'s')]),prefs.qty)}</div></div>
      <div class="pd-table"><table>
      <thead><tr><th>Commodity</th><th>Stock</th><th>Held</th><th>Buy × ${qty}</th><th>Sell × ${qty}</th><th>Resale / unit</th><th>Gain / unit</th></tr></thead>
      <tbody>${Object.entries(GOODS).map(([good,g])=>{
        const {buy,sell,event}=priceAt(p,here.id,good), remote=priceAt(p,to,good).sell;
        return `<tr>
          <td>${g.name}${event?' <span class="pd-sun">'+event+'</span>':''}
            <em>${LANES[good].map(id=>PORTS[id].name).join(' → ')}</em>
          </td>
          <td>${p.markets[here.id].stock[good]}</td><td class="pd-ice">${p.cargo[good]??0}</td>
          <td>${order('buy-'+good,'Buy '+credits(qty*buy),{type:'buy',good,qty})}</td>
          <td>${order('sell-'+good,'Sell '+credits(qty*sell),{type:'sell',good,qty})}</td>
          <td>${fmt(remote)}</td><td class="${remote>buy?'pd-ice':''}">${signed(remote-buy)}</td>
        </tr>`;
      }).join('')}</tbody></table></div>
      <p>Routes run from producer to buyer. Orders settle immediately. Gain uses today’s sale quote at ${PORTS[to].name}. Prices change after each flight.</p>`;
  }

  function shipyard() {
    const role={kestrel:'Starter · general purpose',swift:'Interceptor · full weapon access',atlas:'Hauler · reinforced cargo hold'};
    return `<div class="pd-row pd-title"><strong>Airframe exchange</strong><span>Trade-in includes the current ship and incompatible gear.</span></div>
      <div class="pd-grid pd-three">${Object.entries(HULLS).map(([id,h])=>{
        const active=id===p.hull, net=hullQuote(p,id), action={type:'hull',id};
        const trial=!active&&transact(p,action);
        const shed=p.equipment.filter(k=>GEAR[k].tier>h.tier).map(k=>GEAR[k].name);
        return `<div class="pd-card pd-airframe ${active?'pd-fitted':''}">
          <div class="pd-row"><strong>${h.name}</strong><b class="pd-label">Level ${h.level}</b></div>
          ${profile(id)}
          <b class="pd-ice">${role[id]}</b>
          <div class="pd-row">${metric('Hull',h.hp+' HP')}${metric('Hold',h.cargo)}${metric('Fit', 'Tier '+h.tier)}</div>
          <p>List ${credits(h.price)}${active?'':' · Trade-in '+credits(h.price-net)}</p>
          <p><b>Dealers</b> · ${dealers(h)}</p>
          ${shed.length?'<p class="pd-sun">Sells '+shed.join(', ')+'</p>':''}
          ${trial&&!trial.ok&&h.ports.includes(here.id)?'<p>'+text(trial.text)+'</p>':''}
          ${button('hull-'+id,active?'Flying now':net<0?'Receive '+credits(-net):'Trade · '+credits(net),()=>{
            confirmOrder(root,'Trade airframes?',hull.name+' → '+h.name+'. '+(shed.length?'Also sell '+shed.join(', ')+'. ':'')+
              (net<0?'Receive '+credits(-net):'Pay '+credits(net))+'.','Trade in',()=>perform(action,tab,to));
          },active?'Already owned':trial.ok?'':trial.text,'pd-last')}
        </div>`;
      }).join('')}</div>`;
  }

  function outfit() {
    const repair=repairCost(p), limit=p.hp<25&&repair===0;
    return `<div class="pd-row pd-title"><div><strong>${hull.name} · Tier ${hull.tier}</strong>
      <p>Pulse Cannon fitted · unlimited energy</p></div><div class="pd-row">
      ${order('repair',limit?'Emergency patch · 25 HP':'Repair · '+credits(repair),{type:'repair'})}
      ${order('resupply','Resupply · '+credits(resupplyCost(p)),{type:'resupply'})}</div></div>
      <div class="pd-table"><table><thead><tr><th>Equipment · Stockists</th><th>Slot</th><th>Tier</th><th>Magazine</th><th>Refill / unit</th><th>Installation</th></tr></thead>
      <tbody>${Object.entries(GEAR).map(([id,g])=>{
        const owned=p.equipment.includes(id), recovered=p.recovered.includes(id);
        const reason=g.tier>hull.tier?'Needs tier '+g.tier:
          !recovered&&!g.ports.includes(here.id)?'Sold elsewhere':
          equipmentPrice(p,id)>p.credits?'Insufficient credits':'';
        return `<tr><td>${g.name}${recovered?' <span class="pd-sun">Recovered</span>':''}<em>${dealers(g)}</em></td><td>${g.slot}</td><td>${g.tier}</td>
          <td>${owned?p.ammo[g.weapon]+' / ':''}${g.capacity}</td><td>${credits(g.unit)}</td>
          <td>${owned?'<b class="pd-ice">Installed</b>':order('equip-'+id,(reason||'Fit')+' · '+credits(equipmentPrice(p,id)),{type:'equip',id})}</td>
        </tr>`;
      }).join('')}</tbody></table></div>
      <p>New gear comes fully supplied. Your ship accepts up to tier ${hull.tier}. A recovered item includes installation at any port.</p>`;
  }

  function log() {
    const next=nextLevelAt(p), s=p.stats;
    function entry(r) {
      const lines=eventSummary(r.action.events);
      return `<p title="${text(r.id)}">${text(r.text)}${lines?'<br><span class="pd-ice">'+lines+'</span>':''}</p>`;
    }
    return `<div class="pd-row pd-title"><strong>Independent Pilot · Level ${levelOf(p)}</strong><div class="pd-row">
      ${button('backup','Back up locally',backup)}${button('recover','Restore local',recover)}
      ${button('export','Export save',download)}${button('import','Import file',restore)}${button('reset','New pilot',reset)}</div></div>
      <div class="pd-grid">
        <div class="pd-card">
          <div class="pd-row">${metric('Net worth',credits(netWorth(p)))}${metric('Next level',next?credits(next):'Maximum')}${metric('Ports',p.visited.length+' / '+ports.length)}</div>
          <div class="pd-row">${metric('Flights',fmt(s.flights))}${metric('Contracts',fmt(s.missions))}${metric('Kills',fmt(s.kills))}${metric('Units sold',fmt(s.trades))}</div>
          <div class="pd-row">${metric('Bounties',fmt(s.bounties))}${metric('Salvage',fmt(s.salvage))}${metric('Surveys',fmt(s.surveys))}${metric('Caches',fmt(s.caches))}</div>
          <div class="pd-row">${metric('Sites found',p.discoveries.length+' / '+sites.length)}${metric('Free-roam income',credits(s.freelance))}</div>
          ${p.recovered.length?'<span class="pd-sun">Ready to fit · '+p.recovered.map(id=>GEAR[id].name).join(', ')+'</span>':''}
          <b class="pd-label">Reputation</b>
          ${Object.entries(FACTIONS).map(([id,f])=>`<div class="pd-row"><span>${f.name}</span><b class="pd-ice">${standing(p.rep[id])} · ${signed(p.rep[id])}</b></div>`).join('')}
        </div>
        <div class="pd-card"><b class="pd-label">Recent receipts · Revision ${p.rev}</b>
          <div class="pd-journal" tabindex="0">${receipts.slice(-8).reverse().map(entry).join('')||'Your flights, orders and contracts will appear here.'}</div>
        </div>
      </div>
      <div class="pd-hold"><b class="pd-label">In transit · Scheduled freight</b>
      ${p.transit.map(t=>`<span>${GOODS[t.good].name} × ${t.qty} → ${PORTS[t.to].name}</span>`).join('')||'No freight in transit'}</div>
      <p>Local backup keeps one copy ${volatile?'until this page closes':'in this browser'}. You cannot roll back a pilot’s transactions. Export a file before moving the game.</p>`;
  }

  const sections={overview,intel,contracts,market,shipyard,outfit,log};
  if(tab!=='intel')delete prefs.source;
  const byId=id=>root.querySelector('#port-'+id);
  const go=id=>!busy&&selectTab(tab,id);
  const scroll=root.scrollTop;
  const lastReceipt=receipts.at(-1);
  const landing=message&&message===lastReceipt?.text?eventSummary(lastReceipt.action.events):'';
  const tips={
    market:'Buy and sell here. Compare resale prices by changing destination.',
    outfit:'Resupply refills every fitted magazine. Repairs restore hull integrity.',
    shipyard:'Your level tracks net worth, which can fall when you trade in a ship.',
  };
  root.innerHTML=`<div class="pd-deck">
    <div class="pd-mast">
      <div><b class="pd-label">Independent Pilot · Day ${p.day} · ${FACTIONS[here.faction].name}</b><h2>${here.name} <span>/ ${PLANETS[here.id].name}</span></h2></div>
      <div class="pd-row pd-stats">
        ${metric('Level '+levelOf(p),hull.name)}
        ${metric('Hull',p.hp+' / '+hull.hp)}
        ${metric('Hold',cargoUsed(p)+' / '+hull.cargo)}
        ${metric('Credits','<span class="pd-ice" id="port-credits">'+fmt(p.credits)+'</span>')}
      </div>
      ${button('exit','Menu',leave)}
    </div>
    <div role="navigation" aria-label="Port services" class="pd-tabs">
      ${Object.entries(TABS).map(([id,[name,path]])=>`<button data-tab="${id}" id="port-tab-${id}" ${tab===id?'aria-current="page"':''} ${busy?'disabled':''}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${name}</button>`).join('')}
    </div>
    <div class="pd-body">
      <div role="status" id="port-message">${volatile?'<b class="pd-sun">Session only · Export a backup in Logbook. </b>':''}${text(message||tips[tab]||'')}${landing?' · '+landing:''}
        <span class="pd-controls">↑ ↓ Focus · ← → Adjust · Shoulders switch tabs · Confirm once per order</span></div>
      ${sections[tab]()}
    </div>
  </div>`;
  if(!busy) {
    for(const [id,fn] of actions)byId(id).onclick=fn;
    for(const id of Object.keys(TABS))byId('tab-'+id).onclick=()=>selectTab(id,to);
    for(const marker of root.querySelectorAll('[data-stop]'))marker.onclick=()=>go(marker.dataset.stop);
    if(byId('destination'))byId('destination').onchange=e=>go(e.target.value);
    for(const key of ['density','handling','qty','source'])if(byId(key))byId(key).onchange=e=>{
      prefs[key]=e.target.value;
      if(key==='qty'||key==='source')go(to);
    };
    const last=prev&&document.getElementById(prev);
    const focus=last&&!last.disabled&&(!last.dataset.tab||tab===last.dataset.tab)?last:byId('tab-'+tab);
    focus.focus({preventScroll:true});
    root.scrollTop=prev&&focus===last?scroll:0;
  } else {
    for(const el of root.querySelectorAll('select'))el.disabled=true;
  }
  return busy?()=>{}:portControls(root,leave);
}
