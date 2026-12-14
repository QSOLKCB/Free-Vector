export const defaults = {
  up:'ArrowUp', down:'ArrowDown', left:'ArrowLeft', right:'ArrowRight',
  bankLeft:'KeyA', bankRight:'KeyD', faster:'KeyW', slower:'KeyS',
  yawLeft:'KeyQ', yawRight:'KeyE', fire:'Space', boost:'ShiftLeft', camera:'KeyV', map:'KeyM', port:'KeyN',
  secondary:'KeyF', alternate:'KeyX', photo:'KeyP', hud:'KeyH',
  ...Object.fromEntries(Array.from({length:7},(_,i)=>['slot'+(i+1),'Digit'+(i+1)]))
};
export const labels = {
  up:'Pitch up',down:'Pitch down',left:'Turn left',right:'Turn right',bankLeft:'Roll left',bankRight:'Roll right',
  faster:'Throttle up',slower:'Throttle down',yawLeft:'Yaw left',yawRight:'Yaw right',
  fire:'Primary fire',boost:'Afterburner',camera:'Camera',map:'Map', port:'Next port (freelance)',
  secondary:'Secondary fire',alternate:'Assign secondary (hold)',photo:'Photo mode',hud:'Show / hide HUD',
  ...Object.fromEntries(Array.from({length:7},(_,i)=>['slot'+(i+1),'Select slot '+(i+1)]))
};
export const shortKey = code => code.replace(/^Key|^Digit|^Arrow/,'').replace(/^ShiftLeft$/,'Shift');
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
  let dx=0,dy=0,trigger=false,tap=false,own=false,previous={},playing=false,padSafe=false;
  let capture=null, secondary=false, altTap=false, select=0, selectSecondary=0, cycle=0, cycleSecondary=0;
  function clearTriggers() {
    trigger=tap=secondary=altTap=false;
  }
  function clear() {
    held.clear();
    dx=dy=0;
    clearTriggers();
    padSafe=false;
    select=selectSecondary=cycle=cycleSecondary=0;
    previous={};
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
    if(value) lock();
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
  function poll() {
    const device=Array.from(navigator.getGamepads?.() || []).find(p=>p?.mapping==='standard');
    const pad=padInput(device);
    const heldButton=i=>!!device?.buttons[i]?.pressed;
    pad.secondary=heldButton(2);
    pad.cycle=Number(heldButton(15))-Number(heldButton(14));
    pad.cycleSecondary=Number(heldButton(12))-Number(heldButton(13));
    if(previous.cycle===0) cycle=pad.cycle||cycle;
    if(previous.cycleSecondary===0) cycleSecondary=pad.cycleSecondary||cycleSecondary;
    if(device&&!previous.connected) padSafe=false;
    pad.connected=!!device;
    if(!pad.fire&&!pad.secondary&&!pad.boost) padSafe=true;
    for(const k of ['camera','map','pause']){
      if(pad[k]&&!previous[k]&&previous[k]!==undefined) action(k);
    }
    if(playing) previous=pad;
  }
  const key=name=>Number(held.has(opts.keys[name]));
  function read() {
    const factor=opts.sensitivity*.00002;
    const pitch=opts.inverted?-1:1;
    const input={
      pitch:(key('up')-key('down')+(previous.pitch||0))*pitch,
      yaw:Math.max(key('right'),key('yawRight'))-Math.max(key('left'),key('yawLeft'))+(previous.yaw||0),
      roll:key('bankRight')-key('bankLeft')+(previous.roll||0),
      throttle:key('faster')-key('slower')+(previous.throttle||0),
      dx:dx*factor, dy:dy*factor*pitch,
      fire:!!(tap||trigger||key('fire')||(padSafe&&previous.fire)),
      secondary:!!(altTap||secondary||key('secondary')||(padSafe&&previous.secondary)),
      select,selectSecondary,cycle,cycleSecondary,
      boost:!!(key('boost')||(padSafe&&previous.boost)),
      level:opts.level,assist:opts.assist
    };
    dx=dy=0;
    tap=altTap=false;
    select=selectSecondary=cycle=cycleSecondary=0;
    return input;
  }
  return {read,poll,setPlaying,bind:fn=>{capture=fn;}};
}
