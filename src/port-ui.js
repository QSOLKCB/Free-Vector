// SPDX-License-Identifier: Apache-2.0
// A dock is a view over a validated captain. Requests leave through perform()
// or depart(). Nothing in this module edits the captain, even for previews.
import {capitalPort,activeCapital,capacity} from './capital-ledger.js';
import {capitalYard} from './capital-yard.js';
import {SYSTEMS} from './stellar.js';
import {campaignBoard} from './sovereign-board.js';
import {jumpPanel,bindJump} from './jump-desk.js';
import {merchantPanel, merchantNav, merchantBrief, merchantArrival} from './merchant-desk.js';
import {readerEpochs} from './reader-epochs.js';
import {enterprisePanel, enterpriseNav, bindEnterprise} from './enterprise-desk.js';
import {industryPanel, industryCargo} from './industry-panel.js';
import {HULLS as CAPITAL} from './capital-hulls.js';
import { WORLDS } from './worlds.js';
import { ALL_PORTS as STATIONS, NETWORK_PORTS } from './orbital-economy.js';
import { networkFor } from './orbital-layout.js';
import { atRelay, departure, exchanges, laneBrief, orbitDiagram, orbitPanel, portAt } from './orbital-chart.js';
import { FACILITIES } from './remote-facilities.js';
import { systemPanel } from './system-chart.js';
import { COMMODITIES, fare, IMPORTS, lanesFor } from './network.js';
import { sitesFor } from './signals.js';
import { orbitalSites, stationFor } from './orbit.js';
import { PLANETS } from './planets.js';
import { createWorld } from './terrain.js';
import { confirmOrder } from './confirm.js';
import { portControls } from './port-controls.js';
import { CAPTAIN_KITS as KITS, hullsFor, fitStats } from './fleet.js';
import { sellers } from './fleet-ledger.js';
import { dealerPanel, serviceButtons } from './dealers.js';
import { mountPreview } from './ship-preview.js';
import { EVENT_PAY, MAX_EVENTS } from './career-data.js';
import {
  FACTIONS, cargoUsed, cargoFree, netWorth, levelOf,
  nextLevelAt, standing, priceAt, offers, transact,
} from './career.js';

const TABS = {
  overview: ['Concourse', 'M12 2 3 21l9-5 9 5Z'],
  intel: ['Rumours', 'M12 12 21 3M15 3A9.5 9.5 0 1 0 21 9M11 7a5 5 0 1 0 6 6'],
  contracts: ['Contracts', 'M7 5H4v16h16V5h-3M8 3h8v4H8zM8 12h8M8 16h6'],
  market: ['Market', 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5V14'],
  shipyard: ['Shipyard', 'M2 17l8-10 2-5 2 5 8 10-7-1 1 5-4-2-4 2 1-5z'],
  outfit: ['Outfitter', 'M3 6h6m4 0h8M9 4h4v4H9zM3 17h11m4 0h3M14 15h4v4h-4z'],
  log: ['Logbook', 'M4 3h16v18H4zM8 3v18M11 8h6M11 12h4'],
  system: ['System', 'M3 17Q0 14 10 8Q19 3 21 7Q24 10 14 16Q5 21 3 17M19 12a7 7 0 1 1 0-1Z'],
};
const localSites=id=>[...sitesFor(id),...orbitalSites(id)];
const totalSites=Object.keys(WORLDS).reduce((n,id)=>n+localSites(id).length,0);
const ORBIT_TAB=['Orbit','M19 12a7 7 0 1 1 0-1M5 12Q-2 23 15 14Q27 4 19 5M18 18l2 2'];
const activity = {survey:'Survey',cache:'Gear cache',salvage:'Salvage',bounty:'Bounty'};
function eventSummary(events) {
  if(!events?.length)return '';
  return Object.entries(activity).map(([kind,name])=>{
    const n=events.filter(e=>e.kind===kind).length;
    return n?name+' × '+n:'';
  }).filter(Boolean).join(' · ');
}
const preferences = new WeakMap();
const fmt = n => n.toLocaleString('en-AU');
const credits = n => fmt(n) + ' cr';
const signed = n => (n > 0 ? '+' : '') + fmt(n);
const metric = (label, value) => `<div><b class="pd-label">${label}</b><strong>${value}</strong></div>`;
const text = str => String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const span = (a,b) => (Math.hypot(...a.pos.map((v,i) => v-b.pos[i])) / 1000).toFixed(1) + ' km';
const distance = (a,b) => span(STATIONS[a],STATIONS[b]);
function select(id,label,items,value,locked = false) {
  const options = items.map(([key,name]) => `<option value="${key}" ${key === value ? 'selected' : ''}>${name}</option>`).join('');
  return `<label class="pd-label">${label}<select id="port-${id}" ${locked?'disabled':''}>${options}</select></label>`;
}

// The seven worlds can be previewed repeatedly while trading.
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
  let seed=Object.keys(PLANETS).indexOf(id)+1;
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

function preview(world,caption='Launch world') {
  const id=world.sky;
  const planet=PLANETS[id];
  return `<div class="pd-world" data-world="${id}" data-planet="${world.id}" aria-live="polite">
    <img alt="" src="${portrait(id)}">
    <div><b class="pd-label">${caption}</b>
      <strong class="pd-world-name">${text(planet.name)}</strong>
      <p>${text(planet.description)}</p>
    </div>
  </div>`;
}

// One north-up, non-authoritative shaded relief per seed, using the tactical
// map sampler. All positions and distances come from the flight registry.
const plot = ([x,,z]) => [272+x*.0076,176+z*.0076];
let relief;
function terrainImage(seed,world) {
  if (relief?.seed === seed && relief.world===world.id) return relief.src;
  const palette=PLANETS[world.sky];
  const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
  const rock=rgb(palette.rock), land=rgb(palette.land), sea=rgb(palette.sea);
  const sheet = document.createElement('canvas');
  const w = sheet.width = 272, h = sheet.height = 160;
  const ctx = sheet.getContext('2d'), img = ctx.createImageData(w,h);
  const {mapHeight} = createWorld(seed,undefined,world.id);
  const prior = new Float32Array(w);
  const base=[6,23,36], slope=[57,85,93];
  let k=0;
  for(let j=0;j<h;j++){
    let last=0;
    for(let i=0;i<w;i++){
      const y=mapHeight((i-136)/.0038,(j-88)/.0038);
      const grad=(i?y-last:0)+(j?y-prior[i]:0);
      const light=y===0?0:Math.max(.03,Math.min(1,.18+y/1600+grad/1450));
      for(let a=0;a<3;a++)img.data[k++]=world.id==='cinder'?
        base[a]+light*slope[a]:
        y===0?sea[a]*.32:rock[a]*.26+land[a]*light*.41;
      img.data[k++]=255;
      prior[i]=last=y;
    }
  }
  ctx.putImageData(img,0,0);
  relief={seed,world:world.id,src:sheet.toDataURL()};
  return relief.src;
}

function chart(p,to,systemWorld,surfaceOnly=false) {
  const world=systemWorld??WORLDS[p.world];
  if(p.network&&(NETWORK_PORTS[to]||to==='orbit'))return orbitDiagram(p,to);
  const ports=world.ports.map(id=>STATIONS[id]);
  const sites=sitesFor(world.id), relay=stationFor(world.id);
  const [u,v]=plot((to==='orbit'?relay:STATIONS[to]).pos);
  const [x,y]=systemWorld?[u,v]:plot((atRelay(p)?relay:STATIONS[p.station]).pos);
  const [a,b]=plot(relay.pos);
  const marker=surfaceOnly&&!p.berth?'':`<g transform="translate(${a} ${b})" class="${atRelay(p)?'pd-ice':to==='orbit'?'pd-sun':''}"
    ${!systemWorld&&!surfaceOnly&&!p.mission&&!atRelay(p)?'data-stop="orbit"':''}>
    <circle r="6" stroke="currentColor" stroke-width="2" fill="#051525"/>
    <ellipse rx="12" ry="3.5" transform="rotate(-27)" stroke="currentColor" fill="none"/>
    <text x="-17" y="3" text-anchor="end">Orbit · ${relay.pos[1]/1000} km</text>
  </g>`;
  const cavern=FACILITIES[world.id];
  let entrance='';
  if(cavern){
    const [a,b]=plot([cavern.x,0,cavern.z]);
    entrance=`<g transform="translate(${a} ${b})" fill="#bdd6ef">
      <path d="M-7 5L0 -7L7 5Z" fill="none" stroke="#bdd6ef" stroke-width="2"/>
      <text x="0" y="21" text-anchor="middle">${cavern.name}</text>
    </g>`;
  }
  function mark(port) {
    const [a,b]=plot(port.pos), here=!p.berth&&port.id===p.station, next=port.id===to;
    const left=port.id==='yard'||a>400;
    return `<g transform="translate(${a} ${b})" class="${here?'pd-ice':next?'pd-sun':''}" ${!systemWorld&&!p.mission&&!here?'data-stop="'+port.id+'"':''}>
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
    <image href="${terrainImage(p.seed,world)}" width="544" height="320"/>
    <rect width="544" height="320" fill="url(#pd-grid)"/>
    <path stroke="#a8f7fc" opacity=".44" fill="none" stroke-dasharray="2 4"
      d="${Object.values(lanesFor(world.id)).map(lane=>'M'+lane.map(id=>plot(STATIONS[id].pos).join(' ')).join('L')).join('')}"/>
    <path stroke="#ff9664" stroke-width="2.5" stroke-dasharray="7 3" d="M${x} ${y}L${u} ${v}" class="pd-course"/>
    ${entrance}${found.join('')}${ports.map(mark).join('')}${marker}
    <g class="pd-ice"><path fill="currentColor" d="M23 31l7-19 7 19-7-4z"/><text x="44" y="28">N</text>
      <path d="M20 293v5h38v-5" stroke="currentColor" fill="none"/><text x="67" y="300">5 km</text></g>
    </svg>`;
}

export function showPort(root,{
  player:p, tab='overview', to, message='', busy=false, volatile=false, surfaceOnly=false, canBookOrbit=true,
  perform, patrol, jump, canJump, sortie, canCampaign=true, depart, leave, selectTab, download, original, generationOne, preEnterprise, preCommand, preDevelopment, preRegion, restore, reset, backup, recover, receipts=[], portKey='N', key,
}) {
  const world=WORLDS[p.world], relay=stationFor(world.id), orbit=!!p.berth;
  const layout=p.network&&networkFor(p.world,p.seed), from=departure(p), service=atRelay(p);
  const base=service?{overview:TABS.overview,log:TABS.log}:TABS;
  const heavy=activeCapital(p);
  const duty={fleet:['Fleet','M2 19 12 3l10 16-10-4Z M3 7h3M18 7h3']};
  const current=p.jump&&SYSTEMS[p.jump.system];
  const remote=current&&current.id!=='reach';
  const transitOnly=remote||!!p.jump?.contract;
  const atlas={jump:['Atlas','M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3z']};
  const local=heavy?{...duty,log:TABS.log}:layout?{overview:TABS.overview,orbit:ORBIT_TAB,...base,
    ...(capitalPort(p)?duty:{}),
    ...(service?{}:{industry:['Industry','M3 19h18M4 16l1-9 6-4 8 3 2 8-6 2H4ZM5 7l8 3 6-4M13 10l2 6']})}:base;
  const dockTabs=transitOnly?{...atlas,log:TABS.log}:layout?{...local,...atlas}:local;
  const traders=layout?{merchant:['Traders','M3 7h12v10H3zM15 10h4l3 4v3h-7M7 7v10M11 7v10']}:{};
  const enterpriseTabs=layout?{enterprise:['Enterprise','M3 20V9l6 4V9l6 4 2-10h3l1 17H3ZM7 16v1m4-1v1m5-1v1']}:{};
  const tabs={...dockTabs,...enterpriseTabs,...traders,campaign:['Campaign','M4 3h16v18l-8-5-8 5ZM7 8h10M7 12h6']};
  if(!Object.hasOwn(tabs,tab))tab=transitOnly?'jump':heavy?'fleet':'overview';
  const tradePorts=layout?exchanges(world.id):[];
  const ports=world.ports.map(id=>STATIONS[id]).concat(tradePorts);
  const sites=localSites(world.id).concat(layout?.sites??[]);
  const here=portAt(p.world,from), hull=fitStats(p), job=p.mission, board=offers(p);
  const markets=ports.filter(stop=>stop!==here);
  const destinations=markets.filter(s=>!surfaceOnly||!NETWORK_PORTS[s.id]);
  to??=orbit?(here.partner??tradePorts[0]?.id??world.hub):'outpost';
  const canRelay=!surfaceOnly&&!service&&!job;
  const booking=p.merchant?.job;
  to=booking?.to??job?.to??((canRelay&&to==='orbit')||destinations.some(s=>s.id===to)?to:destinations[0].id);
  const climbing=to==='orbit'||!!NETWORK_PORTS[to];
  const prefs=preferences.get(root)??{density:'frontier',handling:'fv004',qty:'1'};
  // A survey marker belongs to one launch ticket. Replacing the captain
  // (including import, settlement and boarding) clears the preview.
  if(prefs.marker?.pilot!==p)delete prefs.marker;
  // Restore focus after the save operation temporarily sets the panel inert.
  const prev=prefs.pendingFocus||(root.contains(document.activeElement)?document.activeElement.id:'');
  delete prefs.pendingFocus;
  preferences.set(root,prefs);
  const actions=new Map();
  function button(id,label,action,why='',cls='',pressed) {
    actions.set(id,action);
    const hint=why?`title="${text(why)}"`:'';
    const toggle=pressed===undefined?'':`aria-pressed="${pressed}"`;
    return `<button type="button" class="${cls}" id="port-${id}" ${toggle} ${hint} ${busy||why?'disabled':''}>${label}</button>`;
  }
  function order(id,label,action,cls='',target=tab,route=to) {
    const trial=transact(p,action);
    return button(id,label,()=>{
      prefs.pendingFocus='port-'+id;
      perform(action,target,route);
    },trial.ok?'':trial.text,cls);
  }
  function destination(){
    const choices=destinations.map(s=>[s.id,(NETWORK_PORTS[s.id]?'Orbit · ':'')+s.name+' · '+span(here,s)]);
    if(canRelay)choices.push(['orbit','Orbit · '+relay.name+' · '+span(here,relay)]);
    return select('destination',job||booking?'Contract destination':'First bearing · '+text(portKey)+' cycles ports in flight',
      choices,to,!!(job||booking));
  }

  function services(){
    const finds=orbitalSites(p.world);
    return `<div class="pd-call"><b class="pd-label">Orbital service · ${relay.pos[1]/1000} km</b>
      <p>${layout?'Visit an exchange or shipyard for trade and contracts. Carriers depart from the surface.':'Dock at a surface gate for trade, fittings, contracts and carrier passage.'}</p>
      <div class="pd-row pd-links">
        ${serviceButtons({p,button,root,perform,tab,to})}
      </div>
    </div>
    <div class="pd-row pd-rates">${finds.map(s=>metric(activity[s.kind],p.discoveries.includes(s.id)?'Logged':s.name.split(' · ').at(-1))).join('')}</div>`;
  }

  function charter(){
    if(layout||p.version!==3)return '';
    return `<div class="oc-join">
      <div><b class="pd-label">Orbital Network · free charter</b>
        <p>Trade at 14 stations, fly lanes and unlock Industry to mine deposits.</p></div>
      ${button('charter','Join network →',()=>confirmOrder(root,'Join the Orbital Network?',
        'Keep your ship, credits, cargo and current berth. Connect 14 orbital markets permanently for this pilot at no cost. Export first to keep a copy for older game versions.',
        'Join for free',()=>perform({type:'charter'},'overview',job?.to??world.id+'West')))}
    </div>`;
  }

  function overview() {
    const next=portAt(p.world,to);
    const rumours=sites.filter(s=>!p.discoveries.includes(s.id));
    const lead=rumours.find(s=>s.port===here.id)??rumours.find(s=>s.port===to)??rumours[0];
    let cargo='';
    for(const [id,n] of Object.entries(p.cargo))if(n)cargo+=`<span>${COMMODITIES[id].name} × ${n}</span>`;
    if(p.industry)cargo+=industryCargo(p);
    if(job?.qty)cargo+=`<span class="pd-sun">${COMMODITIES[job.good].name} × ${job.qty} · sealed</span>`;
    if(booking?.qty&&booking.kind!=='refinery')cargo+=`<span class="pd-sun">${COMMODITIES[booking.good].name} × ${booking.qty} · sealed</span>`;
    return `<div class="pd-overview">
      <div class="pd-plot">
        ${preview(world,orbit?'Orbital berth':'Launch world')}
        ${chart(p,to,undefined,surfaceOnly)}
        <div class="pd-row pd-trace">
          ${metric('Docked',here.name)}<span class="pd-route">➝</span>${metric(climbing?'Orbit · '+next.pos[1]/1000+' km':world.regions[next.region],next.name)}
          ${metric('Distance',span(here,next))}
        </div>
      </div>
      <div class="pd-courseplan">
        ${destination()}
        <div class="pd-inline">
          ${select('density','Encounters',[['peaceful','Peaceful'],['frontier','Frontier'],['hostile','Hostile'],['warzone','Warzone']],prefs.density)}
          ${select('handling','Handling',[['fv004','FV-004 · fixed'],['classic-v1','Classic Atmospheric']],prefs.handling)}
        </div>
        ${booking?merchantBrief(booking,text,button,()=>selectTab('merchant',to)):service?services():job?`<div class="pd-call"><b class="pd-label">${job.kind} · booked · ${credits(job.reward)}</b>
          <strong>${job.name}</strong><p>${job.description} ${job.kind==='patrol'?'Includes a hostile even in Peaceful.':''}</p></div>`:
        NETWORK_PORTS[to]?`<div class="pd-call">
          <b class="pd-label">${next.family} · ${FACTIONS[next.faction].name}</b>
          <strong>${next.name} buys ${COMMODITIES[orbit?next.demand:next.importGood].name}</strong>
          <p>Current bid ${credits(priceAt(p,next.id,orbit?next.demand:next.importGood).sell)} per unit. Quotes change on arrival.</p>
          <div class="pd-row pd-links">${button('compare','Check prices →',()=>{prefs.compare=to;selectTab('market',to);})}
          ${button('details','Station details →',()=>{prefs.focus=to;selectTab('orbit',to);})}</div></div>`:
        climbing?`<div class="pd-call">
          <b class="pd-label">${orbit?'Service outpost':'Ascent'} · ${relay.name} · ${relay.pos[1]/1000} km</b>
          <p>Cross the lit ring to save, repair and resupply. ${layout?'Choose an exchange or shipyard for trade.':'Return to the surface for trade.'}</p>
          <p class="pd-ice">${[...orbitalSites(p.world),...(layout?.sites??[])].filter(s=>!p.discoveries.includes(s.id)).length} signals left in local space</p>
        </div>`:
          `<div class="pd-call">
            <b class="pd-label">${lead?STATIONS[lead.port].name+' · '+activity[lead.kind]:'Independent Pilot'}</b>
            <p>${lead?text(lead.hint):'All known sites found. Hunt raiders or compare trade routes.'}</p>
            <div class="pd-row pd-links">${button('intel','Rumours →',()=>{prefs.source=lead?.port;selectTab('intel',to);})}
            ${button('board','Contracts →',()=>selectTab('contracts',to))}
            ${button('network','System →',()=>selectTab('system',to))}</div>
          </div>
          <div class="pd-row pd-rates">${metric('Bounty',credits(EVENT_PAY.bounty))}${metric('Salvage',credits(EVENT_PAY.salvage))}${metric('Survey',credits(EVENT_PAY.survey))}</div>`}
        ${layout&&orbit&&climbing&&(!job||job.kind==='courier')?laneBrief(layout,from,to):''}
        <p>${surfaceOnly?'Logbook near capacity · '+(orbit?'Next landing must be at a surface gate.':'Surface flight only · 12 km ceiling.'):job?'Fly through the destination ring to dock and save. '+(job.kind!=='courier'?'Clear the objective first.':''):climbing?(orbit?'Hold your bearing for a direct approach.':'Climb through the clouds. Cross the lit ring to dock.'):orbit?'Fly through the selected surface gate to save your return.':'Select Orbit under First bearing to climb into space. Dock at any ring to save.'}</p>
        ${prefs.marker?`<div class="pd-row pd-call">
          <b class="pd-label">Mining waypoint · ${text(prefs.marker.site.name)}</b>
          <p>Steer to this signal after launch. The port bearing stays separate.</p>
          ${button('unplot','Clear waypoint',()=>{delete prefs.marker;go(to);})}
        </div>`:''}
        ${button('depart',(job?'Launch · '+next.name:orbit?(climbing?'Launch · ':'Descend · ')+next.name:climbing?'Launch to orbit':'Take off &amp; roam')+'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 19 18 6M7 6h11v11"/></svg>',()=>depart(to,prefs.density,prefs.handling,prefs.marker?.site.id),'','primary')}
        ${charter()}
        ${tabs.industry&&!prefs.marker?`<div class="oc-join">
          <div><b class="pd-label">The Prospector</b>
            <p>${p.industry?'Survey deposits, sell ore or collect finished orders.':'Fit a cutter, mine your first seam and refine the haul.'}</p></div>
          ${button('prospector','Industry →',()=>selectTab('industry',to))}
        </div>`:''}
      </div>
    </div>
    <div class="pd-row pd-hold"><b class="pd-label">Manifest</b>${cargo||'Hold empty'}<span>${cargoFree(p)} free</span></div>`;
  }

  function intel() {
    const source=ports.find(s=>s.id===prefs.source)??here;
    // The relay's discoveries remain filed with its sponsoring surface
    // station. Give the new signals their own reporting desks for browsing.
    const reports=sites.filter(site=>layout?.sites.includes(site)?
      source.id===tradePorts[site.kind==='salvage'?0:1].id:site.port===source.id);
    const area=s=>NETWORK_PORTS[s.id]?'Orbit · '+s.family:world.regions[s.region];
    const found=site=>p.discoveries.includes(site.id);
    const count=reports.filter(found).length;
    const stock=Object.values(hullsFor(p)).filter(h=>sellers(p,h).includes(source.id))
      .map(h=>h.name+' · '+h.role);
    return `<div class="pd-row pd-title">
      <div><strong>${source.name} · ${count} / ${reports.length} found</strong>
        <p>${area(source)} · Fly through a signal to claim it in open flight.</p></div>
      <div class="pd-row">${select('source','Rumours from',ports.map(s=>[s.id,s.name+' · '+area(s)]),source.id)}
        ${!job?button('plot',source===here?'Prepare flight →':'Set bearing →',()=>selectTab('overview',source===here?to:source.id),
          surfaceOnly&&NETWORK_PORTS[source.id]&&source!==here?'Logbook near capacity. Surface destinations only.':''):''}
      </div>
    </div>
    <div class="pd-grid pd-rumours">${reports.map(site=>{
      const done=found(site);
      const kit=KITS[site.gear];
      const prize=kit?(done?kit.name:kit.maker+' · '+kit.slot):credits(EVENT_PAY[site.kind]);
      return `<div class="pd-card ${done?'pd-fitted':''}">
        <div class="pd-row"><b class="pd-label">${done?'Found · '+text(site.name):activity[site.kind]}</b>
          <b class="${done?'pd-ice':'pd-sun'}">${prize}</b></div>
        <p>${text(site.hint)}</p>
        ${layout?.sites.includes(site)?'<p class="pd-ice">Select the signal on the tactical map above 10 km. '+
          (site.kind==='survey'?'Slow below 500 m/s to scan the dark telescope.':'Fly beneath the lost hauler at 23.5 km.')+'</p>':''}
      </div>`;
    }).join('')}</div>
    <p><b class="pd-ice">${source.name} shipyard</b> · ${stock.join(' / ')}</p>
      <p>Fly without a contract for bounties and salvage. Dock to bank up to ${MAX_EVENTS} finds per flight, subject to port funds. Fit recovered gear free on a compatible ship at an outfitter. Each named site pays once.</p>`;
  }

  function contracts() {
    const list=job?[job]:board;
    if(booking)return merchantBrief(booking,text,button,()=>selectTab('merchant',to));
    const link=tabs.merchant?`<div class="pd-row"><p>Funded orbital freight and convoy protection</p>
      ${button('traders','Traders →',()=>selectTab('merchant',to))}</div>`:'';
    if(!list.length)return link+'<p>No funded jobs here. Trade with the station or try another port.</p>';
    return `${link}<div class="pd-row pd-title"><strong>${job?'Active contract':'Local contracts'}</strong>
      <span>${job?'The route is reserved until delivery or cancellation.':'One assignment per flight. Payment follows docking.'}</span></div>
      <div class="pd-grid">${list.map((j,i)=>{
        const take={type:'accept',id:j.id}, reason=!job&&(orbit&&!canBookOrbit?
          {ok:false,text:'Logbook near capacity. Reserve space for delivery and descent.'}:transact(p,take));
        return `<div class="pd-card">
          <div class="pd-row"><b class="pd-label">${j.kind} · ${FACTIONS[j.faction].name}</b><strong class="pd-sun">${credits(j.reward)}</strong></div>
          <strong>${j.name}</strong>
          <p>${j.description} ${j.kind==='patrol'?'Includes combat in Peaceful.':''}</p>
          <div class="pd-row pd-last"><span>${STATIONS[j.to].name} · ${orbit?'Orbit':world.regions[STATIONS[j.to].region]} · ${distance(here.id,j.to)}</span>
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
    // A price comparison is never a new local bearing or a travel order.
    const others=Object.values(WORLDS).filter(w=>w.id!==world.id&&!orbit);
    const destinations=markets.concat(others.map(w=>STATIONS[w.hub]));
    const target=destinations.find(s=>s.id===(prefs.compare??to))??destinations[0],remote=target.world!==world.id;
    const compare=select('destination','Compare resale at',[
      ...markets.map(s=>[s.id,(NETWORK_PORTS[s.id]?'Orbit · ':'')+s.name+' · '+distance(here.id,s.id)]),
      ...others.map(w=>[w.hub,w.name+' · '+STATIONS[w.hub].name]),
    ],target.id);
    const conditions=remote?
      'Carrier fare with current cargo '+credits(fare(p,target.world))+'. '+(job?'Complete or cancel your local job to travel.':''):
      'Local flight · no fare. Prices may change on docking.';
    const lanes=lanesFor(world.id);
    function route(good) {
      if(NETWORK_PORTS[here.id]){
        if(good===here.product)return here.name+' → '+STATIONS[here.partner].name;
        if(good===here.demand)return 'In demand from '+STATIONS[here.partner].name;
        if(good===here.importGood)return 'Surface imports wanted here';
      }
      if(NETWORK_PORTS[target.id]&&[target.demand,target.importGood].includes(good))return 'In demand at '+target.name;
      const lane=lanes[good]?.map(id=>STATIONS[id].name).join(' → ');
      const demand=ports.filter(s=>IMPORTS[s.id]===good).map(s=>s.name).join(', ');
      return demand?'Import demand · '+demand:lane??'Offworld supply';
    }
    return `<div class="pd-row pd-title"><div><strong>Commodity exchange</strong>
      <p>${credits(p.markets[here.id].credits)} station funds · ${cargoFree(p)} free hold</p></div>
      <div class="pd-row">${compare}${select('qty','Trade size',['1','2','5','10'].map(n=>[n,n+' unit'+(n==='1'?'':'s')]),prefs.qty)}</div></div>
      <div class="pd-table"><table>
      <thead><tr><th>Commodity</th><th>Stock</th><th>Held</th><th>Buy × ${qty}</th><th>Sell × ${qty}</th><th>Resale / unit</th><th>Gain / unit</th></tr></thead>
      <tbody>${Object.entries(COMMODITIES).map(([good,g])=>{
        const {buy,sell,event}=priceAt(p,here.id,good), resale=priceAt(p,target.id,good).sell;
        return `<tr>
          <td>${g.name}${event?' <span class="pd-sun">'+event+'</span>':''}
            <em>${route(good)}</em>
          </td>
          <td>${p.markets[here.id].stock[good]}</td><td class="pd-ice">${p.cargo[good]??0}</td>
          <td>${order('buy-'+good,'Buy '+credits(qty*buy),{type:'buy',good,qty})}</td>
          <td>${order('sell-'+good,'Sell '+credits(qty*sell),{type:'sell',good,qty})}</td>
          <td>${fmt(resale)}</td><td class="${resale>buy?'pd-ice':''}">${signed(resale-buy)}</td>
        </tr>`;
      }).join('')}</tbody></table></div>
      <div class="pd-row"><p>Gain uses today’s quote at ${target.name} before travel costs. ${conditions}</p>
        ${remote?button('carrier','View passage →',()=>{prefs.world=target.world;selectTab('system',to);}):
          layout&&!job&&(!surfaceOnly||!NETWORK_PORTS[target.id])?button('course','Plot '+target.name+' →',()=>selectTab('overview',target.id)):''}
      </div>`;
  }

  const dealer=()=>dealerPanel({p,tab,to,prefs,button,perform,selectTab,root,text});

  function log() {
    const next=nextLevelAt(p), s=p.stats;
    const editions=readerEpochs(p);
    const readers=k=>editions[k].length?' · v'+editions[k].join(' / v'):'';
    function entry(r) {
      const lines=eventSummary(r.action.events);
      return `<p title="${text(r.id)}">${text(r.text)}${lines?'<br><span class="pd-ice">'+lines+'</span>':''}</p>`;
    }
    return `<div class="pd-row pd-title"><strong>Independent Pilot · Level ${levelOf(p)}</strong><div class="pd-row">
      ${button('backup','Back up locally',backup)}${button('recover','Restore local',recover)}
      ${button('export','Export save',download)}${original?button('original','Export original',original):''}${generationOne?button('generation-one','Export Generation I',generationOne):''}${preEnterprise?button('pre-enterprise','Export pre-enterprise',preEnterprise):''}${preCommand?button('pre-command','Export pre-command'+readers('command'),preCommand):''}${preDevelopment?button('pre-development','Export pre-development'+readers('development'),preDevelopment):''}${preRegion?button('pre-region','Export pre-regions'+readers('regional'),preRegion):''}${button('import','Import file',restore)}${button('reset','New pilot',reset)}</div></div>
      <div class="pd-grid">
        <div class="pd-card">
          <div class="pd-row">${metric('Net worth',credits(netWorth(p)))}${metric('Peak worth',credits(p.peakWorth))}${metric('Next level',next?credits(next):'Maximum')}${metric('Markets visited',p.visited.length+' / '+Object.keys(p.markets).length)}</div>
          <div class="pd-row">${metric('Flights',fmt(s.flights))}${metric('Contracts',fmt(s.missions))}${metric('Kills',fmt(s.kills))}${metric('Units sold',fmt(s.trades))}</div>
          <div class="pd-row">${metric('Bounties',fmt(s.bounties))}${metric('Salvage',fmt(s.salvage))}${metric('Surveys',fmt(s.surveys))}${metric('Caches',fmt(s.caches))}</div>
          <div class="pd-row">${metric('Sites found',p.discoveries.length+' / '+(totalSites+(layout?Object.keys(WORLDS).length*layout.sites.length:0)))}${metric('Free-roam income',credits(s.freelance))}</div>
          ${p.recovered.length?'<span class="pd-sun">Ready to fit · '+p.recovered.map(id=>KITS[id].name).join(', ')+'</span>':''}
          <b class="pd-label">Reputation</b>
          ${Object.entries(FACTIONS).map(([id,f])=>`<div class="pd-row"><span>${f.name}</span><b class="pd-ice">${standing(p.rep[id])} · ${signed(p.rep[id])}</b></div>`).join('')}
        </div>
        <div class="pd-card"><b class="pd-label">Recent receipts · Revision ${p.rev}</b>
          <div class="pd-journal" tabindex="0">${receipts.slice(-8).reverse().map(entry).join('')||'Your flights, orders and contracts will appear here.'}</div>
        </div>
      </div>
      <div class="pd-hold"><b class="pd-label">In transit · Scheduled freight</b>
      ${p.transit.map(t=>`<span>${COMMODITIES[t.good].name} × ${t.qty} → ${STATIONS[t.to].name}</span>`).join('')||'No freight in transit'}</div>
      <p>Local backup keeps one copy ${volatile?'until this page closes':'in this browser'}. You cannot roll back a pilot’s transactions. Export a file before moving the game.</p>`;
  }

  const system=()=>systemPanel({p,to,prefs,root,button,select,selectTab,perform,preview,chart,metric,text});
  const industry=()=>industryPanel({p,key,to,prefs,root,button,select,selectTab,perform,metric,text,markets,surfaceOnly});
  const jumpSection=()=>jumpPanel({root,p,prefs,to,button,select,selectTab,perform,jump,canJump,
    canLaunch:!surfaceOnly,metric,text});
  const campaign=()=>campaignBoard({p,root,prefs,to,button,selectTab,perform,sortie,canCampaign,text,key,message,receipts});
  const merchant=()=>merchantPanel({p,prefs,root,to,button,select,selectTab,perform,text,metric,tabs,canBookOrbit,surfaceOnly});
  const enterprise=()=>enterprisePanel({p,prefs,root,to,button,select,selectTab,perform,text,metric,tabs,receipts,surfaceOnly});
  const sections={enterprise,merchant,campaign,jump:jumpSection,industry,fleet:()=>capitalYard({root,p,button,select,perform,patrol,prefs,canLaunch:heavy?canBookOrbit:!surfaceOnly}),overview,intel,contracts,market,shipyard:dealer,outfit:dealer,log,system,
    orbit:()=>orbitPanel({p,prefs,to,button,select,selectTab,metric,surfaceOnly})};
  if(tab!=='campaign')delete prefs.caseView;
  if(tab!=='orbit')delete prefs.focus;
  if(tab!=='shipyard')delete prefs.inspect;
  if(tab!=='outfit')delete prefs.item;
  if(tab!=='intel')delete prefs.source;
  if(tab!=='market')delete prefs.compare;
  if(tab!=='merchant')delete prefs.merchantLane;
  const byId=id=>root.querySelector('#port-'+id);
  const go=id=>!busy&&selectTab(tab,id);
  const scroll=root.scrollTop, rosterTop=byId('tab-'+tab)?.hasAttribute('aria-current')?byId('roster')?.scrollTop:0;
  const lastReceipt=receipts.at(-1);
  const landing=message&&message===lastReceipt?.text?eventSummary(lastReceipt.action.events):'';
  const tips={
    enterprise:'Enterprise · Flight plan brings together cargo, crews, sites and tenders. Use Accounts for funding and recovery.',
    merchant:'Merchant Network · Dock to advance commercial time. Inspect funded routes, cargo and receipts.',
    campaign:'Optional campaign · Save each operation on extraction. Keep trading between assignments.',
    jump:'Plot a route • Fly through the gate • Dock at the far station to save.',
    industry:'Explore without a flight contract. Dock to record extraction and keep your haul. Loose ore is lost on landing.',
    fleet:'Choose your ship. Press Map during the sortie for tactical orders and recovery guidance.',
    overview:capitalPort(p)&&!job?(p.station==='cinderEast'?'Atlas · Plot a jump to Lyra. Fleet · Board a heavy ship or fly for the carrier.':'Fleet · Take a carrier assignment or inspect heavy ships at the external mooring.'):job?'Check the contract and follow your assigned bearing.':orbit?'Orbital berth · Choose a surface approach or launch to explore local space.':'Choose a first bearing, then fly anywhere. Dock to save your earnings.',
    orbit:'Inspect a station, compare services and set a bearing. Keep flying after lane exit until you cross the docking ring.',
    intel:'Check rumours from any port for survey leads and equipment caches.',
    contracts:'Choose an optional job or launch from Concourse for freelance work.',
    market:'Buy and sell here. Compare resale prices by changing destination.',
    outfit:'Select equipment to inspect. Store fittings and magazines in a local locker.',
    shipyard:'Inspect any ship. Trade in your hull or keep it here with its fittings.',
    system:'System chart · Any surface port can book an instant carrier transfer. Only your active ship and personal cargo travel.',
    log:'Export save before moving the game. Import file in the new copy. An older logbook cannot rewind the same active pilot.',
  };
  if(!p.rev&&from==='pad')
    tips.overview='First job? Choose Contracts → Priority freight, or fly freely. Cross a service ring to save. Campaign is optional.';
  root.innerHTML=`<div class="pd-deck${sections[tab]===dealer?' yd-deck':''}">
    ${tabs.merchant?merchantNav+enterpriseNav:''}
    <div class="pd-mast">
      <div><b class="pd-label">Independent Pilot · Day ${p.day} · ${remote?current.name:FACTIONS[STATIONS[p.station].faction].name}</b><h2>${remote?current.station.name:here.name} <span>/ ${remote?current.body:world.name}</span></h2></div>
      <div class="pd-row pd-stats">
        ${metric('Level '+levelOf(p),heavy?CAPITAL[heavy.hull].name:hull.name)}
        ${metric('Hull',heavy?heavy.hp+' / '+CAPITAL[heavy.hull].hp:p.hp+' / '+hull.hp)}
        ${heavy?metric('Convoy lots',capacity(heavy)):metric('Hold',cargoUsed(p)+' / '+hull.cargo)}
        ${metric('Credits','<span class="pd-ice" id="port-credits">'+fmt(p.credits)+'</span>')}
      </div>
      ${button('exit','Menu',leave)}
    </div>
    <div role="navigation" aria-label="Port services" class="pd-tabs cs-tabs${tabs.jump?' jump-tabs':''}${tabs.industry?' in-tabs':''}${heavy?' fy-active':capitalPort(p)?' fy-tabs':layout?' oc-tabs':''}" data-count="${Object.keys(tabs).length}" style="--count:${Object.keys(tabs).length}">
      ${Object.entries(tabs).map(([id,[name,path]])=>`<button data-tab="${id}" id="port-tab-${id}" ${tab===id?'aria-current="page"':''} ${busy?'disabled':''}>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${name}</button>`).join('')}
    </div>
    <div class="pd-body">
      <div role="status" id="port-message">${volatile?'<b class="pd-sun">Session only · Export a backup in Logbook. </b>':''}${text(message||tips[tab]||'')}${landing?' · '+landing:''}
        ${p.merchant&&message===lastReceipt?.text?merchantArrival(p,lastReceipt,text):''}
        <span class="pd-controls">D-pad ↑ ↓ Focus · ← → Adjust · Shoulders switch tabs · Confirm once per order</span></div>
      ${sections[tab]()}
    </div>
  </div>`;
  if(!busy) {
    if(tab==='enterprise')bindEnterprise(root,prefs,()=>go(to));
    if(tab==='jump')bindJump(root,prefs,()=>go(to));
    for(const [id,fn] of actions)byId(id).onclick=fn;
    for(const id of Object.keys(tabs))byId('tab-'+id).onclick=()=>selectTab(id,to);
    for(const marker of root.querySelectorAll('[data-stop]'))marker.onclick=()=>go(marker.dataset.stop);
    for(const node of root.querySelectorAll('[data-node]'))node.onclick=()=>{
      prefs.focus=node.dataset.node;
      go(to);
    };
    if(byId('destination'))byId('destination').onchange=e=>{
      if(tab==='market'){
        prefs.compare=e.target.value;
        go(to);
      } else go(e.target.value);
    };
    for(const orb of root.querySelectorAll('[data-destination]'))orb.onclick=()=>{
      prefs.world=orb.dataset.destination;
      go(to);
    };
    for(const key of ['density','handling','qty','source','world','focus','deposit','lots','buyer','merchantLane','merchantGood','merchantWork'])if(byId(key))byId(key).onchange=e=>{
      prefs[key]=e.target.value;
      if(key!=='density'&&key!=='handling')go(to);
    };
    for(const key of ['duty','challenge'])if(byId(key))byId(key).onchange=e=>{prefs[key]=e.target.value;};
    if(byId('roster')){
      const selected=root.querySelector('.yd-selected');
      selected.setAttribute('aria-current','true');
      byId('roster').scrollTop=rosterTop??0;
      selected.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    const last=prev&&document.getElementById(prev);
    const focus=last&&!last.disabled&&(!last.dataset.tab||tab===last.dataset.tab)?last:byId('tab-'+tab);
    focus.focus({preventScroll:true});
    root.scrollTop=prev&&focus===last?scroll:0;
    if((tab==='industry'||tab==='jump'||tab==='campaign'||tab==='merchant'||tab==='enterprise')&&focus===last)focus.scrollIntoView({block:'nearest',inline:'nearest'});
  } else {
    for(const el of root.querySelectorAll('select'))el.disabled=true;
  }
  const canvas=byId('preview');
  let dispose;
  if(canvas){
    try{dispose=mountPreview(canvas,canvas.dataset.hull);}
    catch{
      const notice=document.createElement('p');
      notice.textContent='3D inspection unavailable. Dealer services remain active.';
      canvas.replaceWith(notice);
    }
  }
  const unbind=busy?null:portControls(root,leave);
  return ()=>{dispose?.();unbind?.();};
}
