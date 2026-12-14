// A photo owns only camera parameters. The caller retains the last completed
// flight tick. No timers, game commands, cloned world or simulation step.
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
export function photoDefaults(fov=62){
  return {yaw:0,pitch:12,distance:40,fov:clamp(fov,22,100),hidden:false};
}
export function orbit(p,dx,dy){
  p.yaw=((p.yaw+dx)%360+360)%360;
  p.pitch=clamp(p.pitch+dy,-89,89);
}

export function photoControls(canvas,opts,redraw,exit){
  const byId=id=>document.getElementById(id);
  const tools=byId('photo-tools'), fov=byId('photo-fov'), distance=byId('photo-distance');
  let state=null, drag=null;
  function refresh(){
    fov.value=state.fov;
    distance.value=state.distance;
    byId('photo-angle').value=state.fov+'°';
    byId('photo-arm').value=state.distance+' m';
    tools.hidden=state.hidden;
    document.body.classList.toggle('clean-frame',state.hidden);
    redraw();
  }
  function stopDrag(){
    if(drag&&canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag=null;
  }
  function change(f,d){
    state.fov=clamp(Math.round(f),22,100);
    state.distance=clamp(Math.round(d),16,480);
    refresh();
  }
  function reset(){
    state=photoDefaults(opts.fov);
    refresh();
  }
  function hide(){
    state.hidden=!state.hidden;
    refresh();
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!state||e.button!==0||drag) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  });
  canvas.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.id) return;
    orbit(state,(drag.x-e.clientX)*.32,(e.clientY-drag.y)*.32);
    drag.x=e.clientX;drag.y=e.clientY;
    refresh();
  });
  canvas.addEventListener('pointerup',e=>{if(e.pointerId===drag?.id) stopDrag();});
  canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===drag?.id) drag=null;});
  canvas.addEventListener('wheel',e=>{
    if(!state||e.ctrlKey||!e.deltaY) return;
    e.preventDefault();
    change(state.fov+Math.sign(e.deltaY)*3,state.distance);
  },{passive:false});
  window.addEventListener('blur',stopDrag);
  window.addEventListener('keydown',e=>{
    if(!state||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey) return;
    const code=e.code;
    if(code===opts.keys.photo||code===opts.keys.hud){
      e.preventDefault();
      e.stopImmediatePropagation();
      if(!e.repeat) code===opts.keys.photo?exit():hide();
      return;
    }
    if(e.target?.type==='range'&&code.startsWith('Arrow')) return;
    const increment=e.shiftKey?12:4;
    switch(code){
      case 'ArrowUp': orbit(state,0,increment);break;
      case 'ArrowDown': orbit(state,0,-increment);break;
      case 'ArrowLeft': orbit(state,-increment,0);break;
      case 'ArrowRight': orbit(state,increment,0);break;
      case 'KeyQ': change(state.fov,state.distance*1.13);break;
      case 'KeyE': change(state.fov,state.distance/1.13);break;
      case 'Equal': case 'NumpadAdd': change(state.fov-3,state.distance);break;
      case 'Minus': case 'NumpadSubtract': change(state.fov+3,state.distance);break;
      default:return;
    }
    e.preventDefault();
    if(code.startsWith('Arrow')) refresh();
  },true);
  fov.oninput=distance.oninput=()=>change(+fov.value,+distance.value);
  byId('photo-hide').onclick=hide;
  byId('photo-reset').onclick=reset;
  byId('photo-exit').onclick=()=>exit();
  return {
    get state(){return state;},
    start(){
      canvas.classList.add('orbit');
      reset();
    },
    stop(){
      stopDrag();
      state=null;
      tools.hidden=true;
      canvas.classList.remove('orbit');
      document.body.classList.remove('clean-frame');
    }
  };
}
