// SPDX-License-Identifier: Apache-2.0
import {capitalPort,activeCapital} from './capital-ledger.js';
import { MAX_BYTES, galacticLog, SLOT, sourceJournal, generationOneJournal, beforeCharter, preEnterpriseJournal } from './galactic-log.js';
import { SLOT as FLEET } from './fleet-log.js';
import { SLOT as PREVIOUS } from './pilot-log.js';
import { showPort } from './port-ui.js';
import { confirmOrder } from './confirm.js';
import { portControls } from './port-controls.js';

const BACKUP=SLOT+'.backup';

// Only the active flight can supply a docking action. Port menus can request
// other transactions against the exact revision that priced the order.
export function createDesk(root,{setScreen,home,launch,launchBattle,launchJump,launchSovereign,seed,portKey,key,portSound}){
  let storage=null;
  try{window.localStorage.getItem(SLOT);storage=window.localStorage;}catch{/* Storage denied. Offer explicit session play. */}
  const log=galacticLog(storage);
  let stop,boarding,active=false,busy=false,sessionCopy=null;
  function back(){
    if(active&&!busy)home();
  }
  function close(){
    active=false;
    stop?.();
    stop=null;
    document.querySelector('#pilot-confirm[open]')?.close();
  }
  function exportFile(label,raw,p,rev=p?.rev){
    if(raw===null)return;
    const a=document.createElement('a');
    a.download='Free-Vector-'+label+'-'+(p?p.seed+'-'+rev:'recovery')+'.json';
    a.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  function download(original=false){
    if(original===true)return exportFile('Original',sourceJournal(log.snapshot),log.snapshot.player);
    exportFile('Pilot',log.raw,log.snapshot?.player);
  }
  function recovery(message,retry,landing=false){
    stop?.();
    root.innerHTML='<div class="recovery"><h2>Independent Pilot</h2><p role="alert"></p></div>';
    const panel=root.firstChild;
    panel.querySelector('p').textContent=message;
    function add(text,fn){
      const btn=document.createElement('button');
      btn.textContent=text;
      btn.onclick=fn;
      panel.append(btn);
    }
    add('Retry',retry);
    if(log.raw!==null)add('Export last save',download);
    if(!landing){
      add('Restore local backup',recover);
      add('Import logbook',restore);
      add('New pilot',reset);
    }
    add(landing?'Discard flight · Main menu':'Main menu',home);
    panel.querySelector('button').focus();
    stop=portControls(root,back);
  }
  async function change(fn,success,failure){
    if(busy||!active)return;
    busy=true;
    root.inert=true;
    let result;
    try{result=await fn();}
    catch(e){result=e instanceof Error?e:Error('Unable to save.');}
    finally{root.inert=false;busy=false;}
    if(active){
      if(result instanceof Error)failure(result.message);
      else success(result);
    }
  }
  function report(message){
    if(log.snapshot)show('log',undefined,message);
    else recovery(message,()=>enter());
  }
  // Controller-only pilots can keep one explicit copy in this browser.
  // This slot never feeds orders. A restore uses the existing full replay
  // verifier, same-pilot prefix check and conditional primary save.
  const copy=()=>storage?storage.getItem(BACKUP)??storage.getItem(FLEET+'.backup')??storage.getItem(PREVIOUS+'.backup'):sessionCopy;
  function backup(){
    let before;
    try{before=copy();}catch{return report('Cannot read local backups. Export a file instead.');}
    const raw=log.raw;
    const where=storage?'this browser':'this session only';
    confirmOrder(root,'Back up locally?',(before===null?'Save a copy':'Replace the previous backup')+
      ' in '+where+'. Your current pilot stays active.','Back up',()=>{
      function save(){
        if(copy()!==before||log.raw!==raw||(storage&&storage.getItem(SLOT)!==raw))
          throw Error('Pilot or backup changed. Reopen Independent Pilot.');
        if(storage)storage.setItem(BACKUP,raw);
        else sessionCopy=raw;
      }
      change(()=>navigator.locks?navigator.locks.request(SLOT,save):save(),
        ()=>report('Backup saved in '+where+'.'),
        err=>report('No backup written. '+err));
    });
  }
  function askRestore(source,read){
    confirmOrder(root,'Restore pilot?','Verify '+source+' and replace the current pilot if valid. Export first to keep both.','Restore',()=>{
      change(async()=>log.restore(await read()),()=>show('overview',undefined,'Logbook restored.'),report);
    });
  }
  function recover(){
    let raw;
    try{raw=copy();}catch{return report('Cannot read the local backup.');}
    if(raw===null)return report('No local backup here. Choose Back up locally in Logbook to create one.');
    askRestore('the local backup',()=>{
      if(copy()!==raw)throw Error('The backup changed. Select it again.');
      return raw;
    });
  }
  function restore(event){
    if(event?.isTrusted===false&&navigator.userActivation?.isActive===false)
      return report('File import needs a click or key press. Use Restore local for a controller backup.');
    const page=root.firstElementChild;
    const input=document.createElement('input');
    input.type='file';
    input.accept='.json,application/json';
    input.onchange=()=>{
      const file=input.files[0];
      if(!file||!active||busy||page!==root.firstElementChild)return;
      if(file.size>MAX_BYTES)return report('File exceeds the logbook limit.');
      askRestore('the selected file',()=>file.text());
    };
    input.click();
  }
  function reset(){
    confirmOrder(root,'Start a new pilot?','Replace the current save. Back up first to keep a copy.','New pilot',()=>{
      change(()=>log.reset(seed()),()=>show('overview',undefined,'New pilot registered.'),report);
    });
  }
  function show(tab='overview',to,message='',action){
    portSound?.(tab,action?.type);
    stop?.();
    const {player,entries}=log.snapshot, ticket=log.ticket, surfaceOnly=!log.canStage;
    const away=!!player.jump&&(player.jump.system!=='reach'||!!player.jump.contract);
    const booking=player.merchant?.job;
    const booked=()=>show('merchant',booking.to,'Deliver or cancel your Merchant Network booking first.');
    stop=showPort(root,{
      canCampaign:log.canCampaign,
      sortie(options){
        if(!active||busy||player!==log.snapshot.player)return;
        if(!options.practice&&booking)return booked();
        if(!options.practice&&!log.canCampaign)
          return show('campaign',to,'Journal near capacity. Keep room to return safely.');
        boarding=options.practice?null:ticket;
        try{launchSovereign(player,options);}
        catch(error){boarding=null;show('campaign',to,error.message);}
      },
      canJump:(to,booking)=>log.canJump(to,booking),
      jump(options){
        if(!active||busy||!player.jump)return;
        if(booking)return booked();
        if(!log.canJump(options.to))return report('Logbook near capacity. Reserve room for a safe return.');
        boarding=ticket;
        try{launchJump(player,options);}
        catch(error){boarding=null;report(error.message);}
      },
      player,key,portKey:portKey(),receipts:entries,tab,to,message,volatile:!storage,surfaceOnly,canBookOrbit:log.canBookOrbit,
      selectTab:show,leave:back,download,restore,reset,backup,recover,
      original:log.snapshot.expansion?()=>download(true):null,
      generationOne:player.merchant?()=>change(()=>generationOneJournal(log.snapshot),
        raw=>exportFile('Generation-I',raw,player,player.merchant.through),report):null,
      preRegion:player.regional?()=>change(()=>beforeCharter(log.snapshot,'regional','regionCharter'),
        raw=>exportFile('Pre-Regions',raw,player,player.regional.through),report):null,
      preDevelopment:player.development?()=>change(()=>beforeCharter(log.snapshot,'development','developmentCharter'),
        raw=>exportFile('Pre-Development',raw,player,player.development.through),report):null,
      preCommand:player.command?()=>change(()=>beforeCharter(log.snapshot,'command','commission'),
        raw=>exportFile('Pre-Command',raw,player,player.command.through),report):null,
      preEnterprise:player.enterprise?()=>change(()=>preEnterpriseJournal(log.snapshot),
        raw=>exportFile('Pre-Enterprise',raw,player,player.enterprise.through),report):null,
      perform(action,next,destination){
        if(action.type==='flight'||action.type==='capitalFlight'||action.type==='jumpFlight'||action.type==='campaignFlight')return;
        change(()=>log.commit(ticket,action),r=>show(next,destination,r.text,action),reason=>show(tab,to,reason));
      },
      patrol(scenario,difficulty){
        const ship=activeCapital(player);
        if(away||!active||busy||!capitalPort(player)||player.mission||!(ship?log.canBookOrbit:log.canStage))return;
        if(booking)return booked();
        boarding=ticket;
        launchBattle({scenario,difficulty,career:player,seed:player.seed,world:player.world,hull:ship?.hull??'fighter'});
      },
      depart(destination,density,handling,deposit){
        if(away||activeCapital(player))return;
        if(!active||busy)return;
        if(!log.canDepart)return report('Logbook full. Export a copy before starting a new career.');
        if(booking){
          if(surfaceOnly)return show('merchant',booking.to,'Keep room for the return flight. Cancel your booking here.');
          destination=booking.to;
        }
        boarding=ticket;
        const ascension=player.version===3&&(!!player.berth||!surfaceOnly);
        launch('career',{player,to:destination,ascension,surfaceOnly,density,deposit,atmosphere:{handling,departure:'surface'}},player.seed);
      }
    });
  }
  function enter(message='',tab='overview'){
    setScreen('port');
    active=true;
    boarding=null;
    root.replaceChildren();
    change(()=>log.open(seed()),()=>show(tab,undefined,message),err=>recovery(err,()=>enter()));
  }
  function arrived(action){
    setScreen('port');
    active=true;
    root.replaceChildren();
    const ticket=boarding;
    function save(){
      change(()=>log.commit(ticket,action),r=>{
        boarding=null;
        show(action.type==='campaignFlight'?'campaign':action.type==='jumpFlight'?'jump':action.type==='capitalFlight'?'fleet':'overview',undefined,r.text,action);
      },err=>recovery('Arrival unsaved. '+err,save,true));
    }
    save();
  }
  return {enter,arrived,back,close,player:()=>log.snapshot?.player??null};
}
