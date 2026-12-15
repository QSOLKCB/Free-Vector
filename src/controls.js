// SPDX-License-Identifier: Apache-2.0
import {PilotReader,getPads,FLEET_ACTIONS,INDUSTRIAL_ACTIONS} from './pilot-devices.js';

export const defaults = {
  up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight',
  bankLeft:'KeyA', bankRight:'KeyD', faster:'KeyW', slower:'KeyS',
  yawLeft:'KeyQ', yawRight:'KeyE', fire:'Space', boost:'ShiftLeft', camera:'KeyV', map:'KeyM', port:'KeyN',
  prev:'BracketLeft',next:'BracketRight',
  secondary:'KeyF', alternate:'KeyX', photo:'KeyP', hud:'KeyH',
  target:'KeyT',subsystem:'KeyR',turret:'KeyY',wing:'KeyG',shield:'KeyC',battery:'KeyB',
  dock:'KeyL',assistFleet:'KeyJ',salvage:'KeyZ',
  scan:'KeyI',mine:'KeyK',collect:'KeyO',brake:'KeyU',
  ...Object.fromEntries(Array.from({length:7},(_,i)=>['slot'+(i+1),'Digit'+(i+1)]))
};
export const labels = {
  up:'Pitch up',down:'Pitch down',left:'Turn left',right:'Turn right',bankLeft:'Roll left',bankRight:'Roll right',
  faster:'Throttle up',slower:'Throttle down',yawLeft:'Yaw left',yawRight:'Yaw right',
  fire:'Primary fire',boost:'Afterburner',camera:'Camera',map:'Map', port:'Next port (freelance)',
  prev:'Previous weapon',next:'Next weapon',
  secondary:'Secondary fire',alternate:'Assign secondary (hold)',photo:'Photo mode',hud:'Show / hide HUD',
  ...FLEET_ACTIONS,...INDUSTRIAL_ACTIONS,
  ...Object.fromEntries(Array.from({length:7},(_,i)=>['slot'+(i+1),'Select slot '+(i+1)]))
};
export const shortKey = code => code.replace(/^Key|^Digit|^Arrow/,'').replace(/^ShiftLeft$/,'Shift').replace(/^BracketLeft$/,'[').replace(/^BracketRight$/,']');
export function padInput(pad) {
  const axis=i=>{
    const a=pad?.axes[i] || 0;
    return Math.sign(a)*Math.max(0,(Math.abs(a)-.15)/.85);
  };
  const held=i=>!!pad?.buttons[i]?.pressed;
  return {pitch:-axis(1),yaw:axis(0),roll:axis(2)||held(5)-held(4),throttle:-axis(3),
    fire:held(7)||held(0), boost:held(6)||held(1), camera:held(3), map:held(8), pause:held(9)};
}

// Existing pad bindings double as fleet orders only in a fleet flight.
// Every action can also be assigned directly on a custom rig.
const industrialKeys=Object.keys(INDUSTRIAL_ACTIONS);
const industrialPad={nextSecondary:'scan',next:'mine',prev:'collect',boost:'brake'};
const fleetKeys=Object.keys(FLEET_ACTIONS);
const padOrders={next:'target',prev:'battery',nextSecondary:'subsystem',prevSecondary:'wing',
  port:'dock',photo:'assistFleet'};

export function inputs(canvas,opts,action) {
  const held=new Set();
  let dx=0,dy=0,trigger=false,tap=false,own=false,playing=false;
  let capture=null, secondary=false, altTap=false, select=0, selectSecondary=0, cycle=0, cycleSecondary=0;
  const reader=new PilotReader();
  let sampled=null;
  const pending=[],orders=[];
  let fleet=false,industrial=false,photoTap=false;
  let helmReset=false,shoulderBrake=false;
  const suppressed=new Set();
  // In a rig-equipped free leg R3 is a hold modifier. A clean tap still
  // opens Photo. Release each chord member before returning to normal
  // flight, so dropping the modifier first cannot turn braking into boost.
  function tools(pad){
    const held=new Set(pad.held), pressed=new Set(pad.pressed);
    if(pressed.has('photo'))photoTap=true;
    for(const [key,tool] of Object.entries(industrialPad)){
      if(!held.has(key))suppressed.delete(key);
      else if(held.has('photo')){
        photoTap=false;
        suppressed.add(key);
        held.add(tool);
      }
      if(suppressed.has(key)){held.delete(key);pressed.delete(key);}
    }
    pressed.delete('photo');
    if(!held.has('photo')&&photoTap){
      photoTap=false;
      pressed.add('photo');
    }
    return {...pad,pressed,held};
  }
  function enqueueFleet(cmd){
    if(fleet&&playing&&cmd&&orders.length<32)orders.push(cmd);
  }
  function resetPad(){
    reader.reset();
    shoulderBrake=false;
    helmReset=true;
    photoTap=false;
    suppressed.clear();
    sampled=null;
    pending.length=0;
  }
  window.addEventListener('gamepadconnected',resetPad);
  window.addEventListener('gamepaddisconnected',resetPad);
  function clearTriggers() {
    trigger=tap=secondary=altTap=false;
  }
  function clear() {
    held.clear();
    orders.length=0;
    dx=dy=0;
    clearTriggers();
    resetPad();
    select=selectSecondary=cycle=cycleSecondary=0;
  }
  function lock() {
    if(!playing||document.pointerLockElement===canvas) return;
    try {
      const pending=canvas.requestPointerLock?.();
      pending?.catch(()=>{if(playing) action('unlocked');});
      if(!canvas.requestPointerLock) action('unlocked');
    } catch { action('unlocked'); }
  }
  function setPlaying(value,inFleet=false,inRig=false) {
    playing=value;
    fleet=value&&inFleet;
    industrial=value&&inRig&&!fleet;
    clear();
    if(value && !document.body?.classList.contains('pad-active')) lock();
    else {
      own=false;
      if(document.pointerLockElement===canvas) document.exitPointerLock();
    }
  }
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement===canvas) {
      if(!playing) return document.exitPointerLock();
      own=true;
      clearTriggers();
      dx=dy=0;
      helmReset=true;
    } else if(own) {
      own=false;
      if(playing) action('pause');
    }
  });
  document.addEventListener('pointerlockerror',()=>{ if(playing&&!own) action('unlocked'); });
  canvas.addEventListener('mousedown',e=>{
    if(!playing||(e.button!==0&&e.button!==2)) return;
    // Acquisition is a separate gesture. Neither a queued click nor mouseup fires.
    if(!own||document.pointerLockElement!==canvas) { lock(); return; }
    if(e.button===2) secondary=altTap=true;
    else trigger=tap=true;
  });
  window.addEventListener('mouseup',e=>{
    if(e.button===0) trigger=false;
    if(e.button===2) secondary=false;
  });
  canvas.addEventListener('wheel',e=>{
    if(!playing||!e.deltaY||e.ctrlKey) return;
    e.preventDefault();
    if(held.has(opts.keys.alternate)) cycleSecondary=Math.sign(e.deltaY);
    else cycle=Math.sign(e.deltaY);
  },{passive:false});
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  document.addEventListener('mousemove',e=>{
    if(playing&&own&&document.pointerLockElement===canvas){
      dx+=e.movementX;
      dy-=e.movementY;
    }
  });
  window.addEventListener('keydown',e=>{
    if(capture){
      e.preventDefault();
      if(e.repeat) return;
      const callback=capture;
      capture=null;
      callback(e.code);
    } else if(e.code==='Escape'){
      if(!e.repeat) action('escape');
    } else if(playing&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      e.preventDefault();
      if(e.repeat) return;
      held.add(e.code);
      if(e.code===opts.keys.fire) tap=true;
      if(e.code===opts.keys.secondary) altTap=true;
      if(e.code===opts.keys.prev||e.code===opts.keys.next){
        const direction=e.code===opts.keys.next?1:-1;
        if(held.has(opts.keys.alternate))cycleSecondary=direction;
        else cycle=direction;
      }
      for(let n=1;n<=7;n++) if(e.code===opts.keys['slot'+n]){
        if(held.has(opts.keys.alternate)) selectSecondary=n;
        else select=n;
      }
      if(fleet){
        for(const name of fleetKeys)if(e.code===opts.keys[name])enqueueFleet(name);
        if(e.code===opts.keys.prev||e.code===opts.keys.next)enqueueFleet('battery');
      }
      for(const name of ['camera','map','photo','hud','port']){
        if(e.code===opts.keys[name]) action(name);
      }
    }
  });
  window.addEventListener('keyup',e=>held.delete(e.code));
  const blur=()=>{
    clear();
    if(playing) action('pause');
  };
  window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) blur(); });
  // Presentation actions consume the edge at poll time. Simulation actions
  // wait for an actual 120 Hz tick, including on displays faster than 120 Hz.
  function poll(context='flight',now=0) {
    if(document.hidden||document.hasFocus?.()===false){
      resetPad();
      return null;
    }
    let pad=reader.sample(getPads(),context,now);
    if(!pad.armed){
      if(sampled)helmReset=true;
      shoulderBrake=false;
      photoTap=false;
      suppressed.clear();
      sampled=null;
      pending.length=0;
      return null;
    }
    if(pad.held.size||playing&&Object.values(pad.axes).some(v=>v))document.body?.classList.add('pad-active');
    if(context!=='flight'||!playing)return pad;
    if(industrial)pad=tools(pad);
    sampled=pad;
    const edges=pad.pressed;
    for(const name of ['pause','map','photo','camera','hud','port']){
      if(edges.has(name)&&!(fleet&&Object.hasOwn(padOrders,name))){
        action(name);
        if(!playing)return null;
      }
    }
    if(edges.size&&pending.length<32){
      const diff=(a,b)=>Number(edges.has(a))-Number(edges.has(b));
      const cmd={cycle:diff('next','prev'),cycleSecondary:diff('nextSecondary','prevSecondary'),
        fire:edges.has('fire'),secondary:edges.has('secondary'),boost:edges.has('boost')};
      for(let n=1;n<=13;n++){
        if(edges.has('slot'+n))cmd.select=n;
        if(edges.has('secondary'+n))cmd.selectSecondary=n;
      }
      if(fleet){
        const set=new Set(fleetKeys.filter(name=>edges.has(name)));
        for(const [name,order] of Object.entries(padOrders))if(edges.has(name))set.add(order);
        if(set.size)cmd.fleet=[...set];
        cmd.cycle=cmd.cycleSecondary=0;
      }
      if(Object.values(cmd).some(Boolean))pending.push(cmd);
    }
    return pad;
  }
  const key=name=>Number(held.has(opts.keys[name]));
  function read(throttle=0) {
    const previous=sampled?.axes??{};
    const edge=pending.shift()??{};
    // A held level may extend an already dispatched press, never jump
    // ahead of its queued edge when several polls precede this tick.
    const active=k=>sampled?.held.has(k)&&!pending.some(next=>next[k]);
    // Absolute hardware uses the existing 0.8/s slew rate. Re-evaluate at
    // each tick, never snap the simulated throttle or write to the aircraft.
    const rate=key('faster')-key('slower')+(previous.throttle||0);
    const lever=previous.lever===undefined?0:Math.max(-1,Math.min(1,(previous.lever-throttle)*150));
    const factor=opts.sensitivity*.00002;
    const pitch=opts.inverted?-1:1;
    const input={
      pitch:(key('up')-key('down')+(previous.pitch||0))*pitch,
      yaw:Math.max(key('right'),key('yawRight'))-Math.max(key('left'),key('yawLeft'))+(previous.yaw||0),
      roll:key('bankRight')-key('bankLeft')+(previous.roll||0),
      throttle:rate||lever,
      dx:dx*factor, dy:dy*factor*pitch,
      fire:!!(tap||trigger||key('fire')||edge.fire||active('fire')),
      secondary:!!(altTap||secondary||key('secondary')||edge.secondary||active('secondary')),
      select:select||edge.select||0,selectSecondary:selectSecondary||edge.selectSecondary||0,
      cycle:cycle||edge.cycle||0,cycleSecondary:cycleSecondary||edge.cycleSecondary||0,
      boost:!!(key('boost')||edge.boost||active('boost')),
      level:opts.level,assist:opts.assist
    };
    if(industrial)for(const name of industrialKeys)input[name]=!!(key(name)||active(name));
    if(fleet){
      // The heavy pilot consumes these fields only in a capital battle.
      // The two shoulders together request precision. Releasing just one
      // must not send a full-strength roll through an active approach.
      if(helmReset){input.helmReset=true;helmReset=false;}
      if(!rate&&previous.lever!==undefined)input.lever=previous.lever;
      const left=active('bankLeft'),right=active('bankRight');
      if(left&&right)shoulderBrake=true;
      if(!left&&!right)shoulderBrake=false;
      if(shoulderBrake&&Math.abs(previous.roll)===1&&
         (previous.roll<0?left:right))input.helmRoll=key('bankRight')-key('bankLeft');
      if(key('brake')||active('brake')||(left&&right))input.brake=true;
      // A command chosen on the map enters after the flight re-arms. Do
      // not flush keyboard orders when there is no connected controller.
      const commands=new Set(edge.fleet);
      if(orders.length)commands.add(orders.shift());
      if(commands.size)input.fleet=[...commands];
    }
    dx=dy=0;
    tap=altTap=false;
    select=selectSecondary=cycle=cycleSecondary=0;
    return input;
  }
  return {read,poll,resetPad,setPlaying,enqueueFleet,bind:fn=>{capture=fn;}};
}
