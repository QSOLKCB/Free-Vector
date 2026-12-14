// SPDX-License-Identifier: Apache-2.0
import { expect, test } from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import { ARSENAL, WEAPONS, combatTick, grantLab } from '../src/armoury.js';
import { combatClip } from '../src/audio.js';
import { weaponSlot } from '../src/combat-instruments.js';
import { createCombatView } from '../src/combat-view.js';
import { defaults, inputs } from '../src/controls.js';
import { hardpoints } from '../src/fleet-geometry.js';
import { FLEET, KITS, fitStats } from '../src/fleet.js';
import { createGame, step } from '../src/sim.js';

const seed=49619, lab=id=>createGame(seed,'lab',{rangeHP:200,labWeapon:id});
const nose=new T.Vector3(0,0,-1);
const fire={fire:true};
function tick(g,input={}){
  g.tick++;
  g.events.length=0;
  combatTick(g,g.pos,nose,input);
}
const volley=(weapon,pos,vel,life=200)=>({weapon,pos,vel,life,power:1,follow:null});

test('Shipyard loadout is opt-in and Classic lab, free flight and inventory stay separate',()=>{
  const g=lab(), classic=WEAPONS.slice();
  expect(g.ruleset).toBe(3);
  expect(classic.length).toBe(8);
  expect(ARSENAL.slice(0,8)).toEqual(classic);
  expect(()=>grantLab(createGame(seed,'free'),8)).toThrow();
  for(const id of [7,14,11.5,'9'])expect(()=>lab(id)).toThrow();
  step(g,{select:13,cycle:-1,selectSecondary:12});
  expect([g.combat.primary,g.combat.secondary,g.combat.energy]).toEqual([7,4,undefined]);
  const x=lab(13);
  step(x,{cycle:1,selectSecondary:12});
  expect([x.combat.primary,x.combat.secondary]).toEqual([1,12]);
  step(x,{cycle:-1,cycleSecondary:1});
  expect([x.combat.primary,x.combat.secondary]).toEqual([13,13]);
});

test('all six Shipyard cartridges agree with dealers and cause distinct, collision-confirmed outcomes',()=>{
  // Projectors 1 and 2 lie within echo and blast range. Only projector 1 has a field.
  for(const [id,key,cost,supply,count,hp,nearby] of [
    [8,'prism',12,64,5,194,200],[9,'flare',18,48,1,196,200],
    [10,'arc',22,44,1,184,200],[11,'vortex',38,18,3,185,200],
    [12,'ripple',54,12,1,180,187],[13,'nova',40,26,1,190,193],
  ]){
    const spec=ARSENAL[id], kit=KITS[key];
    expect([kit.weapon,kit.name,kit.capacity,spec.energy]).toEqual([id,spec.name,supply,cost]);
    expect(kit.effect).toContain(cost+' energy');
    const g=lab(id),c=g.combat;
    const hits=[];
    for(let n=0;n<220;n++){
      step(g,n===60?fire:{});
      if(n===60){
        expect(g.shots).toHaveLength(count);
        expect(c.energy).toBe(120-cost);
        expect(c.ammo[id]).toBe(supply-1);
        expect(c.objects[0].hp).toBe(200);
        expect(weaponSlot(c,id).name).toBe(kit.name.toUpperCase());
      }
      for(const e of g.events)if(e.type==='hit')hits.push(e);
    }
    expect(hits.length).toBeGreaterThan(0);
    expect(hits.every(e=>e.weapon===id)).toBe(true);
    expect(c.objects.map(o=>o.hp)).toEqual([hp,nearby,200]);
    expect(c.ammo[id]).toBe(supply-1);
    if(id===10)expect(c.objects[0].shield).toBe(0);
  }
});

test('resource denial is atomic, Chorus waits for lock and cooldown cannot overfill the cell',()=>{
  const g=lab(11),c=g.combat;
  for(let i=0;i<53;i++)tick(g,fire);
  expect(c.ammo[11]).toBe(18);
  expect(g.shots).toHaveLength(0);
  tick(g,fire);
  expect(g.shots).toHaveLength(3);
  expect(g.shots.every(s=>s.follow===c.focus)).toBe(true);
  expect(c.energy).toBe(82);
  const x=lab(8);
  x.shots=Array.from({length:44},()=>volley(1,[0,3200,0],[0,0,-1250]));
  tick(x,fire);
  expect([x.shots.length,x.combat.energy,x.combat.ammo[8]]).toEqual([44,120,64]);
  x.shots.length=0;
  x.combat.energy=10;
  tick(x,fire);
  expect([x.shots.length,x.combat.ammo[8],x.cooldown]).toEqual([0,64,0]);
  tick(x,{select:1,fire:true});
  expect(x.shots[0].weapon).toBe(1);
  for(const [equipment,rate] of [[[],18],[['radiator'],27],[['dynamo','ember'],36]]){
    x.fit=fitStats({hull:'swift',equipment});
    x.combat.energy=0;
    for(let n=0;n<120;n++)tick(x);
    expect(x.combat.energy).toBeCloseTo(rate,8);
    x.combat.energy=x.fit.energy-.01;
    tick(x);
    expect(x.combat.energy).toBe(equipment.includes('dynamo')?150:100);
  }
});

test('Thread tests the full 30 m chord, never hits through thin solids',()=>{
  for(const blocked of [true,false]){
    const g=lab(9),t=g.combat.objects[0];
    g.boxes=blocked?[{site:'rock',min:[10,2590,-1],max:[10.01,2610,1]}]:[];
    t.pos=[25,2600,0];t.radius=1;
    g.shots=[volley(9,[0,2600,0],[3600,0,0])];
    tick(g);
    expect(t.hp).toBe(blocked?200:196);
    expect(g.shots).toHaveLength(0);
    expect(g.events[0].type).toBe(blocked?'miss':'hit');
    expect(g.events[0].pos[0]).toBeCloseTo(blocked?10:24,6);
  }
});

test('Nova expiry and a single Echo cannot reach a projector behind a wall',()=>{
  for(const weapon of [12,13])for(const blocked of [false,true]){
    const g=lab(weapon),[a,b,z]=g.combat.objects;
    g.boxes=blocked?[{site:'rock',min:[99,2500,-120],max:[100,2700,120]}]:[];
    a.pos=[0,2600,0];a.radius=1;
    b.pos=[155,2600,0];
    z.pos=[190,2600,0];
    if(weapon===12)g.shots=[volley(12,[0,2600,60],[0,0,-1000],1)];
    else g.shots=[volley(13,[0,2600,12],[0,0,-1820])];
    tick(g);
    expect(a.hp).toBe(weapon===12?187:190);
    expect(b.hp).toBe(blocked?200:weapon===12?187:193);
    expect(z.hp).toBe(blocked||weapon===13?200:187);
    expect(g.shots).toHaveLength(0);
  }
});

test('every chassis emits from the mounted anchor, with centre-to-mount obstruction checked first',()=>{
  for(const hull of Object.keys(FLEET)){
    const g=lab(8);
    g.career={hull,fitted:[2,8]};
    tick(g,fire);
    const s=g.shots[0];
    const pin=hardpoints(hull)[1];
    for(let i=0;i<3;i++)expect(s.pos[i]-g.pos[i]-s.vel[i]/120).toBeCloseTo(pin[i],8);
  }
  const x=lab(8);
  x.career={hull:'kestrel',fitted:[8]};
  x.boxes=[{site:'rock',min:[-1.8,420,3098.5],max:[-.3,430,3099]}];
  tick(x,fire);
  expect([x.shots.length,x.combat.ammo[8],x.combat.energy]).toEqual([0,64,120]);
});

test('range effects are finite and independent of simulation, with distinct clip identifiers',()=>{
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(),glow=new T.Texture();
  const view=createCombatView(scene,glow);
  const colors=new Set();
  for(let id=8;id<=13;id++){
    view.reset();
    const g=lab(id);
    for(let i=0;i<210;i++){
      step(g,i===60?fire:{});
      for(const e of g.events)view.event(e,g.tick);
      if(i!==74&&!g.events.some(e=>e.type==='hit'))continue;
      const before=JSON.stringify(g);
      camera.position.fromArray(g.pos);
      camera.position.z+=60;
      view.draw(g,camera,{effects:true});
      for(const m of scene.getObjectByName('Combat').children)if(m.isInstancedMesh&&m.count)
        expect(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite)).toBe(true);
      if(i===74){
        const tint=new T.Color();
        scene.getObjectByName('Trails').getColorAt(0,tint);
        expect(tint.getHex()).toBe(ARSENAL[id].color);
        colors.add(tint.getHex());
      }
      expect(JSON.stringify(g)).toBe(before);
    }
    for(const type of ['fire','hit'])expect(combatClip(type,{weapon:id})).toBe(type+id);
  }
  expect(colors.size).toBe(6);
  view.dispose();glow.dispose();
});

test('keyboard cycling and secondary selection emit a single edge per key',()=>{
  const win=globalThis.window,doc=globalThis.document;
  try{
    globalThis.window=new EventTarget();
    globalThis.document=new EventTarget();
    const pad=inputs(new EventTarget(),{keys:defaults,sensitivity:100},()=>{});
    pad.setPlaying(true);
    const press=(code,repeat=false)=>window.dispatchEvent(Object.assign(new Event('keydown'),{code,repeat}));
    press('BracketLeft');
    expect(pad.read().cycle).toBe(-1);
    press('BracketLeft',true);
    expect(pad.read().cycle).toBe(0);
    press('KeyX');
    press('BracketRight');
    expect(pad.read().cycleSecondary).toBe(1);
    expect(pad.read().cycleSecondary).toBe(0);
  }finally{globalThis.window=win;globalThis.document=doc;}
});
