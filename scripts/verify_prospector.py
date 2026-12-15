# SPDX-License-Identifier: Apache-2.0
"""Independent checks on a restored captain's two-leg industrial voyage."""
from hashlib import sha256
import json
import math
from pathlib import Path
import subprocess

from verify_network import balance

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'evidence/fv-006d/studies/return/surface.json'
SOURCE_SHA = '8681138bd9553bb45e235982e036680da36b2d0c7c026ccf1fa58f72aa0060a9'
LAYERS = ['surface', 'cloud', 'above', 'upper', 'near', 'orbit']
PAD, YARD = [14540, 2270, -10700], [20140, 23500, -54200]
ROCK = 'rock:v1/cinder/49619/11/-1/-1'
SEAM = 'seam:v1/cinder/49619/0'
HULLS = {'seeker', 'excavator', 'mule', 'harvester'}


def check(ok, label):
    if not ok:
        raise ValueError('Industrial voyage · ' + label)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def check_leg(leg, up, receipt):
    start, end, layers, target = (PAD, YARD, LAYERS, 'cinderEast') if up else (YARD, PAD, LAYERS[::-1], 'pad')
    site, key, initial, qty = (leg['site'], ROCK, 24, 9) if up else (leg['site'], SEAM, 30, 3)
    face = [13802.5, 22747, -36145] if up else [15613.333333333332, 475.82321166992193, -10906.666666666668]
    check(leg['done'] and not leg['premature'] and not leg['discontinuities'] and
          leg['maxTicks'] <= 30 and leg['samples'] > 60 and leg['first']['tick'] <= 30 and
          leg['density'] == 'peaceful' and leg['seed'] == 49619 and leg['world'] == 'cinder' and
          leg['last']['status'] == 'won' and leg['departure']['deposit'] == key, 'Flight conditions')
    events, action = leg['log'], leg['action']
    check(events[0]['type'] == 'launch' and events[0]['tick'] == 0 and events[0]['pos'] == start and
          events[-1]['type'] == 'won' and events[-1]['pos'] == leg['last']['pos'] and
          events[-1]['tick'] == leg['last']['tick'] == action['ticks'] and
          math.dist(events[-1]['pos'], end) <= 800/120 + .001 and action['to'] == target and
          action.get('outpost') == ('cinderEast' if up else None) and receipt['entry']['action'] == action,
          'Physical launch and docking')
    check(leg['phases'] == layers and [(e['from'], e['to']) for e in events if e['type'] == 'domain']
          == list(zip(layers, layers[1:])), 'Six flight layers')
    for series in (events, leg['route'], leg['transfers']):
        for a, b in zip(series, series[1:]):
            dt = b['tick'] - a['tick']
            check(dt >= 0 and math.dist(a['pos'], b['pos']) <= dt * 800/120 + .0001
                  and 0 <= a['speed'] <= 800, 'Displacement outside flight envelope')
    check(site['id'] == key and site['initial'] == site['remaining'] == initial and not site['scanned']
          and site['mineral'] == 'iron' and math.dist(site['pos'], face) < 1e-6 and
          action['mining'] == dict(rev=int(receipt['entry']['id'].split('/')[-1])-1,
                                   vessel=receipt['vessel'], lots=[dict(id=key, cut=qty, taken=qty)]),
          'Deposit identity and submitted lots')
    check(leg['surveyed'] == ([] if up else [[ROCK, 15]]), 'Prior reserve not restored at launch')
    tender, drone = leg['tender'], leg['drone']
    check(0 < tender['tick'] < drone['tick'] < action['ticks'] and math.dist(tender['target'], face) < 1e-6
          and 0 < math.dist(tender['pos'], face) < 260 and 0 < math.dist(drone['pos'], face) <= 920
          and drone['fragment']['mineral'] == 'iron' and drone['fragment']['qty'] == 3
          and drone['fragment']['id'] == f"{key}/{action['mining']['rev']}/3", 'Assay tender or collector identity')
    # The driver must see each three-unit batch leave the rock, remain loose,
    # then enter the hold. No material is counted twice while under tow.
    series = leg['transfers']
    expected = [(initial, 0, 0)]
    for n in range(3, qty + 1, 3):
        expected.extend([(initial-n, 3, n-3), (initial-n, 0, n)])
    check([(s['remaining'], s['loose'], s['collected']) for s in series] == expected,
          'Scan, cut and collect sequence')
    for s in series:
        check(s['target'] == key and s['scanned'] and s['domain'] == ('orbit' if up else 'surface')
              and 0 < math.dist(s['pos'], face) <= 900 and s['speed'] <= 90
              and abs(math.dist(s['pos'], face) - s['range']) < 1e-6
              and s['free'] + s['collected'] == (14 if up else 39), 'Range and cargo during transfer')
    check({cmd[1] for cmd in leg['inputs']} >= {'KeyI', 'KeyK', 'KeyO', 'KeyU', 'mouse'},
          'Missing flight control')


def check_accounts(receipts, original, final):
    # Fixed quotes for this seed, station and revision. Check all intermediate
    # balances, including the 751 cr temporarily held in contract escrow.
    prices = [
        ('industry', 0), ('equip', -400), ('equip', -950), ('equip', -2300), ('flight', 0),
        ('pledge', 0), ('process', -64), ('process', -64), ('process', -64), ('shift', -40),
        ('collect', 0), ('collect', 0), ('collect', 0), ('fulfil', 751),
        ('process', -140), ('shift', -40), ('shift', -40), ('collect', 0), ('deliver', 1662),
        ('buyShip', -37000), ('equip', -950), ('equip', -2300), ('flight', 0)]
    credits = original['credits']
    previous = original['markets']['pad']['credits']
    for r, (kind, delta) in zip(receipts, prices, strict=True):
        entry = r['entry']
        check((entry['action']['type'], entry['delta']) == (kind, delta), 'Order or payment mismatch')
        credits += delta
        escrow = (r['industry']['contract'] or {}).get('pay', 0)
        check(r['credits'] == credits and (kind == 'flight' or r['market']+escrow == previous-delta),
              'Unbalanced payment at ' + entry['id'])
        previous = r['market'] + escrow
        i = r['industry']
        check(not i['lost'] and len(i['jobs']) <= 4 and all(j['station'] == 'cinderEast' for j in i['jobs']),
              'Unexpected loss, queue overflow or wrong plant')
        for good, ingredient, amount in [('iron', 'steel', 2), ('steel', 'truss', 2), ('truss', None, 0)]:
            bins = sum(amount for job in i['jobs'] if job['good'] == ingredient)
            cargo = i['hold'].get(good, 0)
            stock = sum(s.get(good, 0) for s in i['stock'].values())
            moving = sum(t['qty'] for t in i['transit'] if t['good'] == good)
            check(i['mined'].get(good, 0)+i['made'].get(good, 0) ==
                  bins+cargo+stock+moving+i['used'].get(good, 0)+i['consumed'].get(good, 0),
                  'Unbalanced ' + good + ' at ' + entry['id'])
    i = final['industry']
    check(i['spent'] == {ROCK: 9, SEAM: 3} and i['hold'] == {'iron': 6} and i['mined'] == {'iron': 12}
          and i['used'] == {'iron': 6, 'steel': 2} and i['made'] == {'steel': 3, 'truss': 1} and
          i['consumed'] == {'steel': 1} and not i['contract'] and not i['jobs'] and not i['stock']
          and len(i['transit']) == 1 and i['transit'][0]['good'] == 'truss' and
          i['transit'][0]['qty'] == 1 and i['transit'][0]['from'] == 'cinderEast',
          'Final reserve, cargo, conversion and shipment accounts')


def verify_prospector(out, zip_sha256):
    out = Path(out).resolve()
    r = json.loads((out / 'voyage.json').read_bytes())
    check(r['status'] == 'PASS' and r['offline'] and r['zipSha256'] == zip_sha256 and
          not r['errors'] and not r['unexpectedRequests'] and r['source'] == digest(SOURCE) == SOURCE_SHA,
          'Archive, source or browser status')
    shots = HULLS | {'refinery', 'contract', 'sold', 'restored'}
    shots.update(leg+'-'+tag for leg in ('orbital', 'surface')
                 for tag in ('plan', 'approach', 'cut', 'loaded', 'arrival'))
    check(set(r['screenshots']) == {s+'.jpg' for s in shots}, 'Incomplete screenshots')
    for filename, sha in r['screenshots'].items():
        check(digest(out / filename) == sha and (out / filename).stat().st_size > 5000, 'Capture ' + filename)
    check(set(r['previews']) == HULLS and
          all(x['hull'] == k and x['opaque'] > 500 for k, x in r['previews'].items()), 'Vessel inspections')
    initial = json.loads(SOURCE.read_bytes())
    original, receipts = initial['player'], r['receipts']
    log = initial['entries'] + [row['entry'] for row in receipts]
    saved = {}
    for name, row in [('orbital', receipts[4]), ('industrial', receipts[-2]), ('surface', receipts[-1])]:
        path = out / (name + '.json')
        data = json.loads(path.read_bytes())
        p = saved[name] = data['player']
        check(digest(path) == r['journals'][name] == row['sha256'] and data['id'] == initial['id'] and
              data['entries'] == log[:p['rev']] and p['rev'] == len(data['entries']) and
              data['entries'][-1] == row['entry'] and p['industry'] == row['industry'] and
              all(p[k] == original[k] for k in ('capital', 'cargo', 'world', 'network', 'seed')) and
              balance(p) == balance(original), 'Checkpoint ' + name)
    yard, ship, final = saved.values()
    check(yard['industry']['spent'] == ship['industry']['spent'] == {ROCK: 9} and
          yard['industry']['hold'] == {'iron': 9} and ship['industry']['hold'] == {'iron': 3} and
          yard['station'] == ship['station'] == 'cinderEast' and final['station'] == 'pad' and
          yard['vessel'] == original['vessel'] == ship['hangar'][0]['vessel'] and
          ship['hangar'] == final['hangar'] and ship['hull'] == final['hull'] == 'excavator' and
          ship['vessel'] == final['vessel'] and ship['vessel'] != original['vessel'] and
          r['reopened'] == r['journals']['industrial'], 'Acquisition, reserve or restoration')
    check_leg(r['legs']['orbital'], True, receipts[4])
    check_leg(r['legs']['surface'], False, receipts[-1])
    check_accounts(receipts, original, final)
    subprocess.run(['bun', 'scripts/prospector-replay.js', out], cwd=ROOT, check=True)
