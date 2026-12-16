#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Open two independent offline profiles and exercise the current charter."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from smoke_ascension import start, extract, restore, export, journal
from smoke_enterprise import layout
from smoke_living import enter
from smoke_explore import require, wait
from smoke_logbook import accept_order


def trial(args, report, pw, path):
    report['zipSha256'] = extract(args.zip, path)
    report['runtimeSha256'] = sha256(path.read_bytes()).hexdigest()
    source = args.pilot.read_bytes()
    report['source'] = sha256(source).hexdigest()
    with start(pw, path.as_uri(), args, report) as page:
        restore(page, source)
        enter(page, '#port-tab-enterprise')
        enter(page, '#port-ep-'+args.panel)
        layout(page)
        page.locator('#port').evaluate('(p)=>{p.scrollTop=0}')
        panel = page.locator('.ep')
        panel.screenshot(path=args.folder/(args.panel+'.png'))
        before = json.loads(source)['player']
        if args.panel == 'grand':
            require(all(s in panel.inner_text() for s in ['Lina Vale','Oru Penn','Orbital logistics platform']),
                    'flight plan lost crew or colony')
            enter(page, '#port-ep-top-up')
            accept_order(page, 'Confirm')
            wait(page, f"flightReport().player?.rev==={before['rev']+1} && !document.querySelector('#port').inert")
            data = export(page)
            p = json.loads(data)['player']
            crew = p['command']['roster']
            require(crew[0] == before['command']['roster'][0] and crew[1]['serial'] == 'capital:v1/374' and
                    crew[1]['fuel'] == 4 and before['command']['roster'][1]['fuel'] == 2 and
                    p['enterprise']['funds'] == before['enterprise']['funds']-12 and
                    p['enterprise']['facilities']['warehouse/cinderEast']['site']['condition'] == 90 and
                    p['regional'] == before['regional'] and
                    p['jump'] == before['jump'], 'integrated service changed unrelated accounts')
        if args.panel == 'region':
            require('Rivet Mutual' in panel.inner_text(), 'no registered issuer')
            enter(page, '#port-ep-region-take-0')
            accept_order(page, 'Confirm')
            wait(page, f"flightReport().player?.rev==={before['rev']+1} && !document.querySelector('#port').inert")
            data = export(page)
            r = json.loads(data)['player']['regional']
            require(r['job']['fee'] == 180 and r['job']['kind'] == 'recovery' and
                    r['districts']['reach']['funds'] == before['regional']['districts']['reach']['funds']-180,
                    'escrow or issuer mismatch')
        if args.panel == 'development':
            page.select_option('#port-epFacility','warehouse/cinderEast')
            require('Orbital logistics platform' in panel.inner_text(), 'missing installation')
            enter(page, '#port-ep-dev-siteFuel')
            accept_order(page, 'Confirm')
            wait(page, f"flightReport().player?.rev==={before['rev']+1} && !document.querySelector('#port').inert")
            data = export(page)
            p = json.loads(data)['player']
            site = p['enterprise']['facilities']['warehouse/cinderEast']['site']
            require(site['condition'] == 95 and p['command']['roster'][0]['fuel'] == 4
                    and p['enterprise']['funds'] == before['enterprise']['funds']-12, 'service balance')
        if args.panel == 'command':
            require('deployed' in panel.inner_text() and 'truss' in panel.inner_text().lower(), 'missing carrier')
            enter(page, '#port-ep-fc-recall')
            accept_order(page, 'Confirm')
            wait(page, f"flightReport().player?.rev==={before['rev']+1} && !document.querySelector('#port').inert")
            data = export(page)
            p = json.loads(data)['player']
            require(p['merchant']['returned'] == before['merchant']['returned']+1 and
                    p['enterprise']['facilities']['workshop/cinderEast']['stock']['truss'] == 2,
                    'cargo not restored exactly once')
        report['checks'].append(args.panel)
        require(data != source and data == journal(page).encode(), 'missing commit')
    with start(pw, path.as_uri(), args, report) as page:
        restore(page, data)
        require(export(page) == data, 're-export differs')
        report['restored'] = sha256(data).hexdigest()
        report['checks'].append('clean-profile round trip')
    require(not report['errors'] and not report['unexpectedRequests'], 'browser errors or external requests')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    for key in ['zip','pilot','chromium','folder']:
        parser.add_argument(key,type=Path)
    parser.add_argument('panel')
    args = parser.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    args.hardware, args.quality = False, 'retro'
    report = dict(status='FAIL', offline=True, physical='NOT RUN', errors=[], unexpectedRequests=[],
                  screenshots={}, viewport=dict(width=1440, height=1080), checks=[])
    try:
        with TemporaryDirectory() as tmp, sync_playwright() as pw:
            args.out = args.folder
            trial(args, report, pw, Path(tmp)/'index.html')
        report['status'] = 'PASS'
    finally:
        (args.folder/'browser.json').write_text(json.dumps(report, indent=2)+'\n')
        print(report['status'], report['checks'], report['errors'])
