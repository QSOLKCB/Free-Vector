// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {createObservatory,recordingOptions} from '../src/observatory-session.js';
import {SpectacleAudio} from '../src/spectacle-audio.js';
import {AudioProbe} from './spectacle-audio-context.js';
import {WORKLOADS} from '../src/observatory-workloads.js';
import {TIERS} from '../src/presentation.js';

const owner=Object.freeze({master:35,quality:'classic',resolution:52,exposure:113,lights:false,
  bloom:false,reducedMotion:true,flashes:false,keys:{use:'KeyC'},seed:9849});

test('fixed presentation is explicit, preserves accessibility and cannot leak a binding',()=>{
  for(const quality of TIERS)for(const {id} of WORKLOADS){
    const {config,display}=recordingOptions({quality,id},owner,false);
    expect(config).toMatchObject({quality,seed:49619,id,ids:[id],audio:true,audioRequested:true,
      seconds:15,warmup:2,hz:120,detail:'full',particles:true,
      effective:{resolution:100,adaptiveResolution:false,reducedMotion:true,shake:false,
        flashes:false,lights:true,particles:true,sound:{master:35}}});
    expect(config.effective.bloom).toBe(quality==='high'||quality==='ultra');
    expect(JSON.stringify({config,display})).not.toContain('KeyC');
    expect(display.exposure).toBe(100);
  }
});
test('audio checkboxes respect mute and the order of an active tape is immutable to callers',()=>{
  const ids=['jump','fleet'];
  const {config}=recordingOptions({id:'jump',ids,particles:false},owner,true);
  ids.reverse();
  expect(config).toMatchObject({ids:['jump','fleet'],audio:false,audioRequested:true,
    effective:{particles:false}});
  expect(recordingOptions({id:'fleet'},{master:0},false).config.audio).toBe(false);
});
test('bad input cannot quietly select a less expensive recording',()=>{
  for(const override of [{id:'other'},{ids:[]},{ids:['fleet','unknown']},{ids:['jump']},
    {seed:-1},{seed:2**32},{seconds:0},{seconds:3601},{warmup:31},{warmup:NaN},
    {detail:'off'},{quality:'highest'},{quality:'adaptive'},{audio:0},{particles:'yes'}])
    expect(()=>recordingOptions({id:'fleet',...override},owner,false)).toThrow();
});

// Exercise the real session, workload and mixer configuration without requiring
// a physical display or Web Audio device.
function mixerSession(quality='retro'){
  const opts=Object.freeze({...owner,quality,engineVol:27,spatialAudio:false});
  const audio=new SpectacleAudio(),caps=[];
  const volume=(sound=opts)=>{
    audio.configure(sound);
    caps.push(audio.stats().backgroundLimit);
  };
  const noop=()=>{};
  const canvas={getContext:()=>({drawingBufferWidth:1920,drawingBufferHeight:1080})};
  const view={rendererForLab:()=>null,reset:noop,drawFleet:noop,stream:noop};
  const root={querySelector:()=>({value:'fleet',focus:noop})};
  const lab=createObservatory({opts,root,view,audio,canvas,volume,muted:()=>false});
  lab.open();
  return {lab,audio,caps};
}
test('each recording tier selects its background voice cap and restores the owner on stop or failure',()=>{
  const {lab,audio}=mixerSession();
  for(const [quality,backgroundLimit] of Object.entries({retro:6,classic:10,high:13,ultra:16})){
    lab.api.start({id:'fleet',quality});
    expect(audio.stats()).toMatchObject({backgroundLimit,engine:.27,spatial:false});
    if(quality==='high')lab.fail('Recording lost focus');
    else lab.api.stop();
    expect(audio.stats().backgroundLimit).toBe(6);
  }
  lab.api.start({id:'fleet',quality:'ultra',audio:false});
  expect(audio.stats().backgroundLimit).toBe(6);
  lab.api.stop();
});
test('a second scene opens with the recorded mixer tier and an interrupted restart restores it',()=>{
  const {lab,audio,caps}=mixerSession();
  lab.api.start({id:'fleet',ids:['fleet','fighter'],quality:'ultra',detail:'minimal',warmup:30});
  for(let i=0;i<=49;i++)lab.frame(i*250,()=>{});
  expect(lab.api.status()).toMatchObject({phase:'warmup',transitionCount:1});
  expect(caps).toEqual([16,16]);
  lab.api.stop();
  expect(caps).toEqual([16,16,6]);
  audio.start=()=>{throw Error('Audio interrupted');};
  expect(()=>lab.api.start({id:'fleet',quality:'classic'})).toThrow('Audio interrupted');
  expect(lab.api.status().phase).toBe('failed');
  expect(caps).toEqual([16,16,6,6]);
});

test('the active mixer keeps Ultra into Fighter and restores High on interruption',()=>{
  const before=globalThis.AudioContext;
  const {lab,audio}=mixerSession('high');
  try{
    globalThis.AudioContext=AudioProbe;
    lab.api.start({id:'fleet',ids:['fleet','fighter'],quality:'ultra',detail:'minimal',warmup:0});
    // Pass the 1,440-tick boundary with audio running throughout measurement.
    for(let i=0;i<=49;i++)lab.frame(i*250,()=>{});
    expect(lab.api.status()).toMatchObject({phase:'running',transitionCount:1});
    expect(audio.stats()).toMatchObject({active:true,backgroundLimit:16,engine:.27,spatial:false});
    lab.fail('Recording lost focus');
    expect(audio.stats()).toMatchObject({active:false,backgroundLimit:13,engine:.27,spatial:false});
  }finally{
    audio.dispose();
    if(before)globalThis.AudioContext=before;
    else delete globalThis.AudioContext;
  }
});
