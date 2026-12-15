// SPDX-License-Identifier: Apache-2.0
// Created only by the lab. No WebGL calls or global registration on import.
import {textureBytes} from './diagnostics.js';

const now=()=>performance.now();
const read=(f,fallback=null)=>{try{return f()??fallback;}catch{return fallback;}};
const finite=n=>Number.isFinite(n)&&n>=0?n:null;

export function deviceInfo(gl){
  const debug=read(()=>gl.getExtension('WEBGL_debug_renderer_info'));
  const device=read(()=>gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const vendor=read(()=>gl.getParameter(debug.UNMASKED_VENDOR_WEBGL));
  return {
    device:device||read(()=>gl.getParameter(gl.RENDERER),'UNAVAILABLE'),
    vendor:vendor||read(()=>gl.getParameter(gl.VENDOR),'UNAVAILABLE'),
    masked:!device, version:read(()=>gl.getParameter(gl.VERSION),'UNAVAILABLE'),
    viewport:[finite(globalThis.innerWidth),finite(globalThis.innerHeight)],
    buffer:[finite(gl?.drawingBufferWidth),finite(gl?.drawingBufferHeight)],
    dpr:finite(globalThis.devicePixelRatio)
  };
}

// No readback, busy wait or gl.finish. An invalidated result never contributes
// to an average. The last few frames may still be pending at the cutoff.
export function queryPool(gl,enabled){
  let ext,active=null,samples=0,submitted=0,total=0,peak=0,skipped=0,
    pendingAtStop=0,discarded=0,disjoints=0,fault=null,disposed=false;
  const pending=[],free=[];
  if(enabled){
    ext=read(()=>gl.getExtension('EXT_disjoint_timer_query_webgl2'));
    if(!ext)fault='Timer query extension unavailable';
    else if(!(read(()=>gl.getQuery(ext.TIME_ELAPSED_EXT,ext.QUERY_COUNTER_BITS_EXT))>0))
      fault='No elapsed time counter';
  }
  const drop=q=>read(()=>gl.deleteQuery(q));
  function close(){
    if(active===null)return;
    gl.endQuery(ext.TIME_ELAPSED_EXT);
    pending.push(active);
    active=null;
  }
  function disable(reason){
    fault=reason;
    if(active!==null){
      read(()=>gl.endQuery(ext.TIME_ELAPSED_EXT));
      drop(active);
      active=null;
      discarded++;
    }
    discarded+=pending.length;
    for(const q of pending)drop(q);
    pending.length=0;
  }
  function before(){
    if(!enabled||disposed||fault||active!==null)return;
    try{
      if(gl.isContextLost())return disable('WebGL context lost');
      if(gl.getQuery(ext.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){
        skipped++;
        return;
      }
      let available=0;
      for(const q of pending){
        if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))break;
        available++;
      }
      const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
      if(disjoint!==false){
        if(disjoint!==true)return disable('Invalid disjoint flag');
        disjoints++;
        discarded+=pending.length;
        while(pending.length)drop(pending.pop());
        skipped++;
        return;
      }
      for(let n=0;n<available;n++){
        const q=pending[0],ns=gl.getQueryParameter(q,gl.QUERY_RESULT);
        pending.shift();
        free.push(q);
        if(!Number.isSafeInteger(ns)||ns<=0){
          discarded++;
          continue;
        }
        const ms=ns/1e6;
        samples++;
        total+=ms;
        peak=Math.max(peak,ms);
      }
      if(pending.length===8){skipped++;return;}
      const q=free.pop()??gl.createQuery();
      if(!q)return disable('Query allocation failed');
      try{gl.beginQuery(ext.TIME_ELAPSED_EXT,q);}
      catch(e){drop(q);throw e;}
      submitted++;
      active=q;
    }catch{disable('Driver rejected timer operation');}
  }
  function after(){
    if(active===null)return;
    try{close();}
    catch{disable('Driver rejected timer end');}
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    after();
    pendingAtStop=pending.length;
    while(free.length)drop(free.pop());
    while(pending.length)drop(pending.pop());
  }
  function report(){
    return {status:!enabled?'NOT RUN':samples?'PASS':'UNAVAILABLE',sampleCount:samples,
      submitted,skipped,discarded,disjoints,pending:disposed?pendingAtStop:pending.length+Number(active!==null),
      reason:fault??(!enabled?'Minimal instrumentation':!samples?'No valid results before cutoff':null),
      meanMs:samples?total/samples:null,maxMs:samples?peak:null};
  }
  return {before,after,report,dispose};
}

// Retain the exact own descriptor, including the absence of an own property.
// A concurrently installed third-party observer must not be overwritten.
function watch(target,key,hook,undo){
  const original=target?.[key];
  if(typeof original!=='function')return false;
  const own=Object.getOwnPropertyDescriptor(target,key);
  const replacement=hook(original);
  try{Object.defineProperty(target,key,{value:replacement,writable:true,configurable:true});}
  catch{return false;}
  undo.push(()=>{
    if(target[key]!==replacement)return;
    if(own)Object.defineProperty(target,key,own);
    else delete target[key];
  });
  return true;
}

// These are requests on the current GL context, including warm-up. A deletion
// request does not establish when a driver actually frees the underlying bytes.
function countObjects(gl,undo){
  const events={};
  for(const resource of ['Buffer','Texture','Framebuffer','Renderbuffer']){
    for(const action of ['create','delete']){
      const key=action+resource;
      events[key]=watch(gl,key,f=>function(...args){
        const result=f.apply(this,args);
        if(action==='create'?result:args[0])events[key]++;
        return result;
      },undo)?0:null;
    }
  }
  return events;
}

// Unique typed arrays reachable from submitted geometries. Interleaved
// attributes can share an array. Driver storage and transient uploads differ.
function attributeBytes(geometries,arrays){
  for(const g of geometries){
    if(g.index?.array)arrays.add(g.index.array);
    for(const a of Object.values(g.attributes??{})){
      const array=a?.array??a?.data?.array;
      if(array)arrays.add(array);
    }
  }
  let bytes=0;
  for(const a of arrays)bytes+=a.byteLength;
  return finite(bytes);
}

// Scope the interceptors to this one renderer. The GL timer covers the
// whole drawing command stream. renderMs/copyMs are host call durations.
export function createProbes(renderer,canvas,enabled){
  const gl=read(()=>renderer.getContext())??read(()=>canvas.getContext('webgl2'));
  const timer=queryPool(gl,enabled);
  const undo=[],materials=new Set(),lights=new Set(),geometries=new Set(),arrays=new Set();
  const events=enabled?countObjects(gl,undo):{};
  const submitted={traverse:fn=>fn({material:Array.from(materials)})};
  function clear(){
    materials.clear();lights.clear();geometries.clear();arrays.clear();
  }
  let tracking=false,renderMs=0,copyMs=0,passes=0,copies=0,drawCalls=0,compiles=0,
    links=0,programsCreated=0,casts=0,disposed=false,geometryCreates=0,geometryReleases=0;
  const compile=enabled&&watch(gl,'compileShader',f=>function(shader){
    compiles++;
    return f.call(this,shader);
  },undo);
  const link=enabled&&watch(gl,'linkProgram',f=>function(program){
    links++;
    return f.call(this,program);
  },undo);
  const program=enabled&&watch(gl,'createProgram',f=>function(){
    const p=f.call(this);
    if(p)programsCreated++;
    return p;
  },undo);
  const direct=enabled&&watch(renderer,'renderBufferDirect',f=>function(a,b,c,d,e,g){
    if(tracking){
      drawCalls++;
      if(d)materials.add(d);
      if(c)geometries.add(c);
      if(e?.instanceMatrix?.array)arrays.add(e.instanceMatrix.array);
      if(e?.instanceColor?.array)arrays.add(e.instanceColor.array);
    }
    return f.call(this,a,b,c,d,e,g);
  },undo);
  const copy=enabled&&watch(renderer,'copyFramebufferToTexture',f=>function(...args){
    if(!tracking)return f.apply(this,args);
    copies++;
    const start=now();
    try{return f.apply(this,args);}
    finally{copyMs+=now()-start;}
  },undo);
  function light(n){
    if(n.isLight&&n.intensity>0){
      lights.add(n);
      if(n.castShadow)casts++;
    }
  }
  const render=enabled&&watch(renderer,'render',f=>function(scene,camera){
    if(!tracking)return f.call(this,scene,camera);
    passes++;
    scene.traverseVisible?.(light);
    const start=now();
    try{return f.call(this,scene,camera);}
    finally{renderMs+=now()-start;}
  },undo);
  // Memory.geometries counts registrations, so growth/release are NET
  // changes between samples. Do not mistake them for allocator events.
  let priorGeometry;
  function before(){
    if(!enabled||disposed)return;
    renderMs=copyMs=passes=copies=drawCalls=casts=0;
    clear();
    timer.before();tracking=true;
  }
  function after(){tracking=false;timer.after();}
  function resources(){
    const observed=renderer?.info?.memory?.geometries;
    if(Number.isFinite(observed)){
      if(priorGeometry!==undefined){
        const delta=observed-priorGeometry;
        if(delta>0)geometryCreates+=delta;
        else geometryReleases-=delta;
      }
      priorGeometry=observed;
    }
    return {
      ...events,
      activeMaterials:direct?materials.size:null,
      activeGeometries:direct?geometries.size:null,
      activeGeometryBytes:direct?read(()=>attributeBytes(geometries,arrays)):null,
      activeMapBytes:direct?read(()=>textureBytes(submitted)):null,
      lights:render?lights.size:null,
      pointLights:render?[...lights].filter(l=>l.isPointLight||l.isSpotLight).length:null,
      shadowCasters:render?casts:null,
      passes:render?passes:null,directCalls:direct?drawCalls:null,
      copies:copy?copies:null,renderMs:render?renderMs:null,copyMs:copy?copyMs:null,
      programs:finite(renderer?.info?.programs?.length),
      shaderCompiles:compile?compiles:null,programLinks:link?links:null,
      programsCreated:program?programsCreated:null,
      netGeometryAdditions:priorGeometry===undefined?null:geometryCreates,
      netGeometryReleases:priorGeometry===undefined?null:geometryReleases
    };
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    timer.dispose();
    tracking=false;
    while(undo.length)read(undo.pop());
    clear();
  }
  return {gl,before,after,resources,gpu:timer.report,dispose};
}

export function resourceSample(stats,audio,probes){
  const {fx,environment,ships,post,lighting}=stats?.presentation??{};
  return {
    calls:finite(stats?.calls),triangles:finite(stats?.triangles),
    textures:finite(stats?.textures),geometries:finite(stats?.geometries),
    terrainBytes:finite(stats?.terrain?.geometryBytes),
    terrainTiles:finite(stats?.terrain?.chunks),terrainBuilds:finite(stats?.terrain?.builds),
    terrainCacheBytes:finite(stats?.terrain?.cache?.cacheBytes),
    terrainBuildMs:finite(stats?.terrain?.buildMs),
    terrainStreamMs:finite(stats?.terrain?.transitionMs),
    textureBytes:finite(stats?.textureBytes),cloudBytes:finite(stats?.clouds?.bufferBytes),
    postBytes:finite(post?.rgbaBytes),postPasses:finite(post?.passes),
    finishFallback:typeof post?.fallback==='boolean'?Number(post.fallback):null,
    shadowSize:finite(lighting?.shadowSize),
    particles:finite(fx?.particles),fragments:finite(fx?.fragments),bursts:finite(fx?.events),
    pulseLights:finite(fx?.lights),ambientParticles:finite(environment?.particles),
    lamps:finite(ships?.lamps),markings:finite(ships?.plates),
    voices:finite(audio?.voices),peakVoices:finite(audio?.peakVoices),loops:finite(audio?.loops),
    droppedCues:finite(audio?.dropped),audioBankBytes:finite(audio?.samplesAdded*4),
    audioState:audio?.state??null,reverb:typeof audio?.reverb==='boolean'?Number(audio.reverb):null,
    heapBytes:finite(read(()=>performance.memory.usedJSHeapSize)),...probes.resources()
  };
}
