import {test,expect} from 'bun:test';
import {presentation,displayScale,viewPreferences,canFinish,TIERS} from '../src/presentation.js';
import {finishPass,deckLight} from '../src/spectacle-light.js';
import * as T from '../vendor/three/three.module.min.js';

test('Frozen choices preserve the four height ceilings, motion interlocks and default scale',()=>{
  for(const [i,quality] of TIERS.entries()){
    const a=Object.freeze({quality,exposure:180,reducedMotion:true,bloom:true,shake:true,shadows:true});
    const p=presentation(a);
    expect(p.height).toBe([320,720,1080,1800][i]);
    expect(displayScale(a,2000,2)).toBe(p.height/2000);
    expect(p.exposure).toBe(1.3);
    expect([p.motion,p.shake,p.flashes]).toEqual([false,false,false]);
    expect([p.bloom,p.shadows]).toEqual([i>=2,i>=2]);
    expect(viewPreferences(a).shake).toBe(false);
    const off=presentation({...a,effects:false});
    for(const k of ['weather','lights','flashes','particles','bloom','shadows'])expect(off[k]).toBe(false);
    expect(displayScale({...a,resolution:0},2000,1)).toBe(p.height/4000);
  }
});

test('Optional display pass keeps the original frame if the context cannot copy it',()=>{
  expect(canFinish({},500,300)).toBe(false);
  const r={capabilities:{maxTextureSize:8192,isWebGL2:true},getDrawingBufferSize:v=>v.set(1280,720),
    info:{render:{calls:1,triangles:1}},copyFramebufferToTexture(){},render(){},autoClear:true};
  expect(canFinish(r,0,35)).toBe(false);expect(canFinish(r,7680,4320)).toBe(false);
  const f=finishPass(r);
  for(let i=0;i<64;i++){
    f.draw({quality:TIERS[i%4]},'lyra');
    expect(f.stats().rgbaBytes).toBe(i%4>1?1280*720*4:0);
    expect(r.autoClear).toBe(true);
  }
  f.dispose();expect(f.stats().rgbaBytes).toBe(0);
  const refused=finishPass({});
  refused.draw({quality:'high'},'reach');
  expect(refused.stats().fallback).toBe(true);
});

test('Tracking shadows aim at copied coordinates and release their local target',()=>{
  const scene=new T.Scene(),sun=new T.DirectionalLight(),r={shadowMap:{}},fill=new T.DirectionalLight();
  const k=deckLight(r,scene,sun,fill,'surface'),p=Object.freeze({pos:Object.freeze([2,3,4]),worldId:'pelagos'});
  k.draw(p,{quality:'ultra',shadows:true});
  expect(sun.target.position.toArray()).toEqual(p.pos);
  expect(k.stats().shadowSize).toBe(512);
  k.draw(p,{quality:'classic',shadows:true});
  expect(sun.castShadow).toBe(false);
  k.dispose();expect(scene.children.length).toBe(0);
});
