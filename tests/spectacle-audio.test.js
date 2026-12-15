// SPDX-License-Identifier: Apache-2.0
import {test,expect} from 'bun:test';
import {SpectacleAudio,projectSound,fleetVoice,nearestMotor} from '../src/spectacle-audio.js';
import {AudioProbe} from './spectacle-audio-context.js';
import {createBattle,battleTick} from '../src/capital.js';

const pilot={pos:[0,0,0],vel:[10,0,0],q:[0,0,0,1],speed:155};
const flying={...pilot,status:'flying',sites:[],worldId:'cinder',living:{music:'exploration'},
  terrain:{region:()=>'iron'},combat:{objects:[]}};
const room={...flying,under:{inside:true,near:'iron',node:'arena',facilities:{iron:{id:'iron',
  nodes:{arena:[150,80,0]}}}}};
const traffic={pos:[220,0,0],vel:[-70,0,0],hull:'shrike',hp:1,side:'hostile'};

test('listener orientation, distance, bulkhead and relative flyby speed use committed ship coordinates',()=>{
  const s=Math.SQRT1_2;
  for(const [q,pos] of [[[0,0,0,1],[800,0,0]],[[0,s,0,s],[0,0,-800]],[[0,0,1,0],[-800,0,0]]]){
    const listener={...pilot,q};
    const sample=projectSound(pos,listener);
    expect(sample.pan).toBeCloseTo(.92,7);
    expect(projectSound(pos,listener,false)).toEqual({...sample,pan:0});
    expect(projectSound(pos,listener,true,true).level).toBeLessThan(sample.level);
  }
  expect(projectSound([0,0,900],pilot).level).toBeLessThan(projectSound([0,0,-900],pilot).level);
  expect(projectSound(pilot.pos,pilot)).toEqual({pan:0,level:1});
  const passing=nearestMotor([traffic],pilot,true);
  expect(passing.pan).toBeGreaterThan(.9);
  expect(passing.rate).toBeGreaterThan(nearestMotor([traffic],{...pilot,vel:[-100,0,0]},true).rate);
  expect(nearestMotor([traffic],pilot,false).level).toBe(0);
  expect(nearestMotor([{...traffic,hp:0},{...traffic,retired:true}],pilot,true).level).toBe(0);
});

test('fleet fire, lost systems and hull failures select different original instruments',()=>{
  const voice=(type,extra={},hull='shrike')=>fleetVoice({type,...extra},{hull});
  const gun=weapon=>voice('fire',{weapon});
  expect(new Set(['Pulse','Cannon','Plasma','Beam','Torpedo'].map(gun)).size).toBe(5);
  expect(gun('not-declared')).toBeNull();
  expect(voice('hit',{absorb:13,hull:0})).toBe('screen');
  expect(voice('hit',{absorb:13,hull:1})).toBe('plate');
  expect(voice('disabled',{system:'reactor'})).toBe('reactor');
  expect(voice('disabled',{system:'engine'})).toBe('short');
  expect(voice('destroyed')).not.toBe(voice('destroyed',{},'fighter'));
  expect(voice('wreck')).toBeNull();
});

test('single live transport, independent controls, bounded admissions, background flush and restoration',()=>{
  const before=globalThis.AudioContext;
  const a=new SpectacleAudio();
  try{
    globalThis.AudioContext=AudioProbe;
    a.configure({engineVol:31,quality:'high'});
    a.start();
    const c=a.context;
    a.volume(.75,.6,.7,.51,.49);
    expect(a.stats().loops).toBe(17);
    expect(c.active.size).toBe(17);
    expect(a.engineBus.gain.value).toBe(.31);
    expect(a.fx.gain.value).toBe(.6);
    expect(a.ambient.gain.value).toBe(.49);
    expect(a.radio.gain.value).toBe(.51);
    expect(a.music.gain.value).toBe(.7);
    a.title();
    expect(a.stats().musicScene).toBe('title');
    const cues=new Set();
    for(const [g,h] of [[flying,420],[flying,60],[{...flying,living:{music:'combat'}},220],
      [{...flying,prospect:{mode:'cut',beam:true}},120], [room,20]]){
      a.update(250,false,h,g);
      cues.add(a.scene);
    }
    expect(Array.from(cues)).toEqual(['exploration','approach','combat','industry','tunnel']);
    expect(c.active.size).toBe(21);
    expect(a.engine.outputs.has(a.room.send)).toBe(false);
    a.configure({adaptiveMusic:false,spatialAudio:false,reverb:false});
    a.update(300,true,50,room);
    expect(a.room.wet.gain.value).toBe(0);
    expect(a.room.stem.gain.value).toBe(0);
    expect(a.scene).toBe('original');
    expect(a.fx.channelCount).toBe(1);
    a.pause();
    c.advance(.05);
    a.configure({adaptiveMusic:true});
    a.port('campaign');
    expect(a.scene).toBe('briefing');
    a.port('industry','process');
    expect(a.scene).toBe('industry');
    expect(a.voices.size).toBe(1);
    a.port('industry','flight');
    expect(a.scene).toBe('recovery');
    a.background();
    expect(c.state).toBe('suspended');
    expect(a.voices.size).toBe(0);
    a.foreground();
    expect(c.state).toBe('running');
    expect(a.scene).toBe('industry');
    a.pause();c.advance(.05);
    const b=createBattle({scenario:'assault',hull:'resolute'});
    const outbound={player:{...pilot,pos:[0,-80,0]},phase:'departure',heavy:false,
      gate:{pos:[0,0,-600]},info:{},discoveries:[],effects:[],tick:0};
    const snapshot=JSON.stringify(outbound);
    a.start();a.ship(outbound,'jump');
    expect(a.scene).toBe('gate');
    expect(a.wind.gain.value).toBe(0); // negative local Y is still vacuum
    a.ship({...outbound,phase:'transit'},'jump');
    expect(a.scene).toBe('transit');
    expect(JSON.stringify(outbound)).toBe(snapshot);
    a.jump(outbound);
    expect(a.stats().voices).toBe(1);
    Object.assign(outbound,{tick:124,phase:'transit',transitTick:120});
    a.jump(outbound);a.jump(outbound);
    expect(a.stats().voices).toBe(3);
    Object.assign(outbound,{tick:253,phase:'arrival',arrivalTick:250});
    a.jump(outbound);a.jump(outbound);
    expect(a.stats().voices).toBe(5);
    a.pause();c.advance(.06);a.start();
    const warmBuffers=c.counts.buffers;
    a.ship(b,'fleet');
    expect(['fleet','combat']).toContain(a.scene);
    const formation=b.ships.find(s=>s.side==='hostile');
    const event={type:'fire',id:formation.id,pos:formation.pos,weapon:'Cannon'};
    const traffic=Array(30).fill(event);
    const frame={...b,events:[...traffic,...traffic.map(v=>({...v,id:b.player.id})),
      ...Array(4).fill({...event,type:'destroyed'}),{type:'won',id:b.player.id,pos:b.player.pos}]};
    for(let i=0;i<1000;i++){
      a.start();
      const j=i%4;
      a.configure({quality:['retro','classic','high','ultra'][j],engineVol:j*30,
        adaptiveMusic:!!(i%5),spatialAudio:!!(i%3),reverb:!!(i%7)});
      a.volume(i%2,.8,.36,.8,.7);
      expect(a.master.gain.value).toBe(i%2);
      a.update(200,false,60,room);
      frame.tick=i;
      a.fleet(frame);
      a.play('screen',pilot,pilot.pos,{cap:99});
      expect(a.stats().backgroundLimit).toBe([6,10,13,16][j]);
      expect(a.voices.size).toBe(24);
      const drops=a.drops;
      a.fleet(frame);
      expect(a.drops).toBe(drops); // same tick is already admitted
      a.pause();c.advance(.06);
      expect(c.active.size).toBe(21);
      expect(a.voices.size).toBe(0);
    }
    expect(c.counts.buffers).toBe(warmBuffers);
    expect(a.stats().peakVoices).toBe(24);
    expect(a.context).toBe(c);
    a.start();
    for(let i=0;i<300;i++){
      battleTick(b,{});
      const snapshot=JSON.stringify(b);
      a.fleet(b);a.ship(b,'fleet');
      expect(JSON.stringify(b)).toBe(snapshot);
      c.advance(1/120);
    }
    a.dispose();a.dispose();
    expect(c.state).toBe('closed');
    expect(a.stats().loops).toBe(0);
    expect(a.voices.size).toBe(0);
    expect(a.bank).toBeNull();
  }finally{
    a.dispose();
    if(before)globalThis.AudioContext=before;
    else delete globalThis.AudioContext;
  }
});

test('an unavailable browser audio device leaves simulation observers usable',()=>{
  const before=globalThis.AudioContext;
  const a=new SpectacleAudio();
  try{
    globalThis.AudioContext=class{constructor(){throw Error('no device')}};
    a.start();a.title();a.update(240,false,100,room);a.fleet({});a.jump({});
    expect(a.stats().active).toBe(false);
    expect(a.stats().available).toBe(false);
  }finally{
    if(before)globalThis.AudioContext=before;
    else delete globalThis.AudioContext;
  }
});
