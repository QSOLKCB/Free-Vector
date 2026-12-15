#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Exercise both sides of admission, reconnect and mooring on a real archived Shrike."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from smoke_ascension import start, extract, journal
from smoke_jump import Voyage, digest, enter, until, require

SOURCE = Path(__file__).resolve().parents[1] / 'evidence/fv-006d-hf1/voyages/fitted.json'
PAD = """()=>{
  const p=window.testPad={index:0,connected:true,id:'Test pad',mapping:'standard',
    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
  Object.defineProperty(navigator,'getGamepads',{value:()=>p.connected?[p]:[]})
}"""
STOP = """()=>{
  const check=()=>{
    if(jumpReport()?.phase==='transit'){
      for(const name of ['keydown','keyup'])window.dispatchEvent(new KeyboardEvent(name,{code:'Escape'}));
    }else requestAnimationFrame(check)
  };
  check()
}"""


def exercise(page, args, report):
    raw = SOURCE.read_bytes()
    pilot = Voyage(page, args.out, report, raw)
    page.set_default_timeout(90000)
    pilot.click('tab-jump')
    original = pilot.use('jump-charter', confirm=True)
    serial = original['capital']['active']
    page.evaluate(PAD)

    def launch():
        pilot.click('tab-jump')
        pilot.click('jump-route')
        pilot.select('jump-target', 'lyra')
        pilot.select('jump-site', 'direct')
        pilot.select('jump-density', 'peaceful')
        pilot.click('jump-launch')
        until(page, 'jumpReport()?.tick>25', 40)
        require(page.evaluate('jumpReport().assist && jumpReport().heavy'), 'Missing heavy or assist')

    def abort(phase):
        until(page, "flightReport().screen==='pause'", 240)
        b = page.evaluate('jumpReport()')
        require(b['phase'] == phase, 'Wrong abort point')
        enter(page, '#return-port')
        pilot.ready(original['rev'])
        saved = journal(page).encode()
        require(saved == pilot.raw, 'Changed last dock')
        report['aborts'][phase] = dict(tick=b['tick'], sha256=digest(saved))

    def verify_dock(system, station):
        until(page, "flightReport().screen==='port'", 360)
        p = pilot.record()
        fleet = p['capital']
        ship, = [s for s in fleet['ships'] if s['id'] == serial]
        require(p['jump']['system'] == system and ship['station'] == station and
                p['credits'] == original['credits'] - 40 and fleet['active'] == serial and
                all(original[k] == p[k] for k in ['vessel', 'cargo', 'ammo', 'equipment']),
                'Incorrect mooring or transfer')
        report['moorings'].append(ship)

    launch()
    pilot.shot('shrike')
    page.keyboard.press('l')
    until(page, '!jumpReport().assist', 15)
    # Hold through connection. Give the ordinary game poller several frames
    # in each state. Only a fresh L3 press after neutral may re-engage.
    for event in ['testPad.connected=false',
                  'testPad.buttons[10]={value:1,pressed:true};testPad.connected=true',
                  'testPad.buttons[10]={value:0,pressed:false}']:
        page.evaluate(event)
        page.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))')
        require(page.evaluate('!jumpReport().assist'), 'Reconnect leak')
    page.evaluate('testPad.buttons[10]={value:1,pressed:true}')
    until(page, 'jumpReport().assist', 15)
    page.evaluate('testPad.buttons[10]={value:0,pressed:false}')
    page.keyboard.press('m')
    until(page, "flightReport().screen==='map'", 15)
    pilot.shot('chart')
    page.keyboard.press('Escape')
    abort('departure')
    launch()
    page.evaluate(STOP)
    abort('transit')
    launch()
    verify_dock('lyra', 'lyraSpindle')
    pilot.click('tab-jump')
    pilot.click('jump-route')
    pilot.select('jump-target', 'veil')
    require(page.locator('#port-jump-launch').is_disabled(), 'Heavy admitted to Veil')
    pilot.shot('denial')
    pilot.select('jump-target', 'reach')
    pilot.select('jump-site', 'direct')
    pilot.click('jump-launch')
    until(page, 'jumpReport()?.tick>25', 40)
    verify_dock('reach', 'cinderEast')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--chromium', required=True, type=Path)
    args = parser.parse_args()
    args.quality, args.hardware = 'retro', False
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status='FAIL', offline=True, errors=[], unexpectedRequests=[], receipts=[], aborts={},
                  viewport=dict(width=1280, height=720), quality=args.quality, screenshots={}, moorings=[],
                  commands=[], freshProfiles=[], imports=[], scope='Synthetic keyboard and Gamepad API on SwiftShader')
    try:
        with TemporaryDirectory() as tmp, sync_playwright() as pw:
            path = Path(tmp) / 'index.html'
            report['zipSha256'] = extract(args.zip, path)
            with start(pw, path.as_uri(), args, report) as page:
                exercise(page, args, report)
        require(not report['errors'] and not report['unexpectedRequests'], 'Browser errors')
        report['status'] = 'PASS'
    finally:
        (args.out / 'heavy.json').write_text(json.dumps(report, indent=2, allow_nan=False)+'\n')


if __name__ == '__main__':
    main()
