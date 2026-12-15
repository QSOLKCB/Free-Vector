#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Steer each heavy hull, request an early return, perturb guidance and cross the slip.

Use the extracted archive in a real offline Chromium page. Only synthetic DOM
events and a standard Gamepad API fixture provide input. No simulation or
clock writes. Each exercise launches in a fresh context with no career.
"""
import argparse
from importlib.metadata import version
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from smoke_ascension import extract, enter, FLAGS
from smoke_explore import capture, wait
from verify_helmsman import COURSES, verify_helmsman


# The first deliberate command waits for pointerlockchange. The observer
# reads the same structured public snapshot available to the other pilots.
PILOT = """device=>{
  const v=window.helmFlight={samples:[],commands:[],device};
  const canvas=document.getElementById('world');
  const pad={mapping:'standard',index:0,connected:true,id:'Academy test controller',
    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
  if(device==='pad')Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement===canvas)v.lock=flightReport().tick;
  },{once:true});
  function send(t,action,value){
    v.commands.push([t,action,value]);
    if(action==='mouse'){
      canvas.dispatchEvent(new MouseEvent('mousemove',{movementX:value,bubbles:true}));
    }else if(action==='stick')pad.axes[0]=value;
    else if(action==='L3')pad.buttons[10]={value:+value,pressed:value};
    else window.dispatchEvent(new KeyboardEvent(value?'keydown':'keyup',{code:action}));
  }
  const steer=(t,on)=>device==='pad'?send(t,'stick',on ? .8 : 0):
    device==='keyboard'?send(t,'KeyQ',on):on&&send(t,'mouse',160);
  let next=0,sign=1;
  function observe(){
    const b=fleetReport();
    if(!b)return requestAnimationFrame(observe);
    const t=b.tick,p=b.player,info=b.docking;
    if(!v.launch)v.launch={hull:p.hull,gate:b.gate,origin:b.launchGate,
      home:b.home.id,scenario:b.scenario,difficulty:b.difficulty,world:b.world,seed:b.seed};
    const s=v.latest={tick:t,pos:p.pos,vel:p.vel,q:p.q,cleared:b.cleared,assist:b.assist,
      stage:info?.stage,clearance:info?.clearance,inbound:!!b.inbound};
    const prev=v.samples.at(-1);
    if(!prev||s.tick-prev.tick>=24||s.stage!==prev.stage||s.assist!==prev.assist||
       s.cleared!==prev.cleared||s.inbound!==prev.inbound||b.status!=='flying')v.samples.push(s);
    if(localStorage.getItem('fv.independent.v3')!==null||b.career)v.error='Career changed';
    if(b.status!=='flying'){
      v.final=fleetDebrief();
      if(!v.final)v.error='Missing debrief';
    }else if(b.screen!=='flying'||t>6000)v.error='Flight interrupted or overtime';
    else if(v.lock===undefined&&t>240)v.error='No pointer lock';
    else if(v.turn===undefined&&v.lock!==undefined&&t>=65){
      v.turn=t;steer(t,true);
    }else if(v.turn!==undefined&&v.release===undefined&&t-v.turn>=68){
      v.release=t;steer(t,false);
    }else if(v.release!==undefined&&v.request===undefined&&t-v.release>=56){
      v.request=t;v.requestPose=s;
      if(device==='pad')send(t,'L3',true);
      else{send(t,'KeyL',true);send(t,'KeyL',false);}
    }else if(v.request!==undefined&&t>v.request){
      if(pad.buttons[10].pressed)send(t,'L3',false);
      if(b.assist!=='dock')v.error='Guidance disengaged';
      else if(device!=='keyboard'&&t>=next){
        // Alternate by direction. Above the previous 0.02 cancellation
        // threshold, below deliberate steering, kept up through final.
        if(device==='pad')send(t,'stick',.23*sign);
        else send(t,'mouse',12*sign);
        sign*=-1;
        next=t+42;
      }
    }
    if(v.error||v.final){
      v.log=b.log;
      v.done=true;
    }else requestAnimationFrame(observe);
  }
  requestAnimationFrame(observe);
}"""


def exercise(browser, url, out, report, hull):
    scenario, device, _ = COURSES[hull]
    page = browser.new_page(offline=True, viewport=report['viewport'], device_scale_factor=1)
    page.set_default_timeout(90000)
    page.on('pageerror', lambda e: report['errors'].append(str(e)))
    page.on('console', lambda m: report['errors'].append(m.text) if m.type == 'error' else None)
    page.on('websocket', lambda s: report['externalRequests'].append(s.url[:160]))

    def guard(route):
        if route.request.url == url:
            route.continue_()
        else:
            report['externalRequests'].append(route.request.url[:160])
            route.abort()

    page.route('**/*', guard)
    try:
        page.goto(url)
        wait(page, "!!window.fleetReport && flightReport().screen==='home'")
        report['renderer'] = page.evaluate("""()=>{
          const gl=document.getElementById('world').getContext('webgl2');
          const ext=gl.getExtension('WEBGL_debug_renderer_info');
          return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
        }""")
        enter(page, '#settings')
        page.click('[data-tab="display"]')
        page.select_option('#opt-quality', report['quality'])
        enter(page, '#done')
        enter(page, '#academy')
        page.select_option('#academy-level', 'peaceful')
        page.evaluate(PILOT, device)
        enter(page, '#academy-'+scenario)
        try:
            for name, condition in [('departure', 'helmFlight.latest?.assist==="dock"'),
                                    ('final', 'helmFlight.latest?.inbound && helmFlight.latest.pos[2]>helmFlight.launch.gate[2]-610')]:
                wait(page, 'helmFlight.done || ('+condition+')', 210)
                if page.evaluate('helmFlight.done'):
                    break
                capture(page, out, report, hull+'-'+name+'.jpg')
            wait(page, 'helmFlight.done', 180)
        finally:
            flight = report['flights'][hull] = page.evaluate('helmFlight')
        if flight.get('error'):
            capture(page, out, report, hull+'-failure.jpg')
            report['errors'].append(hull+' · '+flight['error'])
        print(hull, flight.get('error') or flight.get('final',{}).get('reason'),
              flight['latest']['tick'], flush=True)
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--chromium', required=True, type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    report = dict(status='FAIL', offline=True, quality='retro', viewport=dict(width=1280,height=720),
                  inputs='Synthetic relative mouse, keyboard and standard Gamepad API. Ordinary RAF.',
                  hardware='NOT RUN', playwright=version('playwright'), flights={}, errors=[],
                  externalRequests=[], screenshots={})
    try:
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            path = Path(folder)/'index.html'
            report['zipSha256'] = extract(args.zip, path)
            browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()), args=FLAGS)
            report['chromium'] = browser.version
            try:
                for hull in COURSES:
                    exercise(browser,path.as_uri(),args.out,report,hull)
            finally:
                browser.close()
        if not report['errors']:
            verify_helmsman(args.out, report['zipSha256'], report)
            report['status'] = 'PASS'
    except Exception as e:
        report['errors'].append(str(e)[:1000])
    (args.out/'helm.json').write_text(json.dumps(report,indent=2,allow_nan=False)+'\n')
    print(report['status'],report['errors'])
    return int(report['status']!='PASS')


if __name__ == '__main__':
    raise SystemExit(main())
