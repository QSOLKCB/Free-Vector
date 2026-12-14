import {PilotReader,getPads} from './pilot-devices.js';

export const defaults = {
  up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight',
  bankLeft:'KeyA', bankRight:'KeyD', faster:'KeyW', slower:'KeyS',
  yawLeft:'KeyQ', yawRight:'KeyE', fire:'Space', boost:'ShiftLeft', camera:'KeyV', map:'KeyM', port:'KeyN',
  prev:'BracketLeft',next:'BracketRight',
  secondary:'KeyF', alternate:'KeyX', photo:'KeyP', hud:'KeyH',
  ...Object.fromEntries(Array.from({length:7},(_,i)=>['slot'+(i+1),'Digit'+(i+1)]))
};
export const labels = {
  up:'Pitch up',down:'Pitch down',left:'Turn left',right:'Turn right',bankLeft:'Roll left',bankRight:'Roll right',
  faster:'Throttle up',slower:'Throttle down',yawLeft:'Yaw left',yawRight:'Yaw right',
  fire:'Primary fire',boost:'Afterburner',camera:'Camera',map:'Map', port:'Next port (freelance)',
  prev:'Previous weapon',next:'Next weapon',
  secondary:'Secondary fire',alternate:'Assign secondary (hold)',photo:'Photo mode',hud:'Show / hide HUD',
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

export function inputs(canvas,opts,action) {
  const held=new Set();
  let dx=0,dy=0,trigger=false,tap=false,own=false,playing=false;
  let capture=null, secondary=false, altTap=false, select=0, selectSecondary=0, cycle=0, cycleSecondary=0;
  const reader=new PilotReader();
  let sampled=null;
  const pending=[];
  function resetPad(){
    reader.reset();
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
  function setPlaying(value) {
    playing=value;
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
    const pad=reader.sample(getPads(),context,now);
    if(!pad.armed){
      sampled=null;
      pending.length=0;
      return null;
    }
    if(pad.held.size||playing&&Object.values(pad.axes).some(v=>v))document.body?.classList.add('pad-active');
    if(context!=='flight'||!playing)return pad;
    sampled=pad;
    const edges=pad.pressed;
    for(const name of ['pause','map','photo','camera','hud','port']){
      if(edges.has(name)){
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
    dx=dy=0;
    tap=altTap=false;
    select=selectSecondary=cycle=cycleSecondary=0;
    return input;
  }
  return {read,poll,resetPad,setPlaying,bind:fn=>{capture=fn;}};
}
