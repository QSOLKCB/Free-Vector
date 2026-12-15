// SPDX-License-Identifier: Apache-2.0
// Use the same harness on two checkouts. Use --baseline <clean PR #16 checkout>.
// Synthetic events enter the production input adapter. The replay consumes
// recorded 120 Hz commands only and checks every pose and threshold.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';

const before=process.argv[2]==='--baseline';
assert.equal(process.argv.length,before?4:2);
const root=before?resolve(process.argv[3]):resolve(import.meta.dir,'..');
const baseline='403e64b6d8738dcd6ff2009e9713b66efc614868';
if(before){
  const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
  assert.equal(git('rev-parse','HEAD'),baseline);
  assert.equal(git('status','--porcelain'),'');
}
const {inputs,defaults}=await import(root+'/src/controls.js');
const {createBattle,battleTick}=await import(root+'/src/capital.js');
const {createClock,createGame,step,HZ}=await import(root+'/src/sim.js');
const {transact}=await import(root+'/src/career.js');
const {restoreGalactic}=await import(root+'/src/galactic-log.js');
const {Quaternion}=await import(root+'/vendor/three/three.core.min.js');
const seed=49619, countsPerSecond=1200;
assert.equal(HZ,120);
const capitals=['shrike','longhaul','resolute'];
const routes={keyboard:60,gamepad:60,mouse4:4,mouse10:10,mouse15:15,mouse30:30,mouse60:60,mouse120:120,mouse240:240};

function adapter(device,sign,inBattle,inRig){
  const win=globalThis.window=new EventTarget();
  const doc=globalThis.document=new EventTarget();
  const canvas=new EventTarget();
  canvas.requestPointerLock=()=>{
    doc.pointerLockElement=canvas;
    doc.dispatchEvent(new Event('pointerlockchange'));
  };
  const pad={index:0,id:'Synthetic standard',connected:true,mapping:'standard',
    buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0,0,0]};
  Object.defineProperty(navigator,'getGamepads',{configurable:true,
    value:()=>device==='gamepad'?[pad]:[]});
  const controls=inputs(canvas,{keys:defaults,sensitivity:100,level:false,assist:true},assert.fail);
  controls.setPlaying(true,inBattle,inRig);
  controls.poll();
  if(device==='keyboard')win.dispatchEvent(Object.assign(new Event('keydown'),{
    code:sign>0?'KeyE':'KeyQ',repeat:false}));
  if(device==='gamepad')pad.axes[0]=sign;
  return {
    poll(){
      if(device.startsWith('mouse'))doc.dispatchEvent(Object.assign(new Event('mousemove'),{
        movementX:sign*countsPerSecond/routes[device],movementY:0}));
      controls.poll();
    },
    read:controls.read
  };
}

function order(p,action){
  const r=transact(p,action);
  assert(r.ok,r.text);
  return r.player;
}

async function ships(){
  // Launch industry and freight hulls from yards that really sell them.
  const restore=async path=>(await restoreGalactic(await Bun.file(root+'/evidence/'+path).text())).player;
  const east=order(await restore('fv-006c/voyages/fighter.json'),{type:'industry'});
  const surface=await restore('fv-006d/studies/return/surface.json');
  const road=createGame(seed,'career',{player:surface,to:'yard',density:'peaceful',ascension:true});
  while(road.status==='flying'&&road.tick<6000)step(road,{boost:true,throttle:1});
  assert.equal(road.status,'won',road.reason);
  const yard=order(surface,road.career.action);
  const factories={};
  for(const hull of [...capitals,'fighter']){
    factories[hull]=()=>createBattle({scenario:'recovery',difficulty:'peaceful',hull,seed});
  }
  factories.atmosphere=()=>createGame(seed,'free',{atmosphere:{departure:'upper'}});
  for(const id of ['atlas','leviathan','titan','seeker','excavator','mule','harvester']){
    const local=id==='atlas'||id==='leviathan';
    const player=order(local?yard:east,{type:'buyShip',id});
    assert.equal(player.hull,id);
    assert.equal(player.seed,seed);
    factories[id]=()=>createGame(seed,'career',{player,to:local?'pad':'cinderWest',
      density:'peaceful',ascension:true});
  }
  return factories;
}

function turn(factory,hull,device,sign,replay){
  const state=factory(), fleet=!!state.player;
  const s=fleet?state.player:state, advance=fleet?battleTick:step;
  // Clear the deck at launch speed before measuring. On other routes the
  // same six-second lead leaves the pilot in open air or clear of the yard.
  for(let i=0;i<6*HZ;i++)advance(state,{});
  assert.equal(state.status,'flying',hull+' '+state.reason);
  if(fleet)assert(state.cleared);
  // The uncorrected Longhaul would leave the patrol box before completing
  // the slowest turn at 100 m/s. Use the same two-second throttle-down
  // prelude on both builds for these three low-cadence capital trials.
  if(capitals.includes(hull)&&routes[device]<30){
    for(let i=0;i<2*HZ;i++)advance(state,{throttle:-1});
    assert.equal(s.speed,0);
  }
  const live=replay?null:adapter(device,sign,fleet,!!state.prospect);
  const clock=createClock(),inputs=[],history=new Bun.CryptoHasher('sha256');
  const poses=new Bun.CryptoHasher('sha256');
  let angle=0,quarter=null,maximum=0;
  const relative=new Quaternion(),current=new Quaternion();
  function tick(){
    if(angle>=Math.PI)return;
    const command=live?live.read(s.throttle):replay[inputs.length];
    assert(command);
    assert(!command.pitch&&!command.roll&&!command.throttle&&!command.dy);
    if(device.startsWith('mouse')){
      // On 240 Hz two frame deltas coalesce on each 120 Hz tick. Slower
      // cadences have one non-zero pulse at the start of each tick group.
      const stride=Math.max(1,HZ/routes[device]);
      const counts=inputs.length%stride===0?countsPerSecond/HZ*stride:0;
      assert(!command.yaw&&Math.abs(command.dx*sign-.002*counts)<1e-12);
    }
    else assert(!command.dx&&command.yaw===sign);
    inputs.push(command);
    relative.fromArray(s.q).conjugate();
    advance(state,command);
    assert.equal(state.status,'flying',hull+' '+device+' '+sign+' '+state.reason);
    // Signed intrinsic delta from successive orientations. No dependency on
    // the declared profile, world heading, pilot telemetry or yaw wrap at pi.
    relative.multiply(current.fromArray(s.q));
    assert(Math.hypot(relative.x,relative.z)<1e-9);
    const delta=-sign*2*Math.atan2(relative.y,relative.w);
    assert(delta>=-1e-12&&delta<(capitals.includes(hull)?.025:.7));
    angle+=delta;
    maximum=Math.max(maximum,delta*HZ);
    if(!quarter&&angle>=Math.PI/2)quarter=inputs.length;
    // Compare unrounded poses between simulation and replay. Publish
    // a portable digest in micrometres, µm/s and 1e-9 quaternion units.
    history.update(JSON.stringify([s.q,s.pos,s.speed]));
    poses.update(JSON.stringify([...s.q.map(n=>Math.round(n*1e9)),
      ...s.pos.map(n=>Math.round(n*1e6)),Math.round(s.speed*1e6)]));
  }
  if(replay){
    for(let i=0;i<replay.length;i++)tick();
  }else{
    while(angle<Math.PI&&inputs.length<200*HZ){
      live.poll();
      clock.advance(1/routes[device],tick);
    }
  }
  assert(quarter&&angle>=Math.PI,hull+' incomplete turn');
  const ticks=[quarter,inputs.length];
  return {ticks,inputs,peakRad:Math.round(maximum*1e6)/1e6,hash:history.digest('hex'),poses:poses.digest('hex')};
}

const factories=await ships();
const result={format:'free-vector.turns.v1',baseline,build:before?'PR16':'HF1',seed,hz:HZ,
  scope:'Simulated events and Gamepad API. Physical devices NOT RUN.',
  measure:'First tick reaching 90 and 180 degrees. Six seconds ahead at launch throttle before every turn.',
  start:'At 4, 10 and 15 Hz, capital ships then decelerate to rest using two seconds of throttle down.',
  devices:'Q/E or full left-stick yaw at 60 Hz. One mouse event per display frame at sensitivity 100.',
  countsPerSecond,pollHz:routes,runs:0,replayedTicks:0,hulls:{}};
for(const [name,factory] of Object.entries(factories)){
  const row=result.hulls[name]={},digest=new Bun.CryptoHasher('sha256');
  for(const device of Object.keys(routes)){
    const trials=[-1,1].map(sign=>{
      const live=turn(factory,name,device,sign);
      const replay=turn(factory,name,device,sign,live.inputs);
      assert.equal(live.hash,replay.hash);
      assert.deepEqual(live.ticks,replay.ticks);
      result.runs++;
      result.replayedTicks+=live.inputs.length;
      digest.update(JSON.stringify([device,sign,live.poses]));
      return live;
    });
    const [left,right]=trials;
    assert.deepEqual(left.ticks,right.ticks);
    assert.equal(left.peakRad,right.peakRad);
    row[device]={left:left.ticks,right:right.ticks,seconds:left.ticks.map(t=>+(t/HZ).toFixed(4)),peakRadPerSecond:left.peakRad};
  }
  row.poseSha256=digest.digest('hex');
}
// Retain one complete measurement per line for side-by-side reading.
console.log(JSON.stringify(result,null,2).replace(/\{\s+"left": [^}]+\}/g,row=>JSON.stringify(JSON.parse(row))));
