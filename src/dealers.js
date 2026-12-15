// SPDX-License-Identifier: Apache-2.0
// A preview is a disposable view of the current ticket. The ledger answers
// every affordability and fit question again at the moment of settlement.
import { WORLDS, STATIONS as SURFACE } from './worlds.js';
import { ALL_PORTS as STATIONS, NETWORK_PORTS } from './orbital-economy.js';
import { SITES, sitesFor } from './signals.js';
import { INDUSTRIAL_HULLS, CAPTAIN_HULLS as FLEET, CAPTAIN_KITS as KITS, fitStats, hullsFor, kitsFor } from './fleet.js';
import { checkLoadout, sellers } from './fleet-ledger.js';
import { ALL_SITES } from './discoveries.js';
import { equipmentPrice, hullQuote, levelOf, repairCost, resupplyCost, transact } from './career.js';
import { tradeIn } from './career-data.js';
import { confirmOrder } from './confirm.js';

const num=n=>n.toLocaleString('en-AU');
const money=n=>num(n)+' cr';
const rate=n=>Math.round(100*n)+'%';
const station=id=>STATIONS[id].name;
const location=id=>station(id)+' / '+WORLDS[STATIONS[id].world].name;
const label=(name,value)=>`<div><b class="pd-label">${name}</b><strong>${value}</strong></div>`;
const remaining=(title,n)=>n<0?label(title+' gap','<span class="pd-sun">'+money(-n)+'</span>'):label('After '+title,money(n));
const points=n=>n+(n===1?' fit point':' fit points');
const pad=n=>String(n).padStart(2,'0');
const standard=ship=>Object.hasOwn(INDUSTRIAL_HULLS,ship.hull)&&!ship.equipment.includes('extractor')?
  'Integrated cutter':'';
const manifest=ship=>[standard(ship),...ship.equipment.map(id=>{
  const k=KITS[id];
  return k.name+(k.weapon?' × '+ship.ammo[k.weapon]:'');
})].filter(Boolean).join(' · ')||'Built-in Pulse only';

// Outposts and surface outfitters share prices and confirmation behaviour.
export function serviceButtons({p,button,root,perform,tab,to}){
  const service=(type,name,price)=>{
    const action={type}, result=transact(p,action);
    return button(type,name+' · '+money(price),()=>{
      confirmOrder(root,name+'?',FLEET[p.hull].name+' · '+money(price)+'. Balance '+money(p.credits-price)+'.',name,()=>{
        perform(action,tab,to);
      });
    },result.ok?'':result.text);
  };
  const repair=repairCost(p);
  return `${service('repair',p.hp<25&&!repair?'Patch to 25 HP':'Repair',repair)}
    ${service('resupply','Resupply',resupplyCost(p))}`;
}

// A remote dealer can refuse a purchase before checking compatibility.
// Still show any fitting problem now so the pilot can plan the journey.
function fitProblem(ship){
  let issue='';
  checkLoadout(ship,(ok,description)=>{if(!ok&&!issue)issue=description;});
  return issue;
}

// Rebuilding the station on a selection also disarms held input. The roster
// keeps the scroll and focus of the last inspection, even after settlement.
export function dealerPanel({p,tab,to,prefs,button,perform,selectTab,root,text}){
  const available=item=>sellers(p,item);
  function dealers(item) {
    const list=available(item);
    const every=Object.keys(SURFACE).every(id=>list.includes(id));
    const orbit=list.filter(id=>NETWORK_PORTS[id]);
    if(every&&orbit.length===Object.keys(NETWORK_PORTS).length)return 'Every surface and orbital market';
    if(orbit.length===Object.keys(NETWORK_PORTS).length)
      return list.filter(id=>SURFACE[id]).map(station).join(' · ')+' · All orbital markets';
    if(orbit.length===7&&list.length===7&&orbit.every(id=>NETWORK_PORTS[id].family==='yard'))return 'All seven orbital shipyards';
    if(every&&orbit.length===7&&orbit.every(id=>NETWORK_PORTS[id].family==='yard'))
      return 'Every surface port and orbital shipyard';
    return [every?'Every surface port':'',...(every?orbit:list)
      .map(id=>p.version===3&&STATIONS[id].world!==p.world?location(id):station(id))].filter(Boolean).join(' · ')||'Discovery only';
  }
  const yard=tab==='shipyard', catalogue=yard?hullsFor(p):kitsFor(p);
  const key=yard?'inspect':'item';
  const local=NETWORK_PORTS[p.station]&&Object.values(catalogue).find(item=>
    available(item).includes(p.station)&&!item.weapon&&item.id!=='kestrel'&&!item.ports.some(id=>SURFACE[id]));
  const pick=Object.hasOwn(catalogue,prefs[key])?prefs[key]:
    local?.id??(yard?(p.station==='outpost'&&p.hull==='kestrel'?'swift':p.hull):'ion');
  const ship=fitStats(p);
  const roster=Object.values(catalogue).map((product,i)=>{
    const {id,name,price}=product;
    const ports=available(product);
    const stored=yard?p.hangar.find(v=>v.hull===id):
      p.locker.find(v=>v.id===id&&v.station===p.station)??p.locker.find(v=>v.id===id);
    const owned=yard?p.hull===id:p.equipment.includes(id);
    const recovered=!yard&&p.recovered.includes(id);
    const here=ports.includes(p.station);
    const status=owned?(yard?'Flying':'Fitted'):stored?'Stored':recovered?'Found':
      !ports.length?'Rare':here?'Local':'Away';
    const info=stored&&!owned?station(stored.station):yard?product.role:
      (product.weapon?'Weapon':product.slot)+' · Tier '+product.tier;
    const cost=owned||stored||recovered||!ports.length?'':money(price);
    const nameplate=`<span class="yd-number">${pad(i+1)}</span>
      <span class="yd-name">${name}<small>${info}</small></span>
      <span class="yd-tag">${status}${cost?`<small>${cost}</small>`:''}</span>`;
    const focus=key+'-'+id;
    return button(focus,nameplate,()=>{
      prefs[key]=id;
      prefs.pendingFocus='port-'+focus;
      selectTab(tab,to);
    },'','yd-entry'+(owned?' yd-owned':'')+(id===pick?' yd-selected':'')+
      (here||owned||stored||recovered?' yd-near':''));
  }).join('');
  const count=Object.keys(catalogue).length;
  const heading=yard?'Fleet · '+(1+p.hangar.length)+' / '+count:'Equipment · '+count;
  return `<section class="yd-panel ${yard?'yd-yard':'yd-fit'}">
    <div class="yd-stock"><b class="pd-label">${heading}</b>
      <div id="port-roster">${roster}</div>
    </div>
    ${yard?hangar():outfit()}
  </section>`;

  function request(action,title,summary,accept,trial=transact(p,action),cls=''){
    const id=action.type+'-'+(action.type==='switch'?pick:action.id);
    return button(id,accept,()=>{
      confirmOrder(root,title,summary,accept,()=>{
        prefs.pendingFocus='port-'+key+'-'+pick;
        perform(action,tab,to);
      });
    },trial.ok?'':trial.text,cls);
  }

  function hangar(){
    const target=FLEET[pick], parked=p.hangar.find(v=>v.hull===pick);
    const active=pick===p.hull, local=available(target).includes(p.station);
    const heading=active?'Active ship':parked?'Hangar · '+station(parked.station):
      local?'In stock':'Remote dealer';
    const mounted=active?p:parked;
    const spec=mounted?fitStats(mounted):target;
    const rank=levelOf(p);
    function compare(name,field,format=n=>n){
      const a=ship[field], b=spec[field], change=b===a?'':b>a?'yd-up':'yd-down';
      return `<div><span>${name}</span><span>${format(a)}</span><b class="${change}">${format(b)}</b></div>`;
    }
    const rows=`
      ${compare('Hull HP','hp')}${compare('Cargo','cargo')}${compare('Fit points','capacity')}
      ${compare('Hardpoints','mounts')}${compare('Gear tier','tier')}${compare('Shield tier','shieldTier')}
      ${compare('Energy','energy')}${compare('Agility','agility',rate)}
      ${compare('Acceleration','accel',rate)}${compare('Braking','brake',rate)}
      ${compare('Cruise','cruise',rate)}${compare('Boost','boost',rate)}`;
    function terms(){
      const handoff='Cargo travels with you. '+ship.name+' and its fittings stay at '+station(p.station)+'.';
      if(mounted){
        const action={type:'switch',id:mounted.vessel};
        const trial=!active&&transact(p,action);
        return `<div><b class="pd-label">${active?'Flying now':'Stored at '+location(parked.station)} · ${mounted.hp} / ${target.hp} HP</b>
          <p>${manifest(mounted)}</p>
          <p>${spec.used} / ${target.capacity} fit points · ${spec.armed} / ${target.mounts} hardpoints in use</p>
          ${!active&&!trial.ok?`<span class="pd-sun">${text(trial.text)}</span>`:''}</div>
          ${active?button('fit','Visit Outfitter →',()=>selectTab('outfit',to),'','yd-action'):
            request(action,'Switch to '+target.name+'?',handoff,'Switch ships',trial,'yd-action')}`;
      }
      const trade={type:'hull',id:pick}, keep={type:'buyShip',id:pick};
      const exchange=transact(p,trade), purchase=transact(p,keep);
      const net=hullQuote(p,pick), value=target.price-net;
      const payment=net<0?'Receive '+money(-net):'Pay '+money(net);
      const fit=fitProblem({...p,hull:pick,hp:target.hp});
      const warning=exchange.ok?'All fittings and rounds transfer.':
        'Trade unavailable · '+text(exchange.text)+(fit&&fit!==exchange.text?' '+text(fit):'');
      const buyWarning=purchase.ok||purchase.text===exchange.text?'':' Keep both · '+text(purchase.text);
      return `<div>
        <div class="yd-quotes">
          ${label('Price',money(target.price))}${label('Trade-in',money(value))}
          ${net<0?label('Refund',money(-net)):label('Net cost',money(net))}
          ${remaining('trade',p.credits-net)}${remaining('purchase',p.credits-target.price)}
        </div>
        <p id="port-denial">${warning}${buyWarning}</p></div>
        <div class="yd-orders">${request(trade,'Exchange '+ship.name+'?',payment+' for '+target.name+
          ' after a '+money(value)+' trade-in. Current cargo, fittings and ammunition transfer. Balance '+money(p.credits-net)+'.',
          'Trade in',exchange,'yd-action')}
        ${request(keep,'Keep both ships?',money(target.price)+' for a new '+target.name+
          (Object.hasOwn(INDUSTRIAL_HULLS,pick)?' with Pulse and an integrated cutter. ':' with Pulse only. ')+handoff+' Balance '+money(p.credits-target.price)+'.','Keep both',purchase)}</div>`;
    }
    return `<div class="yd-main">
      <div class="yd-showroom">
        <div class="yd-heading"><div><b class="pd-label">${target.maker}</b><strong>${target.name}</strong></div>
          <div><b class="pd-label">${heading}</b><span>${target.role}</span></div>
        </div>
        <div class="yd-orbit"><canvas id="port-preview" data-hull="${pick}" aria-label="${target.name} inspection"></canvas></div>
        <div class="yd-caption">
          <p>${p.network&&target.id==='leviathan'?'Armoured freight deck. Start turns and braking early.':target.about}</p>
          <p><b class="pd-ice">Flight</b> · Surface, ascent, local orbit and re-entry. Carriers for other worlds.</p>
          <p><b class="pd-ice">Dealers</b> · ${dealers(target)}</p>
          <p class="yd-tier"><b class="${rank>=target.level?'pd-ice':'pd-sun'}">Level ${target.level} required</b> · Your level ${rank}</p>
        </div>
      </div>
      <div class="yd-compare">
        <div class="yd-legend"><span>${mounted?'As fitted':'Fitted / bare'}</span><span>${ship.name}</span><span>${target.name}</span></div>
        ${rows}
        <p>100% = Kestrel 07 · Speed caps apply</p>
      </div>
      <div class="yd-footer">${terms()}</div>
    </div>`;
  }

  function outfit(){
    const item=KITS[pick], owned=p.equipment.includes(pick), recovered=p.recovered.includes(pick);
    const amount=equipmentPrice(p,pick), sale=tradeIn(item.price);
    const saved=p.locker.filter(v=>v.id===pick), stored=saved.find(v=>v.station===p.station);
    const slot=item.weapon?'Hardpoint':item.slot;
    const unseen=s=>s.gear===pick&&!p.discoveries.includes(s.id);
    const lead=p.version===3?(sitesFor(p.world).find(unseen)??Object.values(SITES).find(unseen)):
      Object.values(ALL_SITES).find(unseen);
    const choice={type:owned?'store':stored?'retrieve':'equip',id:pick};
    const trial=transact(p,choice);
    const fit=!owned&&fitProblem({...p,equipment:[...p.equipment,pick]});
    const use=owned?-1:1;
    const serial=item.weapon?' · '+item.capacity+' rounds · '+money(item.unit)+' per round':'';
    const price=owned?'Fitted':stored?'Local locker':recovered?'Recovered':available(item).length?money(amount):'Find in flight';
    function purchase(){
      if(owned){
        const sell={type:'sellKit',id:pick}, offer=transact(p,sell);
        const warn=item.weapon?' Remaining rounds are discarded without a refund.':'';
        return `<div><p>Store at ${station(p.station)} to keep this fitting${item.weapon?' with its rounds':''}. Selling returns ${money(sale)}.${warn}</p>
          ${!offer.ok&&offer.text!==trial.text?`<p class="pd-sun">${text(offer.text)}</p>`:''}</div>
          <div class="yd-orders">
            ${request(choice,'Store '+item.name+'?', 'Leave this fitting at '+station(p.station)+'. Return here to retrieve it free of charge.','Store',trial,'yd-action')}
            ${request(sell,'Sell '+item.name+'?', 'Receive '+money(sale)+'.'+warn+' Balance '+money(p.credits+sale)+'.','Sell',offer)}
          </div>`;
      }
      const pay=stored?0:amount;
      const offer=stored?'Take from the locker at '+station(p.station)+(item.weapon?' with '+stored.ammo+' rounds':'')+'.':
        (recovered?'Use your recovered kit.':'Pay '+money(pay)+'.')+(item.weapon?' Includes a full magazine.':'');
      return `<div>${label('After fitting',trial.ok?money(p.credits-pay):'—')}<p>${trial.ok?offer:'Check the requirements above.'}</p></div>
        ${request(choice,'Fit '+item.name+'?',offer+' Balance '+money(p.credits-pay)+'.',stored?'Retrieve':'Install',trial,'yd-action')}`;
    }
    return `<div id="port-detail" class="yd-outfit" data-kit="${pick}">
      <div class="yd-heading">
        <div><b class="pd-label">${ship.name} · Tier ${ship.tier} · Shields ${ship.shieldTier}</b>
        <span>${ship.emitter?KITS[ship.emitter].name+' · Pulse backup':'Pulse Cannon · Unlimited'}</span></div>
        <div class="pd-row">
          ${serviceButtons({p,button,root,perform,tab,to})}
        </div>
      </div>
      <div class="yd-counters">
        ${label('Fit points',ship.used+' / '+ship.capacity)}
        ${label('Hardpoints',ship.armed+' / '+ship.mounts)}
        ${label('Hold',ship.cargo)}
        ${label('Shield',ship.shield)}
        ${label('Energy',ship.energy)}
      </div>
      <div class="yd-description">
        <div class="yd-heading">
          <div><b class="pd-label">${item.maker} · ${slot} · Tier ${item.tier}</b><strong>${item.name}</strong></div>
          <div><strong>${price}</strong></div>
        </div>
        <p>${item.effect}</p>
        <p>${points(item.cost)}${serial}</p>
        <p><b class="pd-ice">Dealers</b> · ${dealers(item)}${lead?' · Check '+location(lead.port)+' rumours':''}</p>
        ${saved.length?`<p><b class="pd-ice">Locker</b> · ${saved.map(s=>location(s.station)+(item.weapon?' × '+s.ammo:'')).join(' · ')}</p>`:''}
        <p id="port-denial">${trial.ok?
          `<b class="pd-ice">${owned?'Can store':'Compatible'}</b> · ${ship.used+use*item.cost} / ${ship.capacity} fit points after ${owned?'storage':'installation'}`:
          `<b class="pd-sun">${text(trial.text)}${fit&&fit!==trial.text?' '+text(fit):''}</b>`}</p>
      </div>
      <div class="yd-fitted"><b class="pd-label">Installed</b><p>${manifest(p)}</p></div>
      <div class="yd-footer">${purchase()}</div>
    </div>`;
  }
}
