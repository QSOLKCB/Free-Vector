// SPDX-License-Identifier: Apache-2.0
import {describe,expect,test} from 'bun:test';
import {createTelemetry,frameMetrics} from '../src/observatory-telemetry.js';
import {deviceInfo,queryPool} from '../src/observatory-probes.js';

const base={id:'free',warmup:0,seconds:1,detail:'full',effective:{quality:'high'}};
// Synthetic API, no wall-clock assertion or physical renderer claim.
class FakeGL {
  timer={TIME_ELAPSED_EXT:11,QUERY_COUNTER_BITS_EXT:12,GPU_DISJOINT_EXT:13};
  CURRENT_QUERY=14;
  QUERY_RESULT_AVAILABLE=15;
  QUERY_RESULT=16;
  RENDERER=17;VENDOR=18;VERSION=19;
  drawingBufferWidth=1920;drawingBufferHeight=1080;
  disjoint=false;ready=true;lost=false;debug=true;
  latency=2e6;counterBits=32;active=null;
  allocated=new Set();
  getExtension(name){
    if(name==='EXT_disjoint_timer_query_webgl2')return this.timer;
    if(name==='WEBGL_debug_renderer_info'&&this.debug)return {UNMASKED_RENDERER_WEBGL:20,UNMASKED_VENDOR_WEBGL:21};
    return null;
  }
  getParameter(key){
    return ({13:this.disjoint,17:'Masked',18:'Browser',19:'WebGL 2',20:'Test GPU',21:'Test vendor'})[key];
  }
  isContextLost(){return this.lost;}
  getQuery(_,key){return key===this.CURRENT_QUERY?this.active:this.counterBits;}
  getQueryParameter(_,key){return key===this.QUERY_RESULT_AVAILABLE?this.ready:this.latency;}
  createQuery(){const q={};this.allocated.add(q);return q;}
  beginQuery(_,q){this.active=q;}
  endQuery(){this.active=null;}
  deleteQuery(q){this.allocated.delete(q);}
  compileShader(x){return x;}
  createProgram(){return {};}
  linkProgram(){}
  createTexture(){return {};}
  deleteTexture(){}
  createBuffer(){return {};}
  deleteBuffer(){}
}
function lab(opts={},gl=new FakeGL()){
  const listeners=new Set();
  const canvas={getContext:()=>gl,
    addEventListener:(event,f)=>listeners.add(f),
    removeEventListener:(event,f)=>listeners.delete(f)};
  const renderer={getContext:()=>gl,info:{memory:{geometries:7},programs:[1,2]},
    render(scene,camera){
      for(const mat of scene.mats)this.renderBufferDirect(camera,scene,scene.geometry,mat,scene.actor,null);
    },
    copyFramebufferToTexture(a,b){return a+b;},renderBufferDirect(){}
  };
  const recorder=createTelemetry({...base,...opts},canvas,renderer);
  const frame=(now,ticks=0,info={})=>recorder.begin(now)&&recorder.end({ticks,...info});
  return {recorder,frame,gl,renderer,listeners};
}
describe('Flight Observatory intervals',()=>{
  test('nearest rank and slowest percent use true frame durations, including the worst outlier',()=>{
    const intervals=[800,...Array(991).fill(10),...Array(9).fill(100)];
    const m=frameMetrics(intervals,240);
    expect(m).toMatchObject({p50Ms:10,p95Ms:10,p99Ms:10,maxMs:800,
      low1Fps:11000/1710,low01Fps:2000/900,ticksPerSecond:240000/11610,fps:1001000/11610});
    expect(intervals[0]).toBe(800);
    expect(frameMetrics([],0)).toBeNull();
    for(const bad of [0,-1,NaN,Infinity,null])expect(()=>frameMetrics([bad],0)).toThrow();
    expect(()=>frameMetrics([8],.5)).toThrow();
  });
  test('measures complete post-warmup intervals, admits overshoot and retains catch-up evidence',()=>{
    const {frame,recorder}=lab({warmup:1});
    frame(100,3);frame(1090,30);
    expect(recorder.status().phase).toBe('warmup');
    frame(1101,2);
    expect(recorder.status()).toMatchObject({phase:'running',warmupMs:1001,frames:0,ticks:0});
    frame(1351,30);
    frame(1602,30,{deferred:2,dropped:1});
    expect(frame(2110,30)).toBeFalse();
    const r=recorder.report();
    expect(r).toMatchObject({phase:'complete',status:'FAIL',frames:3,ticks:90,warmupTicks:35,
      catchUps:2,excludedMs:259,dropped:1,deferred:2,intervalsMs:[250,251,508],elapsedMs:1009});
    expect(r.histogram.counts.reduce((a,b)=>a+b,0)).toBe(3);
    expect(r.histogram.counts.slice(-4)).toEqual([1,1,1,0]);
    expect(recorder.begin(4000)).toBeFalse();
    recorder.stop();
    expect(recorder.report()).toEqual(r);
  });
  test('the target is inclusive and the live graph has a separate limit',()=>{
    const {recorder,frame}=lab({detail:'minimal',seconds:4});
    for(let i=0;i<=240;i++)frame(1000*i/60,2);
    const r=recorder.report(),live=recorder.live();
    expect(r).toMatchObject({frames:240,ticks:480,phase:'complete',status:'PASS'});
    expect(r.metrics.fps).toBe(60);
    expect(live.intervalsMs).toEqual(r.intervalsMs.slice(-180));
    expect(live.ticksPerSecond).toBe(120);
    expect(live.resources).toBeNull();
    expect(r.gpu.status).toBe('NOT RUN');
    expect(r.longTasks.status).toBe('NOT RUN');
  });
  test('short, stopped, invalid and unrenderable runs never acquire PASS',()=>{
    for(const patch of [{seconds:0},{seconds:3601},{warmup:31},{warmup:NaN},{detail:'maybe'}])
      expect(()=>lab(patch)).toThrow();
    for(const broken of [
      x=>x.frame(5),x=>x.frame(4),x=>x.frame(6,-1),x=>x.frame(305,30,{elapsed:.25}),
      x=>x.recorder.end({ticks:1}),
      x=>{x.gl.drawingBufferWidth--;x.frame(9);},x=>{x.gl.lost=true;x.frame(9);},
      x=>{for(const listener of x.listeners)listener();},
      x=>{x.recorder.begin(9);x.recorder.begin(10);},
    ]){
      const x=lab();x.frame(0);x.frame(5);broken(x);
      expect(x.recorder.status()).toMatchObject({phase:'failed',status:'INCOMPLETE'});
      expect(x.recorder.report().errors.length).toBeGreaterThan(0);
      expect(x.listeners.size).toBe(0);
    }
    const stopped=lab();stopped.frame(0);stopped.frame(1);stopped.recorder.stop('Cancelled');
    expect(stopped.recorder.report()).toMatchObject({phase:'stopped',status:'INCOMPLETE',warnings:['Cancelled']});
    const missing=lab({},null);
    expect(missing.frame(0)).toBeFalse();
    expect(missing.recorder.report().renderer.device).toBe('UNAVAILABLE');
  });
  test('long tasks between frames and still in the queue count once, then detach',()=>{
    const saved=Object.getOwnPropertyDescriptor(globalThis,'PerformanceObserver');
    let deliver,detached=0;
    class Observer{
      static supportedEntryTypes=['longtask'];
      constructor(fn){deliver=entries=>fn({getEntries:()=>entries});}
      observe(){}
      takeRecords(){return [{startTime:1700,duration:300}];}
      disconnect(){detached++;}
    }
    Object.defineProperty(globalThis,'PerformanceObserver',{value:Observer,configurable:true});
    try{
      const {recorder,frame}=lab({warmup:1});
      frame(0,0,{elapsed:0});frame(1000,30,{elapsed:1});
      deliver([{startTime:450,duration:90},{startTime:1010,duration:120}]);
      frame(2100,30,{elapsed:1.1});
      deliver([{startTime:2200,duration:600}]);
      expect(recorder.report().longTasks).toEqual({status:'PASS',count:2,totalMs:420,maxMs:300});
      expect(detached).toBe(1);
    }finally{
      if(saved)Object.defineProperty(globalThis,'PerformanceObserver',saved);
      else delete globalThis.PerformanceObserver;
    }
  });
  test('trace, transition and preference snapshots do not alias live or returned objects',()=>{
    const effective={quality:'retro'},summary={id:'free',hash:3,trace:[{until:15,input:{pitch:1}}]};
    const {frame,recorder}=lab({effective});
    frame(0);effective.quality='ultra';
    recorder.transition('combat',12,summary);
    summary.hash=4;frame(500,2,{workload:()=>summary});
    const during=recorder.report();
    during.intervalsMs[0]=0;during.workload.trace[0].input.pitch=-1;
    frame(1010,2);summary.hash=9;
    const r=recorder.report();
    expect(r.config.effective.quality).toBe('retro');
    expect(r.intervalsMs).toEqual([500,510]);
    expect(r.transitions[0].summary.hash).toBe(3);
    expect(r.transitionMs).toBe(12);
    expect(r.workload.hash).toBe(4);
    expect(r.workload.trace[0].input.pitch).toBe(1);
  });
});

describe('Non-blocking WebGL timer',()=>{
  test('records only valid, ready, non-disjoint samples and reports queries still pending at cutoff',()=>{
    const gl=new FakeGL(),q=queryPool(gl,true);
    const draw=()=>{q.before();q.after();};
    draw();draw();gl.latency=1e6;draw();
    gl.disjoint=true;draw();
    gl.disjoint=false;draw();
    for(const ns of [null,NaN,-1,0,Number.MAX_SAFE_INTEGER+1]){gl.latency=ns;draw();}
    q.dispose();
    expect(q.report()).toMatchObject({status:'PASS',sampleCount:2,meanMs:1.5,maxMs:2,
      disjoints:1,discarded:6,submitted:9,pending:1,skipped:1});
    expect(gl.allocated.size).toBe(0);
    expect(gl.active).toBeNull();
  });
  test('stalls never force synchronisation and foreign queries stay untouched',()=>{
    const gl=new FakeGL(),q=queryPool(gl,true);
    const foreign=gl.active={};
    q.before();q.after();expect(gl.active).toBe(foreign);
    gl.active=null;gl.ready=false;
    for(let i=0;i<19;i++){q.before();q.after();}
    expect(gl.allocated.size).toBe(8);
    expect(q.report()).toMatchObject({skipped:12,pending:8,sampleCount:0,status:'UNAVAILABLE'});
    q.dispose();expect(gl.allocated.size).toBe(0);
  });
  test('absent or broken optional counters do not suppress RAF intervals',()=>{
    for(const patch of [{counterBits:0},{timer:null},{createQuery:()=>null},{disjoint:null},
      {beginQuery:()=>{throw Error('unsupported');}}]){
      const gl=Object.assign(new FakeGL(),patch),{recorder,frame}=lab({},gl);
      frame(0);recorder.begin(1000);recorder.beforeDraw();
      recorder.end({ticks:30,stats:()=>{throw Error('optional counter');}});
      const r=recorder.report();
      expect(r.gpu).toMatchObject({status:'UNAVAILABLE',sampleCount:0,meanMs:null});
      expect(r).toMatchObject({frames:1,phase:'complete',errors:[]});
      expect(r.warnings.length).toBe(1);
      expect(gl.allocated.size).toBe(0);
    }
  });
  test('masked renderer is reported as such even if the API supplies a generic name',()=>{
    const gl=new FakeGL();
    expect(deviceInfo(gl)).toMatchObject({masked:false,device:'Test GPU',vendor:'Test vendor'});
    gl.debug=false;
    expect(deviceInfo(gl)).toMatchObject({masked:true,device:'Masked',vendor:'Browser'});
  });
});

describe('Bounded resource probes',()=>{
  test('per-frame lights, materials and host submission are separate from the query duration',()=>{
    const {recorder,renderer,frame,gl}=lab();
    const m={map:{image:{width:4,height:2}}},light={isLight:true,isPointLight:true,intensity:1,castShadow:true};
    const array=new Float32Array(18);
    const geometry={attributes:{a:{array},b:{data:{array}}},index:{array:new Uint16Array(6)}};
    const actor={instanceMatrix:{array:new Float32Array(16)}};
    const scene={geometry,actor,mats:[m,m,{}],traverseVisible:f=>{f(light);f({isLight:true,intensity:0});}};
    frame(0);
    for(const at of [500,1000]){
      recorder.begin(at);recorder.mark('poll');recorder.mark('simulation');recorder.beforeDraw();
      if(at===500){
        expect(gl.compileShader('abc')).toBe('abc');gl.linkProgram(gl.createProgram());
        gl.deleteTexture(gl.createTexture());gl.deleteBuffer(gl.createBuffer());
      }else renderer.info.memory.geometries--;
      renderer.render(scene,{});
      expect(renderer.copyFramebufferToTexture(2,4)).toBe(6);
      recorder.afterDraw();recorder.mark('render');
      recorder.end({ticks:30,stats:()=>({calls:3,triangles:9,textures:2,terrain:{geometryBytes:2048},
        presentation:{post:{rgbaBytes:100,fallback:false},fx:{fragments:2,particles:5}}}),
        audio:()=>({voices:at===500?4:2,samplesAdded:100})});
    }
    const r=recorder.report();
    expect(r.resources.last).toMatchObject({calls:3,triangles:9,textures:2,terrainBytes:2048,
      postBytes:100,fragments:2,particles:5,voices:2,audioBankBytes:400,directCalls:3,passes:1,
      copies:1,activeMaterials:2,lights:1,pointLights:1,shadowCasters:1,shaderCompiles:1,
      programs:2,programLinks:1,programsCreated:1,netGeometryReleases:1,activeMapBytes:32,
      createTexture:1,deleteTexture:1,createBuffer:1,deleteBuffer:1,activeGeometries:1,
      activeGeometryBytes:148});
    expect(r.resources.peak.voices).toBe(4);
    expect(r.resources.first.voices).toBe(4);
    expect(r.history.length).toBe(2);
    for(const stage of ['poll','simulation','render','telemetry'])expect(r.cpu[stage].samples).toBe(2);
    expect(r.submission.render.samples).toBe(2);
    expect(r.submission.copy.samples).toBe(2);
    expect(r.gpu.meanMs).toBe(2);
  });
  test('1,000 repeated mixed-detail probe lifecycles release every query, hook and listener',()=>{
    const gl=new FakeGL();
    let full=0,minimal=0;
    for(let i=0;i<1000;i++){
      const detail=i%4===0?'minimal':'full';
      const {recorder,frame,renderer,listeners}=lab({detail},gl);
      frame(0);
      recorder.begin(500);recorder.beforeDraw();
      if(i%3===0)recorder.fail('interrupted');
      else recorder.end({ticks:1,stats:()=>{if(detail==='full')full++;else minimal++;}});
      recorder.dispose();recorder.dispose();
      expect(gl.allocated.size).toBe(0);
      expect(gl.active).toBeNull();
      expect(Object.hasOwn(gl,'compileShader')).toBeFalse();
      expect(renderer.render.name).toBe('render');
      expect(listeners.size).toBe(0);
    }
    expect(minimal).toBe(0);expect(full).toBe(500);
  });
});
