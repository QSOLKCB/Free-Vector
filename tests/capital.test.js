// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {createBattle,battleTick,battleOrder,SCENARIOS,WING_ORDERS} from '../src/capital.js';
import {funded} from '../scripts/capital-fixture.js';
import {steer,engines} from '../src/sim.js';

const peaceful={difficulty:'peaceful',scenario:'recovery'};

function circuit(b,dock){
  const orders=new Map([[1,['wing','assistFleet']],[219,['subsystem']],[740,['salvage']],[dock,['dock']]]);
  while(b.status==='flying'&&b.tick<9000){
    battleTick(b,{fleet:orders.get(b.tick),fire:b.tick<740});
  }
  expect(b.status).toBe('won');
  const arrival=b.log.find(e=>e.type==='dock');
  expect(arrival.previous[2]).toBeLessThan(arrival.gate[2]);
  expect(arrival.pos[2]).toBeGreaterThanOrEqual(arrival.gate[2]);
  expect(arrival.vel[2]).toBeGreaterThan(0);
  expect(arrival.vel[2]).toBeLessThanOrEqual(200);
  expect(arrival.dock).toBe(b.log[0].source);
  expect(b.salvage.length).toBe(2);
  expect(new Set(b.salvage).size).toBe(2);
  expect(b.wrecks.every(w=>!b.salvage.includes(w.id))).toBeTrue();
  const end=JSON.stringify(b.log);
  battleTick(b,{fleet:['salvage','wing','dock']});
  expect(JSON.stringify(b.log)).toBe(end);
}

test('Cadet fighter intercept, disabled drive, both physical pickups and Dawn Ark recovery',()=>{
  const b=createBattle({difficulty:'cadet'});
  circuit(b,2000);
  expect(b.log[0]).toMatchObject({source:'watch/ark',id:'pilot',type:'launch'});
  expect(b.log.some(e=>e.wingman&&e.source===b.home.id)).toBeTrue();
  expect(b.log.find(e=>e.type==='destroyed')).toMatchObject({id:'raider0',source:'pilot'});
  const failure=b.log.find(e=>e.type==='disabled');
  expect(failure).toMatchObject({source:'pilot',id:'raider1',system:'engine'});
  expect(b.log.find(e=>e.type==='impaired')).toMatchObject({
    id:failure.id,tick:failure.tick+1,normalLimit:64,limit:12.8
  });
  expect(b.salvage).toEqual(['wreck/0/raider0','wreck/0/raider1']);
  expect(battleOrder(b)).toBeNull();
});

test('licensed corvette escort uses independent turrets and settles its physical return once',async()=>{
  const log=await funded(220000);
  await log.commit(log.ticket,{type:'capitalBuy',id:'shrike'});
  await log.commit(log.ticket,{type:'capitalFit',id:'turret'});
  const career=log.snapshot.player;
  const raw=log.raw;
  const b=createBattle({scenario:'escort',difficulty:'cadet',career});
  expect(battleOrder(b)).toBeNull();
  circuit(b,3580);
  expect(b.samples).toMatchObject({turret:true,shield:true,primary:true,intercept:true});
  expect(b.log.find(e=>e.type==='arrival')).toMatchObject({id:'packet',escort:true});
  expect(log.raw).toBe(raw);
  const action=battleOrder(b),ticket=log.ticket;
  expect(action).toMatchObject({rev:career.rev,vessel:career.capital.active,dock:'slip/cinderEast',
    diverted:false,escort:true,salvage:['wreck/'+career.rev+'/raider0','wreck/'+career.rev+'/raider1']});
  const receipt=await log.commit(ticket,action);
  expect(await log.commit(ticket,action)).toEqual(receipt);
  const after=log.snapshot.player;
  expect(after.credits-career.credits).toBe(5000+30*48+2*2400);
  expect(after.vessel).toBe(career.vessel);
  expect(after.capital.ships[0].upgrades).toEqual(['turret']);
});

test('two autonomous fleets exchange fire and lose vessels without pilot fire',()=>{
  const b=createBattle({scenario:'battle'});
  b.player.mode='Hold';
  for(let i=0;i<1100;i++)battleTick(b,{throttle:-1});
  const losses=b.log.filter(e=>e.type==='destroyed');
  expect(losses.some(e=>e.source.startsWith('raider')&&!e.id.startsWith('raider'))).toBeTrue();
  expect(losses.some(e=>!e.source.startsWith('raider')&&e.id.startsWith('raider'))).toBeTrue();
  expect(b.contact).toBeFalse();
  expect(b.launches).toBeGreaterThan(2);
});

test('all actions reject unknown contacts and preserve navigation through tactical selection',()=>{
  expect(SCENARIOS).toHaveLength(9);
  const b=createBattle({scenario:'defence'}),home=b.home,gate=b.gate.slice();
  battleTick(b,{fleet:['target:raider2','protect:line','subsystem','wing:attack','assistFleet']});
  expect(b.assist).toBe('attack');
  battleTick(b,{fleet:['target:line','protect:raider2','target:missing','wing:missing','salvage:missing']});
  expect([b.target,b.protect,b.subsystem,b.wing]).toEqual(['raider2','line','engine','attack']);
  expect(b.home).toBe(home);
  expect(b.gate).toEqual(gate);
  battleTick(b,{pitch:.5});
  expect(b.assist).toBeNull();
  for(const wing of WING_ORDERS){
    battleTick(b,{fleet:['wing:'+wing]});
    expect(b.wing).toBe(wing);
  }
  expect(()=>createBattle({hull:'ark'})).toThrow();
});

test('loss and peaceful convoy arrival carry no claim',()=>{
  const b=createBattle({difficulty:'peaceful',scenario:'escort'});
  for(let i=0;i<3500;i++)battleTick(b,{throttle:-1});
  expect(b.convoy.retired).toBeTrue();
  expect(b.escort).toBeFalse();
  expect(b.salvage).toEqual([]);
  expect(b.launches).toBe(0);
  const crash=createBattle({...peaceful,hull:'fighter'});
  for(let i=0;i<150&&crash.status==='flying';i++)battleTick(crash,{dx:i===0?Math.PI/2:0,boost:true});
  expect(crash.status).toBe('lost');
  expect(crash.reason).toContain('collision');
  expect(battleOrder(crash)).toBeNull();
});

test('manual fighter turns and afterburner reuse protected assisted command integration',()=>{
  const b=createBattle(peaceful),p=structuredClone(b.player);
  for(let i=0;i<720;i++){
    const input={boost:i<100,pitch:i>180?.12:0,roll:i>315?-.2:0,yaw:i>440?.05:0,throttle:i<250?.4:-.4};
    const direction=steer(p,input);
    engines(p,input);
    p.pos=p.pos.map((v,j)=>v+direction.getComponent(j)*p.speed/120);
    battleTick(b,input);
  }
  expect(b.status).toBe('flying');
  for(const key of ['q','axes','speed','fuel','throttle'])expect(b.player[key]).toEqual(p[key]);
  p.pos.forEach((v,i)=>expect(b.player.pos[i]).toBeCloseTo(v,8));
});

test('heavier classes trade acceleration and rotational response for other capabilities',()=>{
  let speed=Infinity,yaw=Infinity;
  for(const hull of ['shrike','resolute','longhaul']){
    const b=createBattle({...peaceful,hull});
    for(let i=0;i<480;i++)battleTick(b,{throttle:1,yaw:i>360?1:0});
    expect(b.status).toBe('flying');
    expect(b.player.speed).toBeLessThan(speed);
    expect(Math.abs(b.player.q[1])).toBeLessThan(yaw);
    speed=b.player.speed;
    yaw=Math.abs(b.player.q[1]);
    for(let i=0;i<500;i++)battleTick(b,{throttle:-1});
    expect(b.player.speed).toBe(0);
  }
});
