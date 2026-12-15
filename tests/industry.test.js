// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {readFileSync} from 'node:fs';
import {newV3,newV2,newPlayer,cargoFree,transact,offers} from '../src/career.js';
import {galacticLog,restoreGalactic,SLOT} from '../src/galactic-log.js';
import {industryDesk} from '../src/industry.js';
import {depositsFor} from '../src/deposits.js';
import {finishCollection} from '../src/prospect-flight.js';

const read=path=>readFileSync(new URL('../evidence/fv-006d/'+path,import.meta.url),'utf8');
const send=(p,a)=>{
  const result=transact(p,a);
  if(!result.ok)throw Error(result.text);
  return result.player;
};
function reject(p,a,why){
  const before=JSON.stringify(p),r=transact(p,a);
  expect(r.ok).toBeFalse();
  expect(r.player).toBe(p);
  expect(JSON.stringify(r.player)).toBe(before);
  if(why)expect(r.text).toMatch(why);
}
const join={type:'industry'},equip={type:'equip',id:'cutter'};
const charter=(seed=49619)=>send(newV3(seed),{type:'charter'});
const pilot=()=>send(send(charter(),join),equip);
const site=(p,index=0)=>depositsFor(p.world,p.seed)[index];
const lot=(p,cut=3,taken=cut,index=0)=>({id:site(p,index).id,cut,taken});
function landing(p,lots,to=p.station,orbital=false){
  return {type:'flight',to,ticks:60000,hp:p.hp,ammo:p.ammo.slice(),lost:false,proof:null,kills:0,
    ...(p.station===to?{returned:true}:{}),...(orbital?{outpost:to}:{}),
    ...(lots?{mining:{rev:p.rev,vessel:p.vessel,lots}}:{})};
}
const process=good=>({type:'process',good}),shift={type:'shift'};
const collect=(p,k=0)=>({type:'collect',id:p.industry.jobs[k].id});
const sell=(good,qty)=>({type:'deliver',good,qty});

test('IRONWAKE and VAGRANT STARS · retain both donor losses and conserve Free-Vector pickups',()=>{
  const raw=read('studies/pickup.json');
  expect(new Bun.CryptoHasher('sha256').update(raw).digest('hex')).toBe(
    '7f26860b4ddacccc16a064061ef0c94de4cfefc9d49d516c03b6248099055b77');
  const fixtures=JSON.parse(raw);
  expect(fixtures.filter(r=>r.room===1)).toEqual(['IRONWAKE','VAGRANT_STARS'].map(title=>
    ({title,room:1,initial:3,credited:1,loose:0,unaccounted:2})));
  for(const {title,room,initial,credited,loose,unaccounted} of fixtures){
    expect(initial).toBe(credited+loose+unaccounted);
    const fragment={id:title,qty:initial};
    const m={fragment,free:room,collected:0,lots:[{cut:initial,taken:0}]};
    expect(finishCollection(m)).toBe(credited);
    expect(finishCollection(m)).toBe(0);
    if(room<initial)expect(m.fragment).toBe(fragment);
    expect(m.collected+(m.fragment?.qty??0)).toBe(initial);
    expect(m.fragment?.qty??0).toBe(loose+unaccounted);
    // Reoffer only enough room for one unit per attempt. An exhausted
    // identity cannot be paid again even when there is room to spare.
    for(let n=0;n<4;n++){
      m.free=1;
      finishCollection(m);
      expect(m.lots[0].taken).toBe(m.collected);
      expect(m.collected+(m.fragment?.qty??0)).toBe(initial);
    }
    expect(m.fragment).toBeNull();
    expect(m.collected).toBe(3);
  }
});

test('the charter is opt-in and neither old journals nor an unequipped ship may extract',()=>{
  for(const p of [newPlayer(1),newV2(1),newV3(1)])reject(p,join);
  const c=charter();
  reject(c,landing(c,[lot(c)]));
  reject(c,equip);
  reject(c,sell('iron',1));
  const unarmed=send(c,join);
  expect(unarmed.industry.through).toBe(c.rev);
  expect(unarmed.credits).toBe(c.credits);
  expect(unarmed.markets).toEqual(c.markets);
  reject(unarmed,join);
  reject(unarmed,landing(unarmed,[lot(c)]),/launch/);
  const ready=send(unarmed,equip),mission=offers(ready).find(m=>m.kind==='courier');
  const booked=send(ready,{type:'accept',id:mission.id});
  reject(booked,{...landing(booked,[lot(c)],mission.to),proof:mission.id},/launch/);
});

test('the mineral and reserve follow a known launch, seed, world and docked hull',()=>{
  const p=pilot(),a=lot(p),b=lot(p,3,3,1),flight=landing(p,[a]),m=flight.mining;
  for(const fields of [{rev:p.rev-1},{vessel:'airframe:v2/444'}, {world:p.world}]){
    reject(p,{...flight,mining:{...m,...fields}});
  }
  const alien=depositsFor('iskra',p.seed)[0],wrong=depositsFor('cinder',p.seed+1)[0];
  for(const lots of [null,[],[null],[a,a],[{...a,mineral:'ice'}],[{...a,id:alien.id}],[{...a,id:wrong.id}],
    [{...a,id:'__proto__'}],[lot(p,2)],[lot(p,3,4)],[lot(p,3,-1)],[lot(p,0)],[lot(p,3,1.5)],
    [lot(p,3,1)],[lot(p,6,0)],[lot(p,3,0),b],[lot(p,3,3),lot(p,12,12,1)]]){
    reject(p,{...flight,mining:{...m,lots}});
  }
  reject(p,{...flight,lost:true});
  reject(p,{...flight,ticks:153});
  reject(p,{...landing(p,[lot(p,3,3,12)]),ticks:1000},/short/);
  const r=send(p,landing(p,[a,b]));
  expect(r.industry.spent).toEqual({[a.id]:3,[b.id]:3});
  expect(r.industry.hold).toEqual({iron:3,ice:3});
  expect(r.cargo).toEqual({});
  reject(r,flight,/launch/);
});

test('partial hold · write off only the unclaimed remainder at docking, never the previous cargo',()=>{
  let p=pilot();
  p=send(p,landing(p,[lot(p,12)]));
  p=send(p,{type:'buy',good:'machinery',qty:1});
  expect(cargoFree(p)).toBe(1);
  const r=send(p,landing(p,[lot(p,3,1,1)]));
  expect(r.industry.hold).toEqual({iron:12,ice:1});
  expect(r.industry.lost).toEqual({ice:2});
  expect(r.industry.mined).toEqual({iron:12,ice:3});
  expect(r.cargo).toEqual({machinery:1});
  expect(cargoFree(r)).toBe(0);
  reject(r,landing(r,[lot(r,3,0)]),/capacity/);
  reject(r,landing(r,[lot(r,3,1)]),/capacity/);
  reject(r,{type:'buy',good:'machinery',qty:1});
  const paid=send(r,sell('ice',1));
  expect(cargoFree(paid)).toBe(1);
  const carried=send(paid,{type:'transfer',id:'iskra'});
  expect(paid.credits-carried.credits).toBe(110+2*13);
  expect(carried.industry).toEqual(paid.industry);
  expect(carried.cargo).toEqual(paid.cargo);
  expect(offers(carried).find(m=>m.kind==='courier')?.qty).toBe(1);
});

test('the last short cut exhausts a deposit exactly once, including a later visit from another port',()=>{
  for(const k of [0,1,2,3,12,13,14,15]){
    let p=pilot();
    const {id,mineral,initial}=site(p,k);
    for(let left=initial;left>0;){
      const cut=Math.min(left,9);
      p=send(p,landing(p,[lot(p,cut,cut,k)],p.station==='pad'?'yard':'pad'));
      left-=cut;
      expect(p.industry.spent[id]).toBe(initial-left);
      p=send(p,sell(mineral,cut));
    }
    expect(p.industry.mined).toEqual({[mineral]:initial});
    expect(p.industry.lost).toEqual({});
    reject(p,landing(p,[lot(p,1,1,k)]),/exhausted/);
  }
});

test('capacity belongs to the station, full holds leave completed bins intact, and pickup is once-only',()=>{
  for(const [to,capacity] of [['pad',2],['cinderEast',4]]){
    let p=pilot();
    p=send(p,landing(p,[lot(p,12)],to,capacity===4));
    for(let n=0;n<capacity;n++)p=send(p,process('steel'));
    expect(industryDesk(p).used).toBe(capacity);
    reject(p,collect(p),/production/);
    reject(p,process('steel'),/occupied/);
    p=send(p,shift);
    reject(p,process('steel'),/occupied/);
    reject(p,shift,/pending/);
    const claim=collect(p),other=to==='pad'?'yard':'cinderWest';
    p=send(p,landing(p,null,other,capacity===4));
    reject(p,claim,/local/);
    const free=cargoFree(p);
    p=send(p,landing(p,[lot(p,Math.ceil(free/3)*3,free,1)],to,capacity===4));
    expect(cargoFree(p)).toBe(0);
    reject(p,claim,/hold space/);
    p=send(p,sell('ice',1));
    p=send(p,claim);
    expect(p.industry.made).toEqual({steel:1});
    expect(p.industry.used).toEqual({iron:2});
    expect(cargoFree(p)).toBe(0);
    reject(p,claim,/local/);
  }
});

test('a missing second ingredient, insufficient fee or unsupported recipe never retires inputs',()=>{
  let p=pilot();
  p=send(p,landing(p,[lot(p)]));
  reject({...p,credits:63},process('steel'),/credits/);
  p=send(p,process('steel'));
  p=send(p,shift);
  p=send(p,collect(p));
  for(const id of ['pump','array','rawore','toString','__proto__'])reject(p,process(id));
  expect(p.industry.hold).toEqual({iron:1,steel:1});
  for(const qty of [0,2,-1,.5,NaN,Infinity])reject(p,sell('iron',qty));
  reject(p,sell('rawore',1));
  reject(p,{type:'sell',good:'iron',qty:1});
  reject({...p,markets:{...p.markets,pad:{...p.markets.pad,credits:0}}},sell('iron',1),/treasury/);
});

test('extraction contract · reserved money and demand, new work, station, deadline and return',()=>{
  let p=pilot();
  p=send(p,landing(p,[lot(p)]));
  const offer=industryDesk(p).offers[0],pledge={type:'pledge',id:offer.id},fulfil={type:'fulfil',id:offer.id};
  const r=send(p,pledge);
  expect(r.markets.pad.credits).toBe(p.markets.pad.credits-offer.pay);
  expect(industryDesk(r).demand.iron).toBe(21);
  reject(r,pledge);
  reject(r,fulfil,/Complete/);
  const cancel=send(r,{type:'cancelPledge',id:offer.id});
  expect(cancel.markets).toEqual(p.markets);
  reject(cancel,pledge);
  const away=send(r,landing(r,[lot(r)],'yard'));
  reject(away,fulfil,/contracting/);
  let back=send(away,landing(away,null,'pad'));
  while(back.industry.day<offer.expires)back=send(back,landing(back));
  const paid=send(back,fulfil);
  expect(paid.credits-back.credits).toBe(offer.pay);
  expect(paid.industry.hold.iron).toBe(3);
  expect(paid.industry.stock).toEqual({pad:{iron:3}});
  expect(paid.industry.contract).toBeNull();
  reject(paid,fulfil);
  const expired=send(back,landing(back));
  expect(expired.markets.pad.credits).toBe(p.markets.pad.credits);
  expect(expired.industry.contract).toBeNull();
  expect(expired.industry.hold.iron).toBe(6);
  reject(expired,fulfil);
});

test('deposit, work and credit alterations are rejected on canonical restore with the Capital Fleet prefix intact',async()=>{
  const raw=read('studies/return/surface.json'),before=await restoreGalactic(raw);
  const storage={value:raw,getItem(k){expect(k).toBe(SLOT);return this.value;},setItem(k,v){this.value=v;}};
  const log=galacticLog(storage,null);
  await log.open(0);
  const send=a=>log.commit(log.ticket,a),player=()=>log.snapshot.player;
  await send(join);
  await send(equip);
  const ticket=log.ticket,action=landing(player(),[lot(player(),6)]);
  await send(action);
  await send(process('steel'));
  const saved=log.raw;
  expect(log.snapshot.entries.slice(0,before.entries.length)).toEqual(before.entries);
  expect(player().capital).toEqual(before.player.capital);
  for(const alter of [
    i=>i.spent[site(player()).id]--,
    i=>{delete i.hold.iron;i.hold.ice=4;},
    i=>i.jobs[0].station='yard',
    i=>i.jobs[0].good='array',
    (i,s)=>s.player.credits++,
    (i,s)=>s.entries[ticket.rev].action.mining.lots[0].id=site(player(),1).id,
  ]){
    const bad=JSON.parse(saved);
    alter(bad.player.industry,bad);
    await expect(log.restore(JSON.stringify(bad))).rejects.toThrow(/verification/);
    expect(log.raw).toBe(saved);
    expect(storage.value).toBe(saved);
  }
  await expect(log.commit({...ticket,id:'wrong'},action)).rejects.toThrow(/invalid order/);
  await expect(log.commit(ticket,{...action,ticks:60001})).rejects.toThrow(/conflict/);
  await log.commit(ticket,action);
  expect(log.raw).toBe(saved);
});

import {journalSlot,reservedLandings,reserve} from '../src/fleet-log.js';
import {industrialDay} from '../src/industry.js';

test('an orbital pledge cannot crowd out the last descent and escrow cancellation',async()=>{
  const log=galacticLog(null,null),send=a=>log.commit(log.ticket,a);
  const player=()=>log.snapshot.player;
  await log.open(49619);
  await send({type:'charter'});
  await send(join);
  await send(equip);
  await send(landing(player(),[lot(player())],'cinderEast',true));
  const {id}=industryDesk(player()).offers[0];
  await send({type:'pledge',id});
  const bytes=new TextEncoder().encode(log.raw).length;
  for(const byBytes of [true,false]){
    const small=journalSlot(null,null,{SLOT,MAX_BYTES:byBytes?bytes+2*reserve:3000000,
      MAX_ENTRIES:byBytes?8800:player().rev+2,previous:[],restore:restoreGalactic});
    await small.restore(log.raw);
    const p=()=>small.snapshot.player,order=a=>small.commit(small.ticket,a);
    expect(reservedLandings(p())).toBe(2);
    expect(small.canStage).toBeFalse();
    expect(small.canDepart).toBeTrue();
    await expect(order(process('steel'))).rejects.toThrow(/reserved/);
    await order(landing(p(),[lot(p(),3,3,1)],'pad'));
    expect(reservedLandings(p())).toBe(1);
    expect(small.canDepart).toBeFalse();
    await order({type:'cancelPledge',id});
    expect(reservedLandings(p())).toBe(0);
    expect(p().industry.hold).toEqual({iron:3,ice:3});
    expect((await restoreGalactic(small.raw)).player).toEqual(p());
  }
});

test('saturated freight dispatch keeps excess with its owner and consumes each lot exactly once',()=>{
  const p=pilot(),i=p.industry;
  // Deliberately load more than can be dispatched per day. This is an
  // isolated scheduler input, not an importable career checkpoint.
  for(const station of Object.keys(p.markets))i.stock[station]={iron:4};
  const count=Object.keys(i.stock).length;
  for(let day=1;day<=8;day++){
    const previous=structuredClone(i.stock);
    industrialDay(p);
    const stock=Object.values(i.stock).reduce((n,s)=>n+s.iron,0);
    const moving=i.transit.reduce((n,t)=>n+t.qty,0);
    expect(stock+moving+(i.consumed.iron??0)).toBe(count*4);
    expect(i.transit.length).toBeLessThanOrEqual(16);
    expect(new Set(i.transit.map(t=>t.id)).size).toBe(i.transit.length);
    for(const t of i.transit){
      expect(t.from).not.toBe(t.to);
      expect(t.good).toBe('iron');
      expect(previous[t.from].iron-(i.stock[t.from]?.iron??0)).toBe(t.qty);
    }
  }
  expect(i.stock).toEqual({});
  expect(i.transit).toEqual([]);
  expect(i.consumed).toEqual({iron:count*4});
});
