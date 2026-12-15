// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {cargoFree,cargoUsed,newPlayer,newV2,newV3,offers,transact} from '../src/career.js';
import {activeCapital,capitalPort,capacity} from '../src/capital-ledger.js';
import {industryDesk} from '../src/industry.js';
import {jumpDesk} from '../src/jump-ledger.js';
import {galacticLog,restoreGalactic,SLOT,MAX_BYTES} from '../src/galactic-log.js';
import {journalSlot,reservedLandings,reserve} from '../src/fleet-log.js';
import {SYSTEMS} from '../src/stellar.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';
import {accounts,apply,arrival,establish,ledgerCorpus,toYard} from '../scripts/jump-ledger-corpus.js';

const charter={type:'jumpCharter'},cancel={type:'jumpCancel'};
const trade=(good,qty,type='jumpBuy')=>({type,good,qty});
const book=(p,to='lyra',kind='freight')=>({type:'jumpBook',id:jumpDesk(p,to).offers.find(o=>o.kind===kind).id});
const fromEvidence=path=>Bun.file(new URL('../evidence/'+path+'.json',import.meta.url)).text();
function refuse(p,a,reason){
  const raw=JSON.stringify(p),r=transact(p,a);
  expect(r.ok).toBe(false);
  expect(r.player).toBe(p);
  expect(JSON.stringify(p)).toBe(raw);
  if(reason)expect(r.text).toMatch(reason);
}

test('cutover only at the bonded yard, no empty slot upgrades or mutation on preview',()=>{
  const ground=apply(newV3(2),{type:'charter'});
  const base=apply(ground,toYard(ground));
  const mission=apply(base,{type:'accept',id:offers(base)[0].id});
  for(const p of [newPlayer(1),newV2(1),newV3(1),ground,mission]){
    refuse(p,charter);
    refuse(p,trade('alloys',1));
  }
  for(const p of [newV3(1),ground,base,mission]){
    const before=JSON.stringify(p),d=jumpDesk(p,'lyra');
    expect(d.blocked).toBeTruthy();
    expect(d.canTrade).toBe(false);
    expect(JSON.stringify(p)).toBe(before);
  }
  const initial=accounts(base),p=apply(base,charter);
  expect(p.jump.through).toBe(base.rev);
  expect(p.jump.transit.length).toBe(4);
  expect(accounts(p).cash).toBe(initial.cash+760000);
  expect(accounts(p).alloys).toBe(initial.alloys+11);
  expect(accounts(p).fuel).toBe(initial.fuel+45);
  expect(p.credits).toBe(base.credits);
  expect(p.day).toBe(base.day);
  refuse(p,charter);
  refuse(p,{type:'jumpFlight',rev:p.rev,receipt:{}});
  expect(jumpDesk(p,'veil').blocked).toMatch(/directly connected/);
  expect(jumpDesk(p,'__proto__').offers).toEqual([]);
});

test('freight holds real space and buyer escrow while cancellation returns both exactly once',()=>{
  let p=establish(3);
  const stale=book(p);
  p=apply(p,trade('alloys',cargoFree(p)-1));
  refuse(p,stale);
  const d=jumpDesk(p,'lyra'),job=d.offers.find(o=>o.kind==='freight');
  expect(job.qty).toBe(1);
  const next=apply(p,book(p));
  expect(cargoFree(next)).toBe(0);
  expect(next.markets.cinderEast.stock.alloys).toBe(p.markets.cinderEast.stock.alloys-1);
  expect(next.jump.markets.lyra.credits).toBe(p.jump.markets.lyra.credits-job.reward-job.value);
  expect(accounts(next)).toEqual(accounts(p));
  refuse(next,trade('alloys',1),/capacity/);
  refuse(next,trade('alloys',cargoUsed(next),'jumpSell'),/Insufficient cargo/);
  refuse(next,{type:'sell',good:'alloys',qty:1},/Return to Sawtooth/);
  refuse(next,{type:'capitalBuy',id:'shrike'},/Return to Sawtooth/);
  const returned=apply(next,cancel);
  expect(returned.jump).toEqual(p.jump);
  expect(returned.markets).toEqual(p.markets);
  expect(returned.cargo).toEqual(p.cargo);
  refuse(returned,cancel);
  const full=apply(returned,trade('alloys',1));
  expect(jumpDesk(full,'lyra').offers.map(o=>o.kind)).toEqual(['courier']);
});

test('no direct access to the home ledger, no same-port arbitrage or out-of-bounds trades',()=>{
  const p=establish(4),away=apply(p,arrival(p,'lyra'));
  for(const action of [toYard(away),{type:'buy',good:'alloys',qty:1},{type:'repair'},
    {type:'industry'},{type:'transfer',id:'iskra'},{type:'capitalBuy',id:'shrike'}]){
    refuse(away,action,/Return to Sawtooth/);
  }
  for(const qty of [null,-1,0,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER])refuse(away,trade('fuel',qty));
  for(const good of [null,[],42,'iron','__proto__','constructor'])refuse(away,trade(good,1));
  refuse(away,{...trade('fuel',1),credits:99});
  for(const row of jumpDesk(away,'veil').goods){
    const bought=apply(away,trade(row.good,row.maxBuy));
    const sold=apply(bought,trade(row.good,row.maxBuy,'jumpSell'));
    expect(sold.credits).toBeLessThan(away.credits);
    expect(sold.jump.markets.lyra.stock).toEqual(away.jump.markets.lyra.stock);
    expect(accounts(sold)).toEqual(accounts(p));
  }
  const assigned=apply(away,book(away,'veil','courier'));
  refuse(assigned,arrival(assigned,'reach'),/cancel/);
  expect(jumpDesk(assigned,'reach').blocked).toMatch(/cancel/);
  expect(jumpDesk(assigned,'veil').blocked).toBe('');
});

test('no buyer credit means no dispatch or unsupported claims, and the free return stays open',()=>{
  const p=establish(5);
  p.jump.markets.lyra.credits=0;
  expect(jumpDesk(p,'lyra').offers).toEqual([]);
  const cargo=apply(p,trade('alloys',1));
  const depleted=apply(cargo,arrival(cargo,'lyra',{site:SYSTEMS.lyra.sites[0]}));
  expect(depleted.credits).toBe(cargo.credits-40);
  depleted.jump.markets.lyra.credits=0;
  depleted.credits=0;
  refuse(depleted,trade('alloys',1,'jumpSell'),/treasury/);
  refuse(depleted,arrival(depleted,'veil'),/toll/);
  const home=apply(depleted,arrival(depleted,'reach'));
  expect(home.jump.system).toBe('reach');
  expect(home.credits).toBe(0);
});

test('one physical passage admits one crossing, one transfer, one delivery and one payout',()=>{
  let p=establish(6);
  p=apply(p,book(p));
  const site=SYSTEMS.lyra.sites[2];
  const flight=createPassage(p,{to:'lyra',assist:true,difficulty:'peaceful',site:site.id});
  const before=JSON.stringify(p);
  expect(()=>passageReceipt(flight)).toThrow();
  while(flight.phase==='departure'&&flight.tick<12000)passageTick(flight);
  expect(flight.phase).toBe('transit');
  expect(()=>passageReceipt(flight)).toThrow();
  expect(JSON.stringify(p)).toBe(before);
  while(flight.status==='flying'&&flight.tick<30000)passageTick(flight);
  expect(flight.status).toBe('won');
  const action={type:'jumpFlight',rev:p.rev,receipt:passageReceipt(flight)};
  const next=apply(p,action);
  expect(next.jump.discoveries).toEqual([site.id]);
  expect(next.jump.arrivals).toBe(1);
  expect(next.stats.salvage).toBe(p.stats.salvage+1);
  expect(next.credits).toBe(p.credits+p.jump.contract.reward-40+site.reward);
  expect(next.jump.contract).toBeNull();
  expect(next.jump.fees).toBe(40);
  expect(next.jump.delivered).toBe(4);
  expect(accounts(next)).toEqual(accounts(p));
  refuse(next,action);
  const back=apply(next,arrival(next,'reach'));
  refuse(back,arrival(back,'lyra',{site}));
  expect(apply(back,arrival(back,'lyra')).credits).toBe(back.credits-40);
});

test('malformed, conflicting and incomplete receipts do not mutate escrow or captain',()=>{
  const p=establish(7);
  for(const mutate of [
    r=>r.rev++,r=>r.vessel='other',r=>r.contract='unknown',r=>r.gate=r.exit,
    r=>r.hp++,r=>r.difficulty='easy',r=>r.escort=true,r=>r.convoyLost=true,
    r=>r.credits=10,r=>r.to='veil',r=>r.from='veil',r=>r.berth='cinderEast',
    r=>r.samples.gate.vel[2]*=-1,r=>r.samples.exit.fuel--,r=>delete r.samples.dock,
    r=>r.samples.clear.pos=[0,0,1],r=>r.samples.released.tick=r.samples.exit.tick,
    r=>r.samples.exit.pos[0]++,r=>r.samples.gate.q[0]=NaN,
    r=>r.discoveries=['unknown'],r=>r.discoveries=['x','x']
  ]){
    const action=arrival(p,'lyra');
    mutate(action.receipt);
    refuse(p,action);
  }
  const noShots=arrival(p,'lyra',{danger:'escort'});
  noShots.receipt.samples.guard=[];
  refuse(p,noShots);
  const loss=apply(p,arrival(p,'lyra',{danger:'lost'}));
  const safe=apply(p,arrival(p,'lyra',{danger:'escort'}));
  expect(loss.jump.lost).toEqual({alloys:2});
  expect(loss.jump.delivered).toBe(3);
  expect(safe.jump.delivered).toBe(4);
  expect(safe.credits-loss.credits).toBe(460);
  expect(accounts(safe)).toEqual(accounts(loss));
});

test('all three heavy hulls move one serial only, retain regular inventory, refuse Veil and reboard at home',async()=>{
  const source=await restoreGalactic(await fromEvidence('fv-006c/voyages/funded'));
  const base=apply(source.player,charter);
  for(const id of ['shrike','longhaul','resolute']){
    let p=apply(base,trade('alloys',1));
    p=apply(p,{type:'capitalBuy',id});
    p=apply(p,{type:'capitalFit',id:'hold'});
    const free=cargoFree(p),ship=activeCapital(p);
    p=apply(p,book(p));
    expect(cargoFree(p)).toBe(free);
    expect(jumpDesk(p,'lyra').free).toBe(capacity(ship)-p.jump.contract.qty);
    expect(capitalPort(p)).toBe(false);
    const away=apply(p,arrival(p,'lyra'));
    expect(away.jump.deployment).toEqual({vessel:ship.id,home:'cinderEast',mooring:'lyraSpindle',regular:p.vessel});
    expect(away.capital.ships).toEqual([{...ship,station:'lyraSpindle'}]);
    expect(capitalPort(away)).toBe(false);
    for(const key of ['vessel','ammo','equipment','cargo','hangars','hp','hull'])expect(away[key]).toEqual(p[key]);
    expect(jumpDesk(away,'veil').blocked).toMatch(/capital/);
    refuse(away,arrival(away,'veil'),/capital/);
    refuse(away,trade('alloys',1,'jumpSell'),/retained ship/);
    refuse(away,{type:'capitalBoard',id:p.vessel});
    const home=apply(away,arrival(away,'reach'));
    expect(home.jump.deployment).toBeNull();
    expect(activeCapital(home)).toEqual(ship);
    expect(capitalPort(home)).toBe(true);
    expect(accounts(home)).toEqual(accounts(p));
    expect(apply(home,{type:'capitalBoard',id:p.vessel}).capital.active).toBeNull();
  }
});

test('Helmsman surface export retains every old receipt and accounts for industrial custody on both sides',async()=>{
  const log=galacticLog(null,null);
  await log.restore(await fromEvidence('fv-006d-hf1/voyage/surface'));
  const old=log.snapshot,player=()=>log.snapshot.player,send=a=>log.commit(log.ticket,a);
  await send(toYard(player()));
  await send(charter);
  const before=player(),oldConsumed=before.industry.consumed.iron??0;
  expect(before.industry.hold.iron).toBe(6);
  const pledge=industryDesk(before).offers[0];
  await send({type:'pledge',id:pledge.id});
  await send(arrival(player(),'lyra'));
  const exported=trade('iron',4,'jumpExport');
  const ticket=log.ticket,first=await send(exported);
  expect(player().industry.hold.iron).toBe(2);
  expect(player().jump.markets.lyra.materials.iron).toBe(4);
  expect(player().industry.contract.id).toBe(pledge.id);
  expect(accounts(player())).toEqual(accounts(before));
  expect(await log.commit(ticket,exported)).toEqual(first);
  await expect(send(exported)).rejects.toThrow(/Insufficient cargo/);
  expect((await restoreGalactic(log.raw)).player).toEqual(player());
  await send(arrival(player(),'reach'));
  expect(player().industry.consumed.iron).toBe(oldConsumed+3);
  expect(player().jump.markets.lyra.materials.iron).toBe(1);
  expect(player().industry.spent).toEqual(before.industry.spent);
  expect(player().capital).toEqual(before.capital);
  expect(log.snapshot.entries.slice(0,old.entries.length)).toEqual(old.entries);
  const corrupt=JSON.parse(log.raw);
  corrupt.player.industry.hold.iron++;
  await expect(restoreGalactic(JSON.stringify(corrupt))).rejects.toThrow(/verification failed/);
});

test('bounded log reserves every free return, cancellation and final atmospheric descent',async()=>{
  const seed=8,id='1'.repeat(32);
  const start=JSON.stringify({format:SLOT,id,seed,migration:null,expansion:null,entries:[],player:newV3(seed)});
  const disk={raw:start,getItem(){return this.raw;},setItem(key,value){this.raw=value;}};
  const log=journalSlot(disk,null,{SLOT,MAX_BYTES,MAX_ENTRIES:7,restore:restoreGalactic,previous:[]});
  await log.open(0);
  const player=()=>log.snapshot.player,send=a=>log.commit(log.ticket,a);
  await send({type:'charter'});
  await send(toYard(player()));
  await send(charter);
  expect(log.canJump('lyra')).toBeTrue();
  expect(log.canJump('lyra',true)).toBeTrue();
  await send(arrival(player(),'lyra'));
  expect(log.canJump('veil')).toBeFalse();
  expect(reservedLandings(player())).toBe(2);
  expect(log.canJump('reach',true)).toBeFalse();
  expect(log.canJump('reach')).toBeTrue();
  await expect(send(arrival(player(),'veil'))).rejects.toThrow(/reserved/);
  await expect(send(book(player(),'reach'))).rejects.toThrow(/reserved/);
  await send(trade('fuel',1));
  expect(log.canJump('reach')).toBeTrue();
  expect(log.canJump('veil')).toBeFalse();
  const size=log.raw.length;
  await send(arrival(player(),'reach'));
  expect(log.raw.length-size).toBeLessThan(reserve);
  expect(reservedLandings(player())).toBe(1);
  const descent=toYard(player());
  delete descent.outpost;
  await send({...descent,to:'pad'});
  expect(reservedLandings(player())).toBe(0);
  expect(player().station).toBe('pad');
});

test('seeded post-jump conflicts, failed writes and original-prefix recovery replay deterministically',async()=>{
  const first=await ledgerCorpus(6);
  expect(first).toEqual(await ledgerCorpus(6));
  expect(first.legacy).toBeGreaterThan(0);
  expect(first.losses).toBeGreaterThan(0);
  expect(first.escorts).toBeGreaterThan(0);
});

test('saturation retires a route until demand returns, preventing phantom escorts or losses',()=>{
  let p=establish(1);
  p=apply(p,arrival(p,'lyra'));
  p=apply(p,trade('fuel',14));
  p=apply(p,arrival(p,'reach'));
  p=apply(p,trade('fuel',14,'jumpSell'));
  p=apply(p,arrival(p,'lyra'));
  expect(p.markets.cinderEast.stock.fuel).toBe(20);
  expect(p.jump.transit.some(s=>s.from==='lyra'&&s.to==='reach')).toBeFalse();
  for(const danger of ['escort','lost'])refuse(p,arrival(p,'reach',{danger}),/No funded convoy/);
  const home=apply(p,arrival(p,'reach',{danger:'empty'}));
  expect(home.jump.escorts).toBe(0);
  expect(home.jump.lost).toEqual({});
  expect(home.jump.delivered-p.jump.delivered).toBe(3);
  expect(home.credits).toBe(p.credits);
  expect(accounts(home)).toEqual(accounts(p));
});
