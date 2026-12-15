// SPDX-License-Identifier: Apache-2.0
// Schematic carrier links. Positions on this diagram are not orbital coordinates.
// This module projects the same read-only ticket used by the local services.
import {MATERIALS} from './industry.js';
import { WORLDS } from './worlds.js';
import { ALL_PORTS as STATIONS } from './orbital-economy.js';
import { networkFor } from './orbital-layout.js';
import { PLANETS } from './planets.js';
import { sitesFor } from './signals.js';
import { orbitalSites, stationFor } from './orbit.js';
import { COMMODITIES, fare, priceAt } from './network.js';
import { CAPTAIN_HULLS as FLEET, CAPTAIN_KITS as KITS } from './fleet.js';
import { transact } from './career.js';
import { confirmOrder } from './confirm.js';

const worlds=Object.values(WORLDS);
const money=x=>x.toLocaleString('en-AU')+' cr';

function diagram(current,target) {
  const x=id=>75+150*worlds.findIndex(w=>w.id===id);
  const from=x(current),to=x(target);
  function body(w,i) {
    const look=PLANETS[w.sky];
    const r=[19,14,16,18,20,15,17][i];
    const state=current===w.id?'pd-ice':target===w.id?'pd-sun':'';
    const band=look.style==='rings'?'<ellipse rx="33" ry="7" transform="rotate(-20)" fill="none" stroke="#ffc894" stroke-width="3"/>':'';
    const moon=look.style==='twins'?'<circle cx="22" cy="-9" r="3" fill="#c4b7ff"/><circle cx="19" cy="-16" r="2" fill="#ffcfcd"/>':'';
    return `<g class="${state}" transform="translate(${x(w.id)} 47)" data-destination="${w.id}">
      <defs><radialGradient id="orb-${w.id}" cx=".24" cy=".22" r=".85">
        <stop stop-color="${look.accent}"/><stop offset=".38" stop-color="${look.land}"/>
        <stop offset=".7" stop-color="${look.sky}"/><stop offset="1" stop-color="#010915"/>
      </radialGradient></defs>
      <rect x="-70" y="-42" width="140" height="92" fill="transparent"/>
      ${state?'<circle r="26" fill="none" stroke="currentColor" stroke-width="2"/>':''}
      <circle r="${r}" fill="url(#orb-${w.id})" stroke="${look.horizon}"/>${band}${moon}
      <text y="45" fill="currentColor" text-anchor="middle">${w.name}</text>
    </g>`;
  }
  return `<svg viewBox="0 0 1050 108" class="pd-network" aria-hidden="true">
    <path d="M0 47H1050" stroke="#a6e7f342" stroke-dasharray="4 4"/>
    ${current===target?'':`<path class="pd-course" d="M${from} 28Q${(from+to)/2} -11 ${to} 28"
      stroke="#ff965f" stroke-width="2" stroke-dasharray="7 3" fill="none"/>`}
    ${worlds.map(body).join('')}
  </svg>`;
}

// Compare the two current books, without pricing a hypothetical later day.
// Return only offers with real stock and room in the receiving treasury.
export function carrierQuotes(p,worldId) {
  const hub=WORLDS[worldId].hub;
  const quotes=[];
  for(const [id,good] of Object.entries(COMMODITIES)){
    const stock=p.markets[p.station].stock[id];
    const {buy}=priceAt(p,p.station,id);
    const {sell}=priceAt(p,hub,id);
    if(stock>0&&p.markets[hub].credits>=sell&&sell>buy)
      quotes.push({id,name:good.name,buy,sell,stock,margin:sell-buy});
  }
  return quotes.sort((a,b)=>b.margin-a.margin);
}

export function systemPanel({p,to,prefs,root,button,select,selectTab,perform,preview,chart,metric,text}){
  const target=WORLDS[prefs.world??(p.world==='cinder'?'iskra':'cinder')];
  const local=target.id===p.world;
  const station=STATIONS[local?p.station:target.hub];
  const network=p.network&&networkFor(target.id,p.seed);
  const sites=[...sitesFor(target.id),...orbitalSites(target.id),...(network?.sites??[])];
  const ports=target.ports.concat(network?network.stations.map(s=>s.id):[]);
  const found=sites.filter(s=>p.discoveries.includes(s.id));
  const stored=[];
  for(const ship of p.hangar)if(ports.includes(ship.station))
    stored.push(FLEET[ship.hull].name+' at '+STATIONS[ship.station].name);
  for(const kit of p.locker)if(ports.includes(kit.station))
    stored.push(KITS[kit.id].name+' at '+STATIONS[kit.station].name);
  function ticket() {
    if(local)return `<p>Already docked here. Choose a local bearing on the Concourse to visit another port.</p>
      ${button('local','Flight map →',()=>selectTab('overview',to),'','primary')}`;
    if(p.berth)return `<div class="pd-call"><b class="pd-label">Surface carrier · ${station.name}</b>
      <p>Descend to a surface port on your planet to book passage. Today's fare with this cargo is ${money(fare(p,target.id))}.</p>
      ${button('local','Plan descent →',()=>selectTab('overview',WORLDS[p.world].hub))}</div>`;
    const ship=FLEET[p.hull].name;
    const action={type:'transfer',id:target.id}, trial=transact(p,action);
    const price=fare(p,target.id), balance=p.credits-price;
    const personal=Object.entries(p.cargo).filter(([,n])=>n)
      .map(([id,n])=>COMMODITIES[id].name+' × '+n)
      .concat(Object.entries(p.industry?.hold??{}).map(([id,n])=>MATERIALS[id].name+' × '+n))
      .join(', ')||'empty hold';
    const summary=`${ship} and cargo (${personal}) arrive docked at ${station.name}, ${target.name}. Other ships and stored equipment stay in place. Pay ${money(price)} and save now. Balance after travel ${money(balance)}.`;
    const quotes=carrierQuotes(p,target.id).slice(0,2);
    const market=quotes.map(q=>`<div class="pd-row"><span>${q.name} · ${q.stock} in stock</span>
      <span>${money(q.buy)} → ${money(q.sell)} <b class="pd-ice">+${money(q.margin)}</b></span></div>`).join('');
    return `<div class="pd-call">
      <b class="pd-label">Buy here / sell at ${station.name} · per unit before fare</b>
      ${market||'<p>No profitable outbound quotes right now.</p>'}
      ${button('shop','Compare all goods →',()=>{prefs.compare=station.id;selectTab('market',to);})}
    </div>
    <div class="pd-row">${metric('Active ship',ship)}${metric('Fare',money(price))}
      ${balance<0?metric('Short by',money(-balance)):metric('After travel',money(balance))}</div>
    <p><b class="pd-ice">Manifest</b> · ${personal}</p>
    ${trial.ok?'':'<p><b class="pd-sun">'+text(trial.text)+'</b></p>'}
    ${button('transfer','Review passage · '+target.name,()=>{
      confirmOrder(root,'Carrier to '+target.name+'?',summary,'Pay '+money(price),()=>{
        perform(action,'overview',target.ports.find(id=>id!==target.hub));
      });
    },trial.ok?'':trial.text,'primary')}`;
  }
  return `${diagram(p.world,target.id)}
    <div class="pd-overview pd-system">
      <div class="pd-plot">
        ${preview(target,local?'Current world':'Carrier destination')}
        ${chart(p,station.id,target)}
        <div class="pd-row pd-trace">
          ${metric(local?'Docked':'Arrival port',station.name)}
          ${metric('Ports visited',ports.filter(id=>p.visited.includes(id)).length+' / '+ports.length)}
          ${metric('Discoveries',found.length+' / '+sites.length)}
        </div>
      </div>
      <div class="pd-courseplan">
        ${select('world','Carrier network · select planet',worlds.map(w=>[w.id,w.name+(w.id===p.world?' · here':' · '+STATIONS[w.hub].name)]),target.id)}
        <div><strong>${target.specialty}</strong><p><b class="pd-sun">Advisory</b> · ${target.hazard}</p></div>
        ${ticket()}
      </div>
    </div>
    <div class="pd-hold"><b class="pd-label">Local orbit · ${stationFor(target.id).name}</b>
      ${network?network.stations.map(s=>s.name).join(' · '):'Launch from the surface to reach the service ring.'}
      Carriers arrive at surface ports.</div>
    <div class="pd-hold"><b class="pd-label">${target.name} · Hangars and lockers</b>${stored.join(' · ')||'No stored assets'}</div>
    ${found.length?'<div class="pd-hold"><b class="pd-label">Logged signals</b>'+found.map(s=>text(s.name)).join(' · ')+'</div>':''}`;
}
