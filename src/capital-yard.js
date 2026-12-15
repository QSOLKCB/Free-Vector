// SPDX-License-Identifier: Apache-2.0
// Every quote is a dry run of the same command against the displayed revision.
import {PRICES,UPGRADES,activeCapital,capacity,slots,repairQuote,escortQuote,SALVAGE_FEE} from './capital-ledger.js';
import {CAPTAIN_HULLS} from './fleet.js';
import {HULLS} from './capital-hulls.js';
import {NETWORK_PORTS} from './orbital-economy.js';
import {transact} from './career.js';
import {confirmOrder} from './confirm.js';

const credits=n=>n.toLocaleString('en-US')+' CR';
const role={
  shrike:'Quick turns · close escort',longhaul:'Freight reserve · largest hold',resolute:'Heavy batteries · sustained fire'
};
const missions=[['assault','Subsystem assault'],['escort','Convoy escort'],['intercept','Interception'],
  ['defence','Battleship defence'],['duel','Carrier duel'],['battle','Fleet battle']];
export function capitalYard({root,p,button,select,perform,patrol,prefs,canLaunch}){
  const ship=activeCapital(p),regular=CAPTAIN_HULLS[p.hull],fleet=p.capital?.ships??[];
  const local=fleet.filter(s=>s.station===p.station),remote=fleet.filter(s=>s.station!==p.station);
  const first=p.capital?'':'Export your previous save first. Older editions cannot open a fleet journal. ';
  function quote(key,title,action,summary){
    const trial=transact(p,action);
    const delta=trial.ok?trial.player.credits-p.credits:0;
    const detail=delta?(delta>0?' +':' −')+credits(Math.abs(delta)):'';
    return button(key,title+detail,()=>confirmOrder(root,title+'?',first+summary+
      (detail?' Balance after order · '+credits(p.credits+delta)+'.':''),title,
      ()=>perform(action,'fleet')),trial.ok?'':trial.text);
  }
  const models=Object.entries(PRICES).map(([key,price])=>{
    const model=HULLS[key],s=local.find(x=>x.hull===key);
    const selected=s&&s===ship;
    const order=selected?'<b class="pd-ice">In command</b>':s?
      quote('board-'+key,'Board',{type:'capitalBoard',id:s.id},'Switch to '+model.name+' here.'):
      quote('buy-'+key,'Buy & board',{type:'capitalBuy',id:key},model.name+' · '+credits(price)+'. Your current ship stays here.');
    return `<article class="fy-model${selected?' fy-on':''}">
      <b class="pd-label">${model.role} · ${s?s.id:credits(price)}</b><h3>${model.name}</h3>
      <p>${role[key]}</p><p>${s?s.hp+'/':''}${model.hp} HP · ${model.shield} / sector · ${s?capacity(s):model.cargo} lots</p>
      <p>${model.mounts.length} mounts · ${slots({hull:key})} sockets</p>${order}</article>`;
  }).join('');
  const kits=ship?Object.entries(UPGRADES).map(([id,u])=>{
    const fitted=ship.upgrades.includes(id);
    const verb=fitted?'Remove':'Install';
    return `<div class="fy-kit"><span><strong>${u.name}</strong> · ${credits(u.price)}<br>${u.description}</span>
      ${quote('capital-'+id,verb,{type:fitted?'capitalSell':'capitalFit',id},
        verb+' '+u.name+' on '+HULLS[ship.hull].name+'? '+u.description+'.')}</div>`;
  }).join(''):'';
  const blocked=p.mission?'Complete your contract first.':!canLaunch?'Journal reserve needed for return.':'';
  const warning=first+'Keep your fighter here during fleet duty. Board it to trade, descend or leave this yard.';
  return `<section class="fy">
    <div class="fy-top"><div><b class="pd-label">External mooring · ${ship?ship.id:p.vessel}</b>
      <h3>${ship?HULLS[ship.hull].name:regular.name} · ${ship?'Heavy slip':'Carrier deck'}</h3></div>
      ${ship?quote('to-fighter','Board '+regular.name,{type:'capitalBoard',id:p.vessel},'Leave your heavy ship here with all fittings.') : ''}
      ${ship&&repairQuote(ship)?quote('capital-repair','Repair',{type:'capitalRepair'},'Restore the heavy hull to full strength.'):''}
    </div>
    <div class="fy-depart">
      ${select('duty','Local assignment',missions,prefs.duty??'assault')}
      ${select('challenge','Opposition',[['cadet','Cadet'],['standard','Standard'],['ace','Ace'],['peaceful','Peaceful']],prefs.challenge??'cadet')}
      ${button('patrol','Launch sortie',()=>{
        const start=()=>patrol(root.querySelector('#port-duty').value,root.querySelector('#port-challenge').value);
        if(first)confirmOrder(root,'Start fleet duty?',warning,'Launch',start);
        else start();
      },blocked,'primary')}
    </div>
    <p class="fy-note">${blocked||warning} Hit a raider before convoy arrival to earn up to ${credits(escortQuote(p))}. Recoveries pay ${credits(SALVAGE_FEE)} each. No Peaceful bonus. Yard funds limit payouts. ${ship?'Return through the external slip':'Return through Dawn Ark unless diverted'} to save. Follow the green ring.</p>
    <div class="fy-models">${models}</div>
    ${ship?`<h3>Heavy outfitter · ${ship.upgrades.length} / ${slots(ship)} fitted</h3><div class="fy-kits">${kits}</div>`:''}
    ${remote.length?'<p>Stored elsewhere · '+remote.map(s=>HULLS[s.hull].name+' at '+NETWORK_PORTS[s.station].name).join(' · ')+'</p>':''}
    </section>`;
}
