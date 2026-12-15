// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import {HULLS} from '../src/capital-hulls.js';
import {arm} from '../src/capital-combat.js';
import {FRAMES} from '../src/fleet-geometry.js';
import {createShipDetail} from '../src/spectacle-ships.js';

const tiers=['retro','classic','high','ultra'];
function setup(){
  const scene=new T.Scene(),glow=new T.Texture();
  const camera=new T.PerspectiveCamera(62,16/9,.1,50000);
  function chase(d){
    camera.position.set(0,.19*d,d);
    camera.updateMatrixWorld();
  }
  chase(28);
  const view=createShipDetail(scene,glow);
  const plates=()=>scene.getObjectByName('Hull inscriptions');
  const lamps=()=>scene.getObjectByName('Running lights');
  const positions=()=>plates().geometry.attributes.position.array.slice(0,view.stats().plates*12);
  return {scene,glow,camera,chase,view,plates,lamps,positions};
}
function vessel(hull){
  return arm({hull,pos:[0,0,0],q:[0,0,0,1],side:'friendly'});
}
function freeze(o){
  if(o&&typeof o==='object'&&!Object.isFrozen(o)){
    Object.freeze(o);
    for(const child of Object.values(o))freeze(child);
  }
  return o;
}

test('Every capital stencil stays on a declared hull face, including the open carrier and slip',()=>{
  const {view,camera,chase,positions}=setup();
  for(const [hull,spec] of Object.entries(HULLS)){
    if(hull==='fighter')continue;
    const player=vessel(hull);
    for(const t of player.turrets)t.yaw=Math.PI/4;
    const game=freeze({player,ships:[player]});
    chase(spec.radius*3);
    view.draw(game,camera,{quality:'ultra'},'fleet',1);
    expect(view.stats().actors).toBe(1);
    expect(view.stats().plates).toBeGreaterThan(0);
    expect(view.stats().bearings).toBe(player.turrets.length);
    const data=positions();
    for(let k=0;k<data.length;k+=12){
      const onFace=spec.boxes.some(({min,max})=>{
        const inside=[0,1,2].every(axis=>[0,3,6,9].every(j=>{
          const p=data[k+j+axis];
          return p>=min[axis]-.0001&&p<=max[axis]+.0001;
        }));
        return inside&&[0,1,2].some(axis=>[min,max].some(edge=>
          [0,3,6,9].every(j=>Math.abs(data[k+j+axis]-edge[axis])<.0001)));
      });
      expect(onFace).toBe(true);
    }
  }
  view.dispose();
});

test('Bearings follow the actual mount and scars clear with repair, without modifying the combat snapshot',()=>{
  const {view,camera,chase,positions}=setup();
  const p=vessel('resolute');
  chase(440);
  function draw(){
    const game=freeze({player:structuredClone(p)});
    const before=JSON.stringify(game);
    view.draw(game,camera,{quality:'ultra'},'fleet',8);
    expect(JSON.stringify(game)).toBe(before);
    return view.stats();
  }
  const stats=draw(),before=positions();
  p.turrets[0].yaw=Math.PI/3;
  draw();
  expect(positions()).not.toEqual(before);
  p.systems.turret0.hp=0;
  p.systems.engine.hp=0;
  p.systems.reactor.hp=0;
  const failure=draw();
  expect(failure.bearings).toBe(stats.bearings-1);
  expect(failure.damaged).toBe(5);
  expect(failure.lamps).toBeLessThan(stats.lamps);
  for(const sys of Object.values(p.systems))sys.hp=sys.max;
  expect(draw()).toEqual(stats);
  view.dispose();
});

test('Surface chase, menu, civilian traffic and all wing plans respect model visibility, settings and distance',()=>{
  const {scene,view,camera,chase,positions,lamps}=setup();
  const model={group:new T.Group()};
  model.group.position.set(0,1,2);
  const g={career:{},combat:{hull:98,maxHull:100}};
  view.draw(g,camera,{quality:'retro'},'surface',4,model);
  expect(scene.children.length).toBe(0);
  for(const hull of ['kestrel','swift','atlas',...Object.keys(FRAMES)]){
    g.career.hull=hull;
    view.draw(g,camera,{},'surface',4,model);
    expect(view.stats().lamps).toBeGreaterThanOrEqual(4);
    expect(positions().every(Number.isFinite)).toBe(true);
  }
  model.group.visible=false;
  view.draw(g,camera,{},'surface',4,model);
  expect(view.stats().calls).toBe(0);
  g.combat.freighters=[{kind:'cargo',air:true,pos:[0,0,-180],vel:[1,0,0],radius:66}];
  view.draw(g,camera,{},'surface',4,model);
  expect(view.stats().lamps).toBe(4);
  model.group.visible=true;
  let prev;
  for(const seconds of [1,8]){
    view.draw({menu:true},camera,{reducedMotion:true},'surface',seconds,model);
    if(seconds===1)prev=lamps().instanceColor.array.slice();
    else expect(lamps().instanceColor.array).toEqual(prev);
  }
  view.draw({menu:true},camera,{lights:false},'surface',4,model);
  expect(view.stats().lamps).toBe(0);
  chase(4500);
  view.draw(g,camera,{},'surface',4,model);
  expect(view.stats().calls).toBe(0);
  view.dispose();
});

test('Transit and cockpit concealment follow the jump renderer, and departed ships release material state',()=>{
  const {view,camera,chase}=setup();
  chase(60);
  const group=new T.Group(),map=new T.Texture();
  const alloy=new T.MeshPhongMaterial({map,vertexColors:true,shininess:33,specular:0x070913});
  group.add(new T.Mesh(new T.BoxGeometry(),alloy));
  const game={player:vessel('fighter'),convoy:vessel('longhaul'),raider:vessel('fighter')};
  const maps=new Map([['pilot',{group}]]);
  view.draw(game,camera,{},'jump',1,maps);
  expect(view.stats().actors).toBe(3);
  expect(alloy.bumpMap).toBe(map);
  game.phase='transit';
  view.draw(game,camera,{quality:'classic'},'jump',2,maps);
  expect(view.stats().actors).toBe(1);
  expect(alloy.bumpMap).toBe(null);
  group.visible=false;
  view.draw(game,camera,{},'jump',3,maps);
  expect(view.stats().actors).toBe(0);
  expect(alloy.shininess).toBe(33);
  expect(alloy.specular.getHex()).toBe(0x070913);
  expect(view.stats().materials).toBe(0);
  view.dispose();
});

test('Saturating a fleet reuses bounded arrays and releases owned resources exactly once',()=>{
  const {view,camera,chase,scene,glow,plates,lamps}=setup();
  const ships=Array.from({length:44},()=>vessel('dreadstar'));
  chase(940);
  const game=freeze({player:ships[0],ships});
  view.draw(game,camera,{},'fleet',0);
  const decals=plates(),sprites=lamps();
  const released=[];
  for(const obj of [decals.geometry,decals.material,decals.material.map,
    sprites,sprites.geometry,sprites.material,glow]){
    obj.addEventListener('dispose',()=>released.push(obj));
  }
  for(let i=0;i<16;i++){
    view.draw(game,camera,{quality:tiers[i%4]},'fleet',i);
    const {plates:visible,plateLimit,lamps:lit,lampLimit}=view.stats();
    expect(visible).toBe(plateLimit);
    expect(lit).toBe(lampLimit);
    expect(decals.geometry.drawRange.count).toBe(visible*6);
    expect(sprites.count).toBe(lit);
    expect(scene.children.length).toBe(2);
    view.reset();
    expect(view.stats().calls).toBe(0);
  }
  view.dispose();view.dispose();
  view.draw(game,camera,{},'fleet',33);
  expect(scene.children.length).toBe(0);
  expect(released.length).toBe(6);
  expect(new Set(released).size).toBe(6);
  expect(released.includes(glow)).toBe(false);
});

test('An assay tender has display lights without taking minerals, consuming shipments or crossing the contact cut-off',()=>{
  const {view,camera}=setup();
  const industry={transit:[]},site={remaining:100,id:'rock-1',pos:[0,0,-450],normal:[1,0,0]};
  const g={pos:[0,0,0],tick:60,career:{},captain:{industry},prospect:{sites:[site]}};
  const model={group:new T.Group()};
  model.group.visible=false;
  const game=freeze(g);
  view.draw(game,camera,{quality:'high'},'surface',.5,model);
  expect(view.stats().calls).toBe(0);
  view.draw(game,camera,{quality:'ultra'},'surface',.5,model);
  expect(view.stats().lamps).toBe(4);
  expect(view.stats().plates).toBe(4);
  view.draw({...game,pos:[5000,0,0]},camera,{quality:'ultra'},'surface',.5,model);
  expect(view.stats().calls).toBe(0);
  view.dispose();
});
