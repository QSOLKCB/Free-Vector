#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Native Chromium audio probe and optional stereo render. No network or game state writes."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import wave

from playwright.sync_api import sync_playwright

from benchmark import read_game
from smoke_explore import wait

ROOT = Path(__file__).resolve().parents[1]
MODULES = ['audio.js', 'jump-sound.js', 'spectacle-audio.js', 'spectacle-audio-bank.js']

INSTALL = """async url=>{
  const {SpectacleAudio}=await import(url);
  const button=document.querySelector('button');
  const counts=window.counts={sources:0,buffers:0,pans:0};
  for(const [key,method] of [['sources','createBufferSource'],['buffers','createBuffer'],['pans','createStereoPanner']]){
    const make=BaseAudioContext.prototype[method];
    BaseAudioContext.prototype[method]=function(...args){
      counts[key]++;
      return make.apply(this,args);
    };
  }
  const a=window.mix=new SpectacleAudio();
  button.onclick=()=>{
    if(a.context){a.foreground();return;}
    const start=performance.now();
    a.configure({engineVol:74,quality:'ultra'});
    a.volume(.79,.78,.47,.72,.66);
    a.start();
    window.setupMs=performance.now()-start;
  };
}"""

LIVE = """async ()=>{
  const a=window.mix, c=a.context;
  const sample=c.createAnalyser(), data=new Float32Array(4096);
  sample.fftSize=data.length;
  a.master.connect(sample);
  const check=(condition,detail)=>{if(!condition)throw Error(detail);};
  async function meter(){
    const end=c.currentTime+.44;
    const deadline=performance.now()+9000;
    while(c.currentTime<end){
      if(performance.now()>deadline)throw Error('Web Audio clock stalled');
      await new Promise(resolve=>setTimeout(resolve,25));
    }
    sample.getFloatTimeDomainData(data);
    return Math.sqrt(data.reduce((v,x)=>v+x*x,0)/data.length);
  }
  const p={pos:[0,0,0],q:[0,0,0,1],speed:320,axes:[0,0,0]};
  const game={...p,terrain:{region:()=>'iron'},living:{music:'exploration'},sites:[]};
  const b={player:{...p,hull:'resolute'},ships:[],tick:0,events:[]};
  const cave={...game,under:{inside:true,node:'arena',near:'iron',facilities:{iron:{id:'iron',nodes:{arena:[350,20,0]}}}}};
  const levels={};
  a.update(320,false,300,game);
  levels.flight=await meter();
  a.volume(0,.76,.41,.85,.7);
  levels.mute=await meter();
  a.volume(.8,0,0,0,0);
  levels.engineOnly=await meter();
  a.configure({engineVol:0});
  levels.engineOff=await meter();
  check(levels.flight>.002&&levels.engineOnly>.002&&levels.mute<.0001&&levels.engineOff<.0001,
    'Master and engine levels failed '+JSON.stringify(levels));
  a.ship(b,'fleet');
  a.volume(.86,0,.55,0,0);
  levels.musicOnly=await meter();
  check(levels.musicOnly>.002&&a.wind.gain.value<.001,'Music missing or residual wind in local orbit '+JSON.stringify([levels.musicOnly,a.wind.gain.value]));
  a.volume(.8,.75,.46,.76,.72);
  a.configure({engineVol:78});
  a.update(200,false,70,cave);
  const before={...counts};
  for(let i=0;i<1000;i++){
    a.configure({quality:['retro','classic','high','ultra'][i%4],adaptiveMusic:!!(i%2),
      engineVol:i%101,spatialAudio:!!(i%7),reverb:!!(i%3)});
    if(i%3===0)a.update(300,false,200,game);
    else if(i%3===1)a.update(148,false,75,cave);
    else a.ship(b,'fleet');
  }
  const after={...counts};
  check(JSON.stringify(before)===JSON.stringify(after)&&before.sources===21,
    'Scene changes allocated new loops or buffers');
  a.configure({adaptiveMusic:false,spatialAudio:false,reverb:false});
  a.update(220,false,70,cave);
  levels.fixed=await meter();
  check(a.scene==='original'&&a.room.stem.gain.value<.001&&a.room.wet.gain.value<.001&&
    a.fx.channelCount===1,'Disabled mix option remained active');
  a.configure({engineVol:74,quality:'ultra',adaptiveMusic:true,reverb:true,spatialAudio:true});
  a.port('campaign');
  check(a.scene==='briefing','Unrecognised briefing');
  a.port('industry','process');
  const stats=[];
  for(let i=0;i<1000;i++)a.play('breach',p,[300,100,0],{cap:16});
  stats.push(a.voices.size);
  for(let i=0;i<40;i++)a.play('screen',p,[50,0,0],{cap:23});
  stats.push(a.voices.size);
  a.cue('won');
  stats.push(a.voices.size);
  check(stats.join()==='16,23,24','Lost audio priority');
  levels.saturated=await meter();
  a.pause();
  levels.paused=await meter();
  check(a.voices.size===0&&levels.paused<.0001,'Pause leaked audio');
  a.port('campaign');
  a.play('breach');
  a.background();
  await c.suspend();
  const asleep=a.stats();
  check(!asleep.active&&asleep.state==='suspended'&&asleep.voices===0,'Page remained audible');
  window.meter=meter;
  return {levels,setupMs,rate:c.sampleRate,before,after,sceneTransitions:1000,priority:stats,asleep};
}"""

RESUME = """async ()=>{
  const a=window.mix, c=a.context;
  const rms=await window.meter();
  const awake=a.stats();
  if(c!==window.original||!awake.active||awake.state!=='running'||awake.musicScene!=='briefing'||rms<.001)
    throw Error('Failed to restore the existing audio context');
  a.dispose();a.dispose();
  for(let i=0;i<100&&c.state!=='closed';i++)await new Promise(r=>setTimeout(r,12));
  if(c.state!=='closed'||a.stats().loops||a.bank)throw Error('Audio session survived disposal');
  return {rms,awake,closed:true};
}"""

# The production instruments and mixer are rendered directly. The cues are
# scripted demonstrations, never reported as an actual human playthrough.
RENDER = """async demo=>{
  const rate=48000, frames=demo?1280000:144000;
  const c=new OfflineAudioContext(2,frames,rate);
  const AC=window.AudioContext;
  const a=new window.mix.constructor();
  try{
    window.AudioContext=function(){return c;};
    a.init();
  }finally{window.AudioContext=AC;}
  a.active=true;
  a.configure({quality:'ultra',engineVol:demo?70:0});
  a.volume(.86,.87,demo?.48:0,.7,demo?.71:0);
  const p={id:'pilot',hull:'resolute',pos:[0,0,0],q:[0,0,0,1],vel:[0,0,145],speed:135};
  const ship={id:'contact',hull:'ark',side:'hostile',hp:300,pos:[530,10,0],vel:[-170,0,0]};
  const battle={player:p,ships:[p,ship],events:[],tick:0};
  const flight={...p,terrain:{region:()=>'rift'},living:{music:'exploration'},sites:[]};
  const gate={player:p,heavy:true,phase:'departure',tick:1,gate:{pos:[275,0,-250]},info:{},
    discoveries:[],effects:[]};
  const chapters=[],cues=[];
  const at=(t,fn)=>{
    const run=()=>{fn();a.count();};
    if(!t){run();return;}
    cues.push(c.suspend(t).then(()=>{run();return c.resume();}));
  };
  const scene=(bar,fn)=>at(bar*5/3,()=>{
    fn();
    chapters.push({seconds:bar*5/3,scene:a.scene});
  });
  const event=(type,weapon,extra={})=>{
    battle.tick++;
    battle.events=[{type,id:ship.id,pos:ship.pos,weapon,...extra}];
    a.fleet(battle);
  };
  if(!demo){
    // Same cue and range. A centred listener should hear equal-and-opposite sides.
    at(.6,()=>a.play('beam',p,[-350,0,0]));
    at(1.55,()=>a.play('beam',p,[350,0,0]));
    at(2.5,()=>{for(let i=0;i<1000;i++)a.play('breach',p,[0,0,-110],{cap:24});});
  }else{
    scene(0,()=>a.update(155,false,300,flight));
    at(1.02,()=>a.update(540,true,280,{...flight,speed:540,boosting:true}));
    scene(2,()=>a.update(185,false,65,flight));
    scene(3,()=>a.update(185,false,70,{...flight,under:{inside:true,node:'arena',near:'iron',
      facilities:{iron:{id:'iron',nodes:{arena:[160,20,0]}}}}}));
    at(5.66,()=>a.play('cut',p,[-170,0,0],{inside:true}));
    scene(4,()=>{a.pause();a.active=true;a.port('industry','process');});
    scene(5,()=>a.port('campaign'));
    scene(6,()=>a.ship(battle,'fleet'));
    at(10.21,()=>event('fire','Beam'));
    at(10.64,()=>{ship.pos=[-540,12,0];event('fire','Pulse');});
    at(11.35,()=>event('hit',null,{absorb:22,hull:0}));
    scene(7,()=>{
      for(let n=0;n<6;n++)battle.ships.push({...ship,id:'escort-'+n,hull:'fighter'});
      a.ship(battle,'fleet');
      event('fire','Broadside');
    });
    at(12.53,()=>{ship.pos=[575,-55,0];event('fire','Torpedo');});
    at(13.84,()=>event('hit',null,{hull:7}));
    at(14.35,()=>event('disabled',null,{system:'reactor'}));
    at(15.64,()=>event('destroyed'));
    scene(11,()=>{a.jump(gate);a.ship(gate,'jump');});
    scene(12,()=>{
      Object.assign(gate,{phase:'transit',tick:201,transitTick:201});
      a.jump(gate);a.ship(gate,'jump');
    });
    scene(13,()=>{
      Object.assign(gate,{phase:'arrival',tick:401,arrivalTick:401});
      a.jump(gate);a.ship(gate,'jump');
    });
    scene(14,()=>{a.pause();a.active=true;a.port('campaign','campaignFlight');});
    at(26.12,()=>a.pause());
  }
  const [buffer]=await Promise.all([c.startRendering(),...cues]);
  const l=buffer.getChannelData(0),r=buffer.getChannelData(1);
  let peak=0,power=0,encoded='';
  const pcm=new DataView(new ArrayBuffer(frames*4));
  for(let i=0;i<frames;i++){
    peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
    power+=l[i]*l[i]+r[i]*r[i];
    if(demo){pcm.setInt16(i*4,Math.round(l[i]*32767),true);pcm.setInt16(i*4+2,Math.round(r[i]*32767),true);}
  }
  const stats={peak,rms:Math.sqrt(power/(frames*2)),rate,frames,chapters,peakVoices:a.peakVoices};
  if(!(peak<1&&stats.rms>.002))throw Error('Clipped or silent mix '+JSON.stringify(stats));
  if(demo){
    const bytes=new Uint8Array(pcm.buffer);
    for(let i=0;i<bytes.length;i+=16384)encoded+=String.fromCharCode(...bytes.subarray(i,i+16384));
  }else{
    function rms(channel,start){
      const s=Math.round(start*rate);
      return Math.sqrt(channel.slice(s,s+rate*.32).reduce((v,n)=>v+n*n,0)/(rate*.32));
    }
    const left=[rms(l,.6),rms(r,.6)],right=[rms(l,1.55),rms(r,1.55)];
    if(!(left[0]>4*left[1]&&right[1]>4*right[0]&&a.peakVoices===24))
      throw Error('Missing spatial separation or saturation');
    Object.assign(stats,{left,right});
  }
  return {stats,pcm:demo?btoa(encoded):''};
}"""


def package(page, path, directory):
    raw = path.read_bytes()
    index = directory / 'index.html'
    index.write_bytes(read_game(raw))
    page.goto(index.as_uri())
    # The sealed game forbids eval. Ask the driver for each sample instead
    # of installing a page-side string predicate across animation frames.
    wait(page, "typeof spectacleSound==='function'&&flightReport().screen==='home'", seconds=30)
    if page.evaluate("spectacleSound().state") != 'inactive':
        raise AssertionError('Started the context before a gesture')
    page.locator('#settings').press('Enter')
    wait(page, "spectacleSound().state==='running'", seconds=30)
    page.locator('[data-tab="display"]').press('Enter')
    page.select_option('#opt-quality', 'retro')
    page.locator('[data-tab="sound"]').press('Enter')
    saved = {}
    for option in ['engineVol', 'master', 'effectsVol', 'music', 'radioVol', 'environmentVol']:
        field = page.locator('#opt-'+option)
        saved[option] = field.input_value()
    page.locator('#opt-engineVol').fill('23')
    for option in ['reverb', 'spatialAudio', 'adaptiveMusic']:
        page.locator('#opt-'+option).uncheck()
    page.locator('#done').press('Enter')
    page.locator('#mute').press('Enter')
    if page.get_attribute('#mute', 'aria-pressed') != 'true' or page.evaluate('spectacleSound().master'):
        raise AssertionError('Mute control did not latch')
    page.locator('#mute').press('Enter')
    page.reload()
    page.locator('#settings').press('Enter')
    page.locator('[data-tab="sound"]').press('Enter')
    if page.locator('#opt-engineVol').input_value() != '23' or any(
            page.locator('#opt-'+option).is_checked() for option in ['reverb', 'spatialAudio', 'adaptiveMusic']):
        raise AssertionError('Sound preferences did not survive reload')
    page.locator('#done').press('Enter')
    page.locator('#training').press('Enter')
    page.locator('#launch').press('Enter')
    wait(page, "flightReport().tick>24&&spectacleSound().active", seconds=30)
    live = page.evaluate("spectacleSound()")
    if live['musicScene'] != 'original' or live['backgroundLimit'] != 6:
        raise AssertionError('Retro tier or fixed arrangement ignored')
    if live['engine'] != .23 or live['adaptive'] or live['reverb'] or live['spatial']:
        raise AssertionError('Stored preferences failed to reach the mixer')
    page.keyboard.press('Escape')
    wait(page, "flightReport().screen==='pause'&&!spectacleSound().active", seconds=30)
    page.locator('#resume').press('Enter')
    wait(page, "flightReport().screen==='flying'&&spectacleSound().active", seconds=30)
    return dict(zipSha256=hashlib.sha256(raw).hexdigest(), defaults=saved, mute=True,
                reloaded=True, fixed=live, resumed=page.evaluate("spectacleSound()"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path, nargs='?')
    parser.add_argument('--chromium', type=Path)
    parser.add_argument('--out', type=Path, help='New JSON receipt')
    parser.add_argument('--demo', type=Path, help='New 26.67 second stereo WAV file')
    args = parser.parse_args()
    report = dict(status='FAIL', errors=[], externalRequests=[], source={
        name: hashlib.sha256((ROOT/'src'/name).read_bytes()).hexdigest() for name in MODULES})
    try:
        with TemporaryDirectory() as tmp, sync_playwright() as pw:
            directory = Path(tmp)
            entry = directory/'probe.js'
            subprocess.run(['bun', 'build', 'src/spectacle-audio.js', '--target', 'browser',
                            '--format', 'esm', '--outfile', str(entry)], cwd=ROOT,
                           check=True, stdout=subprocess.DEVNULL)
            url = 'data:text/javascript;base64,'+base64.b64encode(entry.read_bytes()).decode()
            browser = pw.chromium.launch(executable_path=str(args.chromium) if args.chromium else None,
                                         args=['--enable-unsafe-swiftshader', '--disable-dev-shm-usage'])
            report.update(chromium=browser.version)
            context = browser.new_context(offline=True, viewport={'width': 960, 'height': 640})
            context.on('request', lambda r: report['externalRequests'].append(r.url)
                       if r.url.startswith(('http:', 'https:')) else None)
            page = context.new_page()
            page.on('pageerror', lambda e: report['errors'].append(str(e)))
            page.set_content('<button>Arm or resume audio</button>')
            page.evaluate(INSTALL, url)
            page.click('button')
            page.evaluate('window.original=window.mix.context')
            report['signal'] = page.evaluate(LIVE)
            page.click('button')
            report['resume'] = page.evaluate(RESUME)
            report['stereo'] = page.evaluate(RENDER, False)['stats']
            if args.demo:
                recording = page.evaluate(RENDER, True)
                with args.demo.open('xb') as stream, wave.open(stream, 'wb') as audio:
                    audio.setparams((2, 2, recording['stats']['rate'], 0, 'NONE', 'not compressed'))
                    audio.writeframes(base64.b64decode(recording['pcm']))
                report['demo'] = dict(recording['stats'], name=args.demo.name,
                                      sha256=hashlib.sha256(args.demo.read_bytes()).hexdigest())
            if args.zip:
                report['package'] = package(page, args.zip, directory)
            browser.close()
        if report['errors'] or report['externalRequests']:
            raise AssertionError('Unexpected browser errors or network requests')
        report['status'] = 'PASS'
    except Exception as exc:
        report['errors'].append(str(exc)[:700])
        raise
    finally:
        text = json.dumps(report, indent=2, sort_keys=True)
        if args.out:
            with args.out.open('x', encoding='utf-8') as output:
                output.write(text+'\n')
        print(text)


if __name__ == '__main__':
    main()
