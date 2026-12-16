// SPDX-License-Identifier: Apache-2.0
// Reuse input choices, never a prior flight result or an injected balance.
// Every movement is reintegrated on the live, newly identified career.
import assert from 'node:assert/strict';
import {pilot,hash,west,east,store,shop} from './command-voyage.js';
import {fly} from './enterprise-voyage.js';
import {accounts} from './jump-ledger-corpus.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';
import {tenders} from '../src/region.js';
import {HZ} from '../src/sim.js';
import industry from '../evidence/fv-012/enterprise-voyage.json';
import frontier from '../qualification/015/region-voyage.json';

// The independent historical oracle counts surface commerce and jump escrow.
// Add exactly the disjoint endpoints used by this itinerary.
export function balance(p){
  assert(!p.merchant?.job&&!p.jump?.contract&&!p.mission);
  const b=accounts(p),m=p.merchant,e=p.enterprise,r=p.regional;
  if(m){
    for(const t of [...m.transit,...m.feeds,...m.salvage]){
      if(!t.industrial)b[t.good]+=t.qty;
      if(t.custody==='transit')b.cash+=t.value;
    }
    for(const [g,n] of Object.entries(m.lostByGood))if(Object.hasOwn(b,g))b[g]+=n;
  }
  if(e)b.cash+=e.funds+(e.agreement?e.agreement.fee+e.agreement.value:0);
  for(const ship of p.command?.roster??[])b.cash+=ship.balance;
  if(r)b.cash+=(r.job?.fee??0)+Object.values(r.districts).reduce((v,d)=>v+d.funds,0);
  return b;
}
export async function frontierVoyage(){
  const path='evidence/fv-006c/voyages/fighter.json';
  const raw=await Bun.file(new URL('../'+path,import.meta.url)).text();
  assert.equal(hash(raw),'cd9875e9598b74036d10b7c931c41e5658373f4cf0b8a22ed6cda5f47605fa8b');
  const h=await pilot(raw),{p,log,rows}=h;
  let opening=balance(p()),serial,profit=0,starter;
  const boundaries=[],captures={};
  const snapshot=name=>{captures[name]=log.raw;};
  const visit=async(action,flight)=>{
    const rev=p().rev,day=p().day;
    await h.send(action,flight);
    const b=balance(p());
    if(action.type==='jumpCharter'){
      assert.equal(b.cash-opening.cash,760000);
      boundaries.push({rev:p().rev,event:'two jump markets',before:opening,after:b});
      opening=b;
    }
    assert.deepEqual(b,opening,'Unexplained balance at '+p().rev+' '+action.type);
    assert.equal(p().rev,rev+1);
    assert.equal(p().day,day+Number(!!flight));
    const hulls=[p().vessel,...p().hangar.map(s=>s.vessel),...p().capital.ships.map(s=>s.id)];
    assert.equal(new Set(hulls).size,hulls.length);
    const crew=p().command?.roster??[];
    assert.equal(new Set(crew.map(s=>s.captain)).size,crew.length);
    assert.equal(new Set(crew.map(s=>s.serial)).size,crew.length);
    assert(crew.every(s=>s.serial!==p().vessel&&hulls.includes(s.serial)));
    for(const f of Object.values(p().enterprise?.facilities??{})){
      assert.equal(f.owner,log.snapshot.id);
      if(f.site)assert.equal(f.site.owner,f.owner);
    }
  };
  const travel=async(to,kind)=>{
    const leg=fly(p(),to,kind);
    await visit(leg.action,leg.flight);
  };
  assert.equal(HZ,120);
  const supply={good:'medgel',qty:1};
  for(const row of industry.rows.slice(0,21)){
    const a=row.entry.action;
    if(a.type==='flight'){
      if(a.to==='pad'){
        const before=p().credits;
        await visit({type:'buy',...supply});
        await travel('pad','cruise');
        await visit({type:'sell',...supply});
        profit=p().credits-before;
        assert(profit>0);
      }else await travel(east,'mine');
    }else await visit(a);
    if(a.type==='schedule')snapshot('production');
  }
  assert.deepEqual(p().industry.mined,{iron:9});
  assert.deepEqual(p().industry.made,{steel:4,truss:2});
  assert.deepEqual(p().industry.used,{iron:8,steel:4});
  assert.equal(p().enterprise.facilities[shop].stock.truss,2);
  for(const row of frontier.rows){
    const a={...row.entry.action};
    if(a.type==='flight'){
      await travel(row.flight.options.to,row.flight.kind);
      continue;
    }
    if(a.serial==='airframe:v2/399')a.serial=serial;
    if(a.type==='regionBook')a.offer=tenders(p()).find(t=>t.kind==='recovery').id;
    await visit(a);
    if(a.type==='buyShip')serial=p().vessel;
    if(a.type==='dispatch'&&a.duty==='escort')snapshot('convoy');
    if(a.type==='suspendWorks'&&a.suspended)snapshot('construction');
    if(a.type==='regionBook')snapshot('tender');
  }
  const d=p().regional.districts.reach;
  assert.equal(d.paid,180);
  assert.equal(d.served,1);
  assert(d.losses>0&&d.rep===2);
  assert.deepEqual(p().enterprise.facilities[store].site.modules,['core','racks']);
  assert.equal(p().industry.consumed.truss,1);
  assert.equal(p().industry.used.truss,1);
  await visit({type:'jumpCharter'});
  for(const to of ['lyra','veil','lyra','reach']){
    const g=createPassage(p(),{to,site:null,assist:true,difficulty:'peaceful'});
    let transit=false;
    while(g.status==='flying'&&g.tick<30000){
      passageTick(g,{});
      if(!transit&&g.phase==='transit'){assert.throws(()=>passageReceipt(g));transit=true;}
    }
    assert(transit);
    assert.equal(g.status,'won');
    const receipt=passageReceipt(g);
    await visit({type:'jumpFlight',rev:p().rev,receipt},{kind:'jump',to,ticks:g.tick,gate:receipt.gate});
    if(to==='veil')snapshot('veil');
  }
  assert.equal(p().jump.deployment,null);
  starter=log.raw;
  snapshot('return');
  const restored=await pilot(starter);
  assert.equal(restored.log.raw,starter);
  const final=fly(restored.p(),west,'cruise');
  await restored.send(final.action,final.flight);
  await visit(final.action,final.flight);
  assert.equal(log.raw,restored.log.raw);
  assert.equal(p().station,west);
  assert(!p().sovereignty);
  for(const file of Object.values(captures))assert.equal((await pilot(file)).log.raw,file);
  const receipt={source:{path,sha256:hash(raw),revision:377,legacyFunding:'Includes synthetic funding receipts'},
    hz:HZ,profit,serial,starter:hash(starter),closing:hash(log.raw),boundaries,
    checkpoints:Object.fromEntries(Object.entries(captures).map(([name,s])=>[name,hash(s)])),
    day:p().day,rev:p().rev,region:p().regional,rows};
  return {receipt,starter,captures,log};
}
if(import.meta.main){
  const {receipt,starter,captures,log}=await frontierVoyage();
  if(process.argv[2])await Bun.write(process.argv[2],starter);
  if(process.argv[3]){
    for(const [name,raw] of Object.entries({...captures,closing:log.raw}))
      await Bun.write(process.argv[3]+'/'+name+'.json',raw);
  }
  console.log(JSON.stringify(receipt));
}
