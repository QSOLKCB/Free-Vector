// SPDX-License-Identifier: Apache-2.0
// bun scripts/network-traffic.js --metrics evidence/fv-006b/traffic-cost.json > evidence/fv-006b/traffic.json
// Four ordinary Kestrel legs plus a ten-minute fixed-input patrol. No
// repositioning, manual hits, save edits or artificial spawns.
import { strict as assert } from 'node:assert';
import { newV3, transact } from '../src/career.js';
import { createGame, step } from '../src/sim.js';

const seed=49619,density='frontier',command={throttle:1,boost:true,fire:true};
const report={format:'free-vector.network-traffic.v1',seed,density,command,legs:[]};
const metrics={bun:Bun.version,platform:process.platform,arch:process.arch,
  workload:'Frontier, synthetic control input, simulation and checks only, no renderer',samples:[]};
const file=process.argv.indexOf('--metrics');
function commit(p,action){
  const r=transact(p,action);
  assert(r.ok,r.text);
  return r.player;
}

function patrol(player,to,endurance=false){
  const g=createGame(seed,'career',{player,to,ascension:true,density});
  const c=g.combat,actors=new Map(),destroyed=new Set(),arrived=new Set(),loot=new Set();
  const peaks={foes:0,allies:0,packets:0,shots:0,incoming:0,wreckage:0,admissionSlots:0};
  const log={from:g.career.from,to,peaks,volleys:{},waves:{},roles:{},factions:{},
    bounties:[],victims:[],arrivals:[],pilotSalvage:[]};
  const count=(set,key)=>set[key]=(set[key]??0)+1;
  let prevWave=0;
  const turn={throttle:1,fire:true,yaw:.4},straight={throttle:1,fire:true};
  let start=0,stepTime=0;
  const sample=()=>{
    const elapsed=performance.now()-start;
    Bun.gc(true);
    const {heapUsed,rss}=process.memoryUsage();
    metrics.samples.push({tick:g.tick,nsPerStep:g.tick?Math.round(1e6*stepTime/7200):null,
      nsPerTickIncludingChecks:g.tick?Math.round(1e6*elapsed/7200):null,
      heapBytesAfterGC:heapUsed,rssBytes:rss,aircraft:c.objects.filter(t=>t.air).length+c.allies.length,
      trackedByObserver:actors.size});
    stepTime=0;
    start=performance.now();
  };
  if(endurance&&file>0)sample();
  while(g.status==='flying'&&g.tick<(endurance?72000:30000)){
    const input=endurance?(g.tick<690?straight:turn):command;
    const begin=endurance&&file>0?performance.now():0;
    step(g,input);
    if(endurance&&file>0)stepTime+=performance.now()-begin;
    if(g.living.wave!==prevWave){
      prevWave=g.living.wave;
      count(log.waves,g.living.dispatch);
    }
    assert.equal(g.captain.rev,player.rev);
    const foes=c.objects.filter(t=>t.air&&t.hp),allies=c.allies.filter(t=>t.hp);
    for(const t of [...foes,...allies]){
      assert(!destroyed.has(t.id));
      if(actors.has(t.id))assert.equal(t,actors.get(t.id));
      else {
        actors.set(t.id,t);
        if(t.service)count(log.roles,t.service);
        if(t.escortId)count(log.roles,'escort');
        if(t.id.startsWith('customs:'))count(log.roles,'customs');
        if(t.pirate)count(log.factions,t.pirate);
      }
    }
    peaks.foes=Math.max(peaks.foes,foes.length);
    peaks.allies=Math.max(peaks.allies,allies.length);
    peaks.packets=Math.max(peaks.packets,allies.filter(t=>t.service&&!t.arrived).length);
    peaks.shots=Math.max(peaks.shots,g.shots.length);
    peaks.incoming=Math.max(peaks.incoming,c.incoming.length);
    peaks.wreckage=Math.max(peaks.wreckage,c.pickups.filter(t=>t.salvage).length);
    peaks.admissionSlots=Math.max(peaks.admissionSlots,g.living.admitted?.length??0);
    assert(peaks.foes<=4&&peaks.allies<=8&&peaks.packets<=2&&peaks.shots<=48&&
      peaks.incoming<=32&&peaks.wreckage<=16&&peaks.admissionSlots<=36);
    const label=id=>actors.get(id)?.service?'service':actors.get(id)?.escortId?'escort':id.split(':')[0];
    for(const e of g.events){
      if(e.type==='incoming'){
        assert(!destroyed.has(e.source));
        if(e.source.startsWith('corsair:')||e.target.startsWith('corsair:'))
          count(log.volleys,label(e.source)+' to '+label(e.target));
      }else if(e.type==='destroy'){
        assert(!destroyed.has(e.id)&&!arrived.has(e.id));
        destroyed.add(e.id);
        if(e.victim&&actors.get(e.id)?.service)log.victims.push(e.id);
        if(e.bounty)log.bounties.push(e.id);
      }else if(e.type==='arrival'&&e.id.startsWith('packet:')){
        assert(!destroyed.has(e.id)&&!arrived.has(e.id));
        assert.equal(e.destinationId,actors.get(e.id).destinationId);
        arrived.add(e.id);
        log.arrivals.push(e.id);
      }else if(e.type==='pickup'&&e.wreck){
        assert(!loot.has(e.wreck)&&destroyed.has(e.wreck.slice('wreck:'.length)));
        loot.add(e.wreck);
        log.pilotSalvage.push(e.wreck);
      }
    }
    if(endurance&&file>0&&g.tick%7200===0)sample();
  }
  Object.assign(log,{ticks:g.tick,status:g.status,laneEntries:g.career.laneEntries,
    shield:g.shield,hull:c.hull,activeRevision:g.captain.rev});
  if(endurance){
    assert.equal(g.tick,72000,g.reason);
    assert.equal(g.status,'flying');
    assert(log.roles.escort&&log.roles.hauler&&log.factions.cutters&&log.factions.veil);
    report.patrol={...log,first690ticks:straight,then:turn,application:'unsettled branch at west berth'};
    return;
  }
  assert.equal(g.status,'won',g.reason);
  const next=commit(player,g.career.action);
  assert.equal(next.berth?.id??next.station,to==='orbit'?g.orbit.station.id:to);
  assert.equal(next.stats.kills-player.stats.kills,log.bounties.length);
  assert.equal(g.career.events.filter(e=>e.kind==='salvage').length,loot.size);
  assert.deepEqual(player.cargo,next.cargo);
  log.credits={before:player.credits,after:next.credits};
  report.legs.push(log);
  return next;
}

let p=commit(commit(newV3(seed),{type:'buy',good:'machinery',qty:1}),{type:'charter'});
for(const to of ['orbit','cinderWest','cinderEast','pad']){
  p=patrol(p,to);
  if(to==='cinderWest')patrol(p,'cinderEast',true);
}
const west=report.legs[1];
assert(west.volleys['corsair to service']&&west.volleys['escort to corsair']);
assert(west.arrivals.length&&west.factions.cutters&&west.factions.veil);
assert(report.legs.some(r=>r.bounties.some(id=>id.startsWith('corsair:'))));
assert(report.legs.some(r=>r.pilotSalvage.some(id=>id.startsWith('wreck:corsair:'))));
if(file>0)await Bun.write(process.argv[file+1],JSON.stringify(metrics,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
