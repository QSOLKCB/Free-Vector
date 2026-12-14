// SPDX-License-Identifier: Apache-2.0
// Shipyard v2 settlement oracle. Synthetic dock states exercise the expensive
// end of the catalogue without treating fixture balances as earned income.
// This probe never writes a save and never advances a simulated flight.
import {newV2,offers,transact,netWorth,hullQuote,resupplyCost} from '../src/career.js';
import {FLEET,KITS} from '../src/fleet.js';
import {endowment,verify} from './economy-corpus.js';

const hulls=Object.keys(FLEET),kits=Object.keys(KITS);
const goods={water:22,provisions:48,rawore:60,fuel:95,alloys:130,medgel:210,machinery:260};
const rankBands=[0,9000,16000,28000,46000,72000,110000,160000,230000,330000,470000,680000];
const ensure=(ok,reason)=>{if(!ok)throw Error(reason);};
function same(actual,expected,label){
  if(!Bun.deepEquals(actual,expected,true))throw Error(label+' expected '+JSON.stringify(expected)+', got '+JSON.stringify(actual));
}
const resale=n=>Number((7n*BigInt(n)+5n)/10n);
const carried=p=>Object.values(p.cargo).reduce((a,b)=>a+b,0)+(p.mission?.kind==='courier'?p.mission.qty:0);
const local=(p,id)=>item=>item.station===p.station&&item.id===id;
const service=p=>p.equipment.reduce((sum,id)=>{
  const k=KITS[id];
  return sum+(k.weapon?k.unit*(k.capacity-p.ammo[k.weapon]):0);
},0);

export function appraisal(p){
  let worth=BigInt(p.credits);
  for(const [id,n] of Object.entries(p.cargo))worth+=BigInt(n)*BigInt(goods[id]);
  for(const ship of [p,...p.hangar]){
    worth+=BigInt(resale(FLEET[ship.hull].price));
    for(const id of ship.equipment)worth+=BigInt(resale(KITS[id].price));
  }
  for(const item of p.locker)worth+=BigInt(resale(KITS[item.id].price));
  return Number(worth);
}

// Catalogue data is shared. Compatibility and transfer arithmetic never
// call fitStats, cargoFree, levelOf or the quote under test.
export function incompatible(hull,ids,units){
  const h=FLEET[hull],parts=ids.map(id=>KITS[id]);
  const slots=parts.filter(k=>k.slot!=='weapon').map(k=>k.slot);
  if(new Set(ids).size!==ids.length)return 'duplicate';
  if(new Set(slots).size!==slots.length)return 'slot';
  if(parts.some(k=>k.tier>(k.slot==='shield'?h.shieldTier:h.tier)))return 'tier';
  if(parts.length-slots.length>h.mounts)return 'mounts';
  if(parts.reduce((sum,k)=>sum+k.cost,0)>h.capacity)return 'capacity';
  if(units>h.cargo+(ids.includes('rack')?10:0))return 'cargo';
  return null;
}

// A price is signed from the pilot's point of view. Refusals are classified
// by the first violated oracle constraint, independent of the dealer's prose.
function predict(p,{type,id}){
  let cost=0,frame=p.hull,fitted=p.equipment;
  const stored=p.locker.find(local(p,id));
  const kit=KITS[id];
  switch(type){
    case 'hull':
    case 'buyShip': {
      if(!hulls.includes(id))return 'missing';
      if([p,...p.hangar].some(s=>s.hull===id))return 'owned';
      if(!FLEET[id].ports.includes(p.station))return 'location';
      if(rankBands[FLEET[id].level-1]>Math.max(p.peakWorth,appraisal(p)))return 'rank';
      frame=id;
      if(type==='buyShip')fitted=[];
      cost=FLEET[id].price-(type==='hull'?resale(FLEET[p.hull].price):0);
      break;
    }
    case 'switch': {
      const next=p.hangar.find(s=>s.vessel===id);
      if(!next)return 'missing';
      if(next.station!==p.station)return 'location';
      frame=next.hull;fitted=next.equipment;
      break;
    }
    case 'equip':
    case 'retrieve':
      if(!kits.includes(id))return 'missing';
      fitted=[...fitted,id];
      if(type==='retrieve'){
        if(!stored)return 'missing';
      }else if(!p.recovered.includes(id)){
        if(!kit.ports.includes(p.station))return 'location';
        cost=kit.price;
      }
      break;
    case 'store':
    case 'sellKit':
      if(!fitted.includes(id))return 'missing';
      if(type==='store'&&stored)return 'locker';
      fitted=fitted.filter(k=>k!==id);
      if(type==='sellKit')cost=-resale(kit.price);
      break;
    case 'resupply':
      cost=service(p);
      if(!cost)return 'full';
      break;
    default:throw Error('Unmodelled action '+type);
  }
  if(cost>p.credits)return 'cash';
  if(-cost>p.markets[p.station].credits)return 'treasury';
  return incompatible(frame,fitted,carried(p))??{frame,fitted,cost};
}

function parked({station,vessel,hull,hp,equipment,ammo}){
  return {station,vessel,hull,hp,equipment,ammo};
}
function inventory(items){
  return items.map(i=>[i.station,i.id,i.ammo]).sort();
}

// Compare endpoints individually. Equal aggregate wealth would miss a payment
// to the wrong port, a magazine on the wrong ship or a changed freight ID.
export function inspect(p,a,result){
  const expected=predict(p,a),accepted=typeof expected!=='string';
  const {type,id}=a,q=result.player;
  ensure(result.ok===accepted,type+' '+id+' expected '+(accepted?'admission':expected)+', got '+result.text);
  if(!accepted){
    ensure(JSON.stringify(q)===JSON.stringify(p),'Refused operation changed the pilot');
    return expected;
  }
  const {frame,fitted,cost}=expected;
  same(endowment(q),endowment(p),'Conservation');
  same(q.credits,p.credits-cost,'Pilot debit');
  for(const port of Object.keys(p.markets)){
    same(q.markets[port].credits,p.markets[port].credits+(p.station===port?cost:0),'Treasury '+port);
    same(q.markets[port].stock,p.markets[port].stock,'Stock '+port);
  }
  for(const key of ['station','seed','day','produced','consumed','transit','mission','cargo','rep','visited','discoveries','stats'])
    same(q[key],p[key],key);
  same(q.rev,p.rev+1,'Revision');
  same(q.hull,frame,'Hull');
  same([...q.equipment].sort(),[...fitted].sort(),'Fittings');
  const locker=p.locker.slice(),ammo=p.ammo.slice(),hangar=p.hangar.slice(),k=KITS[id];
  let hp=p.hp,vessel=p.vessel;
  if(type==='buyShip'||type==='hull'){
    ensure(typeof q.vessel==='string'&&q.vessel.length>0&&![p,...hangar].some(s=>s.vessel===q.vessel),'Reused vessel');
    vessel='airframe:v2/'+(p.rev+1);hp=FLEET[id].hp;
    if(type==='buyShip'){hangar.push(parked(p));ammo.fill(0);}
    else same(hullQuote(p,id),cost,'Trade quote');
  }else if(type==='switch'){
    const prior=hangar.splice(hangar.findIndex(s=>s.vessel===id),1)[0];
    hangar.push(parked(p));vessel=id;hp=prior.hp;
    ammo.splice(0,ammo.length,...prior.ammo);
  }else if(type==='store'||type==='sellKit'){
    if(type==='store')locker.push({station:p.station,id,ammo:ammo[k.weapon]});
    ammo[k.weapon]=0;
  }else if(type==='retrieve'){
    ammo[k.weapon]=locker.splice(locker.findIndex(local(p,id)),1)[0].ammo;
  }else if(type==='equip')ammo[k.weapon]=k.capacity;
  else {
    same(resupplyCost(p),cost,'Resupply quote');
    for(const part of fitted)ammo[KITS[part].weapon]=KITS[part].capacity;
  }
  same(q.hp,hp,'Condition');same(q.vessel,vessel,'Active identity');same(q.ammo,ammo,'Magazine');
  same(inventory(q.locker),inventory(locker),'Local inventory');
  same(q.recovered,type==='equip'?p.recovered.filter(v=>v!==id):p.recovered,'Cache claims');
  same(q.hangar.length,hangar.length,'Hangar size');
  for(const s of hangar)same(q.hangar.find(v=>v.vessel===s.vessel),s,'Stored craft');
  const worth=appraisal(q);
  same(netWorth(q),worth,'Resale valuation');
  same(q.peakWorth,Math.max(p.peakWorth,worth),'High water mark');
  return 'accepted';
}

// Reallocate a station endowment to isolate settlement and compatibility.
// No fabricated rewards, transactions or fixtures are accepted as saves.
export function dock(seed,station='pad'){
  const p=newV2(seed);
  p.station=station;
  if(station!=='pad')p.visited.push(station);
  p.markets.pad.credits-=500000;p.credits+=500000;
  p.hp-=seed%47;
  p.ammo[4]=seed%(KITS.fusion.capacity+1);
  p.peakWorth=appraisal(p);
  return p;
}
export function freight(p,units){
  const offer=offers(p).find(o=>o.kind==='courier');
  ensure(offer,'No courier offer');
  for(const action of [{type:'accept',id:offer.id},{type:'buy',good:offer.good,qty:units}]){
    const out=transact(p,action);
    ensure(out.ok,out.text);
    verify(p,action,out.player,offer);
    p=out.player;
  }
  return p;
}

export function corpus(count=1000){
  const report={format:'free-vector.shipyard.v1',scope:'Synthetic funded docks, v2 transactions and synthetic courier arrivals. No pilot saves, real-time duration or physical flights.',
    status:'FAIL',seeds:count,completed:0,accepted:{},rejected:{},sealed:0,comparisons:0,failures:[]};
  const digest=new Bun.CryptoHasher('sha256');
  function send(p,type,id){
    const action=id===undefined?{type}:{type,id},prior=JSON.stringify(p);
    const out=transact(p,action);
    ensure(JSON.stringify(p)===prior,'Mutated source '+type);
    const outcome=inspect(p,action,out);
    const tally=out.ok?report.accepted:report.rejected,key=out.ok?type:outcome;
    tally[key]=(tally[key]??0)+1;
    report.comparisons++;
    if(p.mission?.kind==='courier')report.sealed++;
    digest.update(JSON.stringify([p.seed,p.rev,action,outcome,out.player])+'\n');
    return out.player;
  }
  function trial(seed){
    const id=hulls[1+seed%(hulls.length-1)],ports=FLEET[id].ports;
    const station=ports[Math.floor(seed/(hulls.length-1))%ports.length];
    const p=freight(dock(seed,station),1+seed%5);
    // Compare outright purchase and exchange from precisely the same state.
    const exchanged=send(p,'hull',id);
    const back=send(exchanged,'hull','kestrel');
    ensure(back.vessel!==p.vessel,'Recycled previous registration');
    const bought=send(p,'buyShip',id);
    send(bought,'buyShip',id);
    send(bought,'hull','kestrel');
    const old=send(bought,'switch',p.vessel);
    const empty=send(old,'store','fusion');
    send(empty,'store','fusion');
    const active=send(empty,'switch',bought.vessel);
    const restored=send(active,'retrieve','fusion');
    send(restored,'retrieve','fusion');
    const supplied=send(restored,'resupply');
    send(supplied,'resupply');
    let next=send(supplied,'sellKit','fusion');
    send(next,'sellKit','fusion');
    const stocked=kits.filter(key=>KITS[key].ports.includes(station));
    // Both a fully varied dealer test and a running partial configuration.
    send(next,'equip',kits[seed%kits.length]);
    for(let i=0;i<4;i++)next=send(next,'equip',stocked[(seed+i)%stocked.length]);
    const narrow=structuredClone(p);
    narrow.markets[p.station].credits+=p.credits;
    narrow.credits=0;
    send(narrow,'buyShip',id);
    send(p,'buyShip',hulls.find(key=>!FLEET[key].ports.includes(station)));
    // The same hull remains stored at the departure port after delivery.
    const job=active.mission;
    const flight={type:'flight',to:job.to,proof:job.id,ticks:36000,hp:active.hp,
      ammo:active.ammo.slice(),kills:0,lost:false};
    const leg=transact(active,flight);
    ensure(leg.ok,leg.text);
    verify(active,flight,leg.player);
    send(leg.player,'switch',p.vessel);
    send(leg.player,'retrieve','fusion');
  }
  for(let seed=0;seed<count;seed++){
    try{trial(seed);report.completed++;}
    catch(error){report.failures.push({seed,message:error.message});}
  }
  // Each kit receives an empty-fit attempt on every frame. Recovery-only
  // kits are staged as already recovered, independently of site navigation.
  report.matrix=0;
  for(const hull of hulls)for(const id of kits){
    try{
      const p=dock(49619,KITS[id].ports[0]??'pad');
      p.hull=hull;p.hp=FLEET[hull].hp;
      p.equipment=[];p.ammo.fill(0);
      if(!KITS[id].ports.length)p.recovered=[id];
      p.peakWorth=appraisal(p);
      const fitted=send(p,'equip',id);
      if(fitted.equipment.length){
        const stored=send(fitted,'store',id);
        const installed=send(stored,'retrieve',id);
        send(installed,'sellKit',id);
      }
      report.matrix++;
    }catch(error){report.failures.push({hull,id,message:error.message});}
  }
  report.sha256=digest.digest('hex');
  if(!report.failures.length)report.status='PASS';
  return report;
}
if(import.meta.main){
  const report=corpus();
  console.log(JSON.stringify(report,null,2));
  if(report.status!=='PASS')process.exitCode=1;
}
