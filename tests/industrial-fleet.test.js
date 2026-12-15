// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {Triangle,Vector3,Quaternion} from '../vendor/three/three.core.min.js';
import {INDUSTRIAL_HULLS,INDUSTRIAL_KITS,CAPTAIN_HULLS,CAPTAIN_KITS,
  miningRig,hullsFor,kitsFor,fitStats} from '../src/fleet.js';
import {systemPanel} from '../src/system-chart.js';
import {depositsFor} from '../src/deposits.js';
import {sellers} from '../src/fleet-ledger.js';
import {INDUSTRIAL_ENVELOPES,hardpoints,chaseDistance} from '../src/fleet-geometry.js';
import {INDUSTRIAL_ADMISSION,installOrbit} from '../src/orbit.js';
import {createShip} from '../src/ship.js';
import {inspectionBounds} from '../src/ship-preview.js';
import {hullSweep} from '../src/hull.js';
import {newV2,newV3,transact,cargoFree} from '../src/career.js';
import {galacticLog,restoreGalactic} from '../src/galactic-log.js';
import {createBattle,battleTick,battleOrder} from '../src/capital.js';
import {HULLS,shipsContact} from '../src/capital-hulls.js';

const raw=await Bun.file(new URL('../evidence/fv-006c/voyages/fighter.json',import.meta.url)).text();
const fighter=(await restoreGalactic(raw)).player;
const roster=Object.keys(INDUSTRIAL_HULLS);
const equip=id=>({type:'equip',id});
const ship=id=>({type:'buyShip',id});
function order(p,a){
  const r=transact(p,a);
  expect(r.ok,r.text).toBe(true);
  return r.player;
}
function refuse(p,a){
  const before=JSON.stringify(p),r=transact(p,a);
  expect(r.ok).toBe(false);
  expect(r.player).toBe(p);
  expect(JSON.stringify(p)).toBe(before);
}
const base=order(fighter,{type:'industry'});

test('the industry charter alone admits the four new ship types and mining hardware',()=>{
  expect(roster).toEqual(['seeker','excavator','mule','harvester']);
  expect(Object.keys(INDUSTRIAL_ENVELOPES)).toEqual(roster);
  expect(Object.keys(INDUSTRIAL_ADMISSION)).toEqual(Object.keys(CAPTAIN_HULLS));
  expect(hullsFor(base)).toBe(CAPTAIN_HULLS);
  expect(kitsFor(base)).toBe(CAPTAIN_KITS);
  for(const old of [newV2(1),newV3(1),fighter]){
    expect(miningRig(old)).toBeNull();
    for(const id of roster){
      refuse(old,ship(id));
      refuse(old,{type:'hull',id});
      expect(sellers(old,INDUSTRIAL_HULLS[id])).toEqual([]);
      expect(()=>installOrbit({},false,id,true)).toThrow('Unqualified');
    }
    for(const kit of Object.values(INDUSTRIAL_KITS)){
      refuse(old,equip(kit.id));
      expect(sellers(old,kit)).toEqual([]);
    }
  }
});

test('starter cutter, compatible upgrades, empty slot and funding rules',()=>{
  const p=order(order(newV3(49619),{type:'charter'}),{type:'industry'});
  expect(miningRig(p)).toBeNull();
  const basic=order(p,equip('cutter'));
  expect(basic.credits).toBe(2100);
  expect(miningRig(basic)).toEqual({scan:1,rate:1,cooling:1,drone:false});
  expect(cargoFree(basic)).toBe(cargoFree(p));
  refuse(basic,equip('cutter'));
  refuse(basic,equip('collector'));
  const lens=order(basic,equip('analyser'));
  expect(miningRig(lens).scan).toBe(1.6);
  expect(miningRig(order(lens,equip('scanner'))).scan).toBe(2);
  const stored=order(lens,{type:'store',id:'cutter'});
  expect(miningRig(stored)).toBeNull();
  expect(miningRig(order(stored,{type:'retrieve',id:'cutter'}))).toEqual(miningRig(lens));
  refuse(base,equip('extractor')); // Kestrel supports tier 1 only
  refuse(p,ship('seeker'));
  const buyer=order(base,ship('excavator'));
  refuse(buyer,equip('cutter'));
  refuse(order(base,equip('cutter')),{type:'hull',id:'excavator'});
  const split=order(buyer,equip('extractor'));
  expect(miningRig(split).rate).toBe(2);
  refuse(split,equip('cutter'));
  expect(miningRig(order(split,{type:'sellKit',id:'extractor'})).rate).toBe(1.5);
  expect(miningRig(order(split,equip('collector'))).drone).toBe(true);
});

test('four purchases replay from the Capital Fleet export with inactive hardware isolated',async()=>{
  const native={seeker:[2,1,1],excavator:[1,1.5,1],mule:[1,1,1],harvester:[1,1.5,1.5]};
  for(const id of roster){
    const log=galacticLog(null,null);
    await log.restore(raw);
    const commit=a=>log.commit(log.ticket,a);
    await commit({type:'industry'});
    const ticket=log.ticket,receipt=await commit(ship(id));
    expect(await log.commit(ticket,ship(id))).toEqual(receipt);
    expect(receipt.delta).toBe(-INDUSTRIAL_HULLS[id].price);
    await expect(log.commit(ticket,ship(id==='mule'?'seeker':'mule'))).rejects.toThrow(/conflict/);
    const p=log.snapshot.player,{scan,rate,cooling}=miningRig(p);
    expect([scan,rate,cooling]).toEqual(native[id]);
    expect(fitStats(p).cargo).toBe(INDUSTRIAL_HULLS[id].cargo);
    expect(p.hangar.at(-1).vessel).toBe(fighter.vessel);
    expect(p.capital).toEqual(fighter.capital);
    refuse(p,ship(id));
    await commit(equip('collector'));
    expect(miningRig(log.snapshot.player).drone).toBe(true);
    await commit({type:'switch',id:fighter.vessel});
    expect(miningRig(log.snapshot.player)).toBeNull();
    await commit({type:'switch',id:p.vessel});
    const restored=await restoreGalactic(log.raw);
    expect(restored).toEqual(log.snapshot);
    expect(miningRig(restored.player).drone).toBe(true);
  }
});

test('partial mining loads stay in the shared hold through storage, heavy command and carrier transfer',()=>{
  // Ledger fixture. The separate industrial-flight script flies each route.
  const p=order(base,ship('seeker'));
  const {rev,vessel,station:to,hp,ammo}=p;
  const id=depositsFor(p.world,p.seed).find(s=>s.domain==='orbit'&&s.mineral==='iron').id;
  const arrival={type:'flight',to,outpost:to,returned:true,hp,ammo,ticks:40000,lost:false,kills:0,proof:null};
  const full=order(p,{...arrival,mining:{rev,vessel,lots:[{id,cut:24,taken:22}]}});
  expect(full.industry.hold).toEqual({iron:22});
  expect(full.industry.spent).toEqual({[id]:24});
  expect(full.industry.lost).toEqual({iron:2});
  expect(cargoFree(full)).toBe(0);
  const board={type:'switch',id:fighter.vessel};
  refuse(full,board);
  refuse(full,{type:'buy',good:'alloys',qty:1});
  const heavy=order(full,{type:'capitalBoard',id:p.capital.ships[0].id});
  expect(cargoFree(heavy)).toBe(0);
  expect(order(heavy,{type:'capitalBoard',id:vessel}).industry).toEqual(full.industry);
  const sold=order(full,{type:'deliver',good:'iron',qty:8});
  const parked=order(sold,board);
  expect(cargoFree(parked)).toBe(0);
  expect(parked.industry.hold).toEqual({iron:14});
  const home=order(parked,{type:'flight',to:'pad',hp:parked.hp,ammo:parked.ammo,
    ticks:30000,lost:false,kills:0,proof:null});
  const ticket=systemPanel({p:home,prefs:{world:'iskra'},button:()=>'',select:()=>'',preview:()=>'',
    chart:()=>'',metric:(title,value)=>title+' '+value,text:String});
  expect(ticket).toContain('Iron ore × 14');
  expect(ticket).toContain('Fare 138 cr');
  expect(ticket).not.toContain('empty hold');
  const remote=order(home,{type:'transfer',id:'iskra'});
  expect(remote.industry.hold).toEqual({iron:14});
  expect(remote.industry.spent).toEqual(full.industry.spent);
  expect(home.credits-remote.credits).toBe(110+2*14);
  refuse(remote,{type:'switch',id:vessel});
});

function model(id){
  const previous=globalThis.document;
  const ctx=new Proxy({},{get:()=>()=>ctx});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{return createShip(id);}
  finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
}

test('every rigid panel and tool head fits a single sweep box, inspection stand and radius',()=>{
  const silhouettes=new Set();
  for(const id of roster){
    const {boxes,radius}=INDUSTRIAL_ENVELOPES[id];
    const s=model(id),{centre,width,height}=inspectionBounds(s.group);
    silhouettes.add([width,height].join(','));
    expect(chaseDistance(id,30)).toBeGreaterThan(30);
    expect(radius).toBeLessThan(14);
    const mounts=hardpoints(id).map(p=>new Vector3(...p));
    expect(mounts).toHaveLength(INDUSTRIAL_HULLS[id].mounts);
    const nearest=new Vector3();
    for(const mesh of s.group.children.filter(m=>m.isMesh)){
      const attr=mesh.geometry.attributes.position;
      for(let i=0;i<attr.count;i+=3){
        const corners=[i,i+1,i+2].map(k=>new Vector3().fromBufferAttribute(attr,k));
        const tri=new Triangle(...corners);
        expect(tri.getArea()).toBeGreaterThan(1e-8);
        expect(boxes.some(b=>corners.every(v=>v.toArray().every((x,a)=>b.min[a]<=x&&x<=b.max[a])))).toBe(true);
        for(const p of corners){
          const r=Math.hypot(p.x-centre.x,p.z-centre.z);
          expect(p.length()<radius&&r<=width+1e-6&&2*r+3*Math.abs(p.y-centre.y)<=height*Math.sqrt(13)+1e-6).toBe(true);
        }
        for(let k=mounts.length-1;k>=0;k--)
          if(tri.closestPointToPoint(mounts[k],nearest).distanceTo(mounts[k])<.007)mounts.splice(k,1);
      }
    }
    expect(mounts).toHaveLength(0);
    s.dispose();
    expect(s.group.children).toHaveLength(0);
  }
});

test('industrial frames stop on thin solids at 800 m/s and cover rotating corner trajectories',()=>{
  const sea={sweep:()=>null,knot:()=>-100},speed=800/120;
  const p=new Vector3(63700,17000,-63700),axis=new Vector3(1,2,3).normalize();
  for(const [id,{boxes}] of Object.entries(INDUSTRIAL_ENVELOPES)){
    const front=Math.min(...boxes.map(b=>b.min[2]))-speed/2;
    const plate={min:[-18,17980,front-.01],max:[18,18020,front]};
    for(const q of [[0,0,0,1],[0,0,1,0]]){
      const hit=hullSweep(sea,[plate],[0,18000,0],[0,18000,-speed],q,q,id);
      expect(hit.kind).toBe('structure');
      expect(hit.t).toBeCloseTo(.5-.00001/speed,8);
    }
    for(const [i,b] of boxes.entries())for(let mask=0;mask<8;mask++){
      const corner=b.min.map((x,k)=>mask&(1<<k)?x:b.max[k]);
      const a=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),i*.337);
      const t=.1+.1*mask,turn=.056;
      const q=a.clone().multiply(new Quaternion().setFromAxisAngle(axis,turn));
      const v=new Vector3(0,0,-speed).applyQuaternion(q);
      const at=new Vector3(...corner).applyAxisAngle(axis,t*turn).applyQuaternion(a)
        .addScaledVector(v,t).add(p).toArray();
      const hit=hullSweep(sea,[{min:at,max:at}],p.toArray(),p.clone().add(v).toArray(),a.toArray(),q.toArray(),id);
      expect(hit.kind).toBe('structure');
      expect(hit.t).toBeLessThanOrEqual(t);
    }
  }
});

test('carrier corridor, rails and physical recoveries retain every industrial vessel and parked heavy',()=>{
  const origin=[0,0,0],q=[0,0,0,1],ark={hull:'ark',pos:origin,q};
  for(const id of roster){
    for(const sign of [-1,1])for(const x of [0,HULLS.ark.gate.radius+30]){
      const craft={hull:'fighter',airframe:id,pos:[x,0,sign*900],q};
      expect(shipsContact(ark,craft,origin,[x,0,-sign*900])).toBe(x!==0);
    }
    const p=order(base,ship(id));
    const b=createBattle({career:p,difficulty:'peaceful',scenario:'assault'});
    battleTick(b,{fleet:['dock']});
    while(b.status==='flying'&&b.tick<6500)battleTick(b);
    expect(b.status).toBe('won');
    const a=battleOrder(b);
    expect(a.vessel).toBe(p.vessel);
    expect(a.dock).toBe('watch/ark');
    const arrived=order(p,a);
    for(const key of ['hull','hp','vessel','hangar','credits','cargo','capital'])
      expect(arrived[key]).toEqual(p[key]);
    expect(arrived.industry.hold).toEqual(p.industry.hold);
    refuse(arrived,a);
  }
});
