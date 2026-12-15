// SPDX-License-Identifier: Apache-2.0
// Pure v2 fleet operations on the transaction's private draft. Cargo and
// sealed freight remain on the captain. Hangared ships keep their own fit.
import { CAPTAIN_HULLS as FLEET, CAPTAIN_KITS as KITS, NETWORK_HULLS, NETWORK_KITS, INDUSTRIAL_HULLS, INDUSTRIAL_KITS, industrialPilot, hullsFor, kitsFor, fitStats } from './fleet.js';
import { GOODS, tradeIn } from './career-data.js';
import { PORTS } from './ports.js';
import { STATIONS } from './worlds.js';
import { ALL_PORTS } from './orbital-economy.js';
import { COMMODITIES, dealerPorts } from './network.js';

export const fleetOrders=Object.freeze(['hull','buyShip','switch','equip','store','retrieve','sellKit']);
// Old definitions keep their original dealer IDs and prices. The additional
// outlets exist only in the charter epoch. Recovery-only equipment stays rare.
const outlets={
  cinderWest:['swift','atlas','screen','burner','ion'], cinderEast:['kestrel','fusion','vector','hunter'],
  iskraWest:['nomad','scanner','radiator','plasma'], iskraEast:['kestrel','screen','dynamo','arc'],
  vesperWest:['swift','prism','ion','plate'], vesperEast:['kestrel','vortex','flare','hunter'],
  aureliaWest:['atlas','dynamo','fusion','bulwark'], aureliaEast:['kestrel','shock','burner','rack'],
  pelagosWest:['swift','radiator','screen','plasma'], pelagosEast:['kestrel','bulwark','ion','chaff'],
  brimstoneWest:['atlas','rack','plate','shock'], brimstoneEast:['kestrel','singularity','dynamo','arc'],
  noctisWest:['spectre','scanner','chaff','ion'], noctisEast:['kestrel','hunter','vortex','nova'],
};
export function sellers(p,item){
  if(Object.hasOwn(INDUSTRIAL_HULLS,item.id)||Object.hasOwn(INDUSTRIAL_KITS,item.id))
    return industrialPilot(p)?item.ports:[];
  const orbital=Object.hasOwn(NETWORK_HULLS,item.id)||Object.hasOwn(NETWORK_KITS,item.id);
  if(orbital)return p.version===3&&p.network?item.ports:[];
  if(p.version!==3)return item.ports;
  const old=dealerPorts(item);
  return p.network?old.concat(Object.keys(outlets).filter(id=>outlets[id].includes(item.id))):old;
}
const dealers=(p,item)=>sellers(p,item).map(port=>ALL_PORTS[port].name).join(', ');
const valid=(items,key)=>typeof key==='string'&&Object.hasOwn(items,key);
const paidValue=id=>tradeIn(KITS[id].price);
const shipValue=s=>tradeIn(FLEET[s.hull].price)+s.equipment.reduce((n,k)=>n+paidValue(k),0);
export function fleetWorth(p){
  return p.credits+shipValue(p)+p.hangar.reduce((n,s)=>n+shipValue(s),0)+
    p.locker.reduce((n,e)=>n+paidValue(e.id),0)+
    Object.entries(p.cargo).reduce((n,[k,q])=>n+(p.version===3?COMMODITIES:GOODS)[k].price*q,0);
}

// Vessel serials are scoped by the journal ID. A revision can issue at most
// one serial. Rebuying a traded hull never reuses its former identity.
const serial=rev=>'airframe:v2/'+rev;
export function upgradePilot(legacy){
  if(legacy.version!==1)throw TypeError('Expected a verified first-generation pilot.');
  const p=structuredClone(legacy);
  p.version=2;
  p.vessel=serial(p.rev);
  p.hangar=[];
  p.locker=[];
  p.ammo.push(0,0,0,0,0,0);
  p.peakWorth=fleetWorth(p);
  return p;
}

export function checkLoadout(s,check,p=s){
  check(valid(hullsFor(p),s.hull),'Unknown airframe.');
  const spec=FLEET[s.hull],slots=new Set();
  for(const id of s.equipment){
    check(valid(kitsFor(p),id),'Unknown fitting.');
    check(id!=='cutter'||!Object.hasOwn(INDUSTRIAL_HULLS,s.hull),
      'Cutter already built in. Store a fitted field cutter before trading.');
    const k=KITS[id],key=k.weapon?id:k.slot;
    check(!slots.has(key),'Already fitted · store or sell the existing '+k.slot+' first.');
    slots.add(key);
    const tier=k.slot==='shield'?spec.shieldTier:spec.tier;
    check(k.tier<=tier,k.name+' needs tier '+k.tier+' '+k.slot+' support.');
  }
  const fit=fitStats(s);
  check(fit.armed<=fit.mounts,'All hardpoints occupied. Store a weapon first.');
  check(fit.used<=fit.capacity,'Fit uses '+fit.used+' / '+fit.capacity+' points. Store a module first.');
  check(Number.isSafeInteger(s.hp)&&s.hp>=1&&s.hp<=fit.hp,'Invalid hull condition.');
  check(Array.isArray(s.ammo)&&s.ammo.length===14,'Incorrect magazine count.');
  const caps=Array(14).fill(0);
  for(const id of s.equipment){
    const k=KITS[id];
    if(k.weapon)caps[k.weapon]=k.capacity;
  }
  for(let i=0;i<caps.length;i++)check(Number.isSafeInteger(s.ammo[i])&&s.ammo[i]>=0&&s.ammo[i]<=caps[i],
    'Magazine does not match equipped hardware.');
}

export function checkFleet(p,check){
  const stations=p.version===3?(p.network?ALL_PORTS:STATIONS):PORTS;
  if(p.version===3)check(stations[p.station]?.world===p.world,'Ship is on a different world.');
  const serials=new Set(),types=new Set(),bins=new Set();
  for(const s of [p,...p.hangar]){
    check(typeof s.vessel==='string'&&!serials.has(s.vessel)&&!types.has(s.hull),'Duplicate vessel.');
    check(valid(stations,s.station),'Unknown hangar.');
    serials.add(s.vessel);
    types.add(s.hull);
    checkLoadout(s,check,p);
  }
  for(const e of p.locker){
    const key=e.station+'/'+e.id;
    check(valid(stations,e.station)&&valid(kitsFor(p),e.id)&&!bins.has(key)&&
      Number.isSafeInteger(e.ammo)&&e.ammo>=0&&e.ammo<=KITS[e.id].capacity,'Invalid station storage.');
    bins.add(key);
  }
}

function park({vessel,hull,hp,equipment,ammo,station}){
  return {vessel,hull,hp,equipment,ammo,station};
}

export function fleetOrder(p,{type,id},rank,charge,check){
  if(type==='switch'){
    const index=p.hangar.findIndex(s=>s.vessel===id);
    check(index>=0,'Unknown stored ship.');
    const next=p.hangar[index];
    check(next.station===p.station,'Visit '+ALL_PORTS[next.station].name+' to board this ship.');
    p.hangar[index]=park(p);
    Object.assign(p,next);
    return 'Boarded '+FLEET[p.hull].name+'.';
  }
  if(type==='hull'||type==='buyShip'){
    check(valid(hullsFor(p),id),'Unknown ship.');
    const next=FLEET[id],exchange=type==='hull';
    check(p.hull!==id&&!p.hangar.some(s=>s.hull===id),'Already owned.');
    check(sellers(p,next).includes(p.station),'Available at '+dealers(p,next)+'.');
    check(rank>=next.level,'Requires rank '+next.level+'.');
    charge(p,next.price-(exchange?tradeIn(FLEET[p.hull].price):0));
    if(!exchange){
      p.hangar.push(park(p));
      p.equipment=[];
      p.ammo=Array(14).fill(0);
    }
    p.hull=id;
    p.vessel=serial(p.rev+1);
    p.hp=next.hp;
    return (exchange?'Traded into ':'Purchased and boarded ')+next.name+'.';
  }
  check(valid(kitsFor(p),id),'Unknown equipment.');
  const k=KITS[id],installed=p.equipment.indexOf(id);
  const bin=p.locker.findIndex(e=>e.id===id&&e.station===p.station);
  if(type==='equip'||type==='retrieve'){
    check(installed<0,'Already installed.');
    let ammo=k.capacity;
    if(type==='retrieve'){
      check(bin>=0,'No stored unit at this station.');
      ammo=p.locker.splice(bin,1)[0].ammo;
    }else{
      const voucher=p.recovered.indexOf(id);
      if(voucher!==-1)p.recovered.splice(voucher,1);
      else{
        check(sellers(p,k).length>0,'Recovery only. Check local Rumours.');
        check(sellers(p,k).includes(p.station),'Available at '+dealers(p,k)+'.');
        charge(p,k.price);
      }
    }
    p.equipment.push(id);
    if(k.weapon)p.ammo[k.weapon]=ammo;
    return k.name+(type==='retrieve'?' retrieved.':' installed.');
  }
  check(installed>=0,'Not installed.');
  if(type==='store'){
    check(bin<0,'This station already holds one of these.');
    p.locker.push({station:p.station,id,ammo:p.ammo[k.weapon]});
  }else{
    check(type==='sellKit','Unknown equipment order.');
    charge(p,-paidValue(id));
  }
  p.equipment.splice(installed,1);
  if(k.weapon)p.ammo[k.weapon]=0;
  return k.name+(type==='store'?' stored locally.':' sold.');
}
