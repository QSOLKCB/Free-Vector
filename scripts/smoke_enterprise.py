#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Restore a public Prospector log, trade at Sawtooth, then restore offline."""

import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from smoke_ascension import extract, start, journal, export, restore
from smoke_explore import require
from smoke_living import enter
from smoke_logbook import accept_order
from smoke_network import Pilot

ROOT = Path(__file__).resolve().parents[1]
SOURCE = '8e772096636647c9f9bf1d0e15414db501b11d630a39391fc24584e4c330e050'
SITE = 'complex/cinderEast'


def layout(page):
    overflow = page.evaluate("""() => {
      const p=document.getElementById('port');
      return [p.scrollWidth-p.clientWidth,...[...p.querySelectorAll('.ep button,.pd-tabs button')]
        .filter(b=>b.scrollWidth>b.clientWidth+2).map(b=>b.id)]
    }""")
    require(overflow == [0], f"Enterprise desk overflow {overflow}")
    require('undefined' not in page.inner_text('#port'), 'Missing enterprise fields')


def operate(page, args, report):
    raw = (ROOT/'evidence/fv-006d/voyage/orbital.json').read_bytes()
    require(sha256(raw).hexdigest() == SOURCE, 'Changed source pilot')
    report['source'] = SOURCE
    restore(page, raw)
    pilot = Pilot(page, args, report)

    def snapshot(name):
        layout(page)
        if args.screens:
            args.screens.mkdir(parents=True, exist_ok=True)
            page.set_viewport_size(dict(width=1440, height=1152))
            try:
                layout(page)
                page.locator('#port').evaluate('(port) => {port.scrollTop = 0}')
                data = page.screenshot(type='jpeg', quality=92)
                (args.screens/(name+'.jpg')).write_bytes(data)
                report['screenshots'][name] = sha256(data).hexdigest()
            finally:
                page.set_viewport_size(report['viewport'])

    def commit(key, name=None, controller=False):
        nonlocal raw
        selector = '#port-ep-'+key
        require(page.is_enabled(selector), 'Unavailable order '+key)
        if controller:
            pilot.confirm(selector)
        else:
            page.click(selector)
            accept_order(page, 'Confirm')
        raw = pilot.record(name or key, raw)
        layout(page)
        return json.loads(raw)['player']['enterprise']

    pilot.tab('merchant')
    pilot.confirm('#port-mn-join')
    before = raw = pilot.record('merchant', raw)
    pilot.press(4)
    require(page.locator('#port-tab-enterprise').get_attribute('aria-current') == 'page',
            'Shoulder missed enterprise')
    e = commit('join', controller=True)
    require(not e['funds'] and not e['facilities'] and e['through'] == json.loads(before)['player']['rev'],
            'Unexpected starting assets')
    report['checks'].extend(['charter', 'controller'])
    pilot.choose('#port-epOffer', SITE)
    snapshot('dealer')
    e = commit('lease', controller=True)
    serial = e['facilities'][SITE]['serial']
    require(e['facilities'][SITE]['tenure'] == 'lease', 'Failed to register lease')
    report['checks'].append('acquisition')
    enter(page, '#port-ep-accounts')
    page.select_option('#port-epAmount', '1000')
    require(commit('fund')['funds'] == 1000, 'Wrong deposit')
    report['checks'].append('funds')
    enter(page, '#port-ep-stock')
    page.select_option('#port-epQty', '4')
    e = commit('in')
    require(e['facilities'][SITE]['stock'] == {'iron': 4} and
            json.loads(raw)['player']['industry']['hold'] == {'iron': 5}, 'Bad transfer')
    report['checks'].append('warehouse')
    enter(page, '#port-ep-work')
    page.select_option('#port-epGoal', '2')
    e = commit('schedule', 'steel')
    require(len(e['facilities'][SITE]['work']) == 2, 'Expected two steel batches')
    snapshot('production')
    e = commit('shift', 'refine')
    require(e['facilities'][SITE]['stock'] == {'steel': 2}, 'Refining failed')
    page.select_option('#port-epProduct', 'truss')
    page.select_option('#port-epGoal', '1')
    commit('schedule', 'truss')
    commit('shift', 'assemble')
    e = commit('shift', 'finish')
    require(e['facilities'][SITE]['stock'] == {'truss': 1} and e['funds'] == 612,
            'Incorrect finished inventory or expenses')
    report['checks'].append('production')
    enter(page, '#port-ep-overview')
    snapshot('overview')
    enter(page, '#port-ep-shipping')
    page.select_option('#port-epCargo', 'truss')
    e = commit('book')
    require(e['agreement']['qty'] == 1 and e['agreement']['to'] == 'cinderWest' and
            not e['facilities'][SITE]['stock'], 'Unreserved shipment')
    e = commit('cancel')
    require(e['funds'] == 612 and e['agreement'] is None and
            e['facilities'][SITE]['stock'] == {'truss': 1}, 'Cancellation failed')
    e = commit('book', 'rebook')
    snapshot('freight')
    report['checks'].append('freight')
    enter(page, '#port-ep-accounts')
    snapshot('accounts')
    require(export(page) == raw, 'Export differs from active career')
    with page.expect_download() as download:
        enter(page, '#port-pre-enterprise')
    require(Path(download.value.path()).read_bytes() == before and journal(page).encode() == raw,
            'Pre-activation export mismatch')
    report['checks'].append('export')
    report.update(serial=serial, agreement=e['agreement'], funds=e['funds'])
    return raw


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--chromium', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--screens', type=Path)
    args = parser.parse_args()
    out = args.out
    out.parent.mkdir(parents=True, exist_ok=True)
    report = dict(status='FAIL', offline=True, physical='NOT RUN', quality='retro',
                  viewport=dict(width=864, height=486), errors=[], unexpectedRequests=[], checks=[],
                  inputs='Keyboard, pointer, synthetic standard gamepad and two clean profiles',
                  screenshots={}, journals={}, focused=[], reconnectChecks=[])
    try:
        with TemporaryDirectory() as temp, sync_playwright() as pw:
            args.out, args.hardware, args.quality = Path(temp), False, report['quality']
            path = args.out/'index.html'
            report['zipSha256'] = extract(args.zip, path)
            report['runtimeSha256'] = sha256(path.read_bytes()).hexdigest()
            with start(pw, path.as_uri(), args, report) as page:
                raw = operate(page, args, report)
            with start(pw, path.as_uri(), args, report) as page:
                restore(page, raw)
                enter(page, '#port-tab-enterprise')
                enter(page, '#port-ep-shipping')
                require(report['agreement']['id'] in page.text_content('.ep') and
                        journal(page).encode() == raw, 'Changed agreement on restore')
                layout(page)
                report['checks'].append('restore')
        require(not report['errors'] and not report['unexpectedRequests'], 'Browser diagnostics')
        report['status'] = 'PASS'
    except Exception as error:
        report['errors'].append(type(error).__name__+' '+str(error)[:700])
    out.write_text(json.dumps(report, indent=2, sort_keys=True, allow_nan=False)+'\n', encoding='utf-8')
    print(report['status'], report['checks'], report['errors'][:2])
    return int(report['status'] != 'PASS')


if __name__ == '__main__':
    raise SystemExit(main())
