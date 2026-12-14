// SPDX-License-Identifier: Apache-2.0
// Executable bounded instance of QSOLKCB/INVARIANT #18. Run in a fresh Bun
// process. Browser inputs below are synthetic. No source from INVARIANT runs.
import {strict as assert} from 'node:assert';
import {inputs, defaults} from '../src/controls.js';
import {applyProfile} from '../src/pilot-devices.js';
import {createGame, createClock, step, HZ} from '../src/sim.js';
import {beginRecord, recordInput, recording, replayRecord} from '../src/flight-log.js';
import {newPlayer} from '../src/career.js';

const hash=x=>new Bun.CryptoHasher('sha256').update(JSON.stringify(x)).digest('hex');
const seed=49619, ticks=192;
// Never read or write a captain or controls profile on the host.
if(import.meta.main)Object.defineProperty(globalThis,'localStorage',{value:undefined});
const schedules={hz30:[4],hz120:[1],hz240:[.5],uneven:[.5,1.5,3,3]};
const standard='standard',raw='';
const pad=(id,index,mapping=raw)=>({id,index,mapping,connected:true,axes:[0,0,0,0],
  buttons:Array.from({length:16},()=>({pressed:false,value:0}))});
const button=(p,i,down)=>{p.buttons[i]={pressed:!!down,value:Number(!!down)};};
const send=(target,type,fields)=>target.dispatchEvent(Object.assign(new Event(type),fields));
const axis=(role,index,extras={})=>({role,index,min:-1,center:0,max:1,dead:0,curve:1,invert:false,...extras});
const mapped=(p,axes,keys=[])=>({id:p.id,index:p.index,axes,buttons:keys.map((flight,index)=>({index,flight,menu:''}))});

// The oracle defines the desired commands directly, including the exact tick
// that consumes each cycle. It never calls the mapper or reads a device.
function command(t){
  const block=t>>3;
  return {
    pitch:block===5?1:block===10?-1:0, yaw:block===2?-1:block===7?1:0,
    roll:block===4?1:block===9?-1:0, throttle:t<64?1:t>=112&&t<136?-1:0,
    dx:0,dy:0,fire:t>=8&&t<56||t>=160,secondary:t>=88&&t<96,boost:t>=64&&t<88,
    cycle:t===48?1:t===144?-1:0,cycleSecondary:t===80?1:t===120?-1:0,
    select:0,selectSecondary:0,level:false,assist:true
  };
}
const auto={version:1,devices:[]};
function controls(pads,devices,run){
  // The script is isolated from bun:test to avoid cross-test input listeners.
  globalThis.window=new EventTarget();
  globalThis.document=new EventTarget();
  const canvas=new EventTarget();
  canvas.requestPointerLock=()=>{};
  document.exitPointerLock=()=>{document.pointerLockElement=null;send(document,'pointerlockchange');};
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>pads});
  applyProfile({...auto,devices});
  const ui=[];
  const input=inputs(canvas,{keys:defaults,sensitivity:100,inverted:false,level:false,assist:true},k=>ui.push(k));
  input.setPlaying(true);
  document.pointerLockElement=canvas;
  send(document,'pointerlockchange');
  input.poll(); // Initial neutral sample
  try{return run(input,canvas,ui);}
  finally{input.setPlaying(false);}
}
const rigs=['keyboard + mouse','standard','generic','HOTAS + pedals','HOSAS','mixed'];
function fixture(name,run){
  const stick=pad('stick',0),other=pad('other',1),pedals=pad('pedals',2);
  const pad0=pad('standard',0,standard);
  const keys=['secondary','next','prev','nextSecondary','prevSecondary','boost','fire'];
  const keyboard=name===rigs[0],mixed=name==='mixed',generic=name==='generic';
  const hotas=name==='HOTAS + pedals',dual=name==='HOSAS';
  const pads=keyboard?[]:name==='standard'?[pad0]:[stick];
  const devices=[];
  if(generic||mixed||hotas||dual){
    // A raw stick exposes roll first, pitch reversed and no standard mapping.
    const axes=[axis('roll',0),axis('pitch',2,{invert:true})];
    if(!hotas)axes.push(axis('yaw',3));
    if(generic)axes.push(axis('throttle',1));
    devices.push(mapped(stick,axes,keys));
    if(hotas||dual){
      pads.push(other);
      devices.push(mapped(other,[axis('throttle',3,{invert:true})]));
    }
    if(hotas){
      pads.push(pedals);
      devices.push(mapped(pedals,[axis('yaw',1)]));
    }
  }
  return controls(pads,devices,(input,canvas,ui)=>{
    const held=new Set();
    function key(code,down){
      if(held.has(code)===down)return;
      if(down)held.add(code);else held.delete(code);
      send(window,down?'keydown':'keyup',{code,repeat:false});
    }
    function sample(t){
      const c=command(t);
      if(keyboard||mixed){
        key('KeyW',c.throttle>0);key('KeyS',c.throttle<0);
      }
      if(keyboard){
        key('ArrowUp',c.pitch>0);key('ArrowDown',c.pitch<0);
        key('KeyQ',c.yaw<0);key('KeyE',c.yaw>0);
        key('KeyA',c.roll<0);key('KeyD',c.roll>0);
        key('ShiftLeft',c.boost);key('KeyF',c.secondary);
        if(c.fire!==held.has('mouse')){
          if(c.fire)held.add('mouse');else held.delete('mouse');
          send(c.fire?canvas:window,c.fire?'mousedown':'mouseup',{button:0});
        }
        if(c.cycle||c.cycleSecondary){
          key('KeyX',!!c.cycleSecondary);
          send(canvas,'wheel',{deltaY:100*(c.cycle||c.cycleSecondary)});
          key('KeyX',false);
        }
      }else if(name==='standard'){
        pad0.axes=[c.yaw,-c.pitch,c.roll,-c.throttle];
        [2,15,14,12,13,6,7].forEach((n,i)=>button(pad0,n,levels(c)[i]));
      }else{
        stick.axes=[c.roll,generic?c.throttle:0,-c.pitch,hotas?0:c.yaw];
        other.axes[3]=-c.throttle;
        pedals.axes[1]=c.yaw;
        levels(c).forEach((down,i)=>button(stick,i,down));
      }
    }
    const levels=c=>[c.secondary,c.cycle>0,c.cycle<0,c.cycleSecondary>0,c.cycleSecondary<0,c.boost,c.fire];
    const out=run(input,sample);
    assert.deepEqual(ui,[]);
    return out;
  });
}

// The terrain cache is disposable. Include the rest of the serializable
// simulation, including the captain, encounters and facility state, at the
// endpoints. Record motion, fire, ammunition, health and events every tick.
function snapshot({terrain,...state}){return hash([terrain.extent,state]);}
function trace(handling,read){
  const game=createGame(seed,'career',{player:newPlayer(seed),to:'outpost',atmosphere:{handling}});
  const initial=snapshot(game),commands=[],path=[];
  const tick=cmd=>{
    const expected=command(game.tick);
    for(const k of Object.keys(expected)){
      assert.ok(cmd[k]===expected[k],`tick ${game.tick} ${k} got ${cmd[k]}, expected ${expected[k]}`);
    }
    assert.deepEqual(Object.keys(cmd).sort(),Object.keys(expected).sort());
    commands.push(Object.keys(expected).map(k=>cmd[k]));
    step(game,cmd);
    const {tick,pos,q,axes,throttle,speed,shield,fuel,combat,events,shots}=game;
    path.push(hash([tick,pos,q,axes,throttle,speed,shield,fuel,combat.hull,combat.ammo,events,shots]));
  };
  read(game,tick);
  assert.equal(game.tick,ticks);
  assert.equal(game.status,'flying');
  return {initial,commands:hash(commands),trajectory:hash(path),final:snapshot(game)};
}

function fly(name,group,handling){
  return fixture(name,(input,sample)=>trace(handling,(g,tick)=>{
    const clock=createClock();
    // Changes on 8-tick boundaries are visible at every tested frame cadence.
    // A held D-pad direction lasts eight ticks, even for the one-shot cycles.
    for(let i=0,elapsed=0;elapsed<ticks;i++){
      if(elapsed%8===0)sample(elapsed);
      input.poll();
      const span=group[i%group.length];
      clock.advance(span/HZ,()=>tick(input.read(g.throttle)));
      elapsed+=span;
    }
  }));
}

function replay(){
  const options={scenario:'manifest',assist:'manual',atmosphere:{handling:'classic-v1'}};
  const g=createGame(seed,'underworld',options),tape=beginRecord(g,options);
  fixture('HOTAS + pedals',(input,sample)=>{
    for(let t=0;t<ticks;t++){
      if(t%8===0)sample(t);
      input.poll();
      const cmd=input.read(g.throttle);
      recordInput(tape,g,cmd);
      step(g,cmd);
    }
  });
  const source=recording(g,tape);
  assert.ok(source);
  applyProfile(auto);
  Object.defineProperty(navigator,'getGamepads',{value:()=>{throw Error('Playback polled hardware');}});
  const played=replayRecord(source);
  const final=snapshot(g);
  assert.equal(snapshot(played.game),final);
  return {scenario:options.scenario,device:'HOTAS + pedals',ticks,final,tapeSha256:hash(JSON.parse(source))};
}

function sampling(){
  const seen=observe(true),missed=observe(false);
  assert.deepEqual(seen.fire,[true,false]);
  assert.deepEqual(missed.fire,[false,false]);
  assert.notEqual(seen.final,missed.final);
  return {seen,missed};
  function observe(fast){
    const p=pad('standard',0,standard);
    return controls([p],[],input=>{
      const g=createGame(seed),clock=createClock(),fire=[];
      function tick(){
        const cmd=input.read(g.throttle);
        fire.push(cmd.fire);
        step(g,cmd);
      }
      // Same physical excursion from 1/240 to 1/120 s. The second observer
      // sees only the release. Only the first can enqueue that short tap.
      button(p,7,true);
      if(fast){input.poll();clock.advance(1/240,tick);}
      button(p,7,false);
      input.poll();clock.advance(fast?1/240:1/120,tick);
      input.poll();clock.advance(1/120,tick);
      return {fire,final:snapshot(g)};
    });
  }
}

function arbitration(){
  const a=pad('A',1),b=pad('B',0);
  const qa=axis('roll',0,{min:-.75,center:.25,dead:.25,curve:2});
  a.axes[0]=qa.center;
  return controls([b,a],[mapped(a,[qa]),mapped(b,[axis('roll',0)])],input=>{
    function roll(x,y){
      a.axes[0]=x;b.axes[0]=y;
      input.poll();
      return input.read().roll;
    }
    // Raw -.375 is 5/8 of the distance to the negative endpoint. After
    // removing a 1/4 dead band, the remaining half-range squares to 1/4.
    const values=[roll(0,0),roll(-.375,0),roll(-.375,.125),roll(-.375,.25),roll(-.75,.5)];
    assert.deepEqual(values,[0,-.25,-.25,.25,-1]);
    return values;
  });
}

// Independent setpoint model: integrate from the initial throttle rather than
// using the production command formula or sim's engine state for expected values.
function lever(){
  const p=pad('detent',0);
  p.axes[0]=1;
  const profile=mapped(p,[axis('lever',0,{invert:true,dead:.25,curve:2})]);
  const results=[];
  for(const frames of [1,4]){
    controls([p],[profile],input=>{
      const g=createGame(seed),history=[];
      let predicted=g.throttle;
      // At raw -.25 the inverted travel fraction is .625. Calibration
      // places the physical detent at exactly (.375/.75)^2 = .25.
      for(const [raw,target,override] of [[1,0,false],[-.25,.25,false],[-1,1,false],[-1,0,true]]){
        p.axes[0]=raw;
        if(override)send(window,'keydown',{code:'KeyS'});
        for(let i=0;i<160;i++){
          if(i%frames===0)input.poll();
          const cmd=input.read(g.throttle);
          step(g,cmd);
          predicted=target>predicted?Math.min(predicted+1/150,target):Math.max(predicted-1/150,target);
          assert.ok(Math.abs(predicted-g.throttle)<1e-12);
          history.push(cmd.throttle);
        }
        if(override)send(window,'keyup',{code:'KeyS'});
        assert.equal(g.throttle,target);
      }
      results.push({ticks:g.tick,commands:hash(history),final:snapshot(g)});
    });
  }
  assert.deepEqual(results[0],results[1]);
  return {...results[0],ticksPerSample:[1,4]};
}

function qualify(){
  assert.equal(HZ,120);
  const flights=[];
  for(const handling of ['fv004','classic-v1']){
    const reference=trace(handling,(g,tick)=>{for(let i=0;i<ticks;i++)tick(command(i));});
    let comparisons=0;
    for(const name of rigs)for(const group of Object.values(schedules)){
      assert.deepEqual(fly(name,group,handling),reference,`${handling} / ${name} / ${group}`);
      comparisons++;
    }
    flights.push({handling,reference,comparisons});
  }
  return {format:'free-vector.input-history.v1',runtime:'Bun '+Bun.version,status:'PASS',
    scope:'Synthetic normalized commands, fixed seed, profile and tick order. Physical hardware NOT RUN.',
    seed,hz:HZ,ticks,rigs,schedules,flights,arbitration:arbitration(),lever:lever(),sampling:sampling(),replay:replay()};
}

if(import.meta.main)console.log(JSON.stringify(qualify(),null,2));

// Reuse the unchanged synthetic controls in the Ascension transition checks.
export {command,fixture,rigs,schedules};
