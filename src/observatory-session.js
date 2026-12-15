// SPDX-License-Identifier: Apache-2.0
// Disposable recordings share the actual canvas, scene factories, input
// poller, audio context and fixed step. No path to a live pilot or storage.
import {createClock,HZ} from './sim.js';
import {depthClearance} from './depths.js';
import {windLevel} from './atmosphere.js';
import {TIERS,presentation} from './presentation.js';
import {WORKLOADS,createWorkload} from './observatory-workloads.js';
import {createTelemetry} from './observatory-telemetry.js';
import {createObservatoryUI} from './observatory-ui.js';

export function recordingOptions(request,opts,muted){
  const {id,ids=[id],seed=49619,quality='high',seconds=15,warmup=2,
    detail='full',audio=true,particles=true}=request;
  if(!Array.isArray(ids)||ids.length>32||!id||ids[0]!==id||
    !ids.every(name=>WORKLOADS.some(row=>row.id===name))||!TIERS.includes(quality)||
    !Number.isInteger(seed)||seed<0||seed>0xffffffff||
    !Number.isFinite(seconds)||seconds<1||seconds>3600||!Number.isFinite(warmup)||warmup<0||warmup>30||
    !['minimal','full'].includes(detail)||typeof audio!=='boolean'||typeof particles!=='boolean')
    throw RangeError('Check flight, quality, seed and observation period');
  const enabled=audio&&!muted&&opts.master>0;
  // Do not export key maps or adopt personal quality overrides as a standard
  // tier. Preserve explicit accessibility and sound preferences.
  const display={quality,particles,seed,fov:62,resolution:100,exposure:100,markers:true,secondaryHUD:true,
    reducedMotion:opts.reducedMotion,shake:opts.shake,motion:opts.motion,flashes:opts.flashes,
    feedback:opts.feedback,effects:true,lights:true,weather:true,detail:true,grade:true,bloom:true,shadows:false};
  const sound=Object.fromEntries(['master','effectsVol','music','radioVol','engineVol','environmentVol',
    'adaptiveMusic','spatialAudio','reverb'].map(k=>[k,opts[k]]));
  const effective={...presentation(display),fov:display.fov,resolution:100,adaptiveResolution:false,
    reducedMotion:!!display.reducedMotion,sound};
  return {config:{id,ids:[...ids],seed,quality,seconds,warmup,detail,audio:enabled,particles,
    audioRequested:audio,hz:HZ,effective},display};
}

export function createObservatory({root,canvas,view,audio,channel,opts,muted,volume,home}){
  const clock=createClock();
  let meter,plan,index,display,config,last=null,open=false,running=false,setupMs;
  const status=()=>meter?.status()??{phase:'idle'};
  const live=()=>meter?.live();
  const report=()=>meter?{...meter.report(),setupMs}:null;
  function startSound(){
    if(!config.audio)return;
    audio.foreground();
    audio.start();
    // Use the recorded tier even when the owner's normal flight tier differs.
    volume({...config.effective.sound,quality:config.quality});
  }
  function settle(){
    if(!running)return;
    running=false;
    try{
      if(config.audio)audio.pause();
      meter.dispose();
      view.reset();
    }finally{
      plan=null;
      volume();
    }
  }
  function stop(){meter?.stop();settle();return status();}
  function fail(reason){meter?.fail(reason);settle();}
  function start(request){
    if(!open||running)throw Error('Open the Observatory and stop any active recording first');
    const settings=recordingOptions(request,opts,muted());
    config=settings.config;
    display=settings.display;
    const at=performance.now();
    index=0;
    clock.reset();last=null;
    plan=createWorkload(config.id,config.seed);
    view.reset();
    meter=createTelemetry(config,canvas,view.rendererForLab());
    running=true;
    try{
      startSound();
      setupMs=performance.now()-at;
    }catch(e){fail(e);throw e;}
    return status();
  }
  function exit(){
    stop();open=false;ui.close();meter=null;
    home();
    document.getElementById('observatory').focus({preventScroll:true});
  }
  function replace(){
    const summary=plan.report(),at=performance.now();
    if(config.audio)audio.pause();
    view.reset();
    index=(index+1)%config.ids.length;
    plan=createWorkload(config.ids[index],config.seed);
    startSound();
    if(!meter.transition(plan.id,performance.now()-at,summary))throw Error('Invalid scene transition');
    meter.mark('transition');
  }
  function campaignBattle(){
    const {state,sortie:s,operation}=plan;
    return s?{...state,assignment:{goal:s.goal,hold:s.hold,surface:s.surface,system:operation.system}}:state;
  }
  function step(){
    if(plan.done)replace();
    const g=plan.step();
    meter.mark('simulation');
    if(plan.kind==='surface'){
      for(const event of g.events)view.event(event,g.tick,g,display);
      meter.mark('dispatch');
      if(config.audio)for(const event of g.events)audio.cue(event.type,event,g);
    }else{
      view.stream(campaignBattle(),plan.kind,display);
      meter.mark('dispatch');
      if(config.audio){
        if(plan.sortie)channel.sound(audio,plan.sortie,plan.operation);
        else if(plan.kind==='jump')audio.jump(g);
        else audio.fleet(g);
      }
    }
    meter.mark('audio');
  }
  function draw(){
    const {kind,state:g,sortie}=plan;
    if(config.audio){
      if(kind==='surface'){
        const [x,y,z]=g.pos;
        audio.update(g.speed,g.boosting,g.under?depthClearance(g):y-g.terrain.height(x,z),
          g,g.profile,g.atmosphere?windLevel(y):1);
      }else audio.ship(g,sortie?.surface?'surface':kind);
    }
    meter.mark('audio');
    meter.beforeDraw();
    try{
      if(kind==='surface')view.draw(g,display,false,g.tick/HZ,false);
      else if(kind==='fleet')view.drawFleet(campaignBattle(),display,false);
      else view.drawPassage(g,display,false);
    }finally{meter.afterDraw();}
    meter.mark('render');
  }
  const observers={
    stats:()=>plan.kind==='surface'?view.stats():plan.kind==='fleet'?view.fleetStats():view.passageStats(),
    audio:()=>audio.stats(),workload:()=>plan.report()
  };
  function frame(now,poll){
    try{
      const active=running&&meter.begin(now);
      if(running&&!active)settle();
      poll(now);
      if(active&&running){
        if(config.audio&&last!==null&&meter.status().phase==='running'&&
            (!audio.active||audio.context?.state!=='running'))
          throw Error('Audio interrupted or unavailable. Resume sound or run a silent diagnostic.');
        meter.mark('poll');
        let ticks=0;
        const elapsed=last===null?0:(now-last)/1000;
        last=now;
        clock.advance(elapsed,()=>{step();ticks++;});
        draw();
        if(!meter.end({ticks,elapsed,...observers}))settle();
      }
    }catch(error){fail(error);}
    ui.render();
  }
  const api=Object.freeze({start,stop,report,status,live,workloads:()=>structuredClone(WORKLOADS)});
  const ui=createObservatoryUI(root,{...api,quality:opts.quality,exit});
  return {api,frame,fail,stop,open(){open=true;ui.open();},back:ui.back};
}
