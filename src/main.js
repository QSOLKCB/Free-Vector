import { airReport, windLevel } from './atmosphere.js';
import { createView } from './view.js';
import { createGame, createClock, step, HZ } from './sim.js';
import { inputs, shortKey } from './controls.js';
import { instruments } from './hud.js';
import { opts, preferences } from './settings.js';
import { ACTIVITIES } from './expedition.js';
import { STAGES, STORY, SCENARIOS, nextStage } from './living.js';
import { arcadeRecords } from './records.js';
import { OPERATIONS } from './sorties.js';
import { photoControls } from './photo.js';
import { REGIONS } from './atlas.js';
import { labEnabled, currentProfile, showLab } from './lab.js';
import { createDiagnostics } from './diagnostics.js';
import { FlightAudio } from './audio.js';

const $=id=>document.getElementById(id);
const records=arcadeRecords();
let launchOptions={}, accolade='', titleActive=false;
let screen='home', modalFrom='home', cockpit=false, muted=false;
let cinematic=false, hudHidden=false, photoPending=false;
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
const diagnostics=createDiagnostics();
const photo=photoControls($('world'),opts,()=>{photoPending=true;},leavePhoto);
function notice(message){
  clearTimeout(timer);
  $('notice').hidden=!message;
  $('notice').textContent=message||'';
  if(message) timer=setTimeout(()=>notice(),3200);
}
function setScreen(next) {
  diagnostics.reset();
  if(screen==='photo'){
    photo.stop();
    photoPending=false;
  }
  if(screen==='map') hud.closeMap();
  $('options').replaceChildren();
  $('options').className='';
  $('actions').className='';
  controls.bind(null);
  screen=next;
  notice();
  $('home').hidden=next!=='home';
  $('overlay').hidden=['home','flying','photo'].includes(next);
  $('config').hidden=next!=='settings';
  $('hud').hidden=next==='flying'?hudHidden:next!=='map';
  controls.setPlaying(next==='flying');
  if(!inMenu()){
    titleActive=false;
    if(next!=='flying'&&next!=='result')audio.pause();
  }
}
function inMenu(){
  return ['home','briefing','catalogue','operations','instant'].includes(screen)||
    (screen==='settings'&&modalFrom==='home');
}
function titleMusic(){
  if(inMenu()&&!titleActive&&!document.hidden){
    audio.title();volume();
    titleActive=true;
  }
}
function hush(){
  titleActive=false;
  audio.pause();
}
// Music starts on a pilot gesture to respect browser autoplay policies.
document.addEventListener('pointerdown',titleMusic);
document.addEventListener('keydown',titleMusic);
window.addEventListener('blur',hush);
document.addEventListener('visibilitychange',()=>{if(document.hidden)hush();});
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
    if(label==='Personal best')k.id='best-score';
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
  launchOptions={};
  titleMusic();
}
function fly(){
  const fromPhoto=screen==='photo';
  clearTimeout(quiet);
  setScreen('flying');
  audio.start();volume();
  audio.cue('menu');
  if(!fromPhoto) clock.reset();
  last=performance.now();
}
function launch(mode,options={},seed=opts.seed){
  launchOptions={...options};
  accolade='';
  game=createGame(seed,mode,{...launchOptions,profile:currentProfile()});
  view.reset();hud.reset();
  hudHidden=false;
  cinematic=opts.camera==='cinematic';
  cockpit=opts.camera==='cockpit';
  fly();
}
const trials={
  cloudbreak:['Cloudbreak','Follow nine gates out of the Rift. Climb through the cloud deck to 6,100 m, turn down at Zenith and dive back through the weather.'],
  cavern:['Glasswing Bore','Experimental course · Fly through the south portal at 300 m. Keep to the lit centreline through the crystal chamber and exit through the north portal. The roof, rails and walls are solid.']
};
function expeditions(){
  panel('catalogue','Cinder Reach   /   Field operations','Expeditions',
    'Fly through gates in order or scan survey points on approach. For armed sorties, choose Combat operations.',
    [...Object.entries(ACTIVITIES).map(([id,[name]])=>[name,()=>briefing(id),'course-'+id]),
      ...Object.entries(trials).map(([id,[title]])=>[title,()=>briefing(id),id]),
      ['Combat operations',operations,'combat'],['Main menu',home]]);
  $('actions').classList.add('courses','expeditions');
  for(const [id,label] of [['cloudbreak','09 GATES   /   UPPER AIR'],['cavern','07 GATES   /   EXPERIMENT']]){
    const tag=document.createElement('small');
    tag.textContent=label;
    $(id).prepend(tag);
  }
  const meta=['09 GATES   /   RIFT','11 GATES   /   IRON','05 SCANS   /   CROSS-COUNTRY','04 SCANS   /   GLASS'];
  for(const [i,id] of Object.keys(ACTIVITIES).entries()){
    const label=document.createElement('small');
    label.textContent=meta[i];
    $('course-'+id).prepend(label);
  }
}
function operations(){
  panel('operations','Cinder Reach  /  Kestrel 07','Combat',
    'The Pulse Cannon never runs dry. Fly through glowing supply rings to expand your loadout.',
    [...Object.entries(OPERATIONS).map(([id,[name]])=>[name,()=>briefing(id),'op-'+id]),['Back',expeditions]]);
  $('actions').classList.add('courses','operations');
  const sectors={hammer:'Iron Plateau',strike:'Ashlands',assault:'Great Rift',lab:'Practice range',roam:'Open sector'};
  for(const id of Object.keys(OPERATIONS)){
    const label=document.createElement('small');
    label.textContent=sectors[id];
    $('op-'+id).prepend(label);
  }
}
function dropDown(title,id,choices,value){
  const row=document.createElement('label');
  row.className='departure';
  const menu=document.createElement('select');
  menu.id=id;
  for(const [v,name] of choices)menu.add(new Option(name,v));
  if(value!==undefined)menu.value=value;
  row.append(title,menu);
  $('options').append(row);
  return menu;
}
const densities=[['frontier','Frontier'],['hostile','Hostile'],['warzone','Warzone']];
function weaponsGuide(){
  return [
    ['Primary / secondary','LMB or '+key('fire')+'  /  RMB or '+key('secondary')],
    ['Select primary / secondary','1–7  /  '+key('alternate')+' + 1–7'],
    ['Camera / photo mode',key('camera')+'  /  '+key('photo')],
    ['Tactical map / pause',key('map')+'  /  Esc']
  ];
}
function airOptions(course=false){
  const layer=course?null:dropDown('Airspace','airspace',[
    ['surface','Surface · 12 km sky'],['cloud','Cloud deck · 2,900 m'],
    ['upper','Upper air · 7,600 m'],['archive','FV-004 original · 4 km sky']]);
  const handling=dropDown('Flight profile','handling',[
    ['fv004','FV-004 · fixed speeds'],['classic-v1','Classic Atmospheric']]);
  const density=$('density'),patrols=$('patrols');
  function sync(){
    const peaceful=density?.value==='peaceful';
    const oldTraffic=patrols&&!peaceful&&patrols.value==='classic';
    if(patrols)patrols.parentElement.hidden=peaceful;
    if(layer)layer.parentElement.hidden=!!oldTraffic;
    handling.parentElement.hidden=!!oldTraffic||layer?.value==='archive';
  }
  for(const control of [layer,density,patrols])if(control)control.onchange=sync;
  sync();
}
function selectedAir(){
  const handling=$('handling');
  if(!handling||handling.parentElement.hidden)return undefined;
  return {handling:handling.value,departure:$('airspace')?.value??'surface'};
}
function customBattle(){
  const [title]=SCENARIOS.custom;
  panel('briefing','Instant combat   /   Simulation',title,
    'Choose a formation and a win condition. Pulse is always available and never runs out.',
    [['Take off',()=>{
      const val=id=>$(id).value;
      launch('instant',{scenario:'custom',atmosphere:selectedAir(),start:val('start-region'),density:val('density'),
        friends:+val('friends'),foes:+val('foes'),family:val('family'),loadout:val('loadout'),
        ammo:+val('ammo'),victory:val('victory'),seconds:+val('seconds')});
    },'launch'],['Back',instant]]);
  $('options').className='custom';
  const count=(start,n)=>Array.from({length:n},(_,i)=>[start+i,start+i]);
  dropDown('Region','start-region',Object.entries(REGIONS));
  dropDown('Difficulty','density',densities);
  airOptions();
  dropDown('Friendly fighters','friends',count(0,6),2);
  dropDown('Hostile fighters','foes',count(1,8),4);
  dropDown('Hostile family','family',[['mixed','Mixed wing'],['scout','Wisp'],['interceptor','Razor'],['heavy','Anvil'],['guardian','Warden']]);
  dropDown('Weapons','loadout',[['standard','Standard'],['pulse','Pulse only'],['full','Full arsenal']]);
  dropDown('Ammunition','ammo',[25,50,100].map(n=>[n,n+'%']),100);
  dropDown('Time limit','seconds',[30,60,120,180].map(n=>[n,n+' s']),120);
  dropDown('Victory','victory',[['clear','Clear all hostiles'],['survive','Survive the timer'],['score','3 team kills or all if fewer']]);
}
function instant(){
  const choices=Object.entries(SCENARIOS);
  panel('instant','Cinder Reach   /   Quick play','Instant combat',
    'Select a sortie to launch. Choose Custom Battle to set the rules.',
    [...choices.map(([id,[title]])=>[title,
      id==='custom'?customBattle:()=>launch('instant',{scenario:id}),'quick-'+id]),['Main menu',home]]);
  $('actions').classList.add('courses','quick');
  for(const [id,[,description]] of choices){
    const label=document.createElement('small');
    label.textContent=description;
    $('quick-'+id).append(label);
  }
}
function narrative(mode){
  const arcade=mode==='arcade';
  const [title,brief]=arcade?STAGES[0]:STORY;
  const guide=weaponsGuide();
  if(arcade)guide.unshift(['Personal best',records.read()]);
  panel('briefing',arcade?'Arcade   /   Stage 1 of 5':'Story   /   Chapter 01',title,brief,
    [[arcade?'Start arcade':'Begin chapter',()=>launch(mode,arcade?{stage:1,carry:0}:{}),'launch'],['Main menu',home]],guide);
}
function briefing(mode,from){
  const free=mode==='free', training=mode==='training';
  const combat=OPERATIONS[mode];
  const [title,brief]=combat??trials[mode]??ACTIVITIES[mode]??(training?
    ['First flight','Destroy five orange drones in 2 min 30 sec. Hold fire for three hits per drone. Follow the amber arrow if a target slips behind you.']:
    ['Free flight','Cross the clouds at 2,300–3,500 m. Classic Atmospheric rewards low passes with extra speed. Choose Peaceful for a quiet flight.']);
  panel('briefing','Cinder Reach  /  Kestrel 07',title,brief,
    [['Take off',()=>{
       const density=$('density')?.value;
       const active=free&&density!=='peaceful'&&$('patrols').value==='living';
       launch(active?'living':mode,{atmosphere:selectedAir(),start:$('start-region')?.value,rangeHP:Number($('range-hp')?.value??12),density});
     },'launch'],
     ...(training?[['Weapons lab',()=>briefing('lab',()=>briefing('training')),'academy-lab'],
       ['FV-001 original range',()=>launch('legacy'),'legacy']]:[]),
     ['Back',from??(combat?operations:free||training?home:expeditions)]],combat||free?weaponsGuide():[
      ['Steer','Mouse or arrows'],['Throttle / roll',key('faster')+' '+key('slower')+'  /  '+key('bankLeft')+' '+key('bankRight')],
      [training?'Pulse cannon':'Chart waypoint',training?'LMB or '+key('fire'):'Click map'],['Afterburner',key('boost')],
      ['View / map / pause',key('camera')+'  /  '+key('map')+'  /  Esc']
    ]);
  if(trials[mode])airOptions(true);
  if(free)$('options').className='custom';
  if(free||mode==='roam')dropDown('Departure','start-region',Object.entries(REGIONS));
  if(free||combat&&mode!=='lab'){
    dropDown('Encounters','density',[['peaceful','Peaceful'],...densities],'frontier');
    if(free){
      dropDown('Traffic','patrols',[['living','Living world'],['classic','FV-003 patrols']]);
      airOptions();
    }
  }
  if(mode==='lab')dropDown('Target durability','range-hp',[4,12,40,200].map(n=>[n,n+' HP']),12);
}
function configure(){
  modalFrom=screen;
  panel('settings','Flight deck','Settings','',[['Done',back,'done']]);
  settings();
  if(labEnabled){
    const btn=document.createElement('button');
    btn.textContent='Flight lab';btn.id='lab';
    btn.onclick=()=>{controls.bind(null);showLab();};
    $('actions').append(btn);
  }
}
function back(){
  if(screen==='settings'&&modalFrom==='pause') pause();
  else if(screen==='map') pause();
  else home();
}
const restart=()=>launch(game.ruleset?game.mode:'legacy',launchOptions,game.seed);
function openPhoto(){
  clearTimeout(quiet);
  setScreen('photo');
  $('photo-hide').textContent='Hide · '+key('hud');
  $('photo-exit').textContent=(game.status==='flying'?'Resume':'Results')+' · '+key('photo');
  photo.start();
}
function renderPhoto(){
  view.draw(game,opts,false,game.tick/HZ,false,false,photo.state);
  photoPending=false;
}
function leavePhoto(){
  if(game.status==='flying') fly();
  else result();
}
$('photo-save').onclick=()=>{
  // Read the WebGL canvas in the render task. Neither toolbar nor HUD
  // is composited into it, and the renderer needn't retain back buffers.
  const button=$('photo-save');
  const filename='Free-Vector-'+game.seed+'-'+game.tick+'.png';
  button.disabled=true;
  renderPhoto();
  $('world').toBlob(blob=>{
    button.disabled=false;
    if(!blob){notice('Image unavailable. Try a lower graphics setting.');return;}
    const link=document.createElement('a');
    link.download=filename;
    link.href=URL.createObjectURL(blob);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  },'image/png');
};
function pause(){
  panel('pause','Cinder Reach  /  '+game.seed,'Flight paused','',
    [['Resume',fly,'resume'],['Restart',restart,'restart'],['Photo mode',openPhoto,'photo'],['Settings',configure],['Main menu',home]]);
}
function result(){
  const won=game.status==='won',c=game.combat;
  const live=game.living,arcade=game.mode==='arcade',next=arcade?nextStage(game):null;
  const title=live?.title??OPERATIONS[game.mode]?.[0]??trials[game.mode]?.[0]??ACTIVITIES[game.mode]?.[0]??
    (game.mode==='training'?'First flight  /  Training':'Cinder Reach  /  Free flight');
  const score=[['Flight time',(game.tick/HZ).toFixed(2)+' s']];
  if(game.targets.length)score.push(['Drones destroyed',game.targets.filter(t=>!t.hp).length+' / 5']);
  if(game.route?.length)score.push([game.route[0].normal?'Gates':'Scans',game.progress+' / '+game.route.length]);
  if(live){
    score.push(['Your kills',live.destroyed]);
    if(live.arrivals)score.push(['Safe arrivals',live.arrivals]);
    if(arcade){
      if(live.bonus)score.push([live.bonus,live.bonusWon?'Earned':'Missed']);
      score.push(['Run score',live.score],['Personal best',records.read()]);
    }
  }else{
    if(c)score.push(c.total?['Objectives destroyed',c.destroyed+' / '+c.total]:['Destroyed',c.kills]);
    if(c?.airKills!==undefined)score.push(['Patrols down',c.airKills]);
    score.push(['World seed',game.seed]);
  }
  const heading=!won?'Flight ended':arcade?(next?'Stage clear':'Arcade complete'):'Mission complete';
  const actions=[[arcade?'Replay stage':'Fly again',restart,'restart'],['Photo mode',openPhoto,'photo'],['Main menu',home]];
  if(next)actions.unshift(['Next · '+STAGES[next.stage-1][0],()=>launch('arcade',next,game.seed),'next']);
  if(game.mode==='instant')actions.splice(1,0,['Other sorties',()=>{home();instant();}]);
  const notes=[game.reason,accolade,next?STAGES[next.stage-1][1]:live?.debrief];
  panel('result',arcade?'Arcade   /   Stage '+live.stage+'   /   '+title:title,
    heading,notes.filter(Boolean).join(' · '),actions,score);
  quiet=setTimeout(()=>audio.pause(),1900);
}
function action(name){
  if(document.querySelector('dialog[open]')) return;
  if(screen==='photo'&&name==='escape')return game.status==='flying'?pause():result();
  if(screen==='map'&&(name==='escape'||name==='pause'||name==='map')) return pause();
  if(screen!=='flying'){
    if(name==='escape'&&screen!=='home'&&screen!=='pause') back();
    return;
  }
  switch(name){
    case 'escape': case 'pause': pause(); break;
    case 'camera': {
      const wasCockpit=cockpit;
      cockpit=!cockpit&&!cinematic;
      cinematic=wasCockpit;
      break;
    }
    case 'hud': hudHidden=!hudHidden;$('hud').hidden=hudHidden;break;
    case 'photo': openPhoto();break;
    case 'map':
      setScreen('map');
      $('overlay').hidden=true;
      hud.map(game);
      break;
    case 'unlocked': notice('Mouse free · Click to capture or use the arrow keys');
  }
}
$('story').onclick=()=>narrative('story');
$('arcade').onclick=()=>narrative('arcade');
$('instant').onclick=instant;
$('expeditions').onclick=expeditions;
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
  if(e.defaultPrevented||document.querySelector('dialog[open]'))return;
  if(screen==='map'&&e.code===opts.keys.map&&!e.repeat)pause();
  // Keep native Tab focus and select controls. Arrows also navigate the
  // title and the two-column sortie screens for keyboard-only pilots.
  const title=screen==='home';
  if(!title&&!['catalogue','operations','instant'].includes(screen))return;
  const buttons=[...document.querySelectorAll(title?'#home nav button':'#actions button')];
  const current=buttons.indexOf(document.activeElement);
  if(title&&current<0&&e.code==='Enter'&&document.activeElement===document.body&&!e.repeat){
    e.preventDefault();
    buttons[0].click();
    return;
  }
  const stride=title?1:2;
  const amount={ArrowDown:stride,ArrowUp:-stride,ArrowLeft:-1,ArrowRight:1}[e.code];
  if(!amount)return;
  e.preventDefault();
  const index=(Math.max(current,0)+amount+buttons.length)%buttons.length;
  buttons[index].focus();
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
  atmosphere:airReport(game),ruleset:game.ruleset??1,seed:game.seed,region:game.terrain.region?.(game.pos[0],game.pos[2]),
  clearance:game.pos[1]-game.terrain.height(game.pos[0],game.pos[2]),
  progress:game.progress,route:structuredClone(game.route??[]),waypoint:structuredClone(game.waypoint??null),
  visited:[...(game.visited??[])],discovered:[...(game.discovered??[])],
  living:structuredClone(game.living??null),combat:structuredClone(game.combat??null),projectiles:structuredClone(game.shots),
  photo:structuredClone(photo.state),cinematic,hudHidden,
  targets:game.targets.map(t=>({hp:t.hp,pos:[...t.pos]})),cockpit,quality:opts.quality,stats:view.stats()
});
function tick(){
  if(game.status!=='flying') return;
  step(game,controls.read());
  for(const e of game.events){
    audio.cue(e.type,e,game);
    view.event(e,game.tick,game);
    hud.event(e,game.tick);
  }
}
function frame(now) {
  const dt=Math.max(0,(now-last)/1000);
  last=now;
  if(dt>0) fps=fps*.93+.07/dt;
  if(screen==='flying') controls.poll();
  if(screen==='flying') {
    const start=performance.now(),before=game.tick;
    clock.advance(dt,tick);
    const simMs=performance.now()-start;
    const [x,y,z]=game.pos;
    audio.update(game.speed,game.boosting,y-game.terrain.height(x,z),game,game.profile,game.atmosphere?windLevel(y):1);
    view.draw(game,opts,false,game.tick/HZ,cockpit,cinematic);
    if(hud.draw(game,view.camera,cockpit,opts,fps)) audio.cue('warning');
    diagnostics.frame(now,game.tick-before,simMs,view.stats);
    if(game.status!=='flying'){
      accolade=records.record(game);
      result();
    }
  } else if(screen==='photo'){
    if(photoPending)renderPhoto();
  } else if(inMenu()) {
    view.draw(game,opts,true,now/1000,false);
  }
  requestAnimationFrame(frame);
}
window.addEventListener('resize',()=>{
  if(screen==='photo')photoPending=true;
  if(screen==='map') hud.map(game);
  if(['pause','result','map'].includes(screen)) view.draw(game,opts,false,game.tick/HZ,cockpit,cinematic);
});
setScreen('home');
frame(performance.now());
for(const b of document.querySelectorAll('#home nav button'))b.disabled=false;
