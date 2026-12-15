// SPDX-License-Identifier: Apache-2.0
// Capital charter v1 is an optional journal extension. Each command operates
// on career.js's private draft. Only the journal can publish that draft.
import {HULLS} from './capital-hulls.js';
import {NETWORK_PORTS} from './orbital-economy.js';
import {tradeIn} from './career-data.js';

export const PRICES=Object.freeze({shrike:150000,longhaul:200000,resolute:275000});
export const UPGRADES=Object.freeze({
  shield:Object.freeze({name:'Prism screens',price:12000,description:'+50% capacity on all six sectors'}),
  turret:Object.freeze({name:'Arc servos',price:16000,description:'25% shorter turret cooldown'}),
  reactor:Object.freeze({name:'Flux plant',price:9000,description:'+50% power recovery'}),
  hold:Object.freeze({name:'Freight cradle',price:10000,description:'+50% reserved convoy capacity'}),
});
export const SALVAGE_FEE=2400;
const valid=(table,key)=>typeof key==='string'&&Object.hasOwn(table,key);
const yard=id=>valid(NETWORK_PORTS,id)&&NETWORK_PORTS[id].family==='yard';
const yardAnchor=p=>p?.version===3&&p.network?.version===1&&yard(p.station)&&
  p.berth?.domain==='orbit'&&p.berth.id===p.station&&NETWORK_PORTS[p.station].world===p.world;
export const capitalPort=p=>yardAnchor(p)&&!p.jump?.deployment&&!p.jump?.contract;
export const activeCapital=p=>p.capital?.ships.find(s=>s.id===p.capital.active)??null;
export const slots=s=>s.hull==='resolute'?3:2;
export const capacity=s=>Math.floor(HULLS[s.hull].cargo*(s.upgrades.includes('hold')?1.5:1));
export const repairQuote=s=>6*(HULLS[s.hull].hp-s.hp);
export function escortQuote(p){
  const ship=activeCapital(p);
  return 5000+(ship?30*capacity(ship):0);
}

export function capitalWorth(p){
  return p.capital.ships.reduce((total,s)=>total+tradeIn(PRICES[s.hull])+
    s.upgrades.reduce((value,key)=>value+tradeIn(UPGRADES[key].price),0),0);
}

export function checkCapital(p,check){
  const fleet=p.capital;
  check(p.version===3&&p.network?.version===1&&fleet.version===1&&
    Number.isSafeInteger(fleet.through)&&fleet.through>p.network.through&&fleet.through<p.rev,
    'Unrecognised capital charter.');
  const ids=new Set(),berths=new Set();
  for(const ship of fleet.ships){
    // A deployed serial occupies only the receiving mooring. The home
    // registry still reserves the yard's hull slot for its eventual return.
    const deployment=ship.id===fleet.active?p.jump?.deployment:null;
    const registry=deployment?deployment.home:ship.station;
    check(valid(PRICES,ship.hull)&&yard(registry)&&(!deployment||ship.station===deployment.mooring),
      'Invalid capital berth.');
    const key=registry+'/'+ship.hull;
    check(!ids.has(ship.id)&&!berths.has(key),'Duplicate capital vessel.');
    ids.add(ship.id);
    berths.add(key);
    check(Number.isSafeInteger(ship.hp)&&ship.hp>0&&ship.hp<=HULLS[ship.hull].hp,'Invalid heavy hull condition.');
    check(ship.upgrades.every(id=>valid(UPGRADES,id))&&new Set(ship.upgrades).size===ship.upgrades.length,
      'Unknown or duplicate heavy fitting.');
    check(ship.upgrades.length<=slots(ship),'No free heavy fitting sockets.');
  }
  check(fleet.active===null||yardAnchor(p)&&!p.mission&&activeCapital(p)?.station===(p.jump?.deployment?.mooring??p.station),
    'Board only at the vessel’s home yard.');
}

// Keep the admission table for this journal epoch stable if a later scenario
// changes its enemy roster. Carrier reinforcements have no brokerage claims.
const raiders=Object.freeze({recovery:0,intercept:2,assault:2,escort:3,corvette:3,
  broadside:4,defence:4,duel:3,battle:6});

function settle(p,a,ship,charge,check){
  check(a.rev===p.rev&&a.station===p.station&&a.vessel===(ship?.id??p.vessel),
    'Fleet return belongs to another launch.');
  check(typeof a.diverted==='boolean'&&!(ship&&a.diverted)&&
    a.dock===(ship||a.diverted?'slip/'+p.station:'watch/ark'),'Wrong recovery berth.');
  check(valid(raiders,a.scenario)&&Number.isSafeInteger(a.ticks)&&a.ticks>=120,
    'Invalid fleet departure or return.');
  check(Number.isSafeInteger(a.hp)&&a.hp>0&&a.hp<=(ship??p).hp,'Invalid returned hull.');
  check(['cadet','standard','ace','peaceful'].includes(a.difficulty)&&
    (a.difficulty!=='peaceful'||(!a.escort&&a.kills===0&&a.salvage?.length===0)),
    'Invalid patrol or Peaceful payment.');
  check(typeof a.escort==='boolean'&&(!a.escort||a.scenario==='escort'&&a.ticks>=3000),
    'Unconfirmed convoy arrival.');
  const count=raiders[a.scenario],complement=['duel','battle'].includes(a.scenario)?4:0;
  check(Number.isSafeInteger(a.kills)&&a.kills>=0&&a.kills<=count+complement,'Invalid encounter tally.');
  check(Array.isArray(a.salvage)&&a.salvage.length<=count,'Invalid recovery count.');
  const wrecks=new Set(Array.from({length:count},(_,i)=>'wreck/'+a.rev+'/raider'+i));
  for(const key of a.salvage)check(wrecks.delete(key),'Stale, duplicate or unknown wreck.');
  // The flight owns physical pickup and convoy sensors. The ledger determines
  // the claim ceiling, re-prices receipts and moves actual cash once.
  const quote=a.salvage.length*SALVAGE_FEE+(a.escort?escortQuote(p):0);
  const paid=Math.min(quote,p.markets[p.station].credits);
  charge(p,-paid);
  (ship??p).hp=a.hp;
  p.stats.flights++;
  p.stats.kills+=a.kills;
  p.stats.salvage+=a.salvage.length;
  p.stats.earned+=paid;
  p.stats.freelance+=paid;
  if(a.escort)p.stats.missions++;
  return 'Fleet return · '+a.salvage.length+' recoveries'+(a.escort?' · convoy safe':'')+
    ' · +'+paid+' cr.'+(paid<quote?' Yard treasury exhausted.':'');
}

export const capitalFields=Object.freeze({
  capitalBuy:['id'],capitalBoard:['id'],capitalFit:['id'],capitalSell:['id'],capitalRepair:[],
  capitalFlight:['rev','station','vessel','scenario','difficulty','dock','diverted','ticks','hp','kills','salvage','escort']
});

export function capitalOrder(p,a,charge,check){
  check(capitalPort(p),'Capital services require a charter and an orbital yard.');
  check(!p.mission,'Finish or abandon the current contract before taking fleet duty.');
  const fleet=p.capital??={version:1,through:p.rev,active:null,ships:[]};
  const ship=activeCapital(p);
  const id=a.id;
  if(a.type==='capitalFlight')return settle(p,a,ship,charge,check);
  if(a.type==='capitalBuy'){
    check(valid(PRICES,id),'Unavailable for independent command.');
    check(!fleet.ships.some(s=>s.station===p.station&&s.hull===id),'Already moored at this yard.');
    charge(p,PRICES[id]);
    const serial='capital:v1/'+(p.rev+1);
    fleet.ships.push({id:serial,hull:id,station:p.station,hp:HULLS[id].hp,upgrades:[]});
    fleet.active=serial;
    return 'Purchased and boarded '+HULLS[id].name+' · '+PRICES[id]+' cr.';
  }
  if(a.type==='capitalBoard'){
    if(id===p.vessel){
      check(ship,'Already aboard your regular ship.');
      fleet.active=null;
      return 'Returned to your regular ship. Heavy hull moored.';
    }
    const next=fleet.ships.find(s=>s.id===id);
    check(next&&next.station===p.station&&next!==ship,'Select another ship moored here.');
    fleet.active=id;
    return 'Boarded '+HULLS[next.hull].name+'.';
  }
  check(ship,'Board a heavy vessel first.');
  if(a.type==='capitalRepair'){
    const cost=repairQuote(ship);
    check(cost>0,'Heavy hull intact.');
    charge(p,cost);
    ship.hp=HULLS[ship.hull].hp;
    return 'Heavy hull repaired · '+cost+' cr.';
  }
  check(valid(UPGRADES,id),'Heavy vessels require specialist fittings.');
  const item=UPGRADES[id],index=ship.upgrades.indexOf(id);
  if(a.type==='capitalFit'){
    check(index<0,'Already installed.');
    charge(p,item.price);
    ship.upgrades.push(id);
    return item.name+' installed · '+item.price+' cr.';
  }
  check(a.type==='capitalSell'&&index>=0,'No such fitting installed.');
  const refund=tradeIn(item.price);
  charge(p,-refund);
  ship.upgrades.splice(index,1);
  return item.name+' sold · +'+refund+' cr.';
}
