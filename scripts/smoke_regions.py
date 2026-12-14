"""Inspect every departure on the extracted dual-camera edition, with networking off."""
import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic
from playwright.sync_api import sync_playwright
from benchmark import read_game, LIMIT

def measure(page, out, report):
    def wait(expr, seconds=60):
        deadline=monotonic()+seconds
        while monotonic()<deadline:
            if page.evaluate(expr):
                return
            if report['errors']:
                raise ValueError(str(report['errors'][:2]))
            page.wait_for_timeout(100)
        raise TimeoutError(expr)
    def capture(name):
        data=page.screenshot(type='jpeg',quality=91)
        (out/name).write_bytes(data)
        report['screenshots'][name]=hashlib.sha256(data).hexdigest()
        print('Captured', name, flush=True)
    wait('window.flightReport?.().screen==="home"')
    for region in ['iron','ash','verdant','glass','rift']:
        page.locator('#free').press('Enter')
        page.select_option("#density", "peaceful")
        page.select_option('#start-region', region)
        page.locator('#launch').press('Enter')
        wait('flightReport().tick>40')
        state=page.evaluate('flightReport()')
        if (state['q']!=[0,0,0,1] or state['screen']!='flying' or state['region']!=region or
            state['visited']!=[region] or state['targets'] or state['route'] or state['waypoint']):
            raise ValueError(f'Invalid departure {state}')
        report['departures'][region]=state
        capture(region+'.jpg')
        if region=='rift':
            page.keyboard.down('Shift')
            wait('flightReport().speed===620')
            page.keyboard.down('ArrowDown')
            wait('flightReport().screen==="result"')
            page.keyboard.up('ArrowDown')
            page.keyboard.up('Shift')
            impact=report['impact']=page.evaluate('flightReport()')
            if (impact['status'],impact['speed'],impact['reason'])!=('lost',620,'Terrain impact'):
                raise ValueError('Missing full speed contact')
            capture('impact-loss.jpg')
        else:
            page.keyboard.press('Escape')
            wait('flightReport().screen==="pause"')
        page.get_by_role('button',name='Main menu',exact=True).press('Enter')
        wait('flightReport().screen==="home"')
    page.locator('#training').press('Enter')
    page.locator('#legacy').press('Enter')
    wait('flightReport().tick>0')
    history=report['history']=page.evaluate('flightReport()')
    if history['ruleset']!=1 or len(history['targets'])!=5:
        raise ValueError('Wrong legacy configuration')

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('zip',type=Path)
    p.add_argument('--chromium',type=Path,required=True)
    p.add_argument('--out',type=Path,required=True)
    args=p.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    r=dict(status='FAIL',offline=True,unexpectedRequests=[],errors=[],screenshots={},departures={})
    with sync_playwright() as pw,TemporaryDirectory() as temp:
        try:
            with args.zip.open('rb') as f:
                payload=f.read(LIMIT+1)
            if len(payload)>LIMIT:
                raise ValueError('Oversize ZIP')
            r['zipSha256']=hashlib.sha256(payload).hexdigest()
            entry=Path(temp)/'index.html'
            entry.write_bytes(read_game(payload))
            browser=pw.chromium.launch(executable_path=str(args.chromium.resolve()),
                    args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
            r['chromium']=browser.version
            page=browser.new_page(offline=True,viewport={'width':1120,'height':630})
            page.set_default_timeout(65000)
            page.on('pageerror',lambda e:r['errors'].append(str(e)))
            page.on('console',lambda m:r['errors'].append(m.text) if m.type=='error' else None)
            page.on('websocket',lambda s:r['unexpectedRequests'].append(s.url))
            def gate(route):
                if route.request.url==entry.as_uri():
                    route.continue_()
                else:
                    r['unexpectedRequests'].append(route.request.url[:100])
                    route.abort()
            page.route('**/*',gate)
            page.goto(entry.as_uri())
            measure(page,args.out,r)
            browser.close()
            if not r['unexpectedRequests'] and not r['errors']:
                r['status']='PASS'
        except Exception as exc:
            r['errors'].append(str(exc))
    (args.out/'regions.json').write_text(json.dumps(r,indent=2,sort_keys=True,allow_nan=False)+'\n')
    print(r['status'],r['errors'][:2])
    return int(r['status']!='PASS')

if __name__=='__main__':
    raise SystemExit(main())
