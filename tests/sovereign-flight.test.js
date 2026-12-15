// SPDX-License-Identifier: Apache-2.0
import {test, expect} from 'bun:test';
import {newV3} from '../src/career.js';
import {HULLS} from '../src/capital-hulls.js';
import {unrotate,checkComplement} from '../src/carrier.js';
import {OPERATIONS} from '../src/sovereign-story.js';
import {createSortie,sortieTick,sortieProof,replaySortie,guidedProof} from '../src/sovereign-flight.js';

const op=id=>OPERATIONS[id-1];
function pilot(hull,system='reach'){
  const p=newV3(391);
  if(hull){
    p.station='cinderEast';
    const station=system==='reach'?'cinderEast':'lyraSpindle';
    if(system!=='reach')p.jump={system};
    p.capital={active:'capital:v1/27',ships:[{id:'capital:v1/27',hull,
      upgrades:['shield','turret'],station,hp:HULLS[hull].hp}]};
  }
  return p;
}
function complete(s){
  while(s.status==='flying')sortieTick(s);
  expect(s.status).toBe('won');
  expect(s.events.length).toBe(s.steps.length);
  const dock=s.events.at(-1);
  expect(dock.kind).toBe('extract');
  expect(dock.previous[2]).toBeLessThan(dock.target[2]);
  expect(dock.pos[2]).toBeGreaterThanOrEqual(dock.target[2]);
  expect(dock.velocity[2]).toBeGreaterThan(0);
  expect(dock.velocity[2]).toBeLessThanOrEqual(200000);
  return sortieProof(s);
}

test('No assistance · steer the surface courier by angles, scan, turn out and recover',()=>{
  const p=pilot(),s=createSortie(p,op(1),{assist:false});
  const ship=s.battle.player;
  const steer=angle=>Math.max(-.02,Math.min(.02,angle));
  let turn=false;
  while(s.status==='flying'){
    const goal=s.goal,dock=goal.kind==='extract';
    const pos=goal.pos.slice();
    if(dock&&!turn)pos[2]-=940;
    const d=pos.map((x,i)=>x-ship.pos[i]);
    if(dock&&Math.hypot(...d)<170)turn=true;
    const [x,y,z]=unrotate(ship.q,d);
    sortieTick(s,{throttle:s.tick<15?-1:0,
      dx:steer(Math.atan2(x,-z)),dy:steer(Math.atan2(y,Math.hypot(x,z)))});
  }
  expect(s.guide).toBeFalse();
  const proof=complete(s);
  expect(proof.tape.length).toBeGreaterThan(24000);
  expect(replaySortie(p,op(1),proof)).toMatchObject({ok:true,events:s.events});
});

test('Only an extracted live flight can supply a tape. A missed return keeps the prior checkpoint.',()=>{
  const p=pilot(),before=JSON.stringify(p);
  const s=createSortie(p,op(3));
  while(s.goal.kind!=='extract'&&s.status==='flying')sortieTick(s);
  expect(s.recovered).toBeTrue();
  expect(sortieProof(s)).toBeNull();
  while(s.status==='flying')sortieTick(s,{boost:true});
  expect(s.status).toBe('lost');
  expect(sortieProof(s)).toBeNull();
  expect(JSON.stringify(p)).toBe(before);
  const practice=createSortie(p,op(3),{practice:op(3).id});
  expect(complete(practice)).toBeNull();
  expect(practice.vessel).toBe('archive');
  const retry=createSortie(p,op(3));
  const proof=complete(retry);
  sortieTick(retry,{guide:true,boost:true});
  expect(sortieProof(retry)).toEqual(proof);
  expect(JSON.stringify(p)).toBe(before);
});

test('Reject foreign serials, stale revisions, edits, splits, malformed controls and incomplete extraction',()=>{
  const p=pilot(),mission=op(18),proof=guidedProof(p,mission);
  const r=replaySortie(p,mission,proof);
  expect(r.ok).toBeTrue();
  expect(r.events.map(x=>x.id)).toEqual(['cs18/field/1','cs18/field/2','cs18/field/3','cs18/extract']);
  r.events[1].name='caller mutation';
  expect(replaySortie(p,mission,proof).events[1].name).toBe(mission.targets[1]);
  const {ticks,tape}=proof;
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  const run=n=>alphabet[n>>12]+alphabet[(n>>6)&63]+alphabet[n&63]+tape.slice(3);
  for(const change of [
    {version:2},{vessel:'archive'},{op:'cs10'},{rev:p.rev+1},{ticks:Infinity},
    {assist:false},{wing:'yes'},{events:[]},{tape:[...tape]},{tape:'!'+tape.slice(1)},
    {tape:tape.slice(0,-1)},{tape:run(0)},{tape:run(1)+run(ticks-1)},
    {ticks:ticks+1,tape:run(ticks+1)},{ticks:ticks-1,tape:run(ticks-1)},
    {tape:run(21601),ticks:21601}
  ])expect(replaySortie(p,mission,{...proof,...change}).ok).toBeFalse();
});

test('Guidance ignores a light nudge and steady throttle lever, cancels on a deliberate turn and rearms once',()=>{
  const p=pilot('longhaul'),s=createSortie(p,op(15));
  for(let i=0;i<25;i++)sortieTick(s,{lever:.4,throttle:1,yaw:.08,dx:.002});
  expect(s.guide).toBeTrue();
  sortieTick(s,{yaw:1});
  expect(s.guide).toBeFalse();
  sortieTick(s,{helmRoll:0,roll:1,brake:true});
  expect(s.battle.player.precision).toBeTrue();
  for(let i=0;i<5;i++)sortieTick(s,{fleet:['assistFleet'],level:true});
  expect(s.guide).toBeTrue();
  const proof=complete(s);
  expect(replaySortie(p,op(15),proof)).toMatchObject({ok:true,events:s.events});
});

test('Campaign recovery and geographic limits preserve the commanded hull and its mooring',()=>{
  const home=pilot('shrike'),lyra=pilot('resolute','lyra');
  expect(()=>createSortie(home,op(4))).toThrow();
  expect(()=>createSortie(home,op(9))).toThrow();
  expect(()=>createSortie(lyra,op(14))).toThrow();
  const proof=guidedProof(lyra,op(8),{wing:true});
  expect(replaySortie(lyra,op(8),proof)).toMatchObject({
    ok:true,dock:'slip/lyraSpindle',vessel:lyra.capital.active,recovered:true
  });
});

test('Protect a live convoy, disable a drive, recover a recorder, then compare the civil route',()=>{
  const p=pilot('resolute');
  for(const id of [13,14]){
    const s=createSortie(p,op(id),{peaceful:false,wing:true});
    const r=replaySortie(p,op(id),complete(s));
    expect(r.ok).toBeTrue();
    expect(r.launches).toBeGreaterThan(0);
    expect(r.shielded).toBeTrue();
    expect(checkComplement(s.battle.carrier.hangar)).toBeTrue();
    if(id===13){
      expect(r.escort).toBeTrue();
      expect(s.battle.convoy.hp).toBeGreaterThan(0);
      expect(s.battle.convoy.retired).toBeTrue();
    }else{
      expect(r.disabled).toBeTrue();
      expect(r.recovered).toBeTrue();
      expect(r.events[0].component).toBe('raider1/engine');
    }
  }
  const civil=createSortie(p,op(14),{peaceful:true});
  expect(civil.battle.ships.some(a=>a.side==='hostile')).toBeFalse();
  expect(replaySortie(p,op(14),complete(civil))).toMatchObject({
    ok:true,kills:0,disabled:false,launches:0,recovered:true
  });
});

test('Retained approaches · large early turns hit the carrier and a returning wing crossed the pilot path',()=>{
  // Before the clear-out leg, Peaceful escort came into contact on ticks
  // 91, 95, 90, 98, 96 and 93, both solo and with a wing. The Spectre
  // separately met its own wing on the distress turn at tick 1550.
  for(const hull of ['peregrine','spectre','wraith','starhawk','corsair','seeker']){
    const p=pilot();
    p.hull=hull;
    const s=createSortie(p,op(6),{wing:true});
    for(let i=0;i<120;i++)sortieTick(s);
    expect(s.battle.player.pos[0]).toBe(s.battle.launchGate[0]);
    expect(s.status).toBe('flying');
    if(hull==='spectre')complete(createSortie(p,op(7),{wing:true}));
  }
});

test('Seeker at the weighbridge · a positive submillimetre gap survives physical replay',()=>{
  // A first independent matrix checked the rounded receipt and rejected
  // this valid crossing. The observed launch-side gap was 0.17061981 mm.
  const p=pilot();
  p.hull='seeker';
  const s=createSortie(p,op(6),{peaceful:false,wing:true});
  while(s.status==='flying')sortieTick(s);
  expect(s.status).toBe('won');
  const raw=s.battle.events.find(e=>e.type==='dock');
  const gap=raw.gate[2]-raw.previous[2];
  expect(gap).toBeGreaterThan(0);
  expect(gap).toBeLessThan(.0005);
  expect(raw.pos[2]).toBeGreaterThan(raw.gate[2]);
  const rounded=s.events.at(-1);
  expect(rounded.previous[2]).toBe(rounded.target[2]);
  expect(replaySortie(p,op(6),sortieProof(s)).ok).toBeTrue();
});
