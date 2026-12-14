// SPDX-License-Identifier: Apache-2.0
// bun scripts/fleet-progression.js > evidence/fv-005d/progression.json
// Each run starts at the normal v2 dock. Only step() moves the ship, records
// encounters and authorises a crossing. No contracts or extra starting credits.
import {strict as assert} from 'node:assert';
import {createGame,HZ,step} from '../src/sim.js';
import {fleetLog,restoreFleet} from '../src/fleet-log.js';
import {levelOf,maxBuy,netWorth,newV2,priceAt,transact} from '../src/career.js';
import {endowment,verify} from './economy-corpus.js';
import {inspect} from './shipyard-corpus.js';

const seed=49619;
const hash=value=>new Bun.CryptoHasher('sha256').update(JSON.stringify(value)).digest('hex');
const eventRates={bounty:450,salvage:320,survey:1100};
const state=p=>({credits:p.credits,rank:levelOf(p),worth:netWorth(p),hull:p.hull});

// Preserve the entire unedited flight receipt in the actual journal. A
// separate lower-bound calculation drops unrelated earnings. This tests
// affordability with each source in isolation, including cash and rank.
async function run(source,density){
  const pilot=fleetLog(null,null);
  await pilot.open(seed);
  let p=pilot.snapshot.player,isolated=newV2(seed);
  const initial=endowment(p),legs=[],purchases=[];
  const input={throttle:1,boost:true,fire:density==='frontier'};
  let ticks=0,income=0;
  async function settle(action){
    const prior=p;
    await pilot.commit(pilot.ticket,action);
    p=pilot.snapshot.player;
    const projected=action.events?{...action,events:action.events.filter(e=>e.kind===source)}:action;
    const out=transact(isolated,projected);
    assert(out.ok,out.text);
    const next=out.player;
    assert.deepEqual(endowment(p),initial);
    assert.deepEqual(endowment(next),initial);
    if(action.type==='flight'){
      const earnings=(projected.events?.length??0)*(eventRates[source]??0);
      assert.equal(next.credits-isolated.credits,earnings);
      assert.equal(p.stats.kills-prior.stats.kills,action.kills);
      assert.equal(p.stats.flights,next.stats.flights);
      income+=earnings;
    }else if(action.type==='buy'||action.type==='sell'){
      verify(prior,action,p);
      verify(isolated,action,next);
      income+=next.credits-isolated.credits;
    }else{
      assert.equal(inspect(isolated,action,out),'accepted');
      const cost=isolated.credits-next.credits;
      assert(income>=cost,'Selected earnings did not cover this order');
      income-=cost;
      purchases.push({afterFlight:p.day,station:p.station,ticks,action,cost,
        actual:state(p),isolated:state(next)});
    }
    assert.equal(next.credits,2500+income);
    assert(p.credits>=next.credits);
    assert.equal(p.stats.missions,0);
    isolated=next;
  }
  async function fly(to){
    const from=p.station;
    const g=createGame(seed,'career',{player:p,to,density});
    while(g.status==='flying'&&g.tick<20000)step(g,input);
    const leg=g.career.action;
    assert.equal(g.status,'won',from+' to '+to+' · '+g.reason);
    assert.equal(leg.to,to);
    assert.equal(leg.ticks,g.tick);
    await settle(leg);
    ticks+=leg.ticks;
    const row={from,to,ticks:leg.ticks,kills:leg.kills,events:leg.events??[]};
    legs.push(row);
    return row;
  }
  if(source==='trade'){
    // Open freight loop. Outpost → Yard is an empty positioning leg.
    // Each delivery advances stock and the station day before the sale.
    const lanes={pad:['outpost','machinery'],outpost:['yard'],yard:['reach','alloys'],reach:['pad','medgel']};
    // Use only sizes exposed in the port menu. Each completed ticket can
    // move the quote, so re-check price, limits and affordability every time.
    async function lots(type,good){
      const orders=[];
      for(;;){
        const available=type==='buy'?maxBuy(isolated,good):isolated.cargo[good]??0;
        const qty=[10,5,2,1].find(n=>n<=available);
        if(!qty)return orders;
        orders.push({qty,unitPrice:priceAt(p,p.station,good)[type]});
        await settle({type,good,qty});
      }
    }
    let firstSale;
    while(p.day<100){
      const port=p.station;
      if(port==='outpost'&&p.hull==='kestrel')await settle({type:'hull',id:'swift'});
      if(port==='yard'){
        // Leave a working balance for the next consignment.
        if(p.hull==='swift'&&isolated.credits>=13000)await settle({type:'hull',id:'atlas'});
        if(p.hull==='atlas'&&isolated.credits>=104000)await settle({type:'hull',id:'leviathan'});
        if(p.hull==='leviathan'&&isolated.credits>=190000){
          await fly('magma');
          await settle({type:'hull',id:'sovereign'});
          await fly('yard');
          break;
        }
      }
      const [to,good]=lanes[port];
      if(!good){await fly(to);continue;}
      const before=isolated.credits;
      const departureBid=priceAt(p,to,good).sell;
      const buy=await lots('buy',good),qty=p.cargo[good];
      assert(qty>0);
      await fly(to);
      const sell=await lots('sell',good);
      firstSale??={good,qty,departureBid,buy,sell,profit:isolated.credits-before};
    }
    assert.equal(firstSale.qty,14);
    assert.equal(firstSale.profit,5512);
    assert.equal(p.hull,'sovereign');
    assert.equal(p.station,'yard');
    legs[0].sale=firstSale;
  }else{
    if(source==='survey')await fly('reach');
    else await fly('outpost');
    if(source==='salvage')await fly('pool');
    assert.equal(income,{bounty:900,salvage:960,survey:1100}[source]);
    await settle({type:'equip',id:source==='bounty'?'screen':'scanner'});
  }
  const rebuilt=await restoreFleet(pilot.raw);
  assert.deepEqual(rebuilt,pilot.snapshot);
  return {source,density,input,flights:legs.length,ticks,simSeconds:Number((ticks/HZ).toFixed(3)),
    firstLegs:source==='trade'?legs.slice(0,1):legs,purchases,
    actual:state(p),isolated:state(isolated),stats:p.stats,discoveries:p.discoveries,
    receipts:rebuilt.entries.length,actionsSha256:hash(rebuilt.entries.map(e=>e.action)),
    playerSha256:hash(rebuilt.player),journalReplay:'PASS'};
}

const runs=[];
for(const source of ['bounty','salvage','survey','trade']){
  runs.push(await run(source,['bounty','salvage'].includes(source)?'frontier':'peaceful'));
}
console.log(JSON.stringify({format:'free-vector.fleet-progression.v1',seed,hz:HZ,
  scope:'One seed. Fresh 2,500 cr pilots, no contracts. Automated in-memory flights at fixed inputs. Simulation seconds exclude menus and do not measure human playtime.',
  projection:'Actual retains every recorded event. Isolated replays the orders with only the named source of cash, keeping genuine kills. Salvage includes wrecks from combat. Only actual journals are restored. Digests exclude random journal IDs.',
  trade:'Repeat pad → outpost → yard → reach → pad. Requote after each largest affordable menu lot (10, 5, 2, 1) in the isolated account. Trade machinery, reposition empty, trade alloys, trade medgel. Finish at Cinder Watch with a Sovereign exchange and a return flight to Transfer Yard.',
  status:'PASS',runs},null,2));
