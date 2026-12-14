#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Observe seven offline Academy workloads. Use a trusted Free-Vector ZIP."""
from argparse import ArgumentParser
from importlib.metadata import version
import json
from math import ceil
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic
from playwright.sync_api import sync_playwright
from benchmark import cpu_name
from smoke_ascension import extract, enter, FLAGS
from smoke_explore import require

# Repeat large battle on the same page after disposing its first view.
# Durations are minima, never derived by advancing the browser clock.
MATRIX = [
    ('fighter patrol', 'intercept', 'fighter'),
    ('corvette encounter', 'corvette', 'shrike'),
    ('frigate engagement', 'broadside', 'resolute'),
    ('carrier launch', 'recovery', 'fighter'),
    ('small fleet', 'duel', 'shrike'),
    ('large fleet', 'battle', 'resolute'),
    ('bounded endurance', 'battle', 'resolute'),
]
WATCH = """({seconds, tickSpan})=>{
  const gl=document.getElementById('world').getContext('webgl2');
  const r=window.__fleetObservation={intervalMs:[],samples:[]};
  let start,prev;
  function sample(now){
    try{
      const b=fleetReport();
      if(document.hidden||gl.isContextLost()||!b||b.screen!=='flying'||b.status!=='flying'||b.career)
        throw Error('Interrupted Academy run at tick '+b?.tick+' · '+b?.reason);
      if(!b.stats||!b.tick){requestAnimationFrame(sample);return;}
      const {actors,calls,triangles,geometries,textures}=b.stats;
      const current={tick:b.tick,actors,calls,triangles,geometries,textures,shots:b.shots.length,
        launches:b.launches,losses:b.losses,fired:b.combatStats.fired};
      if(prev===undefined){
        start=now;
        r.first={...current,scenario:b.scenario,hull:b.player.hull,seed:b.seed,world:b.world,
          difficulty:b.difficulty,quality:b.quality,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
      }else r.intervalMs.push(+(now-prev).toFixed(3));
      prev=now;
      if(r.samples.length===0||b.tick-r.samples.at(-1).tick>=60)r.samples.push(current);
      if(now-start>=1000*seconds&&b.tick-r.first.tick>=tickSpan&&r.intervalMs.length>=8){
        r.last={...current,combat:b.combatStats};
      }else requestAnimationFrame(sample);
    }catch(error){r.error=String(error);}
  }
  requestAnimationFrame(sample);
}"""
MENU = """async()=>{
  // Let the menu draw before reading the shared renderer's memory counters.
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  const {screen,stats:{geometries,textures}}=flightReport();
  return {screen,geometries,textures,fleetClosed:fleetReport()===null};
}"""


def resident(page, session):
    counters = page.evaluate(MENU)
    require(counters['fleetClosed'] and counters['screen'] == 'instant', 'Fleet view still active')
    counters['jsHeapUsedBytes'] = session.send('Runtime.getHeapUsage')['usedSize']
    return counters


def sample(page, session, report, label, scenario, hull):
    long = label == 'bounded endurance'
    row = dict(workload=label, scenario=scenario, hull=hull,
               seconds=20 if long else 4, tickSpan=1800 if long else 300,
               controls=['KeyG'] if scenario == 'recovery' else [])
    report['workloads'].append(row)
    page.select_option('#academy-level', 'cadet')
    row['before'] = resident(page, session)
    enter(page, '#academy-'+scenario)
    if row['controls']:
        page.keyboard.press('g')
    page.evaluate(WATCH, row)
    deadline = monotonic() + (180 if long else 75)
    while monotonic() < deadline:
        data = page.evaluate('()=>{const v=window.__fleetObservation;return (v.last||v.error)&&v}')
        if data:
            row.update(data)
            break
        page.wait_for_timeout(250)
    else:
        row.update(page.evaluate('window.__fleetObservation'))
        raise TimeoutError('No completed workload for '+label)
    require('error' not in row, row.get('error'))
    first, last = row['first'], row['last']
    require(first['scenario'] == scenario and first['hull'] == hull and first['quality'] == report['quality']
            and first['difficulty'] == 'cadet' and first['world'] == 'cinder', 'Unexpected conditions')
    require(last['launches'] > 0 if scenario == 'recovery' else last['fired'] > first['fired'],
            'No launch or combat evidence')
    intervals = sorted(row['intervalMs'])
    elapsed = sum(intervals)/1000
    require(len(intervals) >= 8 and min(intervals) > 0 and elapsed >= row['seconds']-.01 and
            last['tick']-first['tick'] >= row['tickSpan'], 'Incomplete observation')
    fps = len(intervals)/elapsed
    row.update(frames=len(intervals), elapsedSeconds=elapsed, fps=fps,
               p95Ms=intervals[ceil(.95*len(intervals))-1],
               ticksPerSecond=(last['tick']-first['tick'])/elapsed,
               observed60Fps='PASS' if fps >= 60 else 'FAIL')
    page.keyboard.press('Escape')
    page.locator('#actions').get_by_role('button',name='Fleet Academy',exact=True).press('Enter')
    row['after'] = resident(page, session)
    row['residentDelta'] = {k: row['after'][k]-row['before'][k] for k in ('textures','geometries','jsHeapUsedBytes')}
    print(label, row['frames'], f'{fps:.3f} FPS', last['tick'], row['residentDelta'], flush=True)


def measure(pw, url, args, report):
    browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()), args=FLAGS)
    report['chromium'] = browser.version
    page = browser.new_page(offline=True, viewport=report['viewport'], device_scale_factor=1)
    session = page.context.new_cdp_session(page)
    errors = report['errors']
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('websocket', lambda _: errors.append('Unexpected WebSocket'))

    def guard(route):
        if route.request.url == url:
            route.continue_()
        else:
            errors.append('Unexpected request '+route.request.url[:120])
            route.abort()

    page.route('**/*', guard)
    try:
        page.goto(url)
        report['renderer'] = page.evaluate("""()=>{
          const gl=document.getElementById('world').getContext('webgl2');
          const ext=gl.getExtension('WEBGL_debug_renderer_info');
          return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
        }""")
        require('SwiftShader' in report['renderer'], 'Expected software renderer')
        enter(page, '#settings')
        page.click('[data-tab="display"]')
        page.select_option('#opt-quality', args.quality)
        enter(page, '#done')
        enter(page, '#academy')
        for trial in MATRIX:
            sample(page, session, report, *trial)
            require(not errors, 'Browser error')
        require(page.evaluate("localStorage.getItem('fv.independent.v3')===null"), 'Academy created a save')
    finally:
        browser.close()


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--chromium', type=Path, required=True)
    parser.add_argument('--quality', choices=['retro','classic','high'], default='retro')
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    report = dict(status='FAIL', scope='Observed RAF delivery including snapshot overhead. No forced GC.',
                  disposal='Renderer counters after returning to the Academy. JS heap usage includes garbage.',
                  hardware='NOT RUN', offline=True, cpu=cpu_name(), playwright=version('playwright'),
                  quality=args.quality, viewport=dict(width=1280,height=720), workloads=[],errors=[])
    try:
        with TemporaryDirectory() as tmp, sync_playwright() as pw:
            target = Path(tmp)/'index.html'
            report['zipSha256'] = extract(args.zip,target)
            measure(pw,target.as_uri(),args,report)
            report['status'] = 'PASS'
    except Exception as exc:
        report['errors'].append(str(exc))
        raise
    finally:
        args.out.write_text(json.dumps(report,indent=2)+'\n')


if __name__ == '__main__':
    main()
