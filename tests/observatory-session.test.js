// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {recordingOptions} from '../src/observatory-session.js';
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
