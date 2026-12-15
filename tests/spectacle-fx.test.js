// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import * as T from '../vendor/three/three.module.min.js';
import {arm,impact} from '../src/capital-combat.js';
import {createSpectacleFx,FX_BUDGETS} from '../src/spectacle-fx.js';
import {TIERS} from '../src/presentation.js';

const ultra={quality:'ultra'};
const pos=[45,120,-1350];
const camera=new T.PerspectiveCamera();
const make=()=>createSpectacleFx(new T.Scene(),new T.Texture());
function frame(f,tick,opts=ultra){
  f.draw({tick},camera,opts);
  return f.stats();
}
const fighter={type:'destroy',kind:'interceptor',id:'K',pos};
const heavy={type:'destroyed',id:'A',pos};
const fleet={ships:[{id:'A',hull:'dreadstar',pos,vel:[0,0,-10],q:[0,0,0,1]}]};

test('the fleet impact ledger alone owns overflow, reactor loss and hull destruction',()=>{
  const target=arm({...fleet.ships[0],hull:'shrike',side:'hostile'});
  const b={tick:7,ships:[target],player:{id:'P'},effects:[],events:[]};
  const round={owner:'P',weapon:'Torpedo',damage:5000,vel:[0,0,-1000],id:13};
  b.events.push({type:'fire',shot:13,weapon:'Torpedo'});
  expect(impact(b,target,round,'reactor',target.pos)).toBe(true);
  const before=structuredClone(b);
  const f=make();
  for(const e of b.events)f.event(e,b.tick,b,'fleet',ultra);
  for(const e of b.events)f.event(e,b.tick,b,'fleet',ultra);
  expect(frame(f,14).kinds).toEqual({torpedo:1,shield:1,capital:1,reactor:1});
  expect(frame(f,14).smoke).toBe(0);
  expect(frame(f,66).rings).toBeGreaterThan(2);
  expect(frame(f,405).fragments).toBeGreaterThan(0);
  expect(frame(f,847).events).toBe(0);
  f.dispose();
  expect(b).toEqual(before);
  expect(impact(b,target,round,'reactor',target.pos)).toBe(false);
});

test('physical wreck and salvage suppress the persistent plate tail',()=>{
  const f=make();
  const g={...fleet,wrecks:[{source:'A',pos}]};
  f.event(heavy,0,g,'fleet',ultra);
  f.event(fighter,0,{combat:{pickups:[{wreck:'wreck:K'}]}},'surface',ultra);
  expect(frame(f,10).fragments).toBeGreaterThan(0);
  expect(frame(f,268).events).toBe(0);
  expect(g.wrecks).toEqual([{source:'A',pos}]);
  f.reset();
  f.event(fighter,0,{},'surface',ultra);
  const ship=frame(f,45);
  expect(ship.smoke).toBeGreaterThan(0);
  f.reset();
  f.event(heavy,0,fleet,'fleet',ultra);
  const capital=frame(f,45);
  expect(capital.fragments).toBeGreaterThan(ship.fragments);
  expect(capital.rings).toBeGreaterThan(ship.rings);
  expect(capital.smoke).toBe(0);
  expect(frame(f,238).rings).toBeGreaterThan(0);
  f.dispose();
});

test('seam chips originate at the seam, collision debris needs a rock and smoke needs air',()=>{
  const scene=new T.Scene(),f=createSpectacleFx(scene,new T.Texture());
  const target={pos,normal:[0,1,0],domain:'orbit'};
  const g={prospect:{target,fragment:{qty:2}},orbit:{domain:'orbit'},
    network:{rocks:[{pos,radius:100,boxes:[{min:pos,max:pos}]}]}};
  const before=structuredClone(g);
  f.event({type:'oreCut',pos:[0,0,0]},0,g,'surface');
  expect(frame(f,13).sprites).toBeGreaterThan(0);
  const at=new T.Matrix4();
  scene.getObjectByName('sprites').getMatrixAt(0,at);
  expect(at.elements.slice(12,15)).toEqual(pos);
  f.event({type:'miss',pos},0,g,'surface');
  f.event({type:'miss',pos:[5,15,10]},0,g,'surface');
  f.event({type:'blast',kind:'fuel',pos},0,g,'surface');
  f.event({type:'miss',pos:[19,0,0],weapon:6},0,g,'surface');
  f.event({type:'disabled',system:'engine',pos},0,fleet,'fleet');
  expect(frame(f,14).kinds).toEqual({extract:1,asteroid:1,industrial:1,torpedo:1,subsystem:1});
  expect(frame(f,14).smoke).toBe(0);
  expect(g).toEqual(before);
  f.dispose();
});

test('frontier contacts follow reported trace endpoints and clear on frame change',()=>{
  const f=make();
  const b={convoy:fleet.ships[0],effects:[{type:'hit',tick:10,to:pos}]};
  f.event({type:'hit',pos:[0,0,0]},10,b,'jump');
  f.event({type:'burst',id:'A',pos},10,b,'jump');
  f.event({type:'burst',id:'R',pos},10,b,'jump');
  expect(frame(f,11).kinds).toEqual({contact:1,capital:1,fighter:1});
  f.event({type:'arrive'},12,b,'jump',{effects:false});
  expect(frame(f,12).events).toBe(0);
  f.dispose();
});

test('render cadence and quality switches cannot alter indexed debris trajectories',()=>{
  const scene=new T.Scene(),f=createSpectacleFx(scene,new T.Texture());
  const posCopy=pos.slice();
  f.event({...fighter,pos:posCopy},18,{},'surface');
  function geometry(){
    return scene.children[0].children.filter(x=>x.isInstancedMesh).map(b=>[
      b.instanceMatrix.array.slice(0,16*b.count),b.instanceColor?.array.slice(0,3*b.count)]);
  }
  const high=frame(f,33),saved=geometry();
  expect(high.lights).toBeGreaterThan(0);
  posCopy[1]=99;
  expect(frame(f,33,{effects:false}).batches).toBe(0);
  expect(frame(f,33,{particles:false}).particles).toBe(0);
  expect(frame(f,33,{particles:false}).fragments).toBe(0);
  expect(frame(f,33,{flashes:false}).lights).toBe(0);
  expect(frame(f,33,{reducedMotion:true}).lights).toBe(0);
  expect(frame(f,33,{lights:false}).lights).toBe(0);
  for(let i=0;i<64;i++)frame(f,18+i%15,{quality:TIERS[i%4]});
  expect(frame(f,33)).toEqual(high);
  expect(geometry()).toEqual(saved);
  f.dispose();
});

test('every tier enforces active emitter, light and instance caps under load',()=>{
  const f=make();
  for(let i=0;i<200;i++){
    f.event({...heavy,shot:i},15,{...fleet,assignment:{surface:true}},'fleet',ultra);
    f.event({...fighter,id:'k'+i},17,{},'surface',ultra);
  }
  for(const [level,quality] of TIERS.entries()){
    const result=frame(f,51,{quality}),bound=FX_BUDGETS[level];
    expect(result.kinds.capital).toBe(bound.events);
    for(const [key,limit] of Object.entries(bound)){
      expect(result[key]).toBeLessThanOrEqual(limit);
      if(limit>0)expect(result[key]).toBeGreaterThan(0);
    }
    expect(result.particles).toBe(result.sparks+result.sprites+result.rings+result.smoke);
    expect(result.batches).toBeLessThanOrEqual(5);
  }
  f.dispose();
});

test('1,000 real Three scene creation, burst, reset and disposal cycles retain no attachments',()=>{
  const scene=new T.Scene(),map=new T.Texture();
  let freed=0,borrowed=0;
  const release=()=>freed++;
  map.addEventListener('dispose',()=>borrowed++);
  for(let i=0;i<1000;i++){
    const f=createSpectacleFx(scene,map);
    scene.traverse(o=>{
      if(o.isInstancedMesh){
        for(const r of [o,o.geometry,o.material])r.addEventListener('dispose',release);
      }
    });
    f.event(fighter,0,{},'surface');
    expect(frame(f,10,{quality:TIERS[i%4]}).batches).toBeGreaterThan(0);
    f.reset();
    expect(frame(f,11).events).toBe(0);
    f.event(heavy,0,fleet,'fleet');
    expect(frame(f,12).fragments).toBeGreaterThan(0);
    f.dispose();
    f.dispose();
    expect(scene.children).toHaveLength(0);
    expect(f.stats().disposed).toBe(true);
    expect(f.stats().batches).toBe(0);
    expect(freed).toBe(15*(i+1));
  }
  expect(borrowed).toBe(0);
  map.dispose();
  expect(borrowed).toBe(1);
});
