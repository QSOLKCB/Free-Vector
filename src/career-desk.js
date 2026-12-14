// SPDX-License-Identifier: Apache-2.0
import { MAX_BYTES, pilotLog, SLOT } from './pilot-log.js';
import { showPort } from './port-ui.js';

// Only the active flight can supply a docking action. Port menus can request
// other transactions against the exact revision that priced the order.
export function createDesk(root,{setScreen,home,launch,seed,portKey}){
  let storage=null;
  try{window.localStorage.getItem(SLOT);storage=window.localStorage;}catch{/* Storage denied. Offer explicit session play. */}
  const log=pilotLog(storage);
  let stop,boarding,active=false,busy=false;
  function close(){
    active=false;
    stop?.();
    stop=null;
  }
  function download(){
    if(log.raw===null)return;
    const a=document.createElement('a'), p=log.snapshot?.player;
    a.download='Free-Vector-Pilot-'+(p?p.seed+'-'+p.rev:'recovery')+'.json';
    a.href=URL.createObjectURL(new Blob([log.raw],{type:'application/json'}));
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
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
      add('Import logbook',restore);
      add('New pilot',reset);
    }
    add(landing?'Discard flight · Main menu':'Main menu',home);
    panel.querySelector('button').focus();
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
  function restore(){
    const input=document.createElement('input');
    input.type='file';
    input.accept='.json,application/json';
    input.onchange=()=>{
      const file=input.files[0];
      if(!file||!active)return;
      if(file.size>MAX_BYTES)return report('File exceeds the logbook limit.');
      if(confirm('Check this backup and replace the current pilot if valid? Export first to keep both.'))
        change(async()=>log.restore(await file.text()),()=>show('overview',undefined,'Logbook restored.'),report);
    };
    input.click();
  }
  function reset(){
    if(confirm('Start a new pilot and replace the current save? Export first to keep a copy.'))
      change(()=>log.reset(seed()),()=>show('overview',undefined,'New pilot registered.'),report);
  }
  function show(tab='overview',to,message=''){
    stop?.();
    const {player,entries}=log.snapshot, ticket=log.ticket;
    stop=showPort(root,{
      player,portKey:portKey(),receipts:entries,tab,to,message,volatile:!storage,
      selectTab:show,leave:()=>{if(!busy)home();},download,restore,reset,
      perform(action,next,destination){
        if(action.type==='flight')return;
        change(()=>log.commit(ticket,action),r=>show(next,destination,r.text),reason=>show(tab,to,reason));
      },
      depart(destination,density,handling){
        if(!active||busy)return;
        if(!log.canDepart)return report('Logbook full. Export a copy before starting a new career.');
        boarding=ticket;
        launch('career',{player,to:destination,density,atmosphere:{handling,departure:'surface'}},player.seed);
      }
    });
  }
  function enter(message=''){
    setScreen('port');
    active=true;
    boarding=null;
    root.replaceChildren();
    change(()=>log.open(seed()),()=>show('overview',undefined,message),err=>recovery(err,()=>enter()));
  }
  function arrived(action){
    setScreen('port');
    active=true;
    root.replaceChildren();
    const ticket=boarding;
    function save(){
      change(()=>log.commit(ticket,action),r=>{
        boarding=null;
        show('overview',undefined,r.text);
      },err=>recovery('Arrival unsaved. '+err,save,true));
    }
    save();
  }
  return {enter,arrived,close,player:()=>log.snapshot?.player??null};
}
