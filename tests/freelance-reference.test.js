// SPDX-License-Identifier: Apache-2.0
// Isolated income paths use synthetic flight receipts. The final test
// earns a mixed receipt through normal flight controls and banks it.
import {test,expect} from 'bun:test';
import {pilotLog,restoreLog} from '../src/pilot-log.js';
import {levelOf} from '../src/career.js';
import {createGame,step} from '../src/sim.js';
import {DISCOVERIES} from '../src/discoveries.js';
import {endowment,quote} from '../scripts/economy-corpus.js';

const sites=kind=>Object.values(DISCOVERIES).filter(site=>site.kind===kind);
const find=(kind,index)=>sites(kind)[index].id;
const event=(rev,kind,subject)=>({kind,id:['v1',rev,kind,subject].join('/')});
const arrival=(p,to,events)=>({
  type:'flight',to,ticks:36000,hp:p.hp,ammo:p.ammo.slice(),proof:null,lost:false,
  kills:events.filter(e=>e.kind==='bounty').length,events,
});

async function fresh(){
  const log=pilotLog(null,null);
  await log.open(49619);
  return log;
}

// Both balances and the paying port matter. Net worth is not currency.
async function settle(log,cmd,credits){
  const p=log.snapshot.player,ticket=log.ticket;
  const receipt=await log.commit(ticket,cmd),q=log.snapshot.player;
  expect(receipt.delta).toBe(credits);
  expect(q.rev).toBe(p.rev+1);
  expect(q.credits).toBe(p.credits+credits);
  expect(endowment(q)).toEqual(endowment(p));
  for(const [id,m] of Object.entries(p.markets)){
    const delta=(cmd.to??p.station)===id?-credits:0;
    expect(q.markets[id].credits).toBe(m.credits+delta);
  }
  expect(q.stats.missions).toBe(0);
  expect(q.mission).toBeNull();
  expect(restoreLog(log.raw)).toEqual(log.snapshot);
  const saved=log.raw;
  expect(await log.commit(ticket,cmd)).toEqual(receipt);
  expect(log.raw).toBe(saved);
  return q;
}

async function swift(log){
  expect(levelOf(log.snapshot.player)).toBeGreaterThanOrEqual(2);
  const player=await settle(log,{type:'hull',id:'swift'},-4150);
  expect(player.hull).toBe('swift');
  expect(player.credits).toBeGreaterThanOrEqual(0);
}

test('Trade alone funds a second hull without a contract or a discovery',async()=>{
  const log=await fresh(),n=5,good='machinery';
  const buy=Number(quote(log.snapshot.player,'pad',good).buy);
  const p=await settle(log,{type:'buy',good,qty:n},-n*buy);
  const q=await settle(log,arrival(p,'outpost',[]),0);
  const sell=Number(quote(q,'outpost',good).sell);
  const r=await settle(log,{type:'sell',good,qty:n},n*sell);
  expect(r.credits).toBe(2500+n*(sell-buy));
  expect(r.stats.trades).toBe(n);
  expect(r.stats.freelance).toBe(0);
  await swift(log);
});

const careers=[
  ['bounty','bounties',5,450,1],
  ['survey','surveys',2,1100,4],
  ['salvage','salvage',6,320,1],
];
for(const [kind,counter,n,payment,rep] of careers){
  test(kind+' receipts alone fund a second hull with no contract or trade',async()=>{
    const log=await fresh();
    const subjects=Array.from({length:n},(_,i)=>kind==='bounty'?'interceptor/'+i:find(kind,i));
    const events=subjects.map(subject=>event(0,kind,subject));
    const q=await settle(log,arrival(log.snapshot.player,'outpost',events),n*payment);
    expect(q.rep).toEqual({reach:0,foundry:0,union:n*rep});
    expect(q.stats.freelance).toBe(n*payment);
    expect(q.stats.trades).toBe(0);
    expect(q.stats[counter]).toBe(n);
    if(kind!=='bounty')expect(q.discoveries.slice().sort()).toEqual(subjects.slice().sort());
    await swift(log);
  });
}

test('A rare find can wait for a compatible hull and be fitted once without a dealer charge',async()=>{
  const log=await fresh();
  const rare=sites('cache').find(t=>t.gear==='singularity');
  const events=[event(0,'cache',rare.id),event(0,'survey',find('survey',0)),event(0,'survey',find('survey',1))];
  const q=await settle(log,arrival(log.snapshot.player,'outpost',events),2200);
  expect(q.recovered).toContain('singularity');
  const fit={type:'equip',id:'singularity'};
  await expect(log.commit(log.ticket,fit)).rejects.toThrow();
  await swift(log);
  const r=await settle(log,fit,0);
  expect(r.equipment).toContain('singularity');
  expect(r.recovered).not.toContain('singularity');
  await expect(log.commit(log.ticket,fit)).rejects.toThrow();
  expect(log.snapshot.player).toEqual(r);
});

test('Distinct awards on the same wreck can settle, duplicated and relabelled sites cannot',async()=>{
  const log=await fresh(),p=log.snapshot.player;
  const events=[event(0,'bounty','wing/3'),event(0,'salvage','wreck:wing/3'),
    event(0,'survey','western-shelf')];
  const before=log.raw;
  await expect(log.commit(log.ticket,arrival(p,'reach',[...events,events[2]]))).rejects.toThrow();
  expect(log.raw).toBe(before);
  const ticket=log.ticket,q=await settle(log,arrival(p,'reach',events),450+320+1100);
  expect(q.rep).toEqual({union:0,foundry:0,reach:6});
  // The cash value and total counts still agree if the site is swapped.
  const altered=arrival(p,'reach',[...events.slice(0,2),
    event(0,'survey',sites('survey').find(s=>s.id!=='western-shelf').id)]);
  const after=log.raw;
  await expect(log.commit(ticket,altered)).rejects.toThrow(/conflict/);
  await expect(log.commit(log.ticket,arrival(q,'pad',[event(1,'survey','western-shelf')]))).rejects.toThrow();
  expect(log.raw).toBe(after);
});

test('Frontier flight to Reach earns the upgrade through verified activity',async()=>{
  const log=await fresh(),p=log.snapshot.player;
  const g=createGame(p.seed,'career',{player:p,to:'reach'});
  expect(g.combat.density).toBe('frontier');
  while(g.status==='flying'&&g.tick<6000)step(g,{throttle:1,boost:true,fire:true});
  expect(g.status).toBe('won');
  expect(g.career.action.proof).toBeNull();
  const events=g.career.action.events;
  expect(new Set(events.map(e=>e.id)).size).toBe(events.length);
  const earned=events.reduce((n,e)=>n+({survey:1100,salvage:320,bounty:450})[e.kind],0);
  const q=await settle(log,g.career.action,earned);
  expect(q.stats.freelance).toBe(earned);
  expect(q.stats.kills).toBeGreaterThan(0);
  expect(q.stats.salvage).toBeGreaterThan(0);
  expect(q.discoveries).toContain('western-shelf');
  expect(q.stats.trades).toBe(0);
  await swift(log);
},20000);
