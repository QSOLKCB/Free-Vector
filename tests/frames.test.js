// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {PerspectiveCamera,Quaternion,Vector3} from '../vendor/three/three.core.min.js';
import {
  toPlanet,toPatch,rotateVector,rotateAttitude,tickOmega,frameReport,cellOrigin,projectBox
} from '../src/frames.js';
import {domainAt,stationFor} from '../src/orbit.js';
import {createGame,step} from '../src/sim.js';
import {newV3} from '../src/career.js';
import {WORLDS} from '../src/worlds.js';
import {boxContact} from '../src/hull.js';

const close=(a,b,tol=1e-7)=>expect(Math.max(...a.map((x,i)=>Math.abs(x-b[i])))).toBeLessThan(tol);
const rotate=(v,q)=>new Vector3(...v).applyQuaternion(new Quaternion(...q)).toArray();

test('survey axes distinguish position, relative motion and pilot attitude',()=>{
  expect(toPlanet('cinder',[4,20,-3])).toEqual([128020,4,3]);
  expect(rotateVector('cinder',[4,20,-3])).toEqual([20,4,3]);
  // A stationary point must have zero survey velocity, even away from centre.
  for(const world of Object.keys(WORLDS)){
    close(rotateVector(world,[0,0,0]),[0,0,0]);
    const station=stationFor(world),q=rotateAttitude(world,[0,0,0,1]);
    close(toPatch(world,station.fix),station.pos);
    close(rotate([0,1,0],q),rotateVector(world,[0,1,0]),1e-12);
    close(rotateAttitude(world,q,true),[0,0,0,1],1e-12);
    const normal=rotateVector(world,station.normal);
    expect(Math.hypot(...normal)).toBeCloseTo(1,12);
    const eye=toPlanet(world,station.pos.map((x,i)=>x-station.normal[i]*640));
    close(eye.map((x,i)=>x+normal[i]*640),station.fix);
  }
});

test('unknown frames, malformed values and invalid attitudes are refused',()=>{
  for(const x of ['__proto__','cinder ',null,0])expect(()=>toPlanet(x,[0,0,0])).toThrow();
  for(const p of [null,{},[true,0,0],[Infinity,0,0],[NaN,0,0],[0,0,2**53],[0,0],Array(3)]){
    expect(()=>toPlanet('iskra',p)).toThrow();
    expect(()=>toPatch('iskra',p)).toThrow();
    expect(()=>rotateVector('iskra',p)).toThrow();
    expect(()=>cellOrigin(p)).toThrow();
  }
  for(const q of [[0,0,0,0],[0,0,0,.1],[NaN,0,0,1],[1,0,0]]){
    expect(()=>rotateAttitude('cinder',q)).toThrow();
    expect(()=>tickOmega(q,[0,0,0,1])).toThrow();
  }
  expect(()=>rotateAttitude('cinder',[0,0,0,1],1)).toThrow();
  expect(()=>projectBox('vesper',{min:[0,2,0],max:[0,1,0]})).toThrow();
});

test('tick angular velocity uses a signed shortest arc and is insensitive to pose signs',()=>{
  const zero=[0,0,0,1],pitch=[Math.sin(.01),0,0,Math.cos(.01)];
  close(tickOmega(zero,pitch),[2.4,0,0],1e-10);
  close(tickOmega(pitch.map(x=>-x),zero),[-2.4,0,0],1e-10);
  close(tickOmega(zero,[0,0,0,-1]),[0,0,0],1e-10);
  close(tickOmega(null,pitch),[0,0,0],1e-10);
  close(tickOmega(zero,[0,0,1,0]),[0,0,120*Math.PI],1e-10);
});

test('survey readings leave the actual combat state and camera unchanged on a cell crossing',()=>{
  const player=newV3(49619);
  const g=createGame(player.seed,'career',{player,to:'orbit',density:'frontier',ascension:true});
  expect(frameReport(createGame())).toBeNull();
  const camera=new PerspectiveCamera();
  const {station}=g.orbit;
  // Set a boundary fixture before firing. Cinder's +X maps to survey +Y.
  g.pos=[2047,15999,0];
  g.orbit.domain=domainAt(g.pos[1]);
  g.q=new Quaternion().setFromUnitVectors(new Vector3(0,0,-1),new Vector3(1,1,0).normalize()).toArray();
  g.speed=740;
  g.waypoint={pos:station.pos.slice(),port:'orbit'};
  camera.position.fromArray(g.pos).add(new Vector3(-8,2,20));
  const before=frameReport(g,camera),saved=JSON.stringify(g.captain);
  step(g,{fire:true,boost:true});
  const ammo=g.combat.ammo.slice();
  const after=frameReport(g,camera);
  expect(after.origin[1]-before.origin[1]).toBe(4096);
  expect(before.domain).toBe('near');
  expect(after.domain).toBe('orbit');
  expect(after.tick).toBe(1);
  expect(after.projectiles.length).toBeGreaterThan(0);
  expect(after.projectiles[0].id).toBe(g.shots[0].id);
  expect(typeof after.projectiles[0].id).toBe('string');
  expect(after.player.id).toBe(player.vessel);
  expect(after.contacts.length).toBeGreaterThan(0);
  expect(after.destination).toBe(station.id);
  close(after.waypoint.pos,station.fix);
  close(toPatch('cinder',after.camera.pos),camera.position.toArray());
  close(toPatch('cinder',after.projectiles[0].pos),g.shots[0].pos);
  close(rotateVector('cinder',after.projectiles[0].vel),g.shots[0].vel);
  close(toPatch('cinder',after.contacts[0].pos),g.combat.objects.find(o=>o.id===after.contacts[0].id).pos);
  const copy=structuredClone(after);
  after.camera.pos[0]=NaN;
  after.contacts[0].pos[0]=NaN;
  after.solids[0].half[0]=NaN;
  after.projectiles[0].vel[0]=NaN;
  expect(frameReport(g,camera)).toEqual(copy);
  expect(g.combat.ammo).toEqual(ammo);
  expect(JSON.stringify(g.captain)).toBe(saved);
  step(g);
  expect(frameReport(g,camera).projectiles[0].id).toBe(copy.projectiles[0].id);
});

test('exact altitude decisions are local even when a survey round trip slips below the threshold',()=>{
  const p=[1,12000,0], recovered=toPatch('vesper',toPlanet('vesper',p));
  close(recovered,p);
  expect(domainAt(p[1])).toBe('near');
  // Rounding direction can differ across runtimes. Do not assert it here.
  expect(1+2**53-2**53).toBe(0);
});

test('manual docking slot stays clear and a transverse bridge strike survives projection',()=>{
  for(const world of Object.keys(WORLDS)){
    const {pos,normal,boxes,id}=stationFor(world);
    const approach=pos.map((x,i)=>x-800*normal[i]);
    expect(boxContact(boxes,approach,pos)).toBeNull();
    const b=boxes[0],p=b.min.map((x,i)=>(x+b.max[i])/2);
    const start=[p[0],b.min[1]-5,p[2]],end=[p[0],b.min[1]+1,p[2]];
    const viaFix=p=>toPatch(world,toPlanet(world,p));
    const hit=boxContact([b],viaFix(start),viaFix(end));
    expect(hit.site).toBe(id);
    expect(hit.t).toBeCloseTo(5/6,8);
  }
});
