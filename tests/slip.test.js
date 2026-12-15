// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {createBattle,battleTick,dockingInfo} from '../src/capital.js';
import {point} from '../src/carrier.js';
import {HULLS} from '../src/capital-hulls.js';

const hulls=['shrike','longhaul','resolute'];
const start=hull=>createBattle({hull,scenario:'recovery',difficulty:'peaceful'});
const request={fleet:['dock']};
const gap=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));

function guided(b,noise=false){
  const p=b.player;
  let change=0,error=0,first=true;
  while(b.status==='flying'&&b.tick<6500){
    const velocity=p.vel,from=p.pos;
    const input=first?request:noise?{dx:b.tick%2?.024:-.024,yaw:.04,throttle:1,lever:.5}:null;
    battleTick(b,input??{});
    first=false;
    change=Math.max(change,gap(p.vel,velocity)*120);
    error=Math.max(error,gap(p.pos,from.map((x,i)=>x+p.vel[i]/120)));
  }
  expect(error).toBeLessThan(1e-8);
  expect(change).toBeLessThanOrEqual(p.profile.braking*2+1e-7);
  expect(b.status).toBe('won');
  expect(dockingInfo(b).stage).toBe('moored');
  expect(b.cleared).toBeTrue();
  expect(b.log.filter(e=>e.type==='dock')).toHaveLength(1);
  const [x,y,z]=b.gate,[vx,vy,vz]=p.vel;
  expect(p.previous[2]<z&&p.pos[2]>=z).toBeTrue();
  expect(Math.hypot(vx,vy)<vz&&vz<=200).toBeTrue();
  const t=(z-p.previous[2])/(p.pos[2]-p.previous[2]);
  const radius=Math.hypot(p.previous[0]+t*vx/120-x,p.previous[1]+t*vy/120-y);
  expect(radius+HULLS[p.hull].radius).toBeLessThan(275);
  const end=b.tick;
  battleTick(b,request);
  expect(b.tick).toBe(end);
}

test('Dock from launch keeps the original physical crossing under incidental mouse and stick input',()=>{
  const original=[1376,1608,1517];
  for(const [n,hull] of hulls.entries()){
    const b=start(hull);
    expect(dockingInfo(b)).toMatchObject({stage:'clear',clearance:328,reason:'clearance',recent:false});
    guided(b,true);
    expect(b.tick).toBe(original[n]);
  }
});

test('A manual turn before clearing the gate can be handed over to the pilot',()=>{
  for(const hull of hulls){
    const b=start(hull);
    for(let i=0;i<120;i++)battleTick(b,{yaw:.7});
    expect(b.cleared).toBeFalse();
    expect(b.player.vel[0]).toBeGreaterThan(10);
    guided(b);
  }
});

test('The return leg avoids the parked carrier even from its far side and the rear of the slip',()=>{
  // Place resting vessels around both structures. Position changes after
  // the initial pose must be explained by integrated velocity alone.
  for(const hull of hulls){
    for(const delta of [[-1800,0,0],[-1800,0,1500],[-1800,190,420],[500,0,-125],[0,0,650],[0,-900,600]]){
      const b=start(hull);
      b.tick=500;
      b.cleared=true;
      Object.assign(b.player,{pos:b.gate.map((x,i)=>x+delta[i]),vel:[0,0,0],speed:0,throttle:0});
      guided(b);
    }
  }
});

test('Deliberate controls, lever changes and explicit toggle cancel. Noise and old mouse packets do not.',()=>{
  for(const command of [request,{pitch:.3},{throttle:-1},{yaw:.4},{roll:.8},{boost:true},{brake:true},
    {dx:.12},{dy:-.1},{throttle:1,lever:.8}]){
    const b=start('longhaul');
    battleTick(b,{...request,lever:.6,throttle:1});
    battleTick(b,{lever:.61,throttle:1,dx:.06});
    battleTick(b,{helmReset:true,dx:.07,lever:.6,throttle:1});
    expect(b.assist).toBe('dock');
    battleTick(b,command);
    expect(b.assist).toBeNull();
    expect(dockingInfo(b)).toMatchObject({reason:'cancel',recent:true});
    battleTick(b,request);
    expect(dockingInfo(b).recent).toBeFalse();
  }
  const b=start('shrike');
  battleTick(b,request);
  for(let i=0;i<20;i++)battleTick(b,{dx:.012});
  expect(b.assist).toBeNull();
});

test('A rejected crossing stays visible after the pilot passes through. The gate uses the whole hull.',()=>{
  for(const hull of hulls){
    const limit=275-HULLS[hull].radius;
    for(const [reason,speed,yaw,x,side] of [
      ['clearance',100,Math.PI,0,-1],['speed',220,Math.PI,0,-1],
      ['direction',100,0,0,1],['angle',120,Math.PI*2/3,0,-1],
      ['alignment',100,Math.PI,limit+1,-1],[null,100,Math.PI,limit-1,-1]
    ]){
      const b=start(hull);
      b.tick=200;
      b.cleared=reason!=='clearance';
      const pos=b.gate.slice();
      pos[0]+=x;
      pos[2]+=side*.1;
      Object.assign(b.player,{pos,speed,q:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)]});
      battleTick(b);
      expect(b.status).toBe(reason?'flying':'won');
      expect(dockingInfo(b)).toMatchObject({limit,reason,recent:!!reason});
      for(let i=0;i<20;i++)battleTick(b);
      expect(dockingInfo(b).reason).toBe(reason);
    }
  }
});

test('Inactive moorings, stationary proximity and a displaced rescue gate cannot grant clearance',()=>{
  for(const hull of ['fighter','shrike']){
    const b=start(hull);
    const other=hull==='fighter'?b.berth:b.carrier;
    b.player.pos=point(other,other.bay.pos);
    expect(dockingInfo(b).reason).toBe('berth');
    expect(dockingInfo(b).message).toContain(hull==='fighter'?'Dawn Ark':'external slip');
  }
  const b=start('fighter');
  b.carrier.systems.launch.hp=0;
  battleTick(b,request);
  expect(b.home).toBe(b.berth);
  expect(b.cleared).toBeFalse();
  expect(dockingInfo(b).clearance).toBeGreaterThan(300);
  const s=start('shrike');
  s.tick=600;
  s.cleared=true;
  Object.assign(s.player,{pos:s.gate.slice(),vel:[0,0,0],speed:0,throttle:0});
  for(let i=0;i<120;i++)battleTick(s);
  expect(s.status).toBe('flying');
  expect(s.log.some(e=>e.type==='dock')).toBeFalse();
});
