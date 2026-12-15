#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Exercise the optional campaign through the extracted offline game.

Read exported pilot files, instrument snapshots and DOM state. Native menu
activation, ordinary RAF timing, synthetic standard Gamepad API samples.
No writes to game state, storage, clocks, positions or simulation inputs.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic

from playwright.sync_api import sync_playwright

from smoke_ascension import extract, journal, start, export
from smoke_explore import require, capture
from smoke_living import enter
from smoke_logbook import accept_order
from smoke_universal import DRIVER

VOYAGE = Path(__file__).resolve().parents[1]/'evidence/fv-007/playthroughs'
TAB = '#port-tab-campaign'


def digest(data):
    return sha256(data).hexdigest()


def verified_save(page):
    return digest(journal(page).encode())


def wait(page, condition, seconds=120):
    # Poll from the driver to respect the offline game's script policy.
    end = monotonic()+seconds
    while monotonic() < end:
        if page.evaluate(condition):
            return
        page.wait_for_timeout(200)
    raise TimeoutError(condition+' · '+str(page.evaluate(
        "() => [flightReport().screen, document.querySelector('#port-message')?.textContent, campaignDebrief()?.reason]")))


def ready(page, rev):
    wait(page, f"""() => !document.getElementById('port').inert &&
      window.flightReport?.().screen==='port' && flightReport().player?.rev==={rev}""")
    return json.loads(journal(page))


def shot(page, args, report, name):
    clip = page.evaluate("""() => {
      const p=document.getElementById('port');
      return [p.scrollWidth-p.clientWidth,...[...p.querySelectorAll('.cs button,.cs-tabs button')]
        .filter(b=>b.scrollWidth>b.clientWidth+2).map(b=>b.id)]
    }""")
    require(clip == [0], f'Board overflow at {name} · {clip}')
    capture(page, args.out, report, name+'.jpg')
    print('Captured', name, flush=True)


def input_checks(page, args, report):
    # Standard shoulders select the adjacent tab. Holding A through reconnection
    # must not accept a prompt. B cancels it without activating the campaign.
    initial = journal(page)
    page.evaluate(DRIVER)

    def send(**settings):
        page.evaluate('options=>padRig.send(options)', settings)
        report['pad'].append(settings)

    def pulse(button):
        send(buttons=[button], frames=1)
        send()

    send(frames=3)
    pulse(4)
    require(page.locator(TAB).get_attribute('aria-current') == 'page', 'Left shoulder missed case')
    pulse(13)
    require(page.evaluate("document.activeElement.id==='port-cs-open'"), 'D-pad did not focus offer')
    send(connected=False)
    send(buttons=[0], frames=5)
    require(not page.locator('dialog[open]').count(), 'Reconnect opened a prompt')
    send()
    send(buttons=[0], frames=6)
    require(page.evaluate("document.activeElement.id==='pilot-cancel'"), 'Held press bypassed safe focus')
    send()
    pulse(1)
    require(journal(page) == initial and not page.locator('dialog[open]').count(), 'Decline changed pilot')
    report['controller'] = True
    shot(page, args, report, 'offer')
    enter(page, '#port-cs-open')
    accept_order(page, 'Open case')
    opened = ready(page, 1)
    require(opened['entries'][-1]['action']['type'] == 'campaignStart', 'Activation receipt missing')
    page.keyboard.press('Tab')
    require(page.evaluate("document.activeElement.id==='port-cs-briefing'"), 'Tab missed Briefing')
    enter(page, '#port-cs-factions')
    require(page.locator('.cs-party').count() == 3, 'Factions missing')
    enter(page, '#port-cs-briefing')
    report['keyboard'] = True
    page.click('#port-cs-take')
    pilot = ready(page, 2)
    require(pilot['player']['sovereignty']['accepted'] == 'cs01', 'Offer unaccepted')
    page.click('#port-cs-wing')
    require(page.locator('#port-cs-wing').get_attribute('aria-pressed') == 'false', 'Mouse toggle failed')
    page.click('#port-cs-wing')
    require(json.loads(journal(page)) == pilot, 'Preview altered pilot')
    report['mouse'] = True
    shot(page, args, report, 'briefing')
    return pilot


def finish(page):
    wait(page, """() => campaignDebrief() && flightReport().screen==='port'
                           && !document.getElementById('port').inert""", seconds=360)
    result = page.evaluate('campaignDebrief()')
    require(result['status'] == 'won' and result['events'][-1]['kind'] == 'extract',
            'No verified recovery · '+result['reason'])
    return result


def exercise(page, args, report):
    pilot = input_checks(page, args, report)
    original = verified_save(page)
    enter(page, '#port-cs-launch')
    wait(page, "()=>campaignReport()?.tick>30")
    page.keyboard.press('Escape')
    enter(page, '#return-port')
    ready(page, 2)
    aborted = page.evaluate('campaignDebrief()')
    require(aborted['status'] == 'discarded' and verified_save(page) == original,
            'Cancelled flight changed the dock')
    page.reload()
    wait(page, "()=>window.flightReport?.().screen==='home'")
    enter(page, '#career')
    ready(page, 2)
    require(verified_save(page) == original, 'Restart lost accepted assignment')
    report['cancel'] = dict(ticks=aborted['tick'], before=original, after=verified_save(page))
    enter(page, TAB)
    enter(page, '#port-cs-launch')
    wait(page, "()=>campaignReport()?.tick>120")
    require(verified_save(page) == original, 'Progress settled during sortie')
    capture(page, args.out, report, 'in-flight.jpg')
    result = finish(page)
    saved = ready(page, 3)
    case = saved['player']['sovereignty']
    receipt, = case['receipts']
    require(receipt['op'] == 'cs01' and len(case['evidence']) == 1
            and saved['entries'][:-1] == pilot['entries']
            and saved['player']['credits'] - pilot['player']['credits'] == receipt['reward']
            and result['proof'] == saved['entries'][-1]['action']['proof']
            and receipt['ticks'] == result['tick'], 'Unexpected extraction settlement')
    report['sortie'] = dict(receipt=receipt, proof=result['proof'], after=verified_save(page))
    shot(page, args, report, 'debrief')
    enter(page, '#port-cs-read')
    shot(page, args, report, 'file')
    data = export(page)
    require(digest(data) == report['sortie']['after'], 'Evidence view changed receipt')
    (args.out/'first-pilot.json').write_bytes(data)


def load(page, name):
    data = (VOYAGE/(name+'.json')).read_bytes()
    enter(page, '#port-tab-log')
    with page.expect_file_chooser() as chooser:
        enter(page, '#port-import')
    chooser.value.set_files(dict(name='captain.json', mimeType='application/json', buffer=data))
    accept_order(page, 'Restore')
    ready(page, json.loads(data)['player']['rev'])
    require(export(page) == data, 'Browser canonical bytes differ from '+name)
    enter(page, TAB)
    return digest(data)


def hearing(page, args, report):
    before = load(page, 'first-decision')
    prior = json.loads(journal(page))
    page.locator('#port-cs-choice-0').scroll_into_view_if_needed()
    shot(page, args, report, 'hearing')
    enter(page, '#port-cs-choice-1')
    enter(page, 'dialog[open] #pilot-cancel')
    require(verified_save(page) == before, 'Cancelled disclosure still committed')
    enter(page, '#port-cs-choice-0')
    accept_order(page, 'File decision')
    voted = ready(page, prior['player']['rev']+1)
    choice = voted['entries'][-1]['action']['choice']
    report['decision'] = dict(before=before, after=verified_save(page), choiceId=choice)
    require(choice == 'cs03-mutual' and voted['entries'][:-1] == prior['entries']
            and voted['player']['credits'] == prior['player']['credits']
            and all(row['state'] == choice for row in voted['player']['sovereignty']['evidence']),
            'First decision differs from dispatch or duplicates payment')
    enter(page, '#port-cs-frontier')
    shot(page, args, report, 'frontier')


def archive(page, args, report, ending):
    before = load(page, ending+'-pilot')
    case = json.loads(journal(page))['player']['sovereignty']
    require(case['ending'] == ending and len(case['receipts']) == len(case['evidence']) == 18
            and len(case['decisions']) == 6, 'Incomplete archive')
    report['restored'][ending] = before
    report['endings'].append(ending)
    shot(page, args, report, ending)
    if ending == 'mutual':
        enter(page, '#port-cs-factions')
        shot(page, args, report, 'dossiers')
        enter(page, '#port-cs-chapters')
        enter(page, '#port-cs-chapter-1')
        enter(page, '#port-cs-op-cs01')
        enter(page, '#port-cs-replay')
        result = finish(page)
        after = digest(export(page))
        require(result['practice'] and result['proof'] is None and after == before, 'Practice paid or saved')
        report['practice'] = dict(before=before, after=after, ticks=result['tick'])
        enter(page, TAB)
    enter(page, '#port-cs-sandbox')
    require(verified_save(page) == before and not page.locator('.cs').count(), 'Return to career failed')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--chromium', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    args.hardware, args.quality = False, 'retro'
    report = dict(status='FAIL', offline=True, errors=[], unexpectedRequests=[], screenshots={},
                  keyboard=False, controller=False, mouse=False, pad=[], endings=[], restored={},
                  viewport=dict(width=1440, height=900), quality=args.quality,
                  scope='Native offline ZIP. Synthetic keyboard, pointer and Gamepad API. Hardware not tested.')
    started = monotonic()
    try:
        with TemporaryDirectory() as tmp, sync_playwright() as pw:
            path = Path(tmp)/'index.html'
            report['zipSha256'] = extract(args.zip, path)
            with start(pw, path.as_uri(), args, report) as page:
                exercise(page, args, report)
                hearing(page, args, report)
                # Branches share a captain but diverge after the hearing.
                # Explicit fresh-pilot resets prevent accidental fork acceptance.
                for ending in ('mutual', 'office', 'bond'):
                    enter(page, '#port-tab-log')
                    enter(page, '#port-reset')
                    accept_order(page, 'New pilot')
                    ready(page, 0)
                    archive(page, args, report, ending)
            require(not report['errors'] and not report['unexpectedRequests'], 'Offline browser errors')
            report['status'] = 'PASS'
    except Exception as exc:
        report['errors'].append(f'{type(exc).__name__} {str(exc)[:1200]}')
    finally:
        report['wallSeconds'] = round(monotonic()-started, 3)
        (args.out/'browser.json').write_text(json.dumps(report, indent=2, allow_nan=False)+'\n')
    print(report['status'], report['errors'][:3], report['wallSeconds'])
    return int(report['status'] != 'PASS')


if __name__ == '__main__':
    raise SystemExit(main())
