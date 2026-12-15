// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {createWorkload,WORKLOADS} from '../src/observatory-workloads.js';
import {createGame,step,HZ} from '../src/sim.js';
import {newV3,transact} from '../src/career.js';
import {galacticLog,restoreGalactic} from '../src/galactic-log.js';
import {checkComplement} from '../src/carrier.js';
import {sortieProof} from '../src/sovereign-flight.js';

// Lock the reference tapes, including the exact prefixes consumed on landing.
const tapes={
  atmosphere:[2400,'9cffb265'],terrain:[1680,'124cc395'],speed:[1500,'b25b1671'],
  tunnel:[1960,'07d064ed'],fighter:[1250,'395b9665'],fleet:[1440,'9d2aa4e2'],
  destruction:[1080,'67539f2b'],carrier:[2217,'314006ee'],station:[5454,'09962dec'],
  'surface-mining':[1200,'2384e1e5'],mining:[960,'be38f545'],jump:[2350,'b50da7fc'],
  campaign:[2977,'eb0ab8a0'],transitions:[1587,'87ebb5f0']
};

function checksum(bytes){
  let h=0x811c9dc5;
  for(const byte of bytes)h=Math.imul(h^byte,0x1000193);
  return h>>>0;
}

function fly(id,check=()=>{}){
  const w=createWorkload(id),g=w.state,replay=createWorkload(id);
  expect(HZ).toBe(120);
  expect(replay.state).not.toBe(g);
  const sample=s=>{
    const pilot=s.player??s;
    return JSON.stringify([s.tick,s.status,pilot.pos,pilot.q,pilot.speed,s.events]);
  };
  const captain=JSON.stringify(g.captain);
  const bytes=new Uint8Array(w.scene.ticks*8),view=new DataView(bytes.buffer);
  const start=w.journal();
  const encoder=new TextEncoder();
  for(let i=0;!w.done&&i<w.scene.ticks;i++){
    const command=encoder.encode(JSON.stringify(w.inputAt(i)));
    view.setUint32(i*8,i,true);
    view.setUint32(i*8+4,checksum(command),true);
    w.step();
    if(g.tick!==i+1)throw Error('Tick mismatch in '+id);
    if(sample(replay.step())!==sample(g))throw Error('Flight replay diverged at '+id+'/'+i);
    check(g,w);
  }
  const report=w.report(),end=w.journal();
  expect(report.done).toBe(true);
  expect(replay.report()).toEqual(report);
  expect(replay.journal()).toBe(end);
  expect(report.status).not.toBe('lost');
  expect([report.tick,report.hash]).toEqual(tapes[id]);
  expect(report.hash).toBe(checksum(bytes.subarray(0,g.tick*8)).toString(16).padStart(8,'0'));
  expect(JSON.stringify(g.captain)).toBe(captain);
  expect(w.step()).toBe(g);
  expect(w.report()).toEqual(report);
  expect(w.journal()).toBe(end);
  if(!report.settlement)expect([start,end]).toEqual([null,null]);
  return {w,g,report,start,end};
}

test('Fixed matrix, explicit contiguous command runs, bounded seed and tick domain',()=>{
  expect(WORKLOADS.map(w=>w.id)).toEqual(Object.keys(tapes));
  for(const plan of WORKLOADS){
    expect([plan.seed,plan.version]).toEqual([49619,1]);
    expect(Object.isFrozen(plan.trace)).toBe(true);
    let previous=0;
    for(const {until,input} of plan.trace){
      expect(Number.isSafeInteger(until)&&until>previous).toBe(true);
      expect(Object.isFrozen(input)).toBe(true);
      if(input.fleet)expect(Object.isFrozen(input.fleet)).toBe(true);
      previous=until;
    }
    expect(previous).toBe(plan.ticks);
    expect(plan.ticks).toBeLessThanOrEqual(5600);
  }
  for(const id of ['constructor','__proto__','career',''])expect(()=>createWorkload(id)).toThrow();
  for(const seed of [-1,null,1.5,2**32,NaN])expect(()=>createWorkload('carrier',seed)).toThrow();
  const w=createWorkload('fighter',0);
  for(const t of [-1,1000000,w.scene.ticks,0.9])expect(()=>w.inputAt(t)).toThrow();
  expect(w.inputAt(219).fleet).toEqual(['subsystem']);
  expect(w.inputAt(220).fleet).toBeUndefined();
  expect(w.report().simulationSeed).toBe(0);
});

test('The living reference keeps Frontier traffic, low and boosted passes stream terrain, the portal is crossed',()=>{
  const {g}=fly('atmosphere');
  expect([g.mode,g.combat.density,g.ruleset,g.speed]).toEqual(['living','frontier',5,155]);
  let lowest=Infinity,maximum=0,portal;
  const low=fly('terrain',s=>{
    const [x,y,z]=s.pos;
    lowest=Math.min(lowest,y-s.terrain.height(x,z));
  });
  expect(low.g.pos[2]).toBeLessThan(-1400);
  expect(lowest).toBeGreaterThan(0);
  expect(lowest).toBeLessThan(130);
  const high=fly('speed',s=>{maximum=Math.max(maximum,s.speed);});
  expect(maximum).toBe(620);
  expect(high.g.pos[1]).toBe(2900);
  fly('tunnel',s=>{if(s.events.some(e=>e.type==='portal'))portal=s.tick;});
  expect(portal).toBe(687);
},30000);

test('Fighter salvage, standard carrier battle and a confirmed Dreadstar breakup',()=>{
  const fighter=fly('fighter');
  expect(fighter.g.disabled).toBe(1);
  expect(fighter.g.salvage).toEqual(['wreck/0/raider0','wreck/0/raider1']);
  const {g,report}=fly('fleet');
  expect(g.difficulty).toBe('standard');
  expect(g.launches).toBeGreaterThan(2);
  expect(report.events.destroyed).toBeGreaterThan(1);
  expect(report.events.hit).toBeGreaterThan(500);
  let breakup;
  const battle=fly('destruction',s=>{
    if(s.events.some(e=>e.type==='destroyed'&&e.id==='raider1'))breakup=s.tick;
  });
  expect(breakup).toBe(858);
  expect(battle.g.wrecks.some(w=>w.hull==='dreadstar'&&w.source==='raider1')).toBe(true);
},30000);

test('One launch, same serial recovered, followed by an unaided swept deck crossing',()=>{
  const {g}=fly('carrier',s=>{
    if(s.assist||!checkComplement(s.carrier.hangar))throw Error('Deck invariant broken');
  });
  const launch=g.log.find(e=>e.type==='launch'&&e.wingman);
  const recovery=g.log.find(e=>e.type==='recover');
  expect(recovery.fighter).toBe(launch.id);
  expect([g.launches,g.recoveries,g.carrier.hangar.available.length]).toEqual([1,1,4]);
  const dock=g.log.find(e=>e.type==='dock');
  expect(dock.previous[2]).toBeLessThan(dock.gate[2]);
  expect(dock.pos[2]).toBeGreaterThanOrEqual(dock.gate[2]);
  expect([g.cleared,g.status,dock.dock]).toEqual([true,'won','watch/ark']);
});

test('Both rigs survey, cut and recover finite ore without issuing an economic receipt',()=>{
  for(const [id,domain,qty] of [['surface-mining','surface',9],['mining','orbit',7]]){
    const {g,report}=fly(id);
    const m=g.prospect,s=m.target;
    expect([s.domain,s.scanned,m.collected,s.remaining+m.collected]).toEqual([domain,true,qty,s.initial]);
    expect(m.lots).toEqual([{id:s.id,cut:qty,taken:qty}]);
    expect([report.events.oreCut,report.events.oreCollect]).toEqual([3,3]);
    expect(g.career.action).toBeNull();
    expect(g.captain.industry.spent).toEqual({});
  }
},30000);

test('Physical Reach crossing precedes Lyra arrival, archive follows actual extraction without payment',()=>{
  const {g}=fly('jump');
  expect([g.transitTick,g.arrivalTick,g.from,g.system]).toEqual([1938,2118,'reach','lyra']);
  const {w}=fly('campaign');
  expect(w.operation.id).toBe('cs01');
  expect(w.sortie.events.map(e=>e.kind)).toEqual(['cargo','relay','extract']);
  expect(w.sortie.status).toBe('won');
  expect(sortieProof(w.sortie)).toBeNull();
});

test('The opening Beacon Nine flight receipt matches an independent physical ascent',async()=>{
  const start=await restoreGalactic(createWorkload('station').journal());
  let player=newV3(start.seed);
  for(const {action} of start.entries.slice(0,2))player=transact(player,action).player;
  const g=createGame(player.seed,'career',{player,to:'orbit',density:'peaceful',ascension:true});
  while(g.status==='flying'&&g.tick<4800)step(g,{throttle:1,boost:true});
  expect(g.status).toBe('won');
  expect(start.entries[2].action).toEqual(g.career.action);
  expect(start.player).toEqual(transact(player,g.career.action).player);
},30000);

test('Two fresh v3 histories retain pre-dock checkpoints, sell once and authenticate both ends',async()=>{
  const ids=new Set();
  for(const [id,to,credits] of [['station','cinderWest',4065],['transitions','outpost',2897]]){
    const clean=createWorkload(id).journal();
    const {start,end,g,report}=fly(id,(s,w)=>{
      if(s.tick===tapes[id][0]-1)expect(w.journal()).toBe(clean);
    });
    const initial=await restoreGalactic(start);
    const saved=await restoreGalactic(end);
    const slot=galacticLog(null,null);
    await slot.restore(start);
    expect(slot.raw).toBe(start);
    await slot.restore(end);
    await slot.open(71);
    expect(slot.raw).toBe(end);
    expect(slot.snapshot).toEqual(saved);
    ids.add(saved.id);
    expect(g.status).toBe('won');
    expect(initial.player.cargo.machinery).toBe(1);
    expect(saved.player.cargo.machinery??0).toBe(0);
    expect(saved.entries.at(-2).action).toEqual(g.career.action);
    expect(saved.entries.at(-1).action).toEqual({type:'sell',good:'machinery',qty:1});
    expect(saved.player.credits).toBe(credits);
    expect(report.settlement).toMatchObject({station:to,credits,receipt:saved.entries.at(-1).id});
    expect(saved.player.rev).toBe(initial.player.rev+2);
    if(id==='station'){
      expect(report.events).toMatchObject({arrival:1,laneEnter:1,laneExit:1});
      expect(saved.player.berth.id).toBe(to);
    }
    expect(createWorkload(id).journal()).toBe(clean);
    saved.player.credits++;
    await expect(restoreGalactic(JSON.stringify(saved))).rejects.toThrow();
  }
  expect(ids.size).toBe(2);
},30000);
