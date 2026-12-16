// SPDX-License-Identifier: Apache-2.0
// All careers begin at the same unedited public log. Flight receipts come
// exclusively from the integrator. Alternative outcomes have private slots.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {galacticLog,preEnterpriseJournal} from '../src/galactic-log.js';
import {createGame,step,HZ} from '../src/sim.js';
import {merchantDesk} from '../src/merchant.js';
import {merchantTraffic,verifyGuard} from '../src/merchant-traffic.js';
import {statement} from '../src/enterprise-registry.js';
import {transportQuote} from '../src/enterprise-transport.js';

const hash=()=>new Bun.CryptoHasher('sha256');
const sha=raw=>hash().update(raw).digest('hex');
const sources={};
function read(path,digest){
  const raw=readFileSync(new URL('../'+path,import.meta.url),'utf8');
  assert.equal(sha(raw),digest);
  sources[path]=digest;
  return raw;
}
const start=read('evidence/fv-006c/voyages/fighter.json',
  'cd9875e9598b74036d10b7c931c41e5658373f4cf0b8a22ed6cda5f47605fa8b');
const {siteId,inputs}=JSON.parse(read('evidence/fv-006d/voyage/voyage.json',
  'e915731b0e23d6f91bac284d08848d7ee7b8570b3a086671467a4e563492fd58')).legs.orbital;

const east='cinderEast',west='cinderWest';
const store='warehouse/'+east,refinery='refinery/'+east,workshop='workshop/'+east;
const transfer=(from,to,good,qty)=>({type:'storeLots',from,to,good,qty});
const acquire=(id,tenure='buy')=>({type:'acquireWorks',id,tenure});
const plan=(id,good,qty,limit=qty)=>({type:'schedule',id,good,qty,limit,priority:5,reserve:0});
const shift=id=>({type:'worksShift',id});
const expand={type:'upgradeWorks',id:refinery,module:'storage'};
const cruise={throttle:1,boost:true,dx:0,dy:0};
const keys={KeyW:'throttle',ShiftLeft:'boost',KeyI:'scan',KeyK:'mine',KeyO:'collect',KeyU:'brake'};

// Reuse only the controls and chosen deposit, never observations from the tape.
function controls(kind){
  let next=0;
  const held={};
  return t=>{
    if(kind==='turn'){
      // Clear the origin, brake to a stop before the lane and turn through
      // 1,571 mouse counts at the standard 0.002 radian sensitivity.
      if(t>=180&&t<660)return {brake:true,dx:t<560?0:t<631?.032:.030,dy:0};
    }
    if(kind!=='mine')return {...cruise};
    let dx=0,dy=0;
    while(inputs[next]?.[0]===t){
      const [,key,x,y]=inputs[next++];
      if(key==='mouse'){dx+=x;dy-=y;}
      else{
        assert(Object.hasOwn(keys,key)&&typeof x==='boolean'&&!!held[keys[key]]!==x);
        held[keys[key]]=x;
      }
    }
    return {...held,throttle:Number(!!held.throttle),dx:dx*.002,dy:dy*.002};
  };
}

export function fly(player,to,kind){
  const options={to,ascension:true,density:'peaceful',deposit:kind==='mine'?siteId:null};
  const game=createGame(player.seed,'career',{...options,player});
  const input=controls(kind),trace=hash(),events=[],track=[];
  const point=()=>({tick:game.tick,pos:game.pos.slice()});
  const launch=point(),packet=player.merchant.transit.find(s=>s.industrial);
  let previous,range=0;
  while(game.status==='flying'){
    assert(game.tick<30000,'Flight exceeded the replay budget');
    previous=game.pos.slice();
    const command=input(game.tick);
    step(game,command);
    range=Math.max(range,Math.hypot(...game.pos.map((n,i)=>n-launch.pos[i])));
    const actor=packet&&merchantTraffic(game).find(a=>a.id===packet.id);
    if(actor&&track.at(-1)?.phase!==actor.phase){
      track.push({tick:game.tick,phase:actor.phase,id:actor.id,carrier:actor.carrier,pos:actor.pos.slice()});
    }
    for(const e of game.events)if(['assay','oreCut','oreCollect','laneEnter','laneExit'].includes(e.type))
      events.push({type:e.type,id:e.id,...point()});
    trace.update(JSON.stringify([game.tick,command,game.pos,game.q,game.speed,game.status,actor?.pos,actor?.phase])+'\n');
  }
  assert.equal(game.status,'won',game.reason);
  const {action,dock}=game.career;
  assert.equal(action.to,kind==='turn'?player.station:to);
  const {pos,normal,radius}=dock;
  return {action,flight:{kind,options,ticks:game.tick,traceSha256:trace.digest('hex'),launch,range,events,track,
    dock:{...point(),previous,aperture:{pos,normal,radius}}}};
}

function snapshot(p){
  const e=p.enterprise,i=p.industry;
  return {rev:p.rev,station:p.station,credits:p.credits,day:p.day,shift:i?.day,
    hold:i?.hold,funds:e?.funds,facilities:Object.values(e?.facilities??{}).map(f=>({
      serial:f.serial,condition:f.condition,storage:f.storage,modules:f.modules,stock:f.stock,
      status:f.status,work:f.work.map(w=>w.id),queue:f.queue.map(j=>j.id)}))};
}

// The route has no mission or jump charter. Count all port and pilot cash,
// carrier escrow, the pilot watch and the two deposits held before loading.
function total(p){
  const m=p.merchant,e=p.enterprise,a=e?.agreement;
  const escrow=[...m?.transit??[],...m?.feeds??[]].reduce((n,s)=>n+s.value,0);
  return p.credits+(e?.funds??0)+Object.values(p.markets).reduce((n,s)=>n+s.credits,0)
    +escrow+(m?.job?.reward??0)+(a?a.value+a.fee:0);
}
async function open(raw){
  const log=galacticLog(null,null);
  await log.restore(raw);
  assert.equal(log.raw,raw);
  return log;
}
async function history(raw){
  let log=await open(raw);
  const p=()=>log.snapshot.player;
  const rows=[],refusals=[],restored=[],cash=total(p());
  async function order(action,flight=null){
    const before=p(),ticket=log.ticket;
    assert.equal(JSON.stringify(log.snapshot),log.raw);
    const entry=await log.commit(ticket,action);
    assert.equal(total(p()),cash,'Unexplained cash movement at '+entry.id);
    assert.equal(p().credits,before.credits+entry.delta);
    assert.equal(p().day,before.day+Number(!!flight));
    if(before.industry)assert.equal(p().industry.day,before.industry.day+Number(!!flight||action.type==='worksShift'));
    rows.push({ticket,entry,flight,after:snapshot(p()),sha256:sha(log.raw)});
    return entry;
  }
  return {
    p,rows,order,cash,raw:()=>log.raw,log:()=>log.snapshot,
    site:id=>p().enterprise.facilities[id],
    report:()=>({from:sha(raw),rows,refusals,restored}),
    async travel(to,kind='cruise'){
      const {action,flight}=fly(p(),to,kind);
      if(action.guard)assert(verifyGuard(p(),action));
      await order(action,flight);
      return flight;
    },
    async restore(){
      log=await open(log.raw);
      restored.push({rev:p().rev,sha256:sha(log.raw)});
    },
    async reject(action,reason){
      const checkpoint=log.raw;
      await assert.rejects(log.commit(log.ticket,action),err=>{
        assert.match(err.message,reason);
        refusals.push({rev:p().rev,action,reason:err.message});
        return true;
      });
      assert.equal(log.raw,checkpoint);
    },
    async retry(){
      const checkpoint=log.raw;
      for(const {ticket,entry} of rows){
        assert.deepEqual(await log.commit(ticket,entry.action),entry);
        assert.equal(log.raw,checkpoint);
      }
      return rows.length;
    }
  };
}

async function storageLimits(raw){
  const h=await history(raw);
  await h.order(acquire(refinery,'lease'));
  await h.order(transfer(store,refinery,'iron',8));
  assert.equal(h.site(refinery).storage,8);
  await h.reject(transfer(store,refinery,'iron',1),/full/i);
  await h.order(plan(refinery,'steel',1));
  assert.equal(h.site(refinery).status,'output blocked');
  assert.equal(h.site(store).stock.iron,1);
  assert.equal(h.site(refinery).stock.iron,8);
  assert.equal(h.p().enterprise.accounts.processing,0);
  return h.report();
}

async function shortages(raw){
  const h=await history(raw);
  await h.order(plan(refinery,'steel',1));
  assert.equal(h.site(refinery).status,'awaiting materials');
  await h.order(transfer(store,refinery,'iron',2));
  assert.equal(h.site(refinery).status,'awaiting funds');
  await h.reject(expand,/funds/i);
  assert.equal(h.site(refinery).stock.iron,2);
  return h.report();
}

async function interrupted(raw){
  const h=await history(raw);
  const work=h.site(refinery).work;
  assert.equal(work.length,2);
  await h.order({type:'suspendWorks',id:refinery,suspended:true});
  await h.travel(west);
  await h.restore();
  assert.deepEqual(h.site(refinery).work,work);
  await h.order({type:'releaseEnterprise'});
  assert.equal(h.site(refinery).stock.iron,8);
  assert.equal(h.site(refinery).work.length,0);
  assert.equal(h.p().enterprise.accounts.processing,-128);
  return h.report();
}

async function cancellation(raw){
  const h=await history(raw),p=h.p();
  const {id,value,fee}=p.enterprise.agreement;
  const cancel={type:'enterpriseCancel',id};
  await h.order(cancel);
  assert.equal(h.p().markets[west].credits,p.markets[west].credits+value);
  assert.equal(h.p().enterprise.funds,p.enterprise.funds+fee);
  assert.equal(h.site(workshop).stock.truss,2);
  await h.reject(cancel,/agreement/i);
  return h.report();
}

async function incident(raw,shipment){
  const h=await history(raw);
  const leg=await h.travel(west);
  assert.equal(leg.track.at(-1).phase,'lost');
  const loss=h.p().merchant.recent.find(r=>r.id===shipment.id);
  assert.equal(loss.delivered,0);
  assert.equal(loss.refund,shipment.value);
  assert.equal(loss.lost,1);
  assert.equal(loss.salvage,1);
  assert.equal(h.p().industry.lost.truss,1);
  assert.equal(h.p().enterprise.accounts.contracts,0);
  await h.travel(east);
  const claim={type:'enterpriseRecover',id:shipment.id};
  await h.order(claim);
  await h.restore();
  assert.equal(h.p().industry.hold.truss,1);
  await h.reject(claim,/original orbital depot|recover|stranded/i);
  return {...h.report(),loss,duplicates:await h.retry()};
}

async function voyage(){
  const h=await history(start),{p,order,site,travel}=h;
  const opening=snapshot(p()),negatives={};
  await order({type:'industry'});
  await order({type:'merchantCharter'});
  const boundary=h.raw();
  await order({type:'enterpriseCharter'});
  await order(acquire(store,'lease'));
  await travel('pad');
  for(const id of ['cutter','analyser','collector'])await order({type:'equip',id});
  await travel(east,'mine');
  assert.equal(p().industry.spent[siteId],9);
  assert.deepEqual(p().industry.hold,{iron:9});
  await order(transfer('hold',store,'iron',9));
  negatives.full=await storageLimits(h.raw());
  await order(acquire(refinery));
  await order(acquire(workshop));
  negatives.shortages=await shortages(h.raw());
  await order({type:'fundEnterprise',amount:1000});
  await order(transfer(store,refinery,'iron',8));
  await order(plan(refinery,'steel',4));
  await h.restore();
  negatives.interrupted=await interrupted(h.raw());
  for(let i=0;i<2;i++)await order(shift(refinery));
  assert.deepEqual(site(refinery).stock,{steel:4});
  await h.reject(shift(refinery),/active local batch/i);
  await order(transfer(refinery,workshop,'steel',4));
  await order(plan(workshop,'truss',2));
  for(let i=0;i<2;i++)await order(shift(workshop));
  assert.deepEqual(site(workshop).stock,{truss:2});
  assert.deepEqual(p().industry.made,{steel:4,truss:2});
  assert.deepEqual(p().industry.used,{iron:8,steel:4});
  const quote=transportQuote(p(),workshop,'sale','truss',2);
  assert(quote.ok&&quote.threat,quote.reason);
  assert.equal(quote.value,2524);
  const {id,kind,good,qty,target,offer}=quote;
  await order({type:'enterpriseSupply',id,kind,good,qty,target,offer});
  negatives.cancelled=await cancellation(h.raw());
  await travel(west,'turn');
  const shipment=p().merchant.transit.find(s=>s.parent===offer);
  assert(shipment?.threat&&shipment.due===quote.due);
  assert.equal(p().enterprise.funds,229);
  await h.reject(expand,/funds/i);
  await h.restore();
  negatives.unescorted=await incident(h.raw(),shipment);
  const watch=merchantDesk(p()).offers.find(o=>o.kind==='escort'&&o.shipment===shipment.id);
  assert(watch,'No paid watch for the active packet');
  await order({type:'merchantBook',id:watch.id});
  const flight=await travel(west);
  assert.deepEqual(flight.track.map(r=>r.phase),['departure','lane','approach','moored']);
  const delivery=p().merchant.recent.find(r=>r.id===shipment.id);
  assert.equal(delivery.paid,quote.value);
  assert.equal(delivery.delivered,2);
  assert.equal(delivery.stockAfter-delivery.stockBefore,2);
  assert.equal(p().industry.stock[west].truss,2);
  assert.equal(p().enterprise.funds,229+quote.value);
  assert.equal(h.rows.at(-1).entry.delta,watch.reward);
  await order(expand);
  await h.restore();
  assert.equal(await preEnterpriseJournal(h.log()),boundary);
  const duplicates=await h.retry();
  await h.reject(h.rows.at(-2).entry.action,/unexpected command fields|invalid|wrong|formation/i);
  const {rows,restored,refusals}=h.report();
  return {format:'fv.enterprise.voyage.v1',status:'PASS',hz:HZ,sources,opening,openingSha256:sha(start),
    boundarySha256:sha(boundary),rows,restored,duplicates,refusals,quote,shipment,delivery,negatives,
    ticks:rows.reduce((n,r)=>n+(r.flight?.ticks??0),0),totalCredits:h.cash,
    accounts:p().enterprise.accounts,statement:statement(p()),final:snapshot(p()),checkpointSha256:sha(h.raw())};
}

// The owner can begin at the mining return or the escort choice without
// importing a private save. Rebuild the prefix and verify every ticket.
export async function checkpoint(rev){
  assert([398,386,392,399,400,403].includes(rev),'Choose revision 386, 392, 399, 400 or 403.');
  const route=JSON.parse(readFileSync(new URL('../evidence/fv-012/enterprise-voyage.json',import.meta.url),'utf8'));
  const log=await open(start);
  assert.equal(sha(log.raw),route.openingSha256);
  for(const {ticket,entry,sha256} of route.rows){
    assert.deepEqual(ticket,log.ticket);
    assert.deepEqual(await log.commit(ticket,entry.action),entry);
    assert.equal(sha(log.raw),sha256);
    if(log.ticket.rev===rev)return (await open(log.raw)).raw;
  }
  throw Error('Missing review checkpoint');
}

if(import.meta.main){
const args=process.argv.slice(2);
if(!args.length)console.log(JSON.stringify(await voyage()));
else if(args.length===2&&args[0]==='--checkpoint')await Bun.write(Bun.stdout,await checkpoint(Number(args[1])));
else{
  assert.deepEqual(args,['--pilot']);
  await Bun.write(Bun.stdout,(await open(start)).raw);
}
}
