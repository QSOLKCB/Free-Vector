// SPDX-License-Identifier: Apache-2.0
import { test,expect } from 'bun:test';
import { Triangle, Vector3 } from '../vendor/three/three.core.min.js';
import { newV2, newV3, transact } from '../src/career.js';
import { FLEET, KITS, NETWORK_HULLS, NETWORK_KITS, ALL_HULLS, ALL_KITS, fitStats, kitsFor, hullsFor } from '../src/fleet.js';
import { NETWORK_PORTS } from '../src/orbital-economy.js';
import { sellers } from '../src/fleet-ledger.js';
import { hardpoints, ENVELOPES, chaseDistance } from '../src/fleet-geometry.js';
import { hullSweep } from '../src/hull.js';
import { createShip } from '../src/ship.js';
import { inspectionBounds } from '../src/ship-preview.js';
import { createGame,step } from '../src/sim.js';
import { combatTick } from '../src/armoury.js';
import { combatClip } from '../src/audio.js';
import { weaponSlot } from '../src/combat-instruments.js';
import { orbitalFleet } from '../scripts/orbital-fleet.js';

const seed=49619;
const roster=Object.keys(NETWORK_HULLS);
const commit=(p,a)=>{
  const r=transact(p,a);
  expect(r.ok,r.text).toBe(true);
  return r.player;
};
function refuse(p,a){
  const before=JSON.stringify(p);
  const r=transact(p,a);
  expect(r.ok).toBe(false);
  expect(r.player).toBe(p);
  expect(JSON.stringify(p)).toBe(before);
}
// Synthetic, funded transaction fixture. The unmodified export is exercised
// separately in orbitalFleet(), with actual flights and no funding fixture.
function desk(station){
  const p=commit(newV3(seed),{type:'charter'});
  p.world=NETWORK_PORTS[station].world;
  p.station=station;
  p.berth={domain:'orbit',id:station};
  p.credits=400000;
  p.markets[station].credits-=397500;
  return p;
}

test('a restored Ascension pilot earns a Corsair and Pulsar and crosses a surface gate',async()=>{
  const report=await orbitalFleet();
  expect(report.status).toBe('PASS');
  expect(report.legs.map(l=>l.lanes)).toEqual([1,1,0]);
  expect(report.balance).toBe(215);
},20000);

test('both legacy catalogues stay sealed and every orbital outlet charges its own account',()=>{
  expect(Object.keys(FLEET)).toHaveLength(10);
  expect(Object.keys(KITS)).toHaveLength(26);
  for(const old of [newV2(seed),newV3(seed)]){
    expect(hullsFor(old)).toBe(FLEET);
    expect(kitsFor(old)).toBe(KITS);
    for(const item of Object.values(NETWORK_HULLS)){
      expect(sellers(old,item)).toEqual([]);
      refuse(old,{type:'buyShip',id:item.id});
    }
    for(const item of Object.values(NETWORK_KITS)){
      expect(sellers(old,item)).toEqual([]);
      refuse(old,{type:'equip',id:item.id});
    }
  }
  for(const id of Object.keys(NETWORK_PORTS)){
    const p=desk(id);
    const buyer={...p,hull:'sovereign',hp:315,equipment:[],ammo:Array(14).fill(0)};
    expect(hullsFor(p)).toBe(ALL_HULLS);
    expect(kitsFor(p)).toBe(ALL_KITS);
    let ships=0,kits=0;
    for(const item of [...Object.values(ALL_HULLS),...Object.values(ALL_KITS)]){
      const ship=Object.hasOwn(ALL_HULLS,item.id);
      const action={type:ship?'buyShip':'equip',id:item.id};
      const account=item.id==='sovereign'?p:buyer;
      if(!sellers(account,item).includes(id)){
        refuse(account,action);
        continue;
      }
      const after=commit(account,action);
      expect(after.credits).toBe(account.credits-item.price);
      expect(after.markets[id].credits).toBe(account.markets[id].credits+item.price);
      for(const key in after.markets)if(key!==id)expect(after.markets[key]).toEqual(account.markets[key]);
      if(ship){
        ships++;
        expect(after.hull).toBe(item.id);
        expect(after.hangar[0].station).toBe(id);
        expect(after.hangar[0].vessel).toBe(account.vessel);
        expect(after.vessel).not.toBe(account.vessel);
      }else{
        kits++;
        expect(after.equipment).toEqual([item.id]);
        expect(after.ammo[item.weapon]).toBe(item.capacity);
      }
    }
    expect(ships).toBeGreaterThan(0);
    expect(kits).toBeGreaterThan(0);
  }
});

test('specialist fittings respect tier, slot, hold room, ownership and physical station storage',()=>{
  const p=desk('cinderWest');
  refuse(p,{type:'equip',id:'cradle'});
  let q=commit(p,{type:'equip',id:'pulsar'});
  q=commit(q,{type:'hull',id:'swift'});
  q=commit(q,{type:'equip',id:'cradle'});
  expect(fitStats(q).cargo).toBe(46);
  q=commit(q,{type:'buy',good:'fuel',qty:25});
  refuse(q,{type:'store',id:'cradle'});
  q=commit(q,{type:'store',id:'pulsar'});
  expect(q.locker).toEqual([{id:'pulsar',station:'cinderWest',ammo:0}]);
  const east=commit(q,{type:'flight',to:'cinderEast',outpost:'cinderEast',ticks:2000,
    hp:q.hp,ammo:q.ammo,kills:0,proof:null,lost:false});
  refuse(east,{type:'retrieve',id:'pulsar'});
  // The same hold passes an exchange (8 native + 22 transferred) but
  // cannot board a bare Corsair. Six more lots overflow even the exchange.
  expect(fitStats(commit(east,{type:'hull',id:'corsair'})).cargo).toBe(30);
  refuse(east,{type:'buyShip',id:'corsair'});
  const heavy=commit(east,{type:'buy',good:'alloys',qty:6});
  refuse(heavy,{type:'hull',id:'corsair'});
  const stored=commit(q,{type:'buyShip',id:'atlas'});
  const moved=commit(stored,{type:'flight',to:'cinderEast',outpost:'cinderEast',ticks:2000,
    hp:stored.hp,ammo:stored.ammo,kills:0,proof:null,lost:false});
  refuse(moved,{type:'switch',id:q.vessel});
  const sun={...desk('aureliaEast'),hull:'swift',equipment:['pulsar'],ammo:Array(14).fill(0)};
  refuse(sun,{type:'equip',id:'daystar'});
});

function launch(hull,equipment=[]){
  const player={...desk('cinderWest'),hull,hp:ALL_HULLS[hull].hp,equipment,ammo:Array(14).fill(0)};
  return createGame(seed,'career',{player,ascension:true,to:'cinderEast',density:'peaceful'});
}

test('orbital trims have live physics, defensive, detection and recharge effects',()=>{
  const turns=new Set();
  for(const hull of roster){
    const g=launch(hull),w=NETWORK_HULLS[hull];
    g.throttle=1;
    step(g);
    expect(g.speed).toBeCloseTo(155+175*w.accel/120,9);
    expect(g.combat.hull).toBe(w.hp);
    expect(g.combat.energy).toBe(w.energy);
    for(let i=0;i<15;i++)step(g,{yaw:1});
    const q=g.q.slice();
    step(g,{yaw:1});
    const cosine=Math.abs(q.reduce((s,n,i)=>s+n*g.q[i],0));
    const rate=2*Math.acos(cosine)*120;
    expect(rate).toBeCloseTo(w.agility*1.8,7);
    turns.add(rate);
  }
  expect(turns.size).toBe(4);
  for(const [slots,sensor,shield,cell,regen,braking,turn] of [
    [[],2,100,136,18,1,1],
    [['relay','iris','capacitor'],4.2,180,211,22.5,1,.9],
    [['cradle','gyre'],2,100,136,18,.9*1.12,1.08]
  ]){
    const g=launch('pathfinder',slots);
    expect(g.fit.sensor).toBe(sensor);
    expect(g.shield).toBe(shield);
    expect(g.combat.energy).toBe(cell);
    g.combat.energy=0;
    g.throttle=0;
    g.speed=500;
    step(g);
    expect(g.speed).toBeCloseTo(500-235*1.14*braking/120,9);
    expect(g.fit.agility).toBeCloseTo(1.02*turn,12);
    for(let n=1;n<120;n++)step(g,{});
    expect(g.combat.energy).toBeCloseTo(regen,8);
  }
});

test('two emitter upgrades use independent swept projectiles and fall back to Pulse at low charge',()=>{
  const nose=new Vector3(1,0,0);
  for(const [emitter,count,charge,damage] of [['pulsar',2,4,2],['daystar',1,8,3]]){
    for(const blocked of [false,true]){
      const g=launch('starhawk',[emitter]),c=g.combat;
      const [x,y,z]=g.pos;
      // Daystar crosses >19 m in x on its first tick. The legacy Pulse
      // shortcut would drop this target. A 1 cm shutter must still stop it.
      const t={id:'test:v1',pos:[x+22,y,z],hp:100,maxHp:100,kind:'drone',radius:1};
      c.objects=[t];
      if(blocked)g.boxes=[{site:'barrier',min:[x+10,y-2,z-2],max:[x+10.01,y+2,z+2]}];
      const ammo=c.ammo.slice();
      expect(weaponSlot(c,1).name).toBe(emitter.toUpperCase());
      combatTick(g,g.pos,nose,{fire:true});
      const event=g.events.find(e=>e.type==='fire');
      expect(combatClip('fire',event)).toBe(emitter);
      expect(c.energy).toBe(164-charge);
      expect(g.orbit.shotSerial).toBe(count);
      if(emitter==='pulsar'&&!blocked){
        expect(g.shots[0].id).not.toBe(g.shots[1].id);
        c.energy=0;
        combatTick(g,g.pos,nose,{});
      }
      expect(t.hp).toBe(blocked?100:100-damage);
      expect(g.shots).toHaveLength(0);
      c.energy=g.cooldown=0;
      g.events.length=0;
      expect(weaponSlot(c,1).name).toBe('PULSE CANNON');
      combatTick(g,g.pos,nose,{fire:true});
      expect(g.events.find(e=>e.type==='fire').emitter).toBeUndefined();
      expect(c.ammo).toEqual(ammo);
    }
  }
});

function build(id){
  const before=globalThis.document;
  const ctx=new Proxy({},{get:()=>()=>ctx});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{return createShip(id);}
  finally{if(before===undefined)delete globalThis.document;else globalThis.document=before;}
}

test('every new rigid triangle, panel and mount fits the swept hull, preview and radius budget',()=>{
  const dimensions=new Set();
  for(const id of roster){
    const ship=build(id),{boxes,radius}=ENVELOPES[id];
    const bounds=inspectionBounds(ship.group);
    const anchors=hardpoints(id).map(x=>new Vector3(...x));
    expect(anchors).toHaveLength(NETWORK_HULLS[id].mounts);
    expect(chaseDistance(id,30)).toBeGreaterThan(30);
    const vertices=[];
    for(const mesh of ship.group.children)if(mesh.isMesh){
      const pos=mesh.geometry.attributes.position;
      for(let n=0;n<pos.count;n+=3){
        const corners=[0,1,2].map(j=>new Vector3().fromBufferAttribute(pos,n+j));
        const triangle=new Triangle(...corners);
        expect(triangle.getArea()).toBeGreaterThan(1e-8);
        // A convex box containing all three points contains the triangle.
        expect(boxes.some(({min,max})=>corners.every(v=>v.toArray().every((x,i)=>x>=min[i]&&x<=max[i])))).toBe(true);
        for(let i=anchors.length-1;i>=0;i--){
          const pin=anchors[i];
          if(triangle.closestPointToPoint(pin,new Vector3()).distanceTo(pin)<.007)anchors.splice(i,1);
        }
        vertices.push(...corners);
      }
    }
    expect(anchors).toHaveLength(0);
    expect(radius).toBeLessThan(14);
    expect(vertices.every(v=>v.length()<radius)).toBe(true);
    expect(vertices.every(v=>Math.hypot(v.x-bounds.centre.x,v.z-bounds.centre.z)<=bounds.width+.00001)).toBe(true);
    dimensions.add([bounds.width,bounds.height].join(','));
    const speed=800/120;
    const front=Math.min(...boxes.map(box=>box.min[2]))-speed/2;
    const plate={min:[-18,17980,front-.01],max:[18,18020,front]};
    for(const q of [[0,0,0,1],[0,0,1,0]]){
      const hit=hullSweep({sweep:()=>null,knot:()=>0},[plate],[0,18000,0],[0,18000,-speed],q,q,id);
      expect(hit.kind).toBe('structure');
      expect(hit.t).toBeCloseTo(.5-.00001/speed,8);
    }
    ship.dispose();
    expect(ship.group.children).toHaveLength(0);
  }
  expect(dimensions.size).toBe(4);
});
