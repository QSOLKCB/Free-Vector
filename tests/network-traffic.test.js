// SPDX-License-Identifier: Apache-2.0
import {expect,test} from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import {newV3,transact} from '../src/career.js';
import {createGame,step} from '../src/sim.js';
import {stationFor} from '../src/orbit.js';
import {WORLDS} from '../src/worlds.js';
import {networkFor} from '../src/orbital-layout.js';
import {orbitalFreight} from '../src/freight.js';
import {meetTraffic,inNetwork} from '../src/network-traffic.js';
import {createCombatView} from '../src/combat-view.js';
import {boxSweep} from '../src/hull.js';

const seed=49619;
const steady={throttle:1,boost:true};
function launch(density='frontier'){
  const player=transact(newV3(seed),{type:'charter'}).player;
  // Start only at the existing Beacon Nine gate and use the game tick from there.
  player.berth={domain:'orbit',id:'orbital:v1/cinder'};
  return createGame(seed,'career',{ascension:true,player,to:'cinderWest',density});
}

test('commercial timetable spans the real gates and never shares one serial between directions',()=>{
  const roles=new Set();
  for(const worldId of Object.keys(WORLDS)){
    const station=stationFor(worldId),network=networkFor(worldId,seed);
    const stations=[station,...network.stations], routes=new Set(), seen=new Map();
    for(const leg of network.lanes)for(const pos of [leg.start,leg.end])for(const tick of [0,1240,23040]){
      const g={worldId,network,pos,seed,tick,orbit:{station},captain:{rev:3}};
      const trips=orbitalFreight(g);
      expect(trips).toEqual(orbitalFreight(g));
      for(const t of trips){
        const a=stations.find(s=>s.id===t.originId).pos,b=stations.find(s=>s.id===t.destinationId).pos;
        const key=[a,b].join('/');
        expect(a).not.toBe(b);
        routes.add(key);
        roles.add(t.service);
        expect(seen.get(t.id)??key).toBe(key);
        seen.set(t.id,key);
        const length=Math.hypot(...a.map((v,i)=>b[i]-v));
        // Independent direction and endpoint calculation from gate centres.
        const n=a.map((v,i)=>(b[i]-v)/length);
        expect(n.map((v,i)=>Math.abs(200*v-t.vel[i])<1e-7)).toEqual([true,true,true]);
        const offset=t.destination.map((x,i)=>x+600*n[i]-b[i]);
        expect(offset[1]).toBeCloseTo(-320,6);
        expect(Math.hypot(offset[0],offset[2])).toBeCloseTo(120,6);
        expect(boxSweep(network.boxes,t.pos,t.destination,70)).toBeNull();
        expect(boxSweep(station.boxes,t.pos,t.destination,70)).toBeNull();
      }
    }
    expect(routes.size).toBe(6);
  }
  expect([...roles].sort()).toEqual(['explorer','hauler','research','salvage','shuttle']);
});

test('a Cutter raid, convoy defence and actual traffic arrival proceed without the pilot firing',()=>{
  const g=launch(),events=[],before=JSON.stringify(g.captain);
  const convoy=g.combat.allies.find(t=>t.service);
  const ship=g.combat.allies.find(t=>t.escortId);
  expect(ship.escortId).toBeTruthy();
  g.waypoint={object:convoy.id,pos:convoy.pos.slice()};
  for(let i=0;i<600;i++){
    step(g,steady);
    events.push(...g.events);
    if(i===5)expect(g.waypoint.pos).toEqual(convoy.pos);
  }
  expect(events.some(e=>e.type==='incoming'&&e.target===convoy.id&&e.source.startsWith('corsair:'))).toBe(true);
  expect(events.some(e=>e.type==='incoming'&&e.source===ship.id&&e.target.startsWith('corsair:'))).toBe(true);
  const arrivals=events.filter(e=>e.type==='arrival'&&e.id===convoy.id);
  expect(arrivals).toHaveLength(1);
  expect(arrivals[0].destinationId).toBe(g.orbit.station.id);
  expect(g.waypoint).toBeNull();
  expect(g.shots).toHaveLength(0);
  expect(g.career.events).toEqual([]);
  expect(JSON.stringify(g.captain)).toBe(before);
});

test('a destroyed packet cannot arrive, resurrect or change scheduled stock or pilot rewards',()=>{
  const g=launch(),c=g.combat,old=JSON.stringify(g.captain);
  const victim=c.allies.find(t=>t.service);
  const last=victim.id;
  // A fatal real sphere contact during the very last few metres of its trip.
  victim.hp=1;
  victim.pos=victim.destination.slice();
  c.incoming.push({kind:'bolt',pos:victim.pos.slice(),source:'fixture',target:last,
    life:80,ally:false,vel:[0,0,-840]});
  step(g);
  expect(victim.hp).toBe(0);
  expect(g.events.some(e=>e.type==='destroy'&&e.id===last&&e.victim)).toBe(true);
  expect(g.events.some(e=>e.type==='arrival'&&e.id===last)).toBe(false);
  for(let i=0;i<420;i++)step(g);
  expect(orbitalFreight(g).some(t=>t.id===last)).toBe(true);
  meetTraffic(g);
  expect(c.allies.some(t=>t.id===last)).toBe(false);
  expect(Object.hasOwn(g.encounters,last)).toBe(false);
  expect(g.career.events).toEqual([]);
  expect(JSON.stringify(g.captain)).toBe(old);
  expect(g.living.admitted).toHaveLength(36);
});

test('peaceful commerce has traffic without hostiles, loot, co-pilots or additional raids',()=>{
  const g=launch('peaceful');
  step(g,steady);
  const t=g.combat.freighters[0];
  const pos=t.pos.slice();
  g.waypoint={object:t.id,pos};
  for(let i=0;i<150;i++)step(g,steady);
  expect(g.waypoint.pos).not.toEqual(pos);
  expect(g.combat.freighters.length).toBeLessThanOrEqual(6);
  expect(g.combat.allies).toHaveLength(0);
  expect(g.combat.objects.some(t=>t.air)).toBe(false);
  expect(g.combat.incoming).toHaveLength(0);
  expect(g.living.wave).toBe(0);
  expect(g.career.events).toEqual([]);
});

test('the charted airspace ignores ordinary surface sorties and a traditional relay climb',()=>{
  const p=newV3(seed);
  const flight=player=>createGame(seed,'career',{player,to:'orbit',ascension:true});
  const a=flight(p),b=flight(transact(p,{type:'charter'}).player);
  expect(inNetwork(a)).toBe(false);
  expect(inNetwork(b)).toBe(false);
  for(let i=0;i<120;i++){
    for(const g of [a,b])step(g,steady);
  }
  expect(a.combat.allies).toEqual(b.combat.allies);
  expect(a.combat.objects).toEqual(b.combat.objects);
  expect(a.pos).toEqual(b.pos);
  expect(b.living.admitted).toBeUndefined();
});

test('pirate and service silhouettes fit the contact envelopes, stay batched and dispose',()=>{
  const g=launch(),scene=new T.Scene(), camera=new T.PerspectiveCamera(70,16/9,1,20000);
  const first=g.combat.objects.find(t=>t.pirate);
  const merchant=g.combat.allies.find(t=>t.service);
  const draw=createCombatView(scene,new T.Texture());
  camera.position.fromArray(g.pos);
  camera.updateMatrixWorld();
  for(let frame=0;frame<60;frame++){
    first.pirate=frame%2?'veil':'cutters';
    merchant.service=frame%2?'research':'salvage';
    draw.draw(g,camera,{effects:!!(frame%2)});
  }
  const hulls=['cutters','veil','survey','tug'].map(kind=>scene.getObjectByName('Hull/'+kind));
  const sizes=new Set();
  let freed=0;
  for(const mesh of hulls){
    const a=mesh.geometry.attributes.position;
    sizes.add(a.count);
    for(let i=0;i<a.count;i++)if(Math.hypot(a.getX(i),a.getY(i),a.getZ(i))>100)
      throw Error(mesh.name+' outside contact volume');
    expect(scene.getObjectsByProperty('name',mesh.name)).toHaveLength(1);
    mesh.geometry.addEventListener('dispose',()=>freed++);
  }
  expect(sizes.size).toBeGreaterThan(2);
  draw.dispose();
  expect(freed).toBe(4);
  expect(scene.children).toHaveLength(0);
});
