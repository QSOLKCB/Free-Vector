#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Fly a funded lane in the disconnected ZIP and restore both sides of the charter."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from smoke_ascension import extract, start, export, journal, restore
from smoke_explore import require
from smoke_living import enter
from smoke_logbook import accept_order
from smoke_network import Pilot

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'b0b6b0924a03d2677f76009fec888c99444fd5a514c039d96088a7f495f94a7a'


def layout(page):
    overflow = page.evaluate("""() => {
      const p=document.getElementById('port');
      return [p.scrollWidth-p.clientWidth,...[...p.querySelectorAll('.mn button,.pd-tabs button')]
        .filter(b=>b.scrollWidth>b.clientWidth+2).map(b=>b.id)]
    }""")
    require(overflow == [0], f"Merchant desk overflow {overflow}")
    require('undefined' not in page.inner_text('#port'), 'Missing label')


def fly(page, args, report):
    def photograph(name):
        if args.screens is None:
            return
        args.screens.mkdir(parents=True,exist_ok=True)
        # Take an additional desk view at desktop scale. Restore the small
        # flight viewport before exercising the rest of the controls.
        page.set_viewport_size(dict(width=1440,height=900))
        try:
            layout(page)
            data = page.screenshot(type='jpeg',quality=93)
            (args.screens/(name+'.jpg')).write_bytes(data)
            report['screenshots'][name] = dict(width=1440,height=900,sha256=sha256(data).hexdigest())
        finally:
            page.set_viewport_size(report['viewport'])
        layout(page)

    source = (ROOT/'evidence/fv-006b/voyage/traded.json').read_bytes()
    require(sha256(source).hexdigest() == SOURCE, 'Changed starting pilot')
    report['source'] = SOURCE
    restore(page, source)
    pilot = Pilot(page, args, report)
    pilot.press(4)
    pilot.press(4)
    require(page.locator('#port-tab-merchant').get_attribute('aria-current') == 'page', 'Shoulder navigation')
    layout(page)
    pilot.confirm('#port-mn-join')
    old = pilot.record('charter', source)
    report['checks'].extend(['charter','controller'])
    before = json.loads(source)['player']
    p = json.loads(old)['player']
    require(p['merchant']['through'] == before['rev'] and
            p['markets'] == before['markets'] and p['day'] == before['day'], 'Charter changed accounts')
    # Display labels use CSS uppercase. Compare the stored label with text_content.
    page.click('#port-mn-quotes')
    page.select_option('#port-merchantGood', 'fuel')
    require(page.locator('.mn-sites article').count() == 3 and 'Veil' in page.text_content('.mn-sites'),
            'Missing system comparison')
    layout(page)
    photograph('quotes')
    for view in ('works', 'history', 'board'):
        enter(page, '#port-mn-'+view)
        layout(page)
    require(journal(page).encode() == old, 'Preview changed the pilot')
    photograph('shortage')
    page.click('#port-mn-dispatch')
    accept_order(page, 'Dispatch')
    dispatched = pilot.record('dispatch', old)
    p = json.loads(dispatched)['player']
    shipment = p['merchant']['transit'][0]
    enter(page, '#port-mn-convoys')
    require(shipment['id'] in page.inner_text('.mn'), 'Carrier missing from manifest')
    layout(page)
    photograph('convoys')
    enter(page, '#port-mn-board')
    report['checks'].append('comparison')

    def book(previous, name):
        enter(page, '#port-mn-book-0')
        accept_order(page, 'Book')
        new = pilot.record(name, previous)
        require(page.is_disabled('#port-destination') and page.input_value('#port-destination')=='cinderWest',
                'Booked bearing unlocked')
        return new

    pending = book(dispatched, 'book')
    enter(page, '#port-mn-review')
    enter(page, '#port-mn-cancel')
    accept_order(page, 'Cancel booking')
    cancelled = pilot.record('refund', pending)
    restored = json.loads(cancelled)['player']
    require(restored['markets'] == p['markets'] and restored['credits'] == p['credits'] and
            restored['merchant']['transit'] == p['merchant']['transit'], 'Cancellation did not restore escrow')
    booked = book(cancelled, 'rebook')
    job = json.loads(booked)['player']['merchant']['job']
    require(job['kind']=='freight' and job['qty']>0, 'Unavailable freight')
    report['checks'].append('contracts')
    delivered = pilot.leg('delivery', 'cinderWest', [], peaceful=True)
    end = json.loads(delivered)['player']
    leg = report['legs']['delivery']
    require(not leg['premature'] and leg['discontinuities']==0 and len(leg['lanes'])==2,
            'Expected a continuous physical lane transit')
    receipts = {s['id']:s for s in end['merchant']['recent']}
    for item in (shipment, job):
        settled = receipts[item['id']]
        require(settled['delivered']==item['qty']==settled['stockAfter']-settled['stockBefore'],
                'Destination inventory mismatch')
    require(end['credits']==p['credits']+job['reward'] and not end['merchant']['job'],
            'Incorrect freight payment')
    require('2 delivered' in page.text_content('#port-message'), 'Missing convoy arrival details')
    enter(page, '#port-tab-merchant')
    enter(page, '#port-mn-history')
    layout(page)
    require(all(ref['id'] in page.inner_text('.mn') for ref in (job, shipment)), 'Missing receipt')
    photograph('receipts')
    report['settled']=[receipts[x['id']] for x in (shipment, job)]
    require(export(page)==delivered, 'Active export mismatch')
    with page.expect_download() as download:
        enter(page, '#port-generation-one')
    require(Path(download.value.path()).read_bytes()==source and journal(page).encode()==delivered,
            'The pre-charter export or active save changed')
    report['checks'].append('export')
    return delivered


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--chromium', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--screens', type=Path, help='Optional additional 1440×900 Traders captures')
    args=parser.parse_args()
    output=args.out
    output.parent.mkdir(parents=True,exist_ok=True)
    report=dict(status='FAIL',offline=True,physical='NOT RUN',quality='retro',
                viewport=dict(width=864,height=486), errors=[],unexpectedRequests=[],checks=[],
                screenshots={},journals={},focused=[],legs={},heldArrivals=[],reconnectChecks=[],
                inputs='Keyboard, pointer and synthetic standard gamepad. Two isolated Chromium profiles.')
    try:
        with TemporaryDirectory() as temp, sync_playwright() as pw:
            args.out=Path(temp)
            args.hardware=False
            args.quality=report['quality']
            path=args.out/'index.html'
            report['zipSha256']=extract(args.zip,path)
            report['runtimeSha256']=sha256(path.read_bytes()).hexdigest()
            with start(pw,path.as_uri(),args,report) as page:
                final=fly(page,args,report)
            with start(pw,path.as_uri(),args,report) as page:
                restore(page,final)
                enter(page,'#port-tab-merchant')
                enter(page,'#port-mn-history')
                require(all(s['id'] in page.inner_text('.mn') for s in report['settled'])
                        and journal(page).encode()==final,'Inconsistent restored receipts')
                report['checks'].append('restore')
        require(not report['errors'] and not report['unexpectedRequests'],'Browser diagnostics')
        report['status']='PASS'
    except Exception as error:
        report['errors'].append(type(error).__name__+' '+str(error)[:700])
    output.write_text(json.dumps(report,sort_keys=True,indent=2,allow_nan=False)+'\n',encoding='utf-8')
    print(report['status'],report['checks'],report['errors'][:2])
    return int(report['status']!='PASS')


if __name__=='__main__':
    raise SystemExit(main())
