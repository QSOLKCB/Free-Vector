// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {post,departure} from '../scripts/merchant-actors.js';
import {merchantDesk} from '../src/merchant.js';
import {merchantTraffic,verifyGuard} from '../src/merchant-traffic.js';
import {createGame,step} from '../src/sim.js';
import {cyclePort} from '../src/career-flight.js';
import {transact} from '../src/career.js';
import {createPassage,passageTick,passageReceipt} from '../src/jump-flight.js';
import {restoreGalactic} from '../src/galactic-log.js';
import {activeCapital} from '../src/capital-ledger.js';

const seed=49619;
const watch=p=>post(p,{type:'merchantBook',id:merchantDesk(p).offers.find(o=>o.kind==='escort').id});
const launch=player=>createGame(seed,'career',{player,to:player.merchant.job.to,density:'peaceful',ascension:true});
const boost={boost:true,throttle:1};
function run(g,ctrl=()=>boost){
  while(g.tick<4000&&g.status==='flying')step(g,ctrl(g.tick));
  expect(g.status).toBe('won');
  return g.career.action;
}

// Fly east to west to reach the threatened ore route on its departure day.
function hazard(){
  const p=post(departure(seed,false),{type:'merchantCharter'});
  const outbound=watch(post(p,{type:'merchantDispatch'}));
  return watch(post(outbound,run(launch(outbound))));
}

test('a Peaceful watch accompanies the physical shipment through both rings and settles once',()=>{
  const p=hazard(),g=launch(p),id=p.merchant.job.shipment;
  expect(cyclePort(g,'orbit')).toBe(false);
  expect(g.career.gates.map(d=>d.port)).toEqual(['cinderWest','cinderEast']);
  expect(merchantTraffic(g).find(r=>r.watch)).toMatchObject({id,phase:'departure',threat:true});
  const a=run(g);
  expect(a.guard).toEqual({shipment:id,entry:[469,11440,23500,-54200],exit:[1399,17640,23500,-54200]});
  expect(a.ticks).toBe(1911);
  expect(verifyGuard(p,a)).toBe(true);
  expect(merchantTraffic(g).find(r=>r.watch)).toMatchObject({id,phase:'moored',protectedRun:true});
  const next=post(p,a);
  expect(next.credits-p.credits).toBe(p.merchant.job.reward);
  expect(next.merchant.recent.find(s=>s.id===id)).toMatchObject({delivered:2,lost:0,refund:0});
  expect(transact(next,a).ok).toBe(false);
});

test('breaking formation in the lane forfeits protection even on a successful physical arrival',()=>{
  const p=hazard(),g=launch(p),id=p.merchant.job.shipment;
  const a=run(g,t=>t===680?{throttle:-1}:boost);
  expect(a.guard).toBeUndefined();
  expect(merchantTraffic(g).find(r=>r.watch)).toMatchObject({id,phase:'lost',protectedRun:false});
  const next=post(p,a);
  expect(next.credits).toBe(p.credits);
  expect(next.merchant.recent.find(s=>s.id===id)).toMatchObject({delivered:0,lost:1,salvage:1,refund:120});
});

test('reject incorrect carrier, time, ring, extra or malformed witnesses without changing the dock',()=>{
  const p=hazard(),a=run(launch(p)),initial=JSON.stringify(p);
  for(const edit of [x=>x.shipment+='X',x=>x.entry[0]=100,x=>x.exit[0]=1516,x=>x.exit[2]+=181,
    x=>x.entry[1]++,x=>x.exit[0]-=4,x=>x.extra=true,x=>x.entry=null]){
    const altered=structuredClone(a);
    edit(altered.guard);
    expect(verifyGuard(p,altered)).toBe(false);
    const result=transact(p,altered);
    expect(result.ok).toBe(false);
    expect(result.player).toBe(p);
  }
  expect(JSON.stringify(p)).toBe(initial);
  // A paid arrival and a successful watch are separate conditions.
  const to=p.merchant.job.from;
  const back=post(p,{...a,to,outpost:to,returned:true,ticks:4000});
  expect(back.credits).toBe(p.credits);
  expect(back.merchant.recent.find(s=>s.id===a.guard.shipment).delivered).toBe(2);
});

const jump=()=>post(departure(seed),{type:'jumpCharter'});
function complete(b,ctrl=()=>({})){
  while(b.status==='flying'&&b.tick<11000)passageTick(b,ctrl(b.tick));
  expect(b.status).toBe('won');
  return passageReceipt(b);
}
const settle=(p,b)=>post(p,{type:'jumpFlight',rev:p.rev,receipt:passageReceipt(b)});

test('a fast or delayed pilot meets the same independently admitted carrier and retains the original samples',()=>{
  const p=jump();
  const legacy={...p};
  delete legacy.merchant;
  for(const delay of [400,-1200]){
    const ctrl=t=>t<Math.abs(delay)?(delay>0?boost:{throttle:-1}):t===Math.abs(delay)?{dock:true}:{};
    const b=createPassage(p,{to:'lyra',site:null});
    expect(complete(b,ctrl)).toEqual(complete(createPassage(legacy,{to:'lyra',site:null}),ctrl));
    expect(b.arrivalTick<b.receiving.hold).toBe(delay>0);
    expect(b.manifest.exit.tick).toBe(855);
    expect(b.convoy.retired).toBe(true);
    expect(b.manifest.moored).toBeLessThan(b.tick);
    expect(settle(p,b).jump.transit.some(s=>s.id===b.shipment)).toBe(false);
  }
});

test('merchant transit alone cannot settle a cancelled or rejected player crossing',()=>{
  const p=jump(),initial=JSON.stringify(p);
  for(const input of [{cancel:true},boost]){
    const b=createPassage(p,{to:'lyra',site:null});
    let speed=false;
    while(b.status==='flying'&&b.tick<(input.cancel?1000:4000)){
      passageTick(b,input);
      if(b.notice?.reason==='speed')speed=true;
    }
    expect(b.assist).toBe(false);
    expect(speed).toBe(!!input.boost);
    expect(b.manifest.exit.tick).toBe(855);
    expect(b.transitTick).toBeNull();
    expect(()=>passageReceipt(b)).toThrow(/physical/);
    expect(JSON.stringify(p)).toBe(initial);
  }
});

test('a failed frontier defence cannot also deliver the carrier',()=>{
  const p=jump();
  const b=createPassage(p,{to:'lyra',site:null,difficulty:'frontier'});
  const receipt=complete(b);
  expect(receipt.convoyLost).toBe(true);
  expect(b.manifest.moored).toBeUndefined();
  expect(b.convoy.hp).toBe(0);
  const next=settle(p,b);
  expect(next.jump.lost[b.manifest.good]).toBe(b.manifest.qty);
});

test.each(['shrike','longhaul','resolute'])('%s retains its serial and heavy route boundary during merchant passages',async id=>{
  const {player}=await restoreGalactic(await Bun.file(new URL('../evidence/fv-006c/voyages/funded.json',import.meta.url)).text());
  const signed=post(post(player,{type:'merchantCharter'}),{type:'jumpCharter'});
  const p=post(signed,{type:'capitalBuy',id}),ship=activeCapital(p);
  const out=createPassage(p,{to:'lyra',site:null});
  complete(out);
  expect(out.manifest.moored).toBeGreaterThan(out.arrivalTick);
  const away=settle(p,out);
  expect(away.jump.deployment.vessel).toBe(ship.id);
  expect(()=>createPassage(away,{to:'veil',site:null})).toThrow();
  const back=createPassage(away,{to:'reach',site:null});
  complete(back);
  const home=settle(away,back);
  expect(home.jump.deployment).toBeNull();
  expect(activeCapital(home)).toEqual(ship);
  expect(home.vessel).toBe(p.vessel);
  expect(home.cargo).toEqual(p.cargo);
});
