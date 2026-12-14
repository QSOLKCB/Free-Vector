#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Restore Beacon Nine and click the actual orbital sidebar in two offline profiles."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from smoke_ascension import extract, journal, restore, start
from smoke_explore import capture, require, wait
from smoke_living import enter
from smoke_logbook import accept_order

SOURCE = Path(__file__).resolve().parents[1] / 'evidence/fv-006a/voyage/orbital-v3.json'
# Independent Cinder Reach landmarks, in displayed order.
SITES = {
    'network': [('ark', 'Knifepoint · lost hauler', [14540, 23500, -39600]),
                ('lens', 'Cinder Reach · dark telescope', [22960, 22400, -42420])],
    'ascension': [('survey', 'Cinder Reach · limb probe', [14540, 14000, -17565.98890942699]),
                  ('salvage', 'Beacon Nine · derelict', [12190, 17800, -18600]),
                  ('cache', 'Beacon Nine · research pod', [17720, 20300, -20880])],
}


def exercise(page, args, report, case):
    network = case == 'network'
    if network:
        enter(page, '#port-charter')
        accept_order(page, 'Join for free')
        wait(page, "flightReport().player.rev===3 && !document.querySelector('#port').inert")
    page.select_option('#port-destination', 'cinderWest' if network else 'pad')
    page.select_option('#port-density', 'peaceful')
    saved = journal(page)
    enter(page, '#port-depart')
    wait(page, "flightReport().screen==='flying'")
    page.keyboard.press('m')
    wait(page, "flightReport().screen==='map' && !document.pointerLockElement")
    trace = report['cases'][case] = {'journalSha256': sha256(saved.encode()).hexdigest(), 'actions': []}
    initial = page.evaluate('flightReport()')
    require(initial['career']['from'] == 'orbit' and initial['orbit']['domain'] == 'orbit', 'Wrong berth')

    def observe(action, target, mark=None):
        state = page.evaluate('flightReport()')
        leg = state['career']
        row = dict(action=action, tick=state['tick'], to=leg['to'], dock=leg['dock']['port'],
                   pending=leg['pending'], waypoint=state['waypoint'])
        trace['actions'].append(row)
        require(state['screen'] == 'map' and state['status'] == 'flying' and not leg['action']
                and state['pos'] == initial['pos'] and row['tick'] == initial['tick']
                and state['orbit'] == initial['orbit'] and state['ascensionLog'] == initial['ascensionLog'],
                'Map moved or settled flight')
        require(state['player'] == json.loads(saved)['player'] and journal(page) == saved, 'Captain changed')
        require(row['to'] == row['dock'] == target and row['pending'] == initial['career']['pending']
                and row['waypoint'] == mark, f'Unexpected sidebar result {row}')

    # At 1160 × 760 the side panel starts at x=737. Its 274 px list starts
    # at y=263 and ends with the discovery rows, just below the descent gate.
    def click(index):
        page.mouse.click(840, round(263 + (index + .5) * 274 / (6 if network else 5)))

    target = 'cinderWest' if network else 'orbit'
    observe('open', target if network else 'pad')
    if not network:
        click(0)
        observe('relay', target)
    descent = 3 if network else 1
    for index, (key, name, pos) in enumerate(SITES[case], start=descent + 1):
        click(index)
        observe(key, target, dict(name=name, pos=pos, discovery='space|cinder|' + key))
        if index == descent + 1:
            capture(page, args.out, report, case + '.jpg')
            page.mouse.click(840, 180)
            observe('clear', target)
    click(descent)
    observe('descent', 'pad')
    click(0)
    observe('relay', 'orbit')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--chromium', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.set_defaults(quality='retro', hardware=False)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    source = SOURCE.read_bytes()
    report = dict(status='FAIL', offline=True, viewport=dict(width=1160, height=760), quality=args.quality,
                  errors=[], unexpectedRequests=[], screenshots={}, cases={}, source=sha256(source).hexdigest())
    require(report['source'] == '33508e4566c934728def8f06b3eedac0fa933612a6de4f342476711ca248e0ba',
            'Unexpected Ascension orbital berth')
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        path = Path(temp) / 'index.html'
        report['zipSha256'] = extract(args.zip, path)
        for case in SITES:
            try:
                with start(pw, path.as_uri(), args, report) as page:
                    restore(page, source)
                    exercise(page, args, report, case)
            except Exception as exc:
                if 'failure.jpg' in report['screenshots']:
                    name = case + '-failure.jpg'
                    (args.out / 'failure.jpg').rename(args.out / name)
                    report['screenshots'][name] = report['screenshots'].pop('failure.jpg')
                report['errors'].append(f'{case}: {type(exc).__name__} {exc}'[:800])
    if not report['errors'] and not report['unexpectedRequests']:
        report['status'] = 'PASS'
    (args.out / 'sidebar.json').write_text(json.dumps(report, indent=2, allow_nan=False) + '\n', encoding='utf-8')
    print(report['status'], report['errors'], report['unexpectedRequests'])
    return int(report['status'] != 'PASS')


if __name__ == '__main__':
    raise SystemExit(main())
