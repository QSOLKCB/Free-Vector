// SPDX-License-Identifier: Apache-2.0
// Local north-up chart. Use the exact layout in metres. A distinct symbol
// for a lane aperture keeps it separate from a docking gate or a carrier.
import {stationFor} from './orbit.js';
import {WORLDS} from './worlds.js';
import {networkFor,directedLane} from './orbital-layout.js';
import {NETWORK_PORTS,ALL_PORTS as desks} from './orbital-economy.js';
import {COMMODITIES,priceAt} from './network.js';
import {FACTIONS,standing} from './career.js';
import {hullsFor,kitsFor,CAPTAIN_HULLS,CAPTAIN_KITS} from './fleet.js';
import {sellers} from './fleet-ledger.js';

export const atRelay=p=>!!p.berth&&!NETWORK_PORTS[p.station];
export const departure=p=>atRelay(p)?'orbit':p.station;
export const portAt=(world,id)=>id==='orbit'?stationFor(world):desks[id];
export const exchanges=world=>Object.values(NETWORK_PORTS).filter(s=>s.world===world);
const km=d=>(d/1000).toFixed(1)+' km';
const money=n=>n.toLocaleString('en-AU')+' cr';
const span=(a,b)=>km(Math.hypot(...a.pos.map((x,i)=>x-b.pos[i])));
const goodName=id=>COMMODITIES[id].name;

// Previews and quoted margins are local reads. No grant, reservation,
// random draw or flight command can originate inside the diagram.
export function orbitDiagram(p,focus,interactive=false){
  const layout=networkFor(p.world,p.seed), relay=stationFor(p.world);
  const here=departure(p);
  const project=([x,,z])=>[272+(x-relay.pos[0])*.0065,271+(z-relay.pos[2])*.0065];
  const routes=layout.lanes.map(({from,to,start,end})=>{
    const active=here===from&&focus===to||here===to&&focus===from;
    const [x,y]=project(start),[u,v]=project(end);
    return `<g class="${active?'oc-lit':'oc-idle'}">
      <path d="M${x} ${y}L${u} ${v}" stroke-width="5" opacity=".22"/>
      <path d="M${x} ${y}L${u} ${v}" stroke-dasharray="6 4" class="${active?'pd-course':''}" stroke-width="1.5"/>
      <circle cx="${x}" cy="${y}" r="3.2"/><circle cx="${u}" cy="${v}" r="3.2"/>
    </g>`;
  });
  const gate=(id,side)=>{
    const s=portAt(p.world,id),[x,y]=project(s.pos);
    const anchor=side<0?'end':side>0?'start':'middle';
    const chosen=focus===id;
    const symbol=side===0?'<ellipse rx="11" ry="6" transform="rotate(-25)"/>':
      side<0?'<path d="M0 -10 10 0 0 10-10 0Z"/>':'<path d="M-9 -5 0 -10 9 -5 9 5 0 10 -9 5Z"/>';
    return `<g class="${here===id?'pd-ice':chosen?'pd-sun':''}" transform="translate(${x} ${y})"
      ${interactive?'data-node="'+id+'"':''}>
      <rect x="${side<0?-202:-17}" y="-15" width="${side?220:34}" height="32" fill="transparent"/>
      <g stroke="currentColor" stroke-width="2" fill="#041425">${symbol}</g>
      <circle r="3" fill="currentColor"/>
      ${chosen?'<circle r="15" stroke="currentColor" fill="none"/>':''}
      <text x="${side*21}" y="${side?-1:29}" text-anchor="${anchor}">${s.name}</text>
      <text x="${side*21}" y="${side?14:43}" class="oc-unit" text-anchor="${anchor}">${here===id?'DOCKED · ':''}${km(s.pos[1])}</text>
    </g>`;
  };
  const [fx,fy]=project(layout.field.pos);
  const marks=layout.rocks.map(r=>{
    const [x,y]=project(r.pos);
    return `<circle cx="${x}" cy="${y}" r="${Math.max(.85,r.radius*.0065)}" fill="#ebaf8b" opacity=".78"/>`;
  });
  const found=layout.sites.filter(site=>p.discoveries.includes(site.id)).map(site=>{
    const [x,y]=project(site.pos);
    return `<path transform="translate(${x} ${y})" d="M-5 0 0 4 5-4" fill="none" stroke="#84ffce" stroke-width="2"><title>${site.name}</title></path>`;
  });
  return `<svg viewBox="0 0 544 320" class="pd-chart oc-chart" aria-hidden="true">
    <defs><pattern id="oc-grid" width="32.5" height="32.5" patternUnits="userSpaceOnUse">
      <path d="M32.5 0H0V32.5" fill="none" stroke="#7bdefa" opacity=".18"/></pattern></defs>
    <rect width="544" height="320" fill="url(#oc-grid)"/>
    <path d="M-30 357Q272 157 574 357" fill="none" stroke="#82c7f1" stroke-width="56" opacity=".05"/>
    <path d="M-30 338Q272 138 574 338" fill="none" stroke="#82c7f1" opacity=".32"/>
    <text x="15" y="20" class="oc-unit">N ↑ · LOCAL SPACE</text>
    <path d="M441 19H473.5" stroke="#96efff" stroke-width="2"/><text x="482" y="22" class="oc-unit">5 km</text>
    <rect x="${fx-layout.field.half[0]*.0065}" y="${fy-layout.field.half[2]*.0065}"
      width="${layout.field.half[0]*.013}" height="${layout.field.half[2]*.013}" fill="#e26937" opacity=".15"/>
    ${marks.join('')}${routes.join('')}${found.join('')}
    <path d="M${fx+18} ${fy}l58 -23h130" stroke="#ff9368" fill="none"/>
    <g class="pd-sun"><text x="${fx+76}" y="${fy-29}">${layout.field.name}</text>
      <text x="${fx+76}" y="${fy-9}" class="oc-unit">ROCKS · ${km(layout.field.pos[1])}</text></g>
    <text x="17" y="296" class="oc-unit">○ Lane apertures</text>
    ${gate(layout.stations[0].id,-1)}${gate(layout.stations[1].id,1)}${gate('orbit',0)}
  </svg>`;
}

export function laneBrief(layout,from,to){
  const lane=directedLane(layout,from,to);
  if(!lane)return '';
  const gate=portAt(layout.world,from);
  return `<div class="oc-guide"><b class="pd-label">Trade lane · ${km(lane.length)} · no toll</b>
    <p>Hold boost through the entry hoop ${span(gate,{pos:lane.start})} ahead. Brake or steer away to leave. Fly through the station ring to dock.</p></div>`;
}

export function orbitPanel({p,prefs,to,button,select,selectTab,metric,surfaceOnly}){
  const layout=networkFor(p.world,p.seed);
  const ids=[...layout.stations.map(s=>s.id),'orbit'];
  const origin=departure(p),here=portAt(p.world,origin);
  const choice=[prefs.focus,to].find(id=>ids.includes(id))??ids.find(id=>id!==origin);
  const node=portAt(p.world,choice), same=choice===origin;
  const market=NETWORK_PORTS[choice], fund=market&&p.markets[choice];
  const faction=desks[market?choice:node.hub].faction;
  const target=ids.map(id=>{
    const s=portAt(p.world,id);
    return [id,s.name+(id===origin?' · docked':' · '+span(here,s))];
  });
  const residents=market?[...p.hangar.filter(v=>v.station===choice).map(v=>CAPTAIN_HULLS[v.hull].name),
    ...p.locker.filter(v=>v.station===choice).map(v=>CAPTAIN_KITS[v.id].name)]:[];
  function trade(){
    if(!market)return `<div class="pd-call"><b class="pd-label">Service outpost</b>
      <p>Repairs, magazines and bounty settlement. Fly to the exchange or shipyard for markets, contracts and dealers.</p></div>`;
    const {product,demand,importGood}=market;
    const bid=id=>money(priceAt(p,choice,id).sell);
    const list=table=>Object.values(table).filter(item=>sellers(p,item).includes(choice)).map(item=>item.name).join(' · ');
    const names=list(hullsFor(p)),items=list(kitsFor(p));
    return `<div class="pd-call oc-book"><div class="pd-row"><b class="pd-label">Prices today · per unit</b><b>${money(fund.credits)} reserve</b></div>
      <div class="pd-row"><span>${goodName(product)} × ${fund.stock[product]}</span><b class="pd-ice">Buy ${money(priceAt(p,choice,product).buy)}</b></div>
      ${[importGood,demand].map(id=>`<div class="pd-row"><span>${goodName(id)}</span><b>Sell ${bid(id)}</b></div>`).join('')}
      <p>Send ${goodName(product)} to ${desks[market.partner].name}. Recheck bids after landing.</p></div>
      <div class="oc-stock"><p><b>Hangar</b> · ${names||'Storage only'}</p>
        <p><b>Fittings</b> · ${items||'Repairs and resupply'}</p>
        ${residents.length?'<p><b>Stored here</b> · '+residents.join(' · ')+'</p>':''}</div>`;
  }
  const locked=surfaceOnly?'Logbook near capacity. Only surface destinations remain.':
    p.mission&&p.mission.to!==choice?'Finish or cancel the current assignment to change bearing.':'';
  return `<div class="pd-overview oc-overview">
    <div class="pd-plot">
      <div class="oc-heading"><b class="pd-label">${WORLDS[p.world].name} / Orbital signals</b><strong>${layout.field.name}</strong>
        <p>Above 10 km, select signals on the tactical map in open flight. Find the lost hauler in the amber belt at 23.5 km. Slow below 500 m/s to scan the dark telescope.</p></div>
      ${orbitDiagram(p,choice,true)}
      <div class="pd-row pd-trace">${metric('From',here.name)}${metric('Altitude',km(node.pos[1]))}${metric('Range',span(here,node))}</div>
    </div>
    <div class="pd-courseplan">
      ${select('focus','Inspect orbital facility',target,choice)}
      <div class="pd-row"><b>${FACTIONS[faction].name}</b><span class="pd-ice">${standing(p.rep[faction])} · ${p.rep[faction]}</span></div>
      ${trade()}
      ${same||locked?'':p.mission&&p.mission.kind!=='courier'?'<p>Clear the contract objective before using a trade lane.</p>':laneBrief(layout,origin,choice)}
      ${locked&&!same?'<p class="pd-sun">'+locked+'</p>':''}
      <div class="pd-row pd-links">
        ${market&&!atRelay(p)?button('prices',same?'Open market':'Compare all prices',()=>{prefs.compare=same?market.partner:choice;selectTab('market',to);}):''}
        ${button('bearing',same?'Back to Concourse':'Set bearing →',()=>selectTab('overview',same?to:choice),same?'':locked,'primary')}
      </div>
    </div>
  </div>`;
}
