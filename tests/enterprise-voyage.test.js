// SPDX-License-Identifier: Apache-2.0
// Replay recorded commands through the journal and reconstruct the expected
// account movements without importing the production or transport modules.
import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {galacticLog,preEnterpriseJournal} from '../src/galactic-log.js';
import {ALL_PORTS} from '../src/orbital-economy.js';
import {directedLane,networkChart} from '../src/orbital-layout.js';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const sha=raw=>new Bun.CryptoHasher('sha256').update(raw).digest('hex');
const route=JSON.parse(read('evidence/fv-012/enterprise-voyage.json'));
const east='cinderEast',west='cinderWest';
const row=rev=>route.rows.find(r=>r.after.rev===rev);
const cargo=m=>[...m.transit,...m.feeds];
const distance=(a,b)=>Math.hypot(...a.map((n,k)=>n-b[k]));

// The pilot never trades market goods here. Existing NPC packets and feeder
// flights still change the individual treasuries on every market day.
function checkCash(before,after){
  const r=after.rev;
  const cash=Object.fromEntries(Object.entries(before.markets).map(([id,m])=>[id,m.credits]));
  const previous=before.merchant,now=after.merchant;
  if(after.day!==before.day){
    for(const s of cargo(previous)){
      if(s.industrial)continue; // Guarded truss delivery pays the operator below.
      cash[s.threat?s.to:s.from]+=s.value;
    }
    for(const s of cargo(now))if(!s.industrial)cash[s.to]-=s.value;
  }
  // [pilot, operating, treasury, treasury delta]. No fees depend on net worth.
  const [pilot=0,operator=0,id,delta]=({
    381:[-140,0,east,140],383:[-400,0,'pad',400],384:[-950,0,'pad',950],
    385:[-2300,0,'pad',2300],388:[-980,0,east,980],389:[-1120,0,east,1120],
    390:[-1000,1000],392:[0,-128,east,128],393:[0,-168,east,168],
    394:[0,-40,east,40],396:[0,-280,east,280],397:[0,-40,east,40],398:[0,-40,east,40],
    399:[0,-75,west,-2524],400:[0,0,east,75],401:[0,0,west,-1150],
    402:[1150,2524],403:[0,-240,east,240]
  })[r]??[];
  if(id)cash[id]+=delta;
  assert.equal(after.credits,before.credits+pilot);
  const funds=after.enterprise?.funds??0;
  assert.equal(funds,(before.enterprise?.funds??0)+operator);
  for(const [key,amount] of Object.entries(cash))
    assert.equal(after.markets[key].credits,amount,'Unexpected settlement at '+key+' #'+r);
  const escrow=r===399?2524+75:r===401?1150:0;
  const loaded=now?cargo(now).reduce((n,s)=>n+s.value,0):0;
  assert.equal(Object.values(cash).reduce((n,c)=>n+c,0)+after.credits+funds+escrow+loaded,35502500);
}

function checkResources(p){
  const r=p.rev,i=p.industry,e=p.enterprise;
  if(!e)return;
  const iron=Number(r>=386)*9,steel=r<393?0:r===393?2:4,truss=r<398?0:2;
  assert.deepEqual(i.mined,iron?{iron}:{});
  assert.deepEqual(i.used,{...(steel&&{iron:2*steel}),...(truss&&{steel:2*truss})});
  assert.deepEqual(i.made,{...(steel&&{steel}),...(truss&&{truss})});
  const accounts=[i.hold,...Object.values(i.stock)];
  for(const f of Object.values(e.facilities)){
    assert.equal(f.owner,e.owner);
    assert.equal(f.serial,'works:v1/'+e.owner+'/'+f.id);
    const receipt={warehouse:381,refinery:388,workshop:389}[f.type];
    assert.equal(f.receipt,e.owner+'/'+receipt);
    accounts.push(f.stock);
    for(const w of f.work){
      assert.deepEqual(w.input,w.good==='steel'?{iron:2}:{steel:2});
      accounts.push(w.input);
    }
  }
  const inTransit=p.merchant.transit.filter(s=>s.industrial);
  assert.equal(inTransit.length,Number(r===400||r===401));
  if(inTransit.length)assert.deepEqual(inTransit[0],route.shipment);
  assert.equal(!!e.agreement,r===399);
  for(const s of [...inTransit,...(e.agreement?[e.agreement]:[])])accounts.push({[s.good]:s.qty});
  const count=key=>accounts.reduce((n,q)=>n+(q[key]??0),0);
  assert.deepEqual(['iron','steel','truss'].map(count),[iron-2*steel,steel-2*truss,truss]);
  const f=key=>e.facilities[key+'/'+east];
  assert.equal(i.hold.iron??0,r===386?9:0);
  assert.equal(f('warehouse')?.stock.iron??0,r<387?0:r<391?9:1);
  assert.equal(f('refinery')?.work.length??0,r===392||r===393?2:0);
  assert.equal(f('refinery')?.stock.steel??0,r<395?steel:0);
  assert.equal(f('workshop')?.stock.steel??0,r===395?4:0);
  assert.equal(f('workshop')?.work.length??0,r===396||r===397?2:0);
  assert.equal(f('workshop')?.stock.truss??0,r===398?2:0);
  assert.equal(i.stock[west]?.truss??0,r>=402?2:0);
}

async function restore(raw){
  const log=galacticLog(null,null);
  await log.restore(raw);
  assert.equal(log.raw,raw);
  return log;
}

async function replay(log,record,inspect){
  let rejected=0;
  for(const {ticket,entry,after,sha256,flight} of record.rows){
    const before=log.snapshot.player;
    assert.deepEqual(log.ticket,ticket);
    assert.deepEqual(await log.commit(ticket,entry.action),entry);
    assert.equal(sha(log.raw),sha256);
    const p=log.snapshot.player;
    assert.equal(p.rev,after.rev);
    assert.equal(p.day,before.day+Number(!!flight));
    assert.equal(p.industry.day,(before.industry?.day??0)+Number(!!flight||entry.action.type==='worksShift'));
    assert.equal(p.credits,after.credits);
    assert.equal(p.enterprise?.funds,after.funds);
    assert.deepEqual(p.industry.hold,after.hold);
    inspect?.(before,p,log.raw);
    for(const failure of record.refusals.filter(x=>x.rev===p.rev)){
      await assert.rejects(log.commit(log.ticket,failure.action),{message:failure.reason});
      assert.equal(sha(log.raw),sha256);
      rejected++;
    }
    if(record.restored.some(x=>x.rev===p.rev&&x.sha256===sha256))log=await restore(log.raw);
  }
  assert.equal(rejected,record.refusals.length);
  for(const {ticket,entry} of record.rows){
    assert.deepEqual(await log.commit(ticket,entry.action),entry);
    assert.equal(sha(log.raw),record.rows.at(-1).sha256);
  }
  return log;
}

test('Enterprise voyage · verify individual payers, material accounts, titles and exact restoration at every revision',async()=>{
  for(const [name,digest] of Object.entries(route.sources))assert.equal(sha(read(name)),digest);
  const source=read('evidence/fv-006c/voyages/fighter.json');
  assert.equal(sha(source),route.openingSha256);
  const forks=new Map();
  const log=await replay(await restore(source),route,(before,p,raw)=>{
    checkCash(before,p);
    checkResources(p);
    forks.set(sha(raw),raw);
  });
  assert.equal(await preEnterpriseJournal(log.snapshot),forks.get(route.boundarySha256));
  assert.equal(sha(log.raw),route.checkpointSha256);
  assert.deepEqual(route.restored.map(x=>x.rev),[392,400,403]);
  assert.equal(route.duplicates,26);
  const final=log.snapshot.player;
  assert.equal(final.credits,236785);
  assert.equal(final.enterprise.funds,2513);
  assert.equal(final.enterprise.facilities['refinery/'+east].storage,28);
  assert.deepEqual(final.enterprise.accounts,route.accounts);
  assert.deepEqual(route.statement,{revenue:2524,expenses:911,costs:3251,funds:2513,inventory:145,
    profit:-727,escrow:0,operatingResult:1613});
  assert.deepEqual(final.merchant.recent.find(r=>r.id===route.shipment.id),route.delivery);
  assert.deepEqual(log.snapshot.entries[401].enterprise.shipments,[route.delivery]);
  assert.equal(route.delivery.parent,route.quote.offer);
  assert.equal(route.delivery.id,route.shipment.id);
  for(const [name,branch] of Object.entries(route.negatives)){
    // The merchant board keeps only 33 recent rows. Check the terminal
    // receipt at the incident before unrelated next-day traffic can replace it.
    const alt=await replay(await restore(forks.get(branch.from)),branch,(before,p)=>{
      if(name==='unescorted'&&before.rev===400){
        assert.deepEqual(p.merchant.recent.find(r=>r.id===route.shipment.id),branch.loss);
        assert.equal(p.merchant.salvage.find(s=>s.id===route.shipment.id).qty,1);
      }
    });
    const p=alt.snapshot.player;
    assert.equal(p.enterprise.accounts.contracts,0);
    if(name==='unescorted'){
      assert.equal(p.industry.hold.truss,1);
      assert.equal(p.industry.lost.truss,1);
      assert.equal(p.enterprise.funds,229);
      assert(!p.merchant.salvage.some(s=>s.id===route.shipment.id));
      assert.deepEqual(alt.snapshot.entries[400].enterprise.shipments,[branch.loss]);
      assert.equal(alt.snapshot.entries[402].enterprise.shipments[0].parent,route.shipment.id);
      assert.equal(branch.loss.refund,route.delivery.paid);
      assert.equal(branch.loss.delivered,0);
      await assert.rejects(log.restore(alt.raw),/conflict|older/);
    }
    if(name==='cancelled'){
      assert.equal(p.enterprise.funds,304);
      assert.equal(p.enterprise.facilities['workshop/'+east].stock.truss,2);
      assert.equal(p.markets[west].credits,JSON.parse(forks.get(branch.from)).player.markets[west].credits+2524);
    }
    if(name==='interrupted'){
      assert.equal(p.enterprise.facilities['refinery/'+east].stock.iron,8);
      assert.deepEqual(p.industry.used,{});
      assert.equal(p.enterprise.funds,872);
    }
  }
  assert.equal(sha(log.raw),route.checkpointSha256);
},30000);

function crosses({previous,pos},gate){
  const side=point=>point.reduce((n,x,k)=>n+(x-gate.pos[k])*gate.normal[k],0);
  const a=side(previous),b=side(pos);
  assert(a!==0&&a*b<=0);
  const hit=previous.map((x,k)=>x+(pos[k]-x)*a/(a-b));
  assert(distance(hit,gate.pos)<gate.radius);
}

test('Enterprise voyage · physical cut, swept service planes and the same threatened packet with and without a watch',()=>{
  const flights=route.rows.filter(r=>r.flight);
  assert.equal(route.hz,120);
  assert.equal(flights.length,4);
  assert.equal(flights.reduce((sum,r)=>sum+r.flight.ticks,0),route.ticks);
  for(const {entry,flight} of flights){
    assert.equal(flight.ticks,entry.action.ticks);
    const gate=ALL_PORTS[entry.action.to];
    assert.deepEqual(flight.dock.aperture.pos,gate.pos);
    if(gate.normal)assert.deepEqual(flight.dock.aperture.normal,gate.normal);
    crosses(flight.dock,flight.dock.aperture);
    assert.throws(()=>crosses({...flight.dock,previous:flight.dock.pos},flight.dock.aperture));
  }
  const mining=row(386);
  assert.deepEqual(mining.flight.events.map(e=>e.type),
    ['assay','oreCut','oreCollect','oreCut','oreCollect','oreCut','oreCollect']);
  assert.deepEqual(mining.entry.action.mining.lots,[{id:mining.flight.options.deposit,cut:9,taken:9}]);
  assert(row(400).entry.action.returned&&row(400).flight.range>600);
  const {entry,flight}=row(402),{track}=flight;
  const lane=directedLane(networkChart('cinder'),east,west);
  const guard=entry.action.guard;
  assert.equal(guard.shipment,route.shipment.id);
  assert.deepEqual(flight.events.map(e=>e.tick),[guard.entry[0],guard.exit[0]]);
  assert(guard.entry[0]<guard.exit[0]&&guard.exit[0]<1516);
  assert(distance(guard.entry.slice(1),lane.start)<lane.radius);
  assert(distance(guard.exit.slice(1),lane.end)<lane.radius);
  assert.deepEqual(track.map(a=>a.phase),['departure','lane','approach','moored']);
  const points=[ALL_PORTS[east].pos,lane.start,lane.end,ALL_PORTS[west].pos];
  for(const [index,a] of track.entries()){
    assert.equal(a.id,route.shipment.id);
    assert.equal(a.carrier,route.shipment.carrier);
    assert(distance(a.pos,points[index])<lane.radius);
    assert(a.tick<flight.ticks);
  }
  const unattended=route.negatives.unescorted.rows[0].flight;
  assert.deepEqual(flight.dock,unattended.dock);
  assert.equal(unattended.track.at(-1).id,guard.shipment);
  assert.equal(unattended.track.at(-1).phase,'lost');
  assert.equal(unattended.track.at(-1).tick,1516);
});
