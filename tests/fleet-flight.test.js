// SPDX-License-Identifier: Apache-2.0
import { test, expect } from 'bun:test';
import { createGame, HZ, step } from '../src/sim.js';
import { award, newPlayer, newV2, transact } from '../src/career.js';
import { KITS, FLEET } from '../src/fleet.js';
import { limitsAt } from '../src/atmosphere.js';
import { DISCOVERIES, ALL_SITES, sweepDiscoveries } from '../src/discoveries.js';
import { region } from '../src/geography.js';
import { CELL } from '../src/terrain.js';
import { PORTS } from '../src/ports.js';

const seed=49619;
const launch=(hull='kestrel',equipment=[],handling='fv004',init=newV2)=>{
  const player={...init(seed),hull,hp:FLEET[hull].hp,equipment};
  return createGame(seed,'career',{player,to:'outpost',density:'peaceful',atmosphere:{handling}});
};
const run=(g,n,input)=>{ for(let i=0;i<n;i++)step(g,input); };
const newSites=Object.values(ALL_SITES).filter(s=>!DISCOVERIES[s.id]);

test('v2 stock legacy airframes and both handling profiles preserve v1 motion',()=>{
  for(const hull of ['kestrel','swift','atlas'])for(const handling of ['fv004','classic-v1']){
    const old=launch(hull,[],handling,newPlayer),next=launch(hull,[],handling);
    expect(old.ruleset).toBe(7);
    expect(next.ruleset).toBe(8);
    const trace=g=>[g.tick,g.pos,g.q,g.axes,g.throttle,g.speed,g.boosting,g.fuel,g.shield];
    for(let i=0;i<1200;i++){
      const command={pitch:Math.cos(i*.023),yaw:Math.sin(.016*i),roll:Math.cos(.037*i),
        dx:i%100?0:.06,dy:i%170?0:-.07,throttle:i<720?1:-1,boost:i>=200&&i<810};
      step(old,command);
      step(next,command);
      expect(trace(next)).toEqual(trace(old));
    }
    expect(next.status).toBe('flying');
  }
});

test('all hulls meet rated acceleration, braking, full yaw radius, cruise and boost',()=>{
  for(const spec of Object.values(FLEET)){
    const g=launch(spec.id);
    expect(g.combat.ammo).toHaveLength(14);
    expect(g.combat.unlocked).toHaveLength(14);
    expect(g.combat.maxHull).toBe(spec.hp);
    g.throttle=1;
    step(g);
    expect((g.speed-155)*HZ).toBeCloseTo(175*spec.accel,8);
    run(g,360);
    expect(g.speed).toBeCloseTo(330*spec.cruise,8);
    // Three measured positions at constant speed determine a circumcircle.
    run(g,13,{yaw:1});
    const a=g.pos;
    run(g,30,{yaw:1});
    const b=g.pos;
    run(g,30,{yaw:1});
    const c=g.pos;
    const chord=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]);
    const area2=Math.abs((a[0]-b[0])*(c[2]-b[2])-(c[0]-b[0])*(a[2]-b[2]));
    const radius=chord(a,b)*chord(b,c)*chord(a,c)/(2*area2);
    expect(radius).toBeCloseTo(g.speed/HZ/(2*Math.sin(.9*spec.agility/HZ)),6);
    const cruise=g.speed;
    step(g,{boost:true});
    expect((g.speed-cruise)*HZ).toBeCloseTo(440*spec.accel,8);
    run(g,240,{boost:true});
    const top=g.speed;
    expect(top).toBeCloseTo(620*spec.boost,8);
    step(g);
    expect((top-g.speed)*HZ).toBeCloseTo(235*spec.brake,8);
    expect(g.status).toBe('flying');
  }
});

test('every hull physically crosses a gate and hits terrain on a Classic boosted dive',()=>{
  for(const hull of Object.keys(FLEET)){
    const g=launch(hull);
    while(g.tick<4000&&g.status==='flying')step(g,{boost:true,throttle:1});
    expect(g.status,hull).toBe('won');
    expect(g.career.action.to).toBe('outpost');
    expect(transact(g.captain,g.career.action).ok).toBe(true);
    const dive=launch(hull,FLEET[hull].shieldTier===3?['aegis']:['screen'],'classic-v1');
    const y=dive.terrain.height(0,0);
    dive.pos=[0,y+60,0];
    dive.q=[-Math.SQRT1_2,0,0,Math.SQRT1_2];
    dive.speed=limitsAt(dive).boost;
    expect(dive.speed).toBe(Math.min(800,800*FLEET[hull].boost));
    run(dive,20,{boost:true});
    expect(dive.reason,hull).toBe('Terrain impact');
    expect(dive.pos[1]).toBeGreaterThan(y);
    expect(dive.shield).toBe(0);
    expect(dive.career.action).toBeNull();
  }
});

test('drive, saddle, endurance, protection and sensor gear change the actual flight',()=>{
  for(const [drive,accel,cruise] of [['vector',1.18,1.08],['surge',1.28,1.12]]){
    const g=launch('swift',[drive,'rack','burner','plate','bulwark']);
    expect(g.shield).toBe(160);
    g.throttle=1;
    step(g,{dx:.1});
    expect(2*Math.acos(g.q[3])).toBeCloseTo(.094,8);
    expect((g.speed-155)*HZ).toBeCloseTo(175*accel*.9,8);
    run(g,300);
    expect(g.speed).toBeCloseTo(330*cruise,8);
    run(g,600,{boost:true});
    expect(g.fuel).toBeCloseTo(100-100/1.35,8);
    run(g,210,{boost:true});
    expect(g.fuel).toBe(0);
  }
  for(const [equipment,meters] of [[[],2500],[['scanner'],4000],[['echo'],6000]]){
    const g=launch('kestrel',equipment);
    const s=ALL_SITES['western-shelf'];
    g.career.known=Object.keys(ALL_SITES).filter(id=>id!==s.id);
    g.pos=[s.pos[0],s.pos[1],s.pos[2]+meters+2];
    step(g);
    expect(g.career.signal).toBeNull();
    step(g);
    expect(g.career.signal).toBe(s);
    expect(g.career.events).toEqual([]);
  }
});

test('countermeasure only absorbs one seeker per 360 ticks, armour reduces hull spill',()=>{
  const g=launch('swift',['chaff','plate']);
  const c=g.combat;
  const inject=kind=>c.incoming.push({kind,target:'player',source:'fixture',ally:false,
    vel:[0,0,565],pos:g.pos.slice(),life:100});
  inject('seeker');
  inject('seeker');
  step(g);
  expect(g.events.filter(e=>e.type==='counter')).toHaveLength(1);
  expect(g.shield).toBe(85);
  expect(c.chaffReady).toBe(361);
  run(g,358);
  inject('seeker');
  step(g);
  expect(g.shield).toBe(70);
  g.shield=2;
  inject('bolt');
  inject('seeker');
  step(g);
  expect(c.hull).toBeCloseTo(FLEET.swift.hp-6*.7,8);
  expect(c.chaffReady).toBe(721);
  expect(c.incoming).toHaveLength(0);
});

test('ten kit recoveries stay v2-only, two per region, with clear collection volumes',()=>{
  expect(newSites).toHaveLength(10);
  expect(new Set(newSites.map(s=>s.gear)).size).toBe(10);
  for(const r of ['rift','iron','ash','glass','verdant'])
    expect(newSites.filter(s=>s.region===r)).toHaveLength(2);
  for(const s of newSites){
    expect(s.region).toBe(region(s.pos[0],s.pos[2]));
    expect(s.region).toBe(PORTS[s.port].region);
    expect(KITS[s.gear].price).toBeGreaterThan(0);
    expect(sweepDiscoveries(s.pos,s.pos,[])).toEqual([]);
    expect(sweepDiscoveries(s.pos,s.pos,[],true)).toEqual([s]);
    expect(sweepDiscoveries(s.pos,s.pos,[s.id],true)).toEqual([]);
    const event={kind:'cache',id:'v1/0/cache/'+s.id};
    expect(award(newPlayer(seed),event)).toBeNull();
    expect(award(newV2(seed),event)).toBe(0);
  }
  for(const other of [0,1,10,1337,seed,4294967295]){
    const g=createGame(other,'career',{player:newV2(other),to:'reach',density:'peaceful'});
    for(const {id,pos,radius} of newSites){
      // Include each triangle's vertices and complete sweeps of mechanical leaves.
      const [x,y,z]=pos,r=radius+32;
      let maxHeight=-Infinity;
      for(let i=Math.floor((x-r)/CELL);i<=Math.ceil((x+r)/CELL);i++)
        for(let j=Math.floor((z-r)/CELL);j<=Math.ceil((z+r)/CELL);j++)
          maxHeight=Math.max(maxHeight,g.terrain.knot(i,j));
      expect(maxHeight,id).toBeLessThan(y-r);
      expect(g.boxes.some(box=>{
        const {min,max}=box.envelope??box;
        return pos.every((n,i)=>n+r>=min[i]&&n-r<=max[i]);
      }),id).toBe(false);
    }
  }
});

test('Peregrine collects one Prism Fan en route to Courier Deck and banks it once',()=>{
  const p={...newV2(seed),station:'ruin',hull:'peregrine',hp:FLEET.peregrine.hp,equipment:['flare']};
  p.ammo[9]=KITS.flare.capacity;
  const g=createGame(seed,'career',{player:p,to:'pad',density:'frontier'});
  while(g.status==='flying'&&g.tick<120*HZ)step(g,{throttle:1,boost:true,fire:true});
  expect(g.status).toBe('won');
  const id='prism-case',action=g.career.action;
  const hit=action.events.find(e=>e.id.endsWith('/'+id));
  expect(hit.kind).toBe('cache');
  expect(p.discoveries).not.toContain(id);
  expect(transact(p,{...action,events:[hit,hit]}).ok).toBe(false);
  const bank=transact(p,action);
  expect(bank.ok).toBe(true);
  expect(bank.player.recovered).toContain('prism');
  expect(bank.player.discoveries).toContain(id);
  const repeated={...hit,id:'v1/'+bank.player.rev+'/cache/'+id};
  expect(award(bank.player,repeated)).toBeNull();
  expect(transact(bank.player,{...action,to:'ruin',events:[repeated]}).ok).toBe(false);
});

test('incoming fire covers heavy hull extremities beyond the reference shield',()=>{
  for(const [hull,x,expected] of [
    ['kestrel',12.03,100],['leviathan',12.03,92],['leviathan',12.1,100],
    ['sovereign',13.4,92],['sovereign',13.5,100]
  ]){
    const g=launch(hull);
    const [a,b,c]=g.pos;
    g.combat.incoming.push({kind:'bolt',source:'fixture',ally:false,
      vel:[0,0,840],pos:[a+x,b,c-4],life:20});
    step(g);
    expect(g.shield).toBe(expected);
  }
});
