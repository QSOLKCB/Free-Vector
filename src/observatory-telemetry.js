// SPDX-License-Identifier: Apache-2.0
import {createProbes,deviceInfo,resourceSample} from './observatory-probes.js';

// Retain raw RAF intervals for independent reproduction. Never wrap, sample
// down, or silently throw away an outlier to fit a history.
const MAX_FRAMES=1_000_000,MAX_SEGMENTS=4096;
const stages=['poll','simulation','dispatch','audio','render','hud','transition','telemetry'];
const ceilings=[1000/144,1000/120,1000/90,1000/60,1000/45,1000/30,50,100,250,500,1000];
const stamp=()=>performance.now();
const validMs=n=>Number.isFinite(n)&&n>=0;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const unit=n=>Math.min(1,Math.max(0,n));
const summary=()=>({samples:0,totalMs:0,maxMs:null,meanMs:null});
function add(r,d){
  if(!validMs(d))return;
  r.totalMs+=d;r.samples++;
  r.maxMs=Math.max(r.maxMs??0,d);
  r.meanMs=r.totalMs/r.samples;
}

export function frameMetrics(intervals,ticks){
  const n=intervals.length;
  if(!n)return null;
  if(!count(ticks)||intervals.some(x=>!Number.isFinite(x)||x<=0))throw RangeError('Invalid frame sample');
  const ordered=Float64Array.from(intervals).sort();
  const rank=p=>ordered[Math.ceil(n*p/100)-1];
  function low(percent){
    const frames=Math.ceil(n*percent/100);
    let elapsed=0;
    for(let i=n-frames;i<n;i++)elapsed+=ordered[i];
    return 1000*frames/elapsed;
  }
  const ms=intervals.reduce((a,b)=>a+b,0);
  return {fps:1000*n/ms,meanMs:ms/n,p50Ms:rank(50),p95Ms:rank(95),p99Ms:rank(99),
    maxMs:ordered[n-1],low1Fps:low(1),low01Fps:low(.1),ticksPerSecond:1000*ticks/ms};
}

function aggregate(bank,values){
  if(!bank.first)bank.first=values;
  bank.last=values;
  for(const [key,n] of Object.entries(values)){
    if(validMs(n))bank.peak[key]=Math.max(n,bank.peak[key]??0);
    else if(!(key in bank.peak))bank.peak[key]=null;
  }
  bank.samples++;
}

function observeLongTasks(enabled,state){
  let observer,disposed=false;
  const total={status:enabled?'UNAVAILABLE':'NOT RUN',count:0,totalMs:0,maxMs:null};
  function accept(entries){
    // Delivery may precede the following RAF. Comparing to the *previous*
    // frame timestamp would systematically discard long work between frames.
    if(disposed||state.anchor===null)return;
    for(const e of entries){
      if(!validMs(e.startTime)||e.startTime<state.anchor||!validMs(e.duration))continue;
      total.count++;
      total.totalMs+=e.duration;
      total.maxMs=Math.max(total.maxMs??0,e.duration);
    }
  }
  if(enabled&&globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
    try{
      observer=new PerformanceObserver(list=>accept(list.getEntries()));
      observer.observe({type:'longtask'});
      total.status='PASS';
    }catch{observer?.disconnect();observer=null;}
  }
  return {total,dispose(){
    if(!observer)return;
    accept(observer.takeRecords());disposed=true;observer.disconnect();observer=null;
  }};
}

// One instance owns one recording, including transitions across workload
// boundaries. It has no dependency on a mutable flight or preference object.
export function createTelemetry(settings,canvas=document.getElementById('world'),renderer=null){
  const config=structuredClone(settings);
  const {seconds,warmup,detail}=config;
  if(!validMs(seconds)||seconds<1||seconds>3600||!validMs(warmup)||warmup>30||
      !['minimal','full'].includes(detail))throw RangeError('Invalid observation period or detail');
  const full=detail==='full',target=seconds*1000;
  const probes=createProbes(renderer,canvas,full);
  const time={first:null,anchor:null,last:null};
  const long=observeLongTasks(full,time);
  const intervals=[],history=[],transitions=[],errors=[],warnings=[];
  const bins=Array(ceilings.length+1).fill(0);
  const resources={samples:0,first:null,last:null,peak:{}};
  const cpu=Object.fromEntries(stages.map(name=>[name,summary()]));
  const submission={render:summary(),copy:summary()};
  const device=deviceInfo(probes.gl);
  const lag={catchUps:0,excludedMs:0,dropped:0,deferred:0};
  let phase='warmup',elapsedMs=0,warmupMs=0,ticks=0,transitionCount=0,workload=null;
  let opened=false,measuring=false,closed=false,stampAt=0,lastMs=null,nextSample=0;
  let geometry=null,interval=0,transitionMs=0,warmupTicks=0,workloadReader=null;
  const onLoss=()=>fail('WebGL context lost');
  const onVisibility=()=>{if(globalThis.document?.hidden)fail('Recording hidden');};
  canvas?.addEventListener?.('webglcontextlost',onLoss);
  globalThis.document?.addEventListener?.('visibilitychange',onVisibility);
  const body=()=>({
    phase,status:phase==='complete'?(1000*intervals.length/elapsedMs>=60?'PASS':'FAIL'):'INCOMPLETE',
    elapsedMs,warmupMs,frames:intervals.length,ticks,transitionCount,
    progress:unit(elapsedMs/target)
  });
  const msg=e=>String(e?.message??e).slice(0,320);
  function warning(reason){
    const s=msg(reason);
    if(!warnings.includes(s)&&warnings.length<20)warnings.push(s);
  }
  function close(next){
    if(closed)return;
    closed=true;
    opened=measuring=false;
    phase=next;
    long.dispose();
    probes.dispose();
    canvas?.removeEventListener?.('webglcontextlost',onLoss);
    globalThis.document?.removeEventListener?.('visibilitychange',onVisibility);
    if(workloadReader){
      try{workload=structuredClone(workloadReader());}
      catch(e){errors.push('Final workload trace · '+msg(e));phase='failed';}
    }
    workloadReader=null;
  }
  function fail(reason){
    if(!closed){
      errors.push(msg(reason));
      close('failed');
    }
    return false;
  }
  function stop(reason){
    if(!closed&&reason)warning(reason);
    close('stopped');
    return false;
  }
  function begin(now){
    if(closed)return false;
    if(opened)return fail('Previous frame was not closed');
    if(!validMs(now)||time.last!==null&&now<=time.last)return fail('RAF clock did not advance');
    if(globalThis.document?.hidden)return fail('Recording hidden');
    if((globalThis.innerWidth??null)!==device.viewport[0]||
       (globalThis.innerHeight??null)!==device.viewport[1]||
       (globalThis.devicePixelRatio??null)!==device.dpr)return fail('Fixed display configuration changed');
    if(!probes.gl||probes.gl.isContextLost?.())return fail('WebGL 2 unavailable');
    measuring=time.anchor!==null;
    if(measuring&&intervals.length===MAX_FRAMES)return fail('Interval history full');
    opened=true;
    time.first??=now;
    interval=time.last===null?0:now-time.last;
    time.last=now;
    if(!measuring){
      warmupMs=now-time.first;
      if(warmupMs>=warmup*1000){
        time.anchor=now;
        phase='running';
      }
    }
    if(full)stampAt=stamp();
    return true;
  }
  function mark(segment){
    if(!full||!opened||!measuring)return;
    const at=stamp();
    if(Object.hasOwn(cpu,segment))add(cpu[segment],at-stampAt);
    else warning('Unknown CPU segment '+segment);
    stampAt=at;
  }
  function beforeDraw(){if(measuring&&opened)probes.before();}
  function afterDraw(){if(measuring&&opened)probes.after();}
  function snapshot(frame){
    // Diagnostic counters can be unavailable on a supported flight.
    try{
      const sample=resourceSample(frame.stats?.(),frame.audio?.(),probes);
      aggregate(resources,sample);
      add(submission.render,sample.renderMs);
      if(sample.copies)add(submission.copy,sample.copyMs);
      if(elapsedMs>=nextSample){
        history.push({elapsedMs,ticks,transitionCount,...sample});
        nextSample=(Math.floor(elapsedMs/1000)+1)*1000;
      }
    }catch(e){warning('Counters unavailable · '+msg(e));}
  }
  function end(frame){
    if(closed)return false;
    if(!opened)return fail('Frame ended without a timestamp');
    afterDraw();
    opened=false;
    if(!count(frame?.ticks)||!count(frame.ticks+ticks+warmupTicks))return fail('Invalid tick delta');
    if(frame.elapsed!==undefined&&(!validMs(frame.elapsed)||Math.abs(frame.elapsed*1000-interval)>1e-6))
      return fail('Input clock and RAF disagree');
    if(typeof frame.workload==='function')workloadReader=frame.workload;
    const gl=probes.gl;
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    if(!(w>0&&h>0)||gl.isContextLost?.())return fail('Drawing buffer lost');
    if(!geometry){
      geometry=[w,h];
      device.buffer=geometry;
    }else if(w!==geometry[0]||h!==geometry[1]){
      return fail('Fixed drawing buffer changed');
    }
    if(!measuring){
      warmupTicks+=frame.ticks;
      return true;
    }
    const start=full?stamp():0;
    measuring=false;
    lastMs=interval;
    elapsedMs+=interval;
    intervals.push(interval);
    ticks+=frame.ticks;
    let bin=0;
    while(bin<ceilings.length&&interval>ceilings[bin])bin++;
    bins[bin]++;
    if(interval>250){
      lag.catchUps++;
      lag.excludedMs+=interval-250;
    }
    for(const k of ['dropped','deferred'])if(count(frame[k]))lag[k]+=frame[k];
    if(full){
      snapshot(frame);
      add(cpu.telemetry,stamp()-start);
    }
    if(elapsedMs>=target){
      close('complete');
      return false;
    }
    return true;
  }
  function transition(id,ms,summary){
    if(closed)return false;
    if(!validMs(ms)||typeof id!=='string')return fail('Invalid transition sample');
    if(transitionCount===MAX_SEGMENTS)return fail('Transition history full');
    transitions.push({id,ms,phase,elapsedMs,ticks,summary:structuredClone(summary??null)});
    transitionCount++;
    transitionMs+=ms;
    return true;
  }
  function live(){
    const gpu=probes.gpu();
    return structuredClone({...body(),config,renderer:device,
      intervalsMs:intervals.slice(-180),fps:elapsedMs?1000*intervals.length/elapsedMs:null,
      ticksPerSecond:elapsedMs?1000*ticks/elapsedMs:null,
      resources:resources.last,lastMs,gpuMs:gpu.meanMs,errors,warnings});
  }
  function report(){
    return structuredClone({schema:'free-vector.observatory.telemetry.v1',...body(),
      config,renderer:device,warmupTicks,...lag,intervalsMs:intervals,
      histogram:{upperMs:ceilings,counts:bins},metrics:frameMetrics(intervals,ticks),
      cpu,submission,gpu:probes.gpu(),resources,history,longTasks:long.total,
      transitions,transitionMs,workload:workloadReader?workloadReader():workload,errors,warnings});
  }
  return {begin,mark,beforeDraw,afterDraw,end,transition,status:body,live,report,fail,stop,dispose:stop};
}
