import { createView } from './view.js';
import { createGame, createClock, step, HZ } from './sim.js';
import { inputs, shortKey } from './controls.js';
import { instruments } from './hud.js';
import { opts, preferences } from './settings.js';
import { FlightAudio } from './audio.js';

const $=id=>document.getElementById(id);
let screen='home', modalFrom='home', cockpit=false, muted=false;
let game=createGame(opts.seed), last=0, timer=0, quiet=0, fps=0;
const clock=createClock(), audio=new FlightAudio();
const controls=inputs($('world'),opts,action);
const hud=instruments($('hud'));
const volume=()=>audio.volume(muted?0:opts.master/100,opts.effectsVol/100,opts.music/100);
const settings=preferences(controls,volume,notice);
const key=name=>shortKey(opts.keys[name]);
let view;
try { view=createView($('world')); }
catch(e) {
  $('notice').textContent='WebGL 2 unavailable. Enable graphics acceleration and reopen the game.';
  throw e;
}
function notice(message){
  clearTimeout(timer);
  $('notice').hidden=!message;
  $('notice').textContent=message||'';
  if(message) timer=setTimeout(()=>notice(),3200);
}
function setScreen(next) {
  controls.bind(null);
  screen=next;
  notice();
  $('home').hidden=next!=='home';
  $('overlay').hidden=['home','flying'].includes(next);
  $('config').hidden=next!=='settings';
  $('hud').hidden=next!=='flying'&&next!=='map';
  controls.setPlaying(next==='flying');
  if(next!=='flying'&&next!=='result') audio.pause();
}
function panel(next,kicker,title,brief,actions,guide=[]) {
  setScreen(next);
  $('eyebrow').textContent=kicker;
  $('heading').textContent=title;
  $('brief').textContent=brief;
  $('brief').hidden=!brief;
  $('guide').replaceChildren();
  for(const [label,value] of guide){
    const row=document.createElement('div');
    const k=document.createElement('kbd');
    k.textContent=value;
    row.append(label,k);
    $('guide').append(row);
  }
  $('actions').replaceChildren();
  for(const [i,[label,fn,id]] of actions.entries()){
    const b=document.createElement('button');
    if(!i) b.className='primary';
    b.textContent=label;
    if(id) b.id=id;
    b.onclick=fn;
    $('actions').append(b);
  }
  $('actions').firstChild.focus({preventScroll:true});
  document.querySelector('.panel').scrollTop=0;
}
function home(){
  clearTimeout(quiet);
  setScreen('home');
  view.reset();hud.reset();
  game=createGame(opts.seed);
}
function fly(){
  clearTimeout(quiet);
  setScreen('flying');
  audio.start();volume();
  audio.cue('menu');
  clock.reset();
  last=performance.now();
}
function launch(mode,seed=opts.seed){
  game=createGame(seed,mode);
  view.reset();hud.reset();
  cockpit=opts.camera==='cockpit';
  fly();
}
function briefing(mode){
  const training=mode==='training';
  panel('briefing','Cinder Reach  /  Kestrel 07',training?'First flight':'Free flight',
    training?'Destroy five orange drones in 2 min 30 sec. Hold fire for three hits per drone. Follow the amber arrow if a target slips behind you.':
      'Explore the canyon without a timer or targets. Watch the altimeter and turn back at the flight boundary. Hard impacts end the flight.',
    [['Take off',()=>launch(mode),'launch'],['Back',home]],[
      ['Steer','Mouse or arrows'],['Throttle / roll',key('faster')+' '+key('slower')+'  /  '+key('bankLeft')+' '+key('bankRight')],
      ['Pulse cannon','LMB or '+key('fire')],['Afterburner',key('boost')],
      ['View / map / pause',key('camera')+'  /  '+key('map')+'  /  Esc']
    ]);
}
function configure(){
  modalFrom=screen;
  panel('settings','Flight deck','Settings','',[['Done',back,'done']]);
  settings();
}
function back(){
  if(screen==='settings'&&modalFrom==='pause') pause();
  else if(screen==='map') pause();
  else home();
}
const restart=()=>launch(game.mode,game.seed);
function pause(){
  panel('pause','Cinder Reach  /  '+game.seed,'Flight paused','',
    [['Resume',fly,'resume'],['Restart',restart,'restart'],['Settings',configure],['Main menu',home]]);
}
function result(){
  const won=game.status==='won';
  panel('result',game.mode==='training'?'First flight  /  Training':'Cinder Reach  /  Free flight',
    won?'Mission complete':'Flight ended',game.reason,
    [['Fly again',restart,'restart'],['Main menu',home]],
    [['Flight time',(game.tick/HZ).toFixed(2)+' s'],...(game.targets.length?[['Drones destroyed',game.targets.filter(t=>!t.hp).length+' / 5']]:[]),['World seed',game.seed]]);
  quiet=setTimeout(()=>audio.pause(),1900);
}
function action(name){
  if(screen==='map'&&(name==='escape'||name==='pause'||name==='map')) return pause();
  if(screen!=='flying'){
    if(name==='escape'&&screen!=='home'&&screen!=='pause') back();
    return;
  }
  switch(name){
    case 'escape': case 'pause': pause(); break;
    case 'camera': cockpit=!cockpit; break;
    case 'map':
      setScreen('map');
      $('overlay').hidden=true;
      hud.map(game);
      break;
    case 'unlocked': notice('Mouse free · Click to capture or use the arrow keys');
  }
}
$('training').onclick=()=>briefing('training');
$('free').onclick=()=>briefing('free');
$('settings').onclick=configure;
$('mute').onclick=()=>{
  muted=!muted;
  $('mute').classList.toggle('off',muted);
  $('mute').setAttribute('aria-pressed',String(muted));
  volume();
};
$('full').onclick=async()=>{
  try {
    if(document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { notice('Use the browser fullscreen shortcut'); }
};
document.addEventListener('keydown',e=>{
  if(screen==='map'&&!e.defaultPrevented&&e.code===opts.keys.map&&!e.repeat) pause();
});
$('world').addEventListener('webglcontextlost',e=>{
  e.preventDefault();
  if(screen==='flying') pause();
  notice('Display interrupted. Reload to reinitialise WebGL.');
});
window.addEventListener('pagehide',()=>audio.dispose());

// Snapshot only. The browser harness can observe a flight but cannot set its state.
window.flightReport=()=>({
  screen,tick:game.tick,pos:[...game.pos],q:[...game.q],speed:game.speed,boosting:game.boosting,
  mode:game.mode,shield:game.shield,shots:game.shots.length,reason:game.reason,throttle:game.throttle,fuel:game.fuel,status:game.status,
  targets:game.targets.map(t=>({hp:t.hp,pos:[...t.pos]})),cockpit,quality:opts.quality,stats:view.stats()
});
function tick(){
  if(game.status!=='flying') return;
  step(game,controls.read());
  for(const e of game.events){
    audio.cue(e.type);
    view.event(e,game.tick);
    hud.event(e,game.tick);
  }
}
function frame(now) {
  const dt=Math.max(0,(now-last)/1000);
  last=now;
  if(dt>0) fps=fps*.93+.07/dt;
  if(screen==='flying') controls.poll();
  if(screen==='flying') {
    clock.advance(dt,tick);
    const [x,y,z]=game.pos;
    audio.update(game.speed,game.boosting,y-game.terrain.height(x,z));
    view.draw(game,opts,false,game.tick/HZ,cockpit);
    if(hud.draw(game,view.camera,cockpit,opts,fps)) audio.cue('warning');
    if(game.status!=='flying') result();
  } else if(screen==='home'||screen==='briefing'||(screen==='settings'&&modalFrom==='home')) {
    view.draw(game,opts,true,now/1000,false);
  }
  requestAnimationFrame(frame);
}
window.addEventListener('resize',()=>{
  if(screen==='map') hud.map(game);
  if(['pause','result','map'].includes(screen)) view.draw(game,opts,false,game.tick/HZ,cockpit);
});
setScreen('home');
frame(performance.now());
$('training').disabled=$('free').disabled=false;
