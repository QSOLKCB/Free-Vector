// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import recorded from '../evidence/fv-005d/corpus.json';
import {newV2,newPlayer,transact,levelOf} from '../src/career.js';
import {HULLS,GEAR} from '../src/career-data.js';
import {FLEET,KITS} from '../src/fleet.js';
import {upgradePilot} from '../src/fleet-ledger.js';
import {appraisal,corpus,dock,freight,inspect} from '../scripts/shipyard-corpus.js';
import {endowment} from '../scripts/economy-corpus.js';

function order(p,type,id,status='accepted'){
  const action={type,id},before=JSON.stringify(p);
  const out=transact(p,action);
  expect(JSON.stringify(p)).toBe(before);
  expect(inspect(p,action,out)).toBe(status);
  return out.player;
}

test('1,000 seeded docks, two acquisition paths, sealed freight and every frame × fitting',()=>{
  const result=corpus();
  expect(result.failures).toEqual([]);
  expect(result.completed).toBe(1000);
  expect(result.matrix).toBe(260);
  expect(result.accepted.hull).toBe(2000);
  expect(result.accepted.buyShip).toBe(1000);
  expect(result.accepted.switch).toBe(2000);
  expect(result.sealed).toBe(22000);
  for(const reason of ['owned','missing','cash','location','tier','duplicate','slot','mounts'])
    expect(result.rejected[reason]).toBeGreaterThan(0);
  expect(result).toEqual(recorded);
},60000);

test('fully equipped v1 hulls retain their occupied holds, magazines, valuation and every fitting',()=>{
  for(const [hull,h] of Object.entries(HULLS)){
    const legacy=newPlayer(49621);
    // At the starter dock 36 machine parts exceed a new captain's cash.
    // Water Lab has exactly 40 cheap units at this seed, including 4 sealed.
    legacy.station='pool';
    legacy.visited.push('pool');
    legacy.hull=hull;
    legacy.hp=h.hp-3;
    legacy.equipment=Object.keys(GEAR).filter(id=>GEAR[id].tier<=h.tier);
    for(const id of legacy.equipment)legacy.ammo[GEAR[id].weapon]=GEAR[id].capacity-1;
    const full=freight(legacy,h.cargo-4);
    const before=JSON.stringify(full),p=upgradePilot(full);
    expect(JSON.stringify(full)).toBe(before);
    expect(p.equipment).toEqual(full.equipment);
    expect(p.ammo).toEqual([...full.ammo,0,0,0,0,0,0]);
    expect(p.credits).toBe(full.credits);
    expect(p.mission).toEqual(full.mission);
    expect(p.cargo).toEqual(full.cargo);
    expect(p.peakWorth).toBe(appraisal(p));
    expect(endowment(p)).toEqual(endowment(full));
    for(const id of p.equipment){
      const restored=order(order(p,'store',id),'retrieve',id);
      expect(restored.ammo).toEqual(p.ammo);
      expect(restored.hp).toBe(p.hp);
    }
  }
});

test('local magazines survive two stops and stay separate across lockers',()=>{
  function visit(p,to){
    const leg=transact(p,{type:'flight',to,proof:null,ticks:36000,hp:p.hp,ammo:p.ammo.slice(),kills:0,lost:false});
    expect(leg.ok).toBe(true);
    return leg.player;
  }
  const primary=order(dock(13,'yard'),'store','fusion');
  const other=visit(primary,'ruin');
  order(other,'retrieve','fusion','missing');
  const both=order(order(other,'equip','fusion'),'store','fusion');
  expect(both.locker.length).toBe(2);
  const full=order(both,'retrieve','fusion');
  expect(full.ammo[4]).toBe(KITS.fusion.capacity);
  const back=visit(order(full,'sellKit','fusion'),'yard');
  const used=order(back,'retrieve','fusion');
  expect(used.ammo[4]).toBe(13);
  expect(used.locker).toEqual([]);
});

test('boarding several stored hulls preserves registrations, conditions and sealed freight',()=>{
  const first=freight(dock(43,'magma'),3);
  let p=first;
  for(const hull of ['sovereign','wraith','vindicator','atlas'])p=order(p,'buyShip',hull);
  expect(p.hangar.length).toBe(4);
  for(const next of [...p.hangar].reverse()){
    p=order(p,'switch',next.vessel);
    order(p,'hull','atlas','owned');
    order(p,'buyShip','sovereign','owned');
  }
  expect(p.vessel).toBe(first.vessel);
  expect(p.ammo).toEqual(first.ammo);
  expect(p.hp).toBe(first.hp);
  expect(p.mission).toEqual(first.mission);
});

test('removing cargo equipment or changing vessel cannot strand sealed freight',()=>{
  const d=dock(28);
  const full=freight(order(d,'equip','rack'),11);
  expect(full.mission.qty).toBe(4);
  order(full,'store','rack','cargo');
  order(full,'sellKit','rack','cargo');
  const p=dock(31,'ruin');
  const short=freight(p,7);
  order(short,'buyShip','peregrine','cargo');
  order(short,'hull','peregrine','cargo');
  const contracted=freight(order(p,'buyShip','peregrine'),6);
  expect(contracted.mission.qty).toBe(4);
  const larger=order(contracted,'switch',p.vessel);
  const extra=transact(larger,{type:'buy',good:larger.mission.good,qty:1});
  expect(extra.ok).toBe(true);
  order(extra.player,'switch',contracted.vessel,'cargo');
});

test('loadout limits and separate shield tier hold during installation, retrieval and exchange',()=>{
  const p=dock(1);
  // Ten occupied points. The next module is locally stocked and has a free slot.
  const equipped=['plate','screen','scanner','burner','ion','plasma'].reduce((q,id)=>order(q,'equip',id),p);
  order(equipped,'equip','rack','capacity');
  const room=order(equipped,'store','plate');
  order(room,'equip','rack','capacity');
  const restocked=order(room,'equip','plate');
  order(restocked,'store','plate','locker');
  order(restocked,'retrieve','plate','duplicate');
  const heavy=order(dock(33,'yard'),'buyShip','leviathan');
  expect(FLEET[heavy.hull].tier).toBe(2);
  const fitted=order({...heavy,recovered:['aegis']},'equip','aegis');
  expect(fitted.recovered).toEqual([]);
  order(fitted,'hull','atlas','tier');
  const stored=order(fitted,'store','aegis');
  order(order(stored,'hull','atlas'),'retrieve','aegis','tier');
  order(order(stored,'retrieve','aegis'),'equip','screen','slot');
});

test('sale of a partly spent magazine never refunds rounds or overdraws the treasury',()=>{
  const loaded=dock(30),empty=dock(0);
  const sold=order(loaded,'sellKit','fusion'),other=order(empty,'sellKit','fusion');
  expect(sold.credits).toBe(other.credits);
  expect(sold.credits-loaded.credits).toBe(770);
  expect(sold.ammo[KITS.fusion.weapon]).toBe(0);
  loaded.markets.outpost.credits+=loaded.markets.pad.credits-769;
  loaded.markets.pad.credits=769;
  order(loaded,'sellKit','fusion','treasury');
});

test('rank threshold and cash are independent and the peak survives depreciation',()=>{
  const p=newV2(5);
  p.station='outpost';
  p.credits=4379;
  p.peakWorth=appraisal(p);
  expect(levelOf(p)).toBe(1);
  order(p,'hull','swift','rank');
  p.credits++;
  p.peakWorth=appraisal(p);
  expect(levelOf(p)).toBe(2);
  const swift=order(p,'hull','swift');
  expect(appraisal(swift)).toBeLessThan(9000);
  expect(levelOf(swift)).toBe(2);
  order({...p,credits:4149},'hull','swift','cash');
});

test('endpoint checks reject balanced mispayments, renamed claims and reassigned magazines',()=>{
  const p=freight(dock(16,'outpost'),2),action={type:'buyShip',id:'swift'};
  const out=transact(p,action);
  expect(inspect(p,action,out)).toBe('accepted');
  for(const tamper of [
    q=>{q.markets.pad.credits++;q.markets.outpost.credits--;},
    q=>{q.mission.id+='-other';},
    q=>{q.hangar[0].ammo[4]--;q.ammo[4]++;},
    q=>{q.hangar[0].vessel=q.vessel;},
    q=>{q.hangar[0].station='pad';},
  ]){
    const altered=structuredClone(out);
    tamper(altered.player);
    expect(endowment(altered.player)).toEqual(endowment(p));
    expect(()=>inspect(p,action,altered)).toThrow();
  }
});
