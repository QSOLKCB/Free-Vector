// SPDX-License-Identifier: Apache-2.0
// Synthetic lifecycle checks. Run the real controller, 120 Hz ship, Three
// effects, mixer and recording paths. The clock, pad, GL and audio device
// are test doubles. No timing or physical hardware result is inferred.
import assert from 'node:assert/strict';
import {Scene,PerspectiveCamera,Texture} from '../vendor/three/three.module.min.js';
import {createBattle,battleTick} from '../src/capital.js';
import {inputs,defaults} from '../src/controls.js';
import {createTelemetry} from '../src/observatory-telemetry.js';
import {TIERS} from '../src/presentation.js';
import {HZ} from '../src/sim.js';
import {SpectacleAudio} from '../src/spectacle-audio.js';
import {createSpectacleFx,FX_BUDGETS} from '../src/spectacle-fx.js';
import {AudioProbe} from '../tests/spectacle-audio-context.js';
import {stateHash} from './spectacle-traces.js';

class Surface extends EventTarget {
  listeners=new Set();
  addEventListener(type,fn){super.addEventListener(type,fn);this.listeners.add(fn);}
  removeEventListener(type,fn){super.removeEventListener(type,fn);assert.ok(this.listeners.delete(fn));}
  send(type){this.dispatchEvent(new Event(type));}
}

function cockpit(){
  const win=new Surface(),doc=new Surface(),canvas=new Surface(),restore=[];
  const observers=new Set();
  let contexts=0;
  const pad={index:0,id:'Synthetic yoke',mapping:'standard',axes:[0,0,0,0],
    buttons:Array.from({length:16},()=>({pressed:false}))};
  const replace=(target,name,value)=>{
    const old=Object.getOwnPropertyDescriptor(target,name);
    Object.defineProperty(target,name,{configurable:true,value});
    restore.push(()=>old?Object.defineProperty(target,name,old):delete target[name]);
  };
  replace(globalThis,'window',win);
  replace(globalThis,'document',doc);
  replace(globalThis,'AudioContext',class extends AudioProbe {
    constructor(){super();contexts++;}
  });
  replace(globalThis,'PerformanceObserver',class {
    static supportedEntryTypes=['longtask'];
    observe(){observers.add(this);}
    takeRecords(){return [];}
    disconnect(){assert.ok(observers.delete(this));}
  });
  replace(navigator,'getGamepads',()=>[pad]);
  doc.body={classList:{contains:()=>true,add(){}}};
  let pauses=0;
  const stick=inputs(canvas,{keys:defaults,sensitivity:100},action=>{
    assert.equal(action,'pause');
    pauses++;
    stick.setPlaying(false);
  });
  return {win,doc,canvas,pad,stick,observers,contexts:()=>contexts,pauses:()=>pauses,
    dispose:()=>restore.reverse().forEach(f=>f())};
}

// Leave every query pending. A stop while drawing must release each token
// and restore all wrappers even if the driver never produces a result.
function recorder({canvas,doc,observers},index){
  const pending=new Set(),ext={TIME_ELAPSED_EXT:1,QUERY_COUNTER_BITS_EXT:2,GPU_DISJOINT_EXT:3};
  const gl={drawingBufferWidth:960,drawingBufferHeight:540,isContextLost:()=>false,
    getExtension:name=>index%2===0&&name==='EXT_disjoint_timer_query_webgl2'?ext:null,
    getParameter:key=>key===ext.GPU_DISJOINT_EXT?false:null,
    getQuery:(_,key)=>key===ext.QUERY_COUNTER_BITS_EXT?32:null,getQueryParameter:()=>false,
    createQuery(){const q={};pending.add(q);return q;},
    deleteQuery:q=>pending.delete(q),beginQuery(){},endQuery(){},compileShader(){}};
  const renderer={getContext:()=>gl,render:scene=>scene.updateMatrixWorld(),copyFramebufferToTexture(){}};
  const {render,copyFramebufferToTexture}=renderer,{compileShader}=gl;
  const listeners=[canvas.listeners.size,doc.listeners.size];
  const lab=createTelemetry({seconds:15,warmup:0,detail:'full'},canvas,renderer);
  assert.deepEqual([canvas.listeners.size,doc.listeners.size],listeners.map(n=>n+1));
  assert.equal(observers.size,1);
  assert.notEqual(render,renderer.render);
  assert.ok(lab.begin(0)&&lab.end({ticks:0}));
  function draw(scene,fx,audio,n){
    assert.ok(lab.begin(n*1000/HZ));
    lab.beforeDraw();
    renderer.render(scene);
    renderer.copyFramebufferToTexture();
    assert.ok(lab.end({ticks:1,stats:()=>({presentation:{fx}}),audio:()=>audio.stats()}));
  }
  function dispose(){
    assert.ok(lab.begin(9000/HZ));
    lab.beforeDraw();
    const held=pending.size;
    assert.equal(held,index%2===0?8:0);
    switch(index%3){
      case 0:lab.stop('Cancelled');break;
      case 1:canvas.send('webglcontextlost');break;
      case 2:doc.hidden=true;doc.send('visibilitychange');doc.hidden=false;break;
    }
    const report=lab.report();
    assert.equal(report.phase,index%3===0?'stopped':'failed');
    assert.equal(report.status,'INCOMPLETE');
    assert.equal(report.ticks,8);
    assert.equal(report.resources.samples,8);
    assert.ok(report.resources.peak.particles>0);
    assert.equal(report.resources.peak.voices,24);
    assert.equal(report.gpu.status,'UNAVAILABLE');
    lab.dispose();lab.dispose();
    assert.deepEqual([canvas.listeners.size,doc.listeners.size],listeners);
    assert.equal(observers.size,0);
    assert.equal(pending.size,0);
    assert.equal(renderer.render,render);
    assert.equal(renderer.copyFramebufferToTexture,copyFramebufferToTexture);
    assert.equal(gl.compileShader,compileShader);
    return held;
  }
  return {draw,dispose};
}

// Pull through the live polling and tick queues. Discard a queued secondary
// edge on disconnect, reject held controls after reconnect and after blur,
// require neutral before accepting a fresh precision manoeuvre.
function controls({win,stick,pad},seed,n){
  const steer=sign=>{
    pad.axes[0]=sign*(.3+(seed%671)/1000);
    for(const j of [0,4,5])pad.buttons[j].pressed=true;
  };
  const release=()=>{for(const button of pad.buttons)button.pressed=false;};
  switch(n){
    case 1:
      stick.setPlaying(true,true);
      pad.connected=true;pad.axes[0]=0;release();
      stick.poll();stick.poll();steer(1);break;
    case 2:
      pad.buttons[2].pressed=true;stick.poll();
      pad.connected=false;win.send('gamepaddisconnected');break;
    case 3:
      pad.connected=true;win.send('gamepadconnected');break;
    case 4:release();break; // stick still displaced
    case 5:stick.setPlaying(true,true);steer(-1);break;
    case 6:release();pad.axes[0]=.07;stick.poll();break;
    case 7:steer(-1);break;
    case 8:release();pad.axes[0]=0;break;
  }
  stick.poll();
  const input=stick.read(),active=n===1||n===7;
  assert.equal(input.fire,active);
  assert.equal(!!input.brake,active);
  assert.equal(input.secondary,false);
  assert.equal(Math.sign(input.yaw),n===1?1:n===7?-1:0);
  return input;
}

export function lifecycles(histories=1000){
  const rig=cockpit(),audio=new SpectacleAudio();
  const camera=new PerspectiveCamera(),scene=new Scene(),glow=new Texture();
  const chains=[],report={format:'free-vector.observatory.lifecycles.v1',status:'PASS',
    scope:'synthetic controller, Web Audio and GL devices',hz:HZ,histories,
    comparisons:0,paused:0,reconnections:0,rearmed:0,suspensions:0,muted:0,audioOff:0,
    particlesOff:0,tiers:Object.fromEntries(TIERS.map(t=>[t,0])),switches:0,
    disposals:0,releases:0,queriesReleased:0,incomplete:0,contexts:0};
  try{
    audio.start();
    const c=audio.context;
    assert.ok(c instanceof AudioProbe);
    const buffers=c.counts.buffers;
    for(let i=0;i<histories;i++){
      const seed=(Math.imul(i+1,2654435761)+49619)>>>0;
      const hull=['shrike','longhaul','resolute'][i%3];
      const b=createBattle({scenario:'recovery',difficulty:'peaceful',hull,seed});
      const reference=structuredClone(b),trace=[stateHash(reference)];
      const fx=createSpectacleFx(scene,glow),lab=recorder(rig,i);
      scene.traverse(o=>{
        if(o.isInstancedMesh)for(const r of [o,o.geometry,o.material])
          r.addEventListener('dispose',()=>report.releases++);
      });
      // Inject a cosmetic pool load only. No synthetic events enter the battle.
      for(let shot=1;shot<=32;shot++)fx.event({type:'destroyed',id:b.player.id,shot},0,b,'fleet');
      for(let n=1;n<=8;n++){
        const input=controls(rig,seed,n);
        battleTick(reference,structuredClone(input));
        battleTick(b,input);
        assert.equal(b.tick,n);
        if(n===3)report.reconnections++;
        if(n===7)report.rearmed++;
        const level=(n+i)%4,quality=TIERS[level],opts={quality,particles:n<=4};
        report.tiers[quality]++;
        if(n>1)report.switches++;
        audio.configure(opts);
        if(n<=4){
          audio.volume(n===2?0:.7,.8,.36,.8,.7);
          audio.ship(b,'fleet');audio.fleet(b);
          for(let k=0;k<32;k++)audio.play('screen',b.player,b.player.pos,{cap:24});
          assert.equal(audio.stats().voices,24);
          if(n===2){assert.equal(audio.master.gain.value,0);report.muted++;}
        }else{
          assert.ok(!audio.active);
          assert.equal(audio.stats().voices,0);report.audioOff++;
        }
        c.advance(1/HZ);
        fx.draw(b,camera,opts);
        const stats=fx.stats(),limits=FX_BUDGETS[level];
        for(const [field,limit] of Object.entries(limits))assert.ok(stats[field]<=limit,field);
        if(opts.particles)assert.ok(stats.particles>0&&stats.fragments>0);
        else{assert.equal(stats.particles+stats.fragments,0);report.particlesOff++;}
        lab.draw(scene,stats,audio,n);
        const expected=stateHash(reference);
        assert.equal(stateHash(b),expected,'observed tick '+n+' seed '+seed);
        trace.push(stateHash(input),expected);
        report.comparisons++;
        if(n===4){
          rig.win.send('blur');
          assert.equal(rig.pauses(),i+1);
          audio.background();
          assert.equal(c.state,'suspended');
          assert.equal(c.active.size,audio.stats().loops);
          report.suspensions++;
          fx.draw(b,camera,opts);
          assert.equal(stateHash(b),expected);
          report.paused++;
          audio.foreground();audio.start();
          assert.equal(c.state,'running');
          audio.pause();
        }
      }
      rig.stick.setPlaying(false);
      report.queriesReleased+=lab.dispose();
      report.incomplete++;
      fx.reset();fx.dispose();fx.dispose();
      assert.equal(scene.children.length,0);
      assert.equal(report.releases,15*(i+1));
      assert.equal(audio.context,c);
      assert.equal(c.counts.buffers,buffers);
      audio.start();
      report.disposals++;
      chains.push([seed,hull,stateHash(trace)]);
    }
    audio.dispose();
    assert.equal(c.state,'closed');
    assert.equal(c.active.size,0);
    report.contexts=rig.contexts();
    assert.equal(report.contexts,1);
    report.buffers=buffers;
    report.peakVoices=audio.stats().peakVoices;
    report.unique=new Set(chains.map(row=>row[2])).size;
    assert.equal(report.unique,histories);
    return {...report,digest:stateHash(chains),chains};
  }finally{
    audio.dispose();glow.dispose();rig.dispose();
  }
}

if(import.meta.main)console.log(JSON.stringify(lifecycles()));
