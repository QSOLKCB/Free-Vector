import {createObservatory} from './observatory-session.js';
import {showGuide,steeringKeys,weaponKeys} from './first-flight.js';
import {screening,showcaseMenu} from './showcase-screen.js';
import {campaignStatus} from './sovereignty.js';
import {OPERATIONS as CASES} from './sovereign-story.js';
import {createSortie,sortieTick,sortieProof} from './sovereign-flight.js';
import {campaignDisplay,flightTelemetry} from './sovereign-view.js';
import {createPassage,passageTick,passageReceipt} from './jump-flight.js';
import {jumpHud} from './jump-hud.js';
import {instruments as glass} from './spectacle-instruments.js';
import {SYSTEMS} from './stellar.js';
import {industrialTraffic} from './industry-traffic.js';
import {SCENARIOS as COURSES,createBattle,battleTick,battleOrder,dockingInfo} from './capital.js';
import {capitalHud} from './capital-hud.js';
import { newV3, transact } from './career.js';
import { frameReport } from './frames.js';
import {stepMenu} from './port-controls.js';
import { WORLDS } from './worlds.js';
import { PLANETS } from './planets.js';
import { cyclePort } from './career-flight.js';
import { createDesk } from './career-desk.js';
import { MISSIONS } from './under-missions.js';
import { depthClearance } from './depths.js';
import { journal, chapters, stages, beginRecord, recordInput, recording, replayRecord } from './flight-log.js';
import { airReport, windLevel } from './atmosphere.js';
import { createView } from './view.js';
import { createGame, createClock, step, HZ } from './sim.js';
import { inputs, shortKey } from './controls.js';
import { instruments } from './hud.js';
import { opts, preferences } from './settings.js';
import { ACTIVITIES } from './expedition.js';
import { STAGES, STORY, SCENARIOS, nextStage } from './living.js';
import { arcadeRecords } from './records.js';
import { ARSENAL } from './armoury.js';
import { OPERATIONS } from './sorties.js';
import { photoControls } from './photo.js';
import { REGIONS } from './atlas.js';
import { labEnabled, currentProfile, showLab } from './lab.js';
import { createDiagnostics } from './diagnostics.js';
import {SpectacleAudio} from './spectacle-audio.js';

const $=id=>document.getElementById(id);
const records=arcadeRecords(), book=journal();
let tape=null;
let launchOptions={}, accolade='', titleActive=false;
let screen='home', modalFrom='home', cockpit=false, muted=false;
let cinematic=false, hudHidden=false, photoPending=false;
let game=createGame(opts.seed), last=0, timer=0, quiet=0, fps=0;
const clock=createClock(), audio=new SpectacleAudio();
const controls=inputs($('world'),opts,action);
const hud=instruments($('hud'));
const volume=(sound=opts)=>{
  audio.configure(sound);
  audio.volume(muted?0:sound.master/100,sound.effectsVol/100,sound.music/100,sound.radioVol/100,sound.environmentVol/100);
};
window.spectacleSound=()=>audio.stats();
const settings=preferences(controls,volume,notice);
const key=name=>shortKey(opts.keys[name]);
let view,battle=null,sortie=null,lastSortie=null;
let passage=null,lastPassage=null,chartOrder=null;
let campaign=null,lastCampaign=null,demo=null;
const channel=campaignDisplay($('hud'),opts);
const starMap=jumpHud($('hud'),opts,order=>{
  if(screen!=='map'||!passage)return;
  fly();
  if(order)chartOrder=order;
},key);
const tactical=capitalHud($('hud'),opts,cmd=>{
  if(screen!=='map'||!battle)return;
  fly();
  if(cmd)controls.enqueueFleet(cmd);
});
try { view=createView($('world')); }
catch(e) {
  $('notice').textContent='WebGL 2 unavailable. Enable graphics acceleration and reopen the game.';
  throw e;
}
const diagnostics=createDiagnostics();
const photo=photoControls($('world'),opts,()=>{photoPending=true;},leavePhoto);
const desk=createDesk($('port'),{setScreen,home,launch,launchBattle,launchJump,launchSovereign,portSound:(tab,event)=>audio.port(tab,event),seed:()=>opts.seed,key,portKey:()=>key('port')});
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
  if(screen==='port')desk.close();
  if(screen==='map') (passage?starMap:battle?tactical:hud).closeMap();
  $('options').replaceChildren();
  $('options').className='';
  $('actions').className='';
  controls.bind(null);
  screen=next;
  notice();
  $('home').hidden=next!=='home';
  $('port').hidden=next!=='port';
  $('overlay').hidden=['port','home','flying','photo','observatory'].includes(next);
  $('config').hidden=next!=='settings';
  $('hud').hidden=next==='flying'?hudHidden:next!=='map';
  controls.setPlaying(next==='flying',!!(battle||passage||campaign),!campaign&&!passage&&!battle&&!!game.prospect);
  if(!inMenu()){
    titleActive=false;
    if(next!=='flying'&&next!=='result')audio.pause();
  }
}
function inMenu(){
  return ['home','briefing','catalogue','operations','instant'].includes(screen)||
    (screen==='handbook'&&modalFrom==='briefing')||
    (screen==='settings'&&modalFrom==='home');
}
function titleMusic(){
  audio.foreground();
  if(inMenu()&&!titleActive&&!document.hidden){
    audio.title();volume();
    titleActive=true;
  }
}
function hush(){
  titleActive=false;
  audio.background();
}
// Music starts on a pilot gesture to respect browser autoplay policies.
document.addEventListener('pointerdown',titleMusic);
document.addEventListener('keydown',titleMusic);
window.addEventListener('blur',()=>{
  if(screen==='observatory')lab.fail('Recording lost focus');
  hush();
});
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
  clearBattle();
  view.reset();hud.reset();
  game=createGame(opts.seed);
  launchOptions={};
  tape=null;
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
  clearBattle();
  launchOptions={...options};
  accolade='';
  game=createGame(seed,mode,{...launchOptions,profile:mode==='career'?undefined:currentProfile()});
  tape=!game.career&&game.under&&(labEnabled||chapters.includes(game.under.scenario))?beginRecord(game,launchOptions):null;
  prepareFlight();
}
// The observatory is a read-only consumer with a bounded history. It never
// supplies career actions, random draws or command inputs.
const ascensionLog=[];
function logAscent({type,id,from,to,name,amount,bounty,weapon,wreck,pos}){
  if(!game.orbit)return;
  if(ascensionLog.length>=160)ascensionLog.shift();
  ascensionLog.push({type,tick:game.tick,domain:game.orbit.domain,pos:game.pos.slice(),
    eventPos:pos?.slice(),id,from,to,name,amount,bounty,weapon,wreck,
    shield:game.shield,hull:game.combat.hull,kills:game.combat.airKills,speed:game.speed});
}
function prepareFlight(){
  ascensionLog.length=0;
  logAscent({type:'launch'});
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
      ['Combat operations',operations,'combat'],['Underground expeditions',depthMenu],['Main menu',home]]);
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
  const slots=weaponKeys(key);
  return [
    ['Primary / secondary','LMB or '+key('fire')+'  /  RMB or '+key('secondary')],
    ['Select primary / secondary',slots+'  /  '+key('alternate')+' + '+slots],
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
    if($('open-world')){
      $('open-world').hidden=$('tunnel-assist').parentElement.hidden=handling.parentElement.hidden;
    }
  }
  for(const control of [layer,density,patrols])if(control)control.onchange=sync;
  sync();
}
function selectedAir(){
  const handling=$('handling');
  if(!handling||handling.parentElement.hidden)return undefined;
  return {handling:handling.value,departure:$('airspace')?.value??'surface'};
}
const tunnelChoices=[['manual','Manual'],['classic','Classic Assist'],['guided','Guided Training']];
function resumeStory(){
  try{
    const saved=replayRecord(book.state().save,true);
    if(saved.game.under.scenario!==chapters[book.state().complete.length]||saved.tape.options.practice)
      throw Error('Inactive record');
    game=saved.game;
    tape=saved.tape;
    launchOptions={...tape.options};
    accolade='';
    prepareFlight();
    notice('Recorder restored · '+game.living.objective);
  }catch{notice('Unable to reproduce this checkpoint. Restart the chapter.');}
}
function exportTape(){
  const text=recording(game,tape);
  if(!text)return notice('Flight outside recorder limits');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));
  a.download='FV-005-'+game.under.scenario+'-'+game.tick+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
const resumeOption=()=>book.state().save?[['Resume Story checkpoint',resumeStory,'checkpoint']]:[];
const saveOption=()=>labEnabled&&tape?[['Export replay',exportTape,'export-tape']]:[];
const categories={story:'Story',arcade:'Arcade',instant:'Instant combat',expeditions:'Expeditions'};
function depthMenu(){
  const {complete,best}=book.state();
  panel('catalogue','Cinder Reach   /   Subsurface operations','The Underworld',
    'Story '+complete.length+' / 4   ·   Arcade best '+best.toLocaleString('en-AU')+'   ·   Pick a mission to read the flight brief.',
    [['Free flight · Mountain approaches',()=>deepBrief('free'),'deep-free'],
     ...resumeOption(),['Main menu',home]]);
  const grid=document.createElement('div');
  grid.className='depths';
  for(const [key,label] of Object.entries(categories)){
    const section=document.createElement('section');
    const header=document.createElement('small');
    header.textContent=label;
    section.append(header);
    for(const [id,m] of Object.entries(MISSIONS)){
      if(m.group!==key)continue;
      const b=document.createElement('button');
      b.textContent=(complete.includes(id)?'✓  ':'')+m.name;
      b.id='deep-'+id;
      b.onclick=()=>deepBrief(id);
      if(id===chapters[complete.length]||id==='run')b.className='active';
      section.append(b);
    }
    grid.append(section);
  }
  $('options').append(grid);
  $('deep-'+(chapters[complete.length]??'run')).focus({preventScroll:true});
}
function deepBrief(id,chain=null){
  const free=id==='free',m=MISSIONS[id],state=book.state();
  const practice=chain?.practice??(m?.group==='story'?id!==chapters[state.complete.length]:
    m?.group==='arcade'&&id!=='run');
  const title=free?'Mountain approaches':m.name;
  const label=free?'Free flight':categories[m.group]+'  /  '+REGIONS[m.region];
  panel('briefing',label+(practice?'  /  Practice':''),title,
    free?'Launch on final approach. Follow the lights, explore the lift shafts or fly on to another mountain. Peaceful keeps machinery in motion and the skies clear.':
      m.brief+(practice?' Practice leaves Story progress and episode records untouched.':''),
    [['Launch',()=>launch('underworld',{scenario:id,assist:$('tunnel-assist').value,
      atmosphere:selectedAir(),density:$('deep-density')?.value??'frontier',
      start:$('deep-region')?.value,carry:chain?.carry??0,practice},chain?.seed),'deep-launch'],
      ['The Underworld',depthMenu],['Main menu',home]],weaponsGuide());
  $('options').className='custom';
  if(free){
    dropDown('Mountain','deep-region',Object.entries(REGIONS));
    dropDown('Encounters','deep-density',[['peaceful','Peaceful'],...densities]);
  }
  dropDown('Tunnel steering','tunnel-assist',tunnelChoices,chain?.assist??'manual');
  airOptions(true);
  if(chain?.handling)$('handling').value=chain.handling;
}
function depthResults(actions,score,won){
  const u=game.under,id=u.scenario;
  const list=chapters.includes(id)?chapters:stages;
  const next=list.includes(id)?list[list.indexOf(id)+1]:null;
  if(stages.includes(id))score.push(['Episode score',game.living.score],['Personal best',book.state().best]);
  if(u.visits)score.push(['Portal crossings',u.visits]);
  if(won&&next){
    const chain={assist:u.assist,seed:game.seed,carry:game.living.score,
      handling:launchOptions.atmosphere?.handling,practice:launchOptions.practice};
    actions.unshift(['Next · '+MISSIONS[next].name,()=>deepBrief(next,chain),'next']);
  }
  if(!won&&chapters.includes(id)&&!launchOptions.practice)actions.unshift(...resumeOption());
  actions.splice(-1,0,...saveOption(),['The Underworld',depthMenu]);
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
function clearBattle(){
  if(battle||passage||campaign||demo)view.reset();
  demo=null;
  campaign=null;
  passage=chartOrder=null;
  battle=sortie=null;
}
function academy(){
  clearBattle();
  panel('instant','Fleet Academy   /   Orbital exercises','The Capital Fleet',
    'Clear 400 m, then return through the green ring. '+key('dock')+' / L3 guides you home. Heavy ships use '+key('brake')+' / LB + RB for precision.',
    [...COURSES.map(c=>[c.name,()=>launchBattle({scenario:c.id,hull:c.hull,seed:opts.seed,
      difficulty:$('academy-level').value,world:$('academy-world').value}),'academy-'+c.id]),['Main menu',home]]);
  $('actions').className='courses quick fleet-courses';
  $('options').className='custom';
  dropDown('Difficulty','academy-level',[['cadet','Cadet'],['standard','Standard'],['ace','Ace'],['peaceful','Peaceful']]);
  dropDown('Orbit','academy-world',Object.values(WORLDS).map(w=>[w.id,w.name]));
  for(const c of COURSES){
    const brief=document.createElement('small');
    brief.textContent=c.brief;
    $('academy-'+c.id).append(brief);
  }
}
// A mission has the same physical clock, input reader, audio buses and
// renderer as the fleet. Its log can be settled only after extraction.
function launchSovereign(player,options){
  const practice=options.practice;
  const {op,block,accepted}=campaignStatus(player);
  const operation=practice?CASES.find(o=>o.id===practice):op;
  if(!operation||(practice?!player.sovereignty?.receipts.some(r=>r.op===practice):!accepted||block))
    throw Error(block||'Choose an accepted dispatch or a completed archive entry.');
  const flight=createSortie(player,operation,options);
  clearBattle();
  view.reset();
  hud.reset();
  campaign={flight,operation,practice:!!practice,rev:player.rev};
  lastCampaign=null;
  cockpit=opts.camera==='cockpit';
  cinematic=hudHidden=false;
  tape=null;
  fly();
}
function drawCampaign(){
  const {flight:s,operation,practice}=campaign;
  view.drawFleet({...s.battle,assignment:{goal:s.goal,hold:s.hold,surface:s.surface,system:operation.system}},opts,cockpit);
  channel.draw(s,operation,view.camera,practice);
  glass($('hud'),s.battle,'fleet',opts,cockpit);
}
function finishCampaign(discard=false){
  const {flight:s,operation,practice,rev}=campaign;
  const op=operation.id,status=discard?'discarded':s.status;
  const proof=!practice&&status==='won'?sortieProof(s):null;
  const reason=discard?'Sortie discarded':s.reason;
  lastCampaign=structuredClone({op,status,reason,practice,tick:s.tick,events:s.events,proof});
  audio.pause();
  clearBattle();
  if(proof)return desk.arrived({type:'campaignFlight',op,rev,proof});
  const note=practice?'Archive practice · No awards':'Last berth retained · Retry available';
  desk.enter(reason+' · '+note,'campaign');
}
function campaignFrame(dt){
  const {flight:s,operation}=campaign;
  const ship=s.battle.player;
  clock.advance(dt,()=>{
    if(s.status!=='flying')return;
    sortieTick(s,controls.read(ship.throttle));
    view.stream({...s.battle,assignment:{surface:s.surface,system:operation.system}},'fleet',opts);
    channel.sound(audio,s,operation);
  });
  if(s.status!=='flying')return finishCampaign();
  audio.ship(s.battle,s.surface?'surface':'fleet');
  drawCampaign();
}
function campaignPause(){
  const {flight:s,operation,practice}=campaign;
  const order=key=>()=>{fly();controls.enqueueFleet(key);};
  const heavy=s.battle.player.hull!=='fighter';
  panel('pause',(practice?'Archive':'Corporate Sovereignty')+' / '+operation.title,
    'Dispatch paused',s.objective,
    [['Resume',fly,'resume'],[s.guide?'Take manual control':'Engage guidance',order('assistFleet'),'cs-guide'],
     ['Next target',order('target')],['Subsystem',order('subsystem')],...(s.wing?[['Wing order',order('wing')]]:[]),
     ...(heavy?[['Shift shields',order('shield')],['Cycle battery',order('battery')],['Turret order',order('turret')]]:[]),
     ['Settings',configure],['Discard sortie · Return to board',()=>finishCampaign(true),'return-port']],
    [['Guidance',key('assistFleet')+' / R3'],['Recovery',key('dock')+' / L3'],
     ['Steer','Mouse · Left stick · '+key('left')+' / '+key('right')],['Throttle',key('faster')+' / '+key('slower')+' · Right stick'],
     ['Fire',key('fire')+' / RT'],['Confirm objective','Stay within limits']]);
}
function launchJump(player,options){
  const next=createPassage(player,options);
  clearBattle();
  view.reset();
  hud.reset();
  passage=next;
  lastPassage=null;
  cockpit=cinematic=hudHidden=false;
  tape=null;
  fly();
}
function jumpMap(){
  setScreen('map');
  $('overlay').hidden=true;
  starMap.map(passage);
}
function discardPassage(){
  clearBattle();
  desk.enter('Last berth restored · Passage discarded');
}
function jumpFrame(dt){
  const b=passage;
  clock.advance(dt,()=>{
    if(b.status!=='flying')return;
    const input=controls.read(b.player.throttle);
    if(input.fleet?.includes('dock'))input.dock=true;
    if(chartOrder){Object.assign(input,chartOrder);chartOrder=null;}
    passageTick(b,input);
    view.stream(b,'jump',opts);
    audio.jump(b);
  });
  const ship=b.player;
  audio.ship(b,'jump');
  view.drawPassage(b,opts,cockpit);
  starMap.draw(b,view.camera);
  glass($('hud'),b,'jump',opts,cockpit);
  if(b.status==='flying')return;
  lastPassage=structuredClone(b);
  audio.pause();
  if(b.status==='won'){
    const action={type:'jumpFlight',rev:desk.player().rev,receipt:passageReceipt(b)};
    clearBattle();
    return desk.arrived(action);
  }
  panel('result','Independent Pilot  /  Last dock retained','Passage failed',b.reason,
    [['Return to port',discardPassage,'return-port'],['Main menu',home]]);
}
function launchBattle(options){
  clearBattle();
  view.reset();
  hud.reset();
  lastSortie=null;
  sortie=options;
  battle=createBattle(options);
  cockpit=cinematic=hudHidden=false;
  tape=null;
  fly();
}
function battleDebrief(){
  const b=battle, won=b.status==='won';
  lastSortie=structuredClone({status:b.status,reason:b.reason,tick:b.tick,player:b.player.id,
    home:b.home.id,scenario:b.scenario,wing:b.wing,kills:b.kills,log:b.log,salvage:b.salvage,
    combatStats:b.combatStats,escort:b.escort,world:b.world,launches:b.launches,recoveries:b.recoveries});
  if(won&&sortie.career){
    const action=battleOrder(b);
    clearBattle();
    return desk.arrived(action);
  }
  const again=()=>launchBattle(sortie);
  panel('result',sortie.career?'Independent Pilot  /  Last berth retained':'Fleet Academy  /  Practice only',
    won?'Recovery complete':'Sortie ended',b.reason,
    [[won?'Repair, rearm & launch':'Retry sortie',again,'restart'],
     sortie.career?['Return to port',()=>{clearBattle();desk.enter();},'return-port']:['Fleet Academy',academy],['Main menu',home]],
    [['Flight time',(b.tick/HZ).toFixed(1)+' s'],['Recovered wrecks',b.salvage.length],['Career change','None']]);
  audio.pause();
}
function showcase(){
  clearBattle();
  showcaseMenu(panel,startDemo,home,key);
}
function startDemo(id){
  clearBattle();
  view.reset();hud.reset();
  cockpit=cinematic=hudHidden=false;
  demo=screening(id,{audio,view,hud,clock,opts,key});
  fly();
}
function instant(){
  const choices=Object.entries(SCENARIOS);
  panel('instant','Cinder Reach   /   Quick play','Instant combat',
    'Select a sortie to launch. Choose Custom Battle to set the rules.',
    [...choices.map(([id,[title]])=>[title,
      id==='custom'?customBattle:()=>launch('instant',{scenario:id}),'quick-'+id]),['Underground combat',depthMenu],['Fleet Academy',academy],['Main menu',home]]);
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
    [[arcade?'Start arcade':'Begin chapter',()=>launch(mode,arcade?{stage:1,carry:0}:{}),'launch'],
      [arcade?'Episode II · The Underworld':'Continue · Beneath the Surface',depthMenu],['Main menu',home]],guide);
}
function briefing(mode,from){
  const free=mode==='free', training=mode==='training';
  const combat=OPERATIONS[mode];
  const [title,brief]=combat??trials[mode]??ACTIVITIES[mode]??(training?
    ['First flight','Destroy five orange drones in 2 min 30 sec. Hold fire for three hits per drone. Follow the amber arrow if a target slips behind you.']:
    ['Free flight','Cross the clouds at 2,300–3,500 m. Classic Atmospheric rewards low passes with extra speed. Choose Peaceful for a quiet flight. Ascension practice starts on course for Beacon Nine and leaves your pilot untouched.']);
  panel('briefing','Cinder Reach  /  Kestrel 07',title,brief,
    [...(free?[['Take off · Surface + Underworld',()=>launch('underworld',{scenario:'free',
       atmosphere:selectedAir(),assist:$('tunnel-assist').value,start:$('start-region').value,
       density:$('density').value,approach:false}),'open-world']]:[]),
     [free?'Legacy takeoff':'Take off',()=>{
       const density=$('density')?.value;
       const active=free&&density!=='peaceful'&&$('patrols').value==='living';
       const labWeapon=Number($('lab-weapon')?.value)||undefined;
       launch(active?'living':mode,{atmosphere:selectedAir(),start:$('start-region')?.value,
         rangeHP:Number($('range-hp')?.value??12),density,labWeapon});
     },'launch'],
     ...(free?[['Ascension · Practice',()=>launch('career',{player:newV3(opts.seed),
       ascension:true,orbitPractice:true,to:'orbit',density:$('density').value,
       atmosphere:{handling:$('handling').value}}),'ascend']]:[]),
     ...(training?[guideOption(),['Weapons lab',()=>briefing('lab',()=>briefing('training')),'academy-lab'],
       ['FV-001 original range',()=>launch('legacy'),'legacy']]:[]),
     ['Back',from??(combat?operations:free||training?home:expeditions)]],combat||free?weaponsGuide():[
      ['Steer','Mouse or '+steeringKeys(key)],['Throttle / roll',key('faster')+' '+key('slower')+'  /  '+key('bankLeft')+' '+key('bankRight')],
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
      dropDown('Tunnel steering','tunnel-assist',tunnelChoices);
      airOptions();
    }
  }
  if(mode==='lab'){
    dropDown('Target durability','range-hp',[4,12,40,200].map(n=>[n,n+' HP']),12);
    const bank=dropDown('Range loadout','lab-weapon',[[0,'Classic · 7 slots'],
      ...ARSENAL.slice(8).map(w=>[w.id,'Shipyard · '+w.name])],0);
    const tips=['Five shards in a horizontal fan.','Fast, long-range streaks.',
      'Drains extra shield energy.','Hold aim to lock three seekers.',
      'Bursts on contact or at 1.4 km.','Jumps to a nearby visible target.'];
    bank.onchange=()=>{
      const id=Number(bank.value);
      $('brief').textContent=id?tips[id-8]+' All 13 slots available. Cycle with the wheel, D-pad or '+
        key('prev')+' / '+key('next')+'. Hold '+key('alternate')+' to cycle secondary on keyboard.':brief;
    };
  }
}
function guideOption(){
  return ['First flight guide',()=>{
    modalFrom=screen;
    panel('handbook','Training academy','First flight guide','',
      [[modalFrom==='pause'?'Back to pause':'Back to training',back,'guide-back']]);
    showGuide($('options'),key);
  },'first-flight'];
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
  if(screen==='handbook'&&modalFrom==='briefing') briefing('training');
  else if((screen==='settings'||screen==='handbook')&&modalFrom==='pause') pause();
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
function returnOption(){
  return game.career&&!game.orbit?.practice?[[game.status==='flying'?'Discard flight · Return to port':'Return to port',
    ()=>desk.enter('Last dock restored · Flight discarded'),'return-port']]:[];
}
function pause(){
  if(demo)return panel('pause','Showcase   /   Playback paused',demo.scene.title,demo.scene.brief,
    [['Resume',fly,'resume'],['Next scene',()=>startDemo(demo.next),'next-scene'],
      ['Restart',()=>startDemo(demo.id),'restart'],['Settings',configure],
      ['Scene selection',showcase,'scene-list'],['Main menu',home,'exit-demo']]);
  if(campaign)return campaignPause();
  if(passage)return panel('pause','Galactic atlas  /  '+SYSTEMS[passage.system].name,'Passage paused',
    'Bound for '+SYSTEMS[passage.to].station.name+'. Your previous dock remains saved until a successful arrival.',
    [['Resume',fly,'resume'],['Tactical chart',jumpMap,'tactical'],['Settings',configure],
     ['Discard passage · Return to port',discardPassage,'return-port'],['Main menu',home]]);
  if(battle)return panel('pause','Local orbit  /  '+battle.seed,'Fleet paused',battle.objective,
    [['Resume',fly,'resume'],['Tactical orders',fleetMap,'tactical'],['Settings',configure],
    sortie.career?['Discard sortie · Return to port',()=>{clearBattle();desk.enter('Last berth restored');},'return-port']:['Fleet Academy',academy],
    ['Main menu',home]]);
  const warning=game.career&&!game.orbit?.practice?
    'Dock to save. Leaving now discards this flight.'+(game.career.mission?' Your contract stays booked.':''):'';
  panel('pause',(PLANETS[game.career?.planet]??PLANETS.pad).name+'  /  '+game.seed,'Flight paused',warning,
    [['Resume',fly,'resume'],...returnOption(),['Restart',restart,'restart'],['Photo mode',openPhoto,'photo'],...saveOption(),...(tape?resumeOption():[]),guideOption(),['Settings',configure],['Main menu',home]]);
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
  if(game.career)actions.unshift(...returnOption());
  else if(game.under)depthResults(actions,score,won);
  if(won&&game.orbit?.practice&&game.career.action.outpost){
    const berth=transact(game.captain,game.career.action);
    if(berth.ok)actions.unshift(['Practise re-entry',()=>launch('career',
      {...launchOptions,player:berth.player,to:'pad'},game.seed),'practise-return']);
  }
  if(won&&game.mode==='story')actions.unshift(['Continue · The Missing Manifest',()=>deepBrief('manifest'),'continuation']);
  if(next)actions.unshift(['Next · '+STAGES[next.stage-1][0],()=>launch('arcade',next,game.seed),'next']);
  if(game.mode==='instant')actions.splice(1,0,['Other sorties',()=>{home();instant();}]);
  const notes=[game.reason,accolade,next?STAGES[next.stage-1][1]:live?.debrief];
  panel('result',arcade?'Arcade   /   Stage '+live.stage+'   /   '+title:title,
    heading,notes.filter(Boolean).join(' · '),actions,score);
  quiet=setTimeout(()=>audio.pause(),1900);
}
function fleetMap(){
  setScreen('map');
  $('overlay').hidden=true;
  tactical.map(battle);
}
function action(name){
  if(screen==='observatory'){
    if(name==='pause'||name==='escape')lab.back();
    return;
  }
  if(screen==='port')return;
  if(document.querySelector('dialog[open]')) return;
  if(screen==='photo'&&name==='escape')return game.status==='flying'?pause():result();
  if(screen==='map'&&(name==='escape'||name==='pause'||name==='map')) return pause();
  if(screen!=='flying'){
    if(name==='escape'&&screen!=='home'&&screen!=='pause') back();
    return;
  }
  if(demo){
    if(name==='pause'||name==='escape'||name==='map')pause();
    else if(name==='camera')cockpit=!cockpit;
    else if(name==='hud')$('hud').hidden=hudHidden=!hudHidden;
    return;
  }
  if(campaign){
    if(name==='map'||name==='pause'||name==='escape')campaignPause();
    else if(name==='camera')cockpit=!cockpit;
    else if(name==='unlocked')notice('Click to capture or steer with '+steeringKeys(key));
    return;
  }
  if(battle||passage){
    if(name==='map')passage?jumpMap():fleetMap();
    else if(name==='camera')cockpit=!cockpit;
    else if(name==='pause'||name==='escape')pause();
    else if(name==='unlocked')notice('Click to capture or steer with '+steeringKeys(key));
    return;
  }
  switch(name){
    case 'escape': case 'pause': pause(); break;
    case 'port':
      if(game.career){
        if(game.career.mission)notice('Destination reserved by contract');
        else{
          cyclePort(game);
          notice('Service gate · '+game.career.dock.name);
        }
      }
      break;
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
      if(document.body.classList.contains('pad-active'))hud.padMap({held:new Set(),pressed:new Set(['map'])});
      break;
    case 'unlocked': notice('Mouse free · Click to capture or use '+steeringKeys(key));
  }
}
$('story').onclick=()=>narrative('story');
$('underworld').onclick=depthMenu;
$('career').onclick=()=>desk.enter();
$('arcade').onclick=()=>narrative('arcade');
$('instant').onclick=instant;
$('academy').onclick=academy;
$('showcase').onclick=showcase;
const lab=createObservatory({root:$('observatory-ui'),canvas:$('world'),view,audio,channel,
  opts,muted:()=>muted,volume,home});
window.flightObservatory=lab.api;
$('observatory').onclick=()=>{
  if(screen!=='home')return;
  setScreen('observatory');lab.open();
};
$('expeditions').onclick=expeditions;
$('training').onclick=()=>briefing('training');
$('free').onclick=()=>briefing('free');
$('settings').onclick=configure;
$('mute').onclick=()=>{
  if(screen==='observatory')lab.fail('Sound preference changed during recording');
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
  if(e.target.matches?.('select,input'))return;
  if(!title&&!['catalogue','operations','instant'].includes(screen))return;
  const buttons=title?[...document.querySelectorAll('#home nav button,#underworld,#career,#academy,#showcase'),$('observatory')]:
    [...document.querySelectorAll('.depths button,#actions button')];
  const current=buttons.indexOf(document.activeElement);
  if(title&&current<0&&e.code==='Enter'&&document.activeElement===document.body&&!e.repeat){
    e.preventDefault();
    buttons[0].click();
    return;
  }
  const stride=title||document.querySelector(".depths")?1:2;
  const amount={ArrowDown:stride,ArrowUp:-stride,ArrowLeft:-1,ArrowRight:1}[e.code];
  if(!amount)return;
  e.preventDefault();
  const index=(Math.max(current,0)+amount+buttons.length)%buttons.length;
  buttons[index].focus();
});
$('world').addEventListener('webglcontextlost',e=>{
  e.preventDefault();
  if(screen==='flying') pause();
  interruptDisplay('WebGL context lost');
});
let displayLost=false;
function interruptDisplay(reason){
  if(displayLost)return;
  displayLost=true;
  lab.fail(reason);hush();
  $('display-recovery').hidden=false;
  $('display-reload').focus();
}
$('display-reload').onclick=()=>location.reload();
window.addEventListener('pagehide',()=>{lab.stop();audio.dispose();});

// Snapshot only. The browser harness can observe a flight but cannot set its state.
function depthReport(){
  if(!game.under)return null;
  const {scenario,region,inside,node,visits,log,warning,alarm,assist,guide,goal,boss,visited,checkpoint}=game.under;
  return structuredClone({scenario,region,inside,node,visits,log,warning,alarm,assist,guide,goal,boss,visited,checkpoint,
    objective:game.living.objective});
}
window.jumpDebrief=()=>structuredClone(lastPassage);
window.jumpReport=()=>passage?structuredClone({...passage,screen,cockpit,stats:view.passageStats(),quality:opts.quality}):null;
window.fleetDebrief=()=>structuredClone(lastSortie);
window.fleetReport=()=>battle?structuredClone({...battle,docking:dockingInfo(battle),screen,cockpit,stats:view.fleetStats(),quality:opts.quality}):null;
window.campaignDebrief=()=>structuredClone(lastCampaign);
window.campaignReport=()=>campaign?structuredClone({...flightTelemetry(campaign),screen,cockpit,
  stats:view.fleetStats(),quality:opts.quality,player:desk.player()}):null;
window.showcaseReport=()=>demo?{...demo.snapshot(),screen,cockpit,hudHidden,mode:'showcase'}:null;
window.flightReport=()=>demo?window.showcaseReport():campaign?window.campaignReport():passage?{screen,mode:'jump',tick:passage.tick,status:passage.status,
  player:structuredClone(desk.player()),pos:[...passage.player.pos],q:[...passage.player.q],speed:passage.player.speed}:battle?{screen,mode:'fleet',tick:battle.tick,status:battle.status,player:structuredClone(desk.player()),
  pos:[...battle.player.pos],q:[...battle.player.q],speed:battle.player.speed,stats:view.fleetStats()}:({
  prospect:structuredClone(game.prospect??null),
  industryTraffic:structuredClone(industrialTraffic(game)),
  lane:game.lane?{id:game.lane.id,from:game.lane.from,to:game.lane.to,length:game.lane.length,distance:game.lane.distance}:null,
  orbit:structuredClone(game.orbit??null),ascensionLog:structuredClone(ascensionLog),
  survey:frameReport(game,view.camera),
  worldId:game.worldId??null,planet:game.career?.planet??null,player:structuredClone(desk.player()),career:structuredClone(game.career??null),
  under:depthReport(),
  screen,tick:game.tick,pos:[...game.pos],q:[...game.q],speed:game.speed,boosting:game.boosting,
  mode:game.mode,shield:game.shield,shots:game.shots.length,reason:game.reason,throttle:game.throttle,fuel:game.fuel,status:game.status,
  atmosphere:airReport(game),ruleset:game.ruleset??1,seed:game.seed,region:game.terrain.region?.(game.pos[0],game.pos[2]),
  clearance:game.under?depthClearance(game):game.pos[1]-game.terrain.height(game.pos[0],game.pos[2]),
  progress:game.progress,route:structuredClone(game.route??[]),waypoint:structuredClone(game.waypoint??null),
  visited:[...(game.visited??[])],discovered:[...(game.discovered??[])],
  living:structuredClone(game.living??null),combat:structuredClone(game.combat??null),projectiles:structuredClone(game.shots),
  photo:structuredClone(photo.state),cinematic,hudHidden,
  targets:game.targets.map(t=>({hp:t.hp,pos:[...t.pos]})),cockpit,quality:opts.quality,stats:{...view.stats(),audio:audio.stats()}
});
function tick(){
  if(game.status!=='flying') return;
  const input=controls.read(game.throttle);
  if(tape)recordInput(tape,game,input);
  step(game,input);
  if(tape&&game.under?.checkpoint===game.tick&&!launchOptions.practice){
    const written=book.checkpoint(game,tape);
    notice(written?'Story checkpoint saved':'Checkpoint unavailable on disk');
  }
  for(const e of game.events){
    if(game.orbit&&['domain','laneEnter','laneExit','discover','assay','oreCut','oreCollect','hit','destroy','pickup','won','lost','impact'].includes(e.type))logAscent(e);
    audio.cue(e.type,e,game);
    view.event(e,game.tick,game,opts);
    hud.event(e,game.tick);
  }
}
// Use the active panel itself as the input context. Replacing a station
// order, opening a modal or returning to the same page disarms confirmation.
function controllerMenu(now){
  const dialog=document.querySelector('dialog[open]');
  const root=dialog??$(screen==='observatory'?'observatory-ui':screen==='home'?'home':screen==='port'?'port':screen==='photo'?'photo-tools':'overlay');
  if((screen==='settings'&&$('device-deck')?.hasAttribute('data-testing'))||root.inert||screen==='port'&&!dialog&&!root.firstElementChild){
    controls.resetPad();
    return;
  }
  const context=dialog??(screen==='observatory'?root.querySelector(':scope > :not([hidden])')??root:screen==='port'?root.firstElementChild:
    screen==='settings'?$('fields').firstElementChild??root:root);
  const sample=controls.poll(context,now);
  if(!sample)return;
  const {held,pressed}=sample;
  if(!dialog&&screen==='map'){
    if(pressed.has('back')||pressed.has('pause')||pressed.has('map'))return pause();
    (passage?starMap:battle?tactical:hud).padMap(sample,now);
    return;
  }
  if(!held.size)return;
  if(!dialog&&screen==='photo'){
    if(pressed.has('layer')||root.hidden&&pressed.has('use'))return $('photo-hide').click();
    if(pressed.has('back')||pressed.has('pause'))return leavePhoto();
    if(held.has('tabLeft')||held.has('tabRight')){
      const dir=Number(held.has('tabRight'))-Number(held.has('tabLeft'));
      photo.state.yaw=(photo.state.yaw+dir*2+360)%360;
      photoPending=true;
      return;
    }
  }
  if(!dialog&&screen==='home'&&!root.contains(document.activeElement))$('story').focus({preventScroll:true});
  stepMenu(sample,root,()=>{
    if(dialog)return dialog.close();
    if(screen==='observatory')return lab.back();
    if(screen==='port')return desk.back();
    if(screen==='pause')return fly();
    if(screen!=='home')back();
  });
}
for(const e of ['pointerdown','keydown'])document.addEventListener(e,()=>document.body.classList.remove('pad-active'),true);

function fleetFrame(dt){
  const b=battle, ship=b.player;
  clock.advance(dt,()=>{
    if(b.status!=='flying')return;
    battleTick(b,controls.read(ship.throttle));
    view.stream(b,'fleet',opts);
    audio.fleet(b);
  });
  audio.ship(b,'fleet');
  view.drawFleet(b,opts,cockpit);
  tactical.draw(b,view.camera);
  glass($('hud'),b,'fleet',opts,cockpit);
  if(b.status!=='flying')battleDebrief();
}
function frame(now) {
  if(displayLost)return;
  if(screen==='observatory'){
    last=now;
    lab.frame(now,controllerMenu);
    requestAnimationFrame(frame);
    return;
  }
  const dt=Math.max(0,(now-last)/1000);
  last=now;
  if(dt>0) fps=fps*.93+.07/dt;
  const prior=screen;
  if(screen==='flying') controls.poll();
  else controllerMenu(now);
  // A menu press may just have launched, paused, or resumed the flight.
  // Never simulate the elapsed menu time against a new input context.
  if(prior!==screen){requestAnimationFrame(frame);return;}
  if(screen==='flying'&&demo){
    if(demo.draw(dt,cockpit))startDemo(demo.next);
  }else if(screen==='flying'&&campaign)campaignFrame(dt);
  else if(screen==='flying'&&passage)jumpFrame(dt);
  else if(screen==='flying'&&battle)fleetFrame(dt);
  else if(screen==='flying') {
    const start=performance.now(),before=game.tick;
    clock.advance(dt,tick);
    const simMs=performance.now()-start;
    const [x,y,z]=game.pos;
    audio.update(game.speed,game.boosting,game.under?depthClearance(game):y-game.terrain.height(x,z),game,game.profile,game.atmosphere?windLevel(y):1);
    view.draw(game,opts,false,game.tick/HZ,cockpit,cinematic);
    if(hud.draw(game,view.camera,cockpit,opts,fps)) audio.cue('warning');
    glass($('hud'),game,'surface',opts,cockpit);
    diagnostics.frame(now,game.tick-before,simMs,view.stats);
    if(game.status!=='flying'){
      if(game.career&&!game.orbit?.practice&&game.status==='won')desk.arrived(game.career.action);
      else{
        accolade=game.orbit?.practice?'Training only · no career settlement':game.career?'Last dock retained':game.under?book.record(game,launchOptions.practice):records.record(game);
        result();
      }
    }
  } else if(screen==='photo'){
    if(photoPending)renderPhoto();
  } else if(inMenu()) {
    view.draw(game,opts,true,now/1000,false);
  }
  requestAnimationFrame(frame);
}
window.addEventListener('resize',()=>{
  if(demo)return;
  if(campaign){
    if(screen==='pause')drawCampaign();
    return;
  }
  if(passage){
    if(screen==='map')starMap.map(passage);
    if(['pause','result','map'].includes(screen))view.drawPassage(passage,opts,cockpit);
    return;
  }
  if(battle){
    if(screen==='map')tactical.map(battle);
    if(['pause','result','map'].includes(screen))view.drawFleet(battle,opts,cockpit);
    return;
  }
  if(screen==='photo')photoPending=true;
  if(screen==='map') hud.map(game);
  if(['pause','result','map'].includes(screen)) view.draw(game,opts,false,game.tick/HZ,cockpit,cinematic);
});
setScreen('home');
frame(performance.now());
for(const b of document.querySelectorAll('#home nav button,#underworld,#career,#academy,#showcase,#observatory'))b.disabled=false;
