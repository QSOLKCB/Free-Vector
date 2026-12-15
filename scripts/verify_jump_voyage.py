# SPDX-License-Identifier: Apache-2.0
"""Independent checks of the recorded Reach–Lyra round trip. No browser required."""
from hashlib import sha256
import json
import math
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'evidence/fv-006d-hf1/voyage/surface.json'
SOURCE_SHA = '32ab263facf92b024ca372ed2d7af7a06875d3bfa7c2d511693d18cf625bbdc4'
BEACON = 'survey:v1/lyra/beacon'
SAVES = {'climb': 0, 'abroad': 5, 'return': 6, 'home': 7}
SHOTS = {'climb', 'descent', 'bought', 'sold', 'restored', 'home', 'discovery'} | {
    f'{leg}-{frame}' for leg in ('outbound', 'return') for frame in ('atlas', 'gate', 'transit', 'arrival')}
LEGS = ('climb', 'outbound', 'return', 'descent')


def check(ok, why):
    if not ok:
        raise ValueError('Interstellar voyage · ' + why)


def check_path(leg, expected):
    route = leg['route']
    check(leg['done'] and not leg.get('error') and route[0]['tick'] == 0 and
          route[-1] == leg['last'] and route[-1]['status'] == 'won' and
          leg['samples'] >= len(route) and 0 < leg['maxTicks'] <= 30, 'incomplete flight')
    check(all(a['status'] == 'flying' and 0 < b['tick']-a['tick'] <= 149
              for a, b in zip(route, route[1:])), 'noncontinuous flight')
    steps = [(p['system'], p['phase']) for i, p in enumerate(route)
             if not i or (p['system'], p['phase']) != (route[i-1]['system'], route[i-1]['phase'])]
    check(steps == expected, 'missing approach, transit or flight domain')


def check_plane(frame, dock=False):
    # This itinerary uses two fixed gates with identical outward normals.
    # Compute the swept crossing directly, without the runtime's vector library.
    a, b, v = frame['previous'], frame['pos'], frame['vel']
    z = 0 if dock else -5000
    check(a[2] < z <= b[2] if dock else a[2] > z >= b[2], 'wrong crossing direction')
    t = (z-a[2]) / (b[2]-a[2])
    offset = math.hypot(*(a[i]+t*(b[i]-a[i]) for i in (0, 1)))
    check(offset + 13.04679654168026 < (275 if dock else 360), 'Excavator rim clearance')
    check(math.dist(b, [x+y/120 for x, y in zip(a, v)]) < 1e-7, 'unswept crossing')
    drift = math.hypot(*v[:2])
    x, y, _, _ = frame['q']
    check(abs(math.hypot(*frame['q'])-1) < 1e-9, 'invalid orientation')
    if dock:
        check(drift < v[2] <= 200, 'mooring approach')
    else:
        check(math.hypot(*v) <= 350 and drift < -v[2]*math.tan(math.pi/12)
              and 1-2*(x*x+y*y) >= math.cos(math.pi/12), 'gate approach')


def check_gate(leg, receipt, outbound):
    origin, target, berth = ('reach', 'lyra', 'lyraSpindle') if outbound else ('lyra', 'reach', 'cinderEast')
    check_path(leg, [(origin, 'departure'), (origin, 'transit'), (target, 'arrival')])
    found = [BEACON] if outbound else []
    check(receipt['from'] == origin and receipt['to'] == target and receipt['berth'] == berth
          and receipt['gate'] == f'jump:v1/{origin}/{target}' and receipt['exit'] == f'jump:v1/{target}/{origin}'
          and receipt['difficulty'] == 'peaceful' and receipt['discoveries'] == found
          and leg['last']['discoveries'] == found, 'gate identities')
    s = receipt['samples']
    gate, exit, dock = s['gate'], s['exit'], s['dock']
    check(s['launch'] == {'tick': 0, 'pos': [0, 0, 0]} and
          0 < s['clear']['tick'] < gate['tick'] and gate['tick']+180 == exit['tick']
          and exit['tick'] < s['released']['tick'] < dock['tick'] == leg['last']['tick']
          and math.hypot(*s['clear']['pos']) >= 600 and math.dist(s['released']['pos'], exit['pos']) >= 600,
          'clearance or transit time')
    check_plane(gate)
    check_plane(dock, dock=True)
    # R is the half-turn around Y. Rotate the offset about z=-5000, the
    # velocity about zero, and compose the attitude quaternion on the left.
    x, y, z = gate['pos']
    u, v, w = gate['vel']
    i, j, k, r = gate['q']
    check(math.dist(exit['pos'], [-x, y, -10000-z]) < 1e-7
          and math.dist(exit['vel'], [-u, v, -w]) < 1e-8
          and math.dist(exit['q'], [k, r, -i, -j]) < 1e-10
          and exit['fuel'] == gate['fuel'], 'stationary frame transfer')
    shots, name = leg['shots'], leg['name']
    check(0 < shots[name+'-gate'] < gate['tick'] <= shots[name+'-transit'] < exit['tick']
          <= shots[name+'-arrival'] < dock['tick'], 'phase screenshot order')
    scans = s['discoveries']
    check(len(scans) == len(found), 'scan count')
    if outbound:
        check(s['released']['tick'] < scans[0]['tick'] <= shots['discovery'] < dock['tick']
              and math.dist(scans[0]['pos'], [-630, 140, -2940]) <= 180, 'Rime sounder scan')


def check_inputs(report):
    def profile(digest):
        return [['open', 'settings', 'display', report['quality'], 'done', 'career'],
                ['enter', 'tab-log'], ['enter', 'import'], ['restore', digest], ['confirm', 'RESTORE']]

    def flight(name, to, site=None):
        leg = report['legs'][name]
        assisted = name in ('outbound', 'return')
        held = [] if assisted else [[t, key, t == 0] for t in (0, leg['last']['tick'])
                                    for key in ('KeyW', 'ShiftLeft')]
        check(leg['inputs'] == held, 'missing or extra control input')
        if assisted:
            setup = [['enter', 'jump-route'], ['locked' if site else 'select', 'jump-target', to],
                     ['select', 'jump-site', site or 'direct'], ['select', 'jump-assist', 'yes'],
                     ['select', 'jump-density', 'peaceful'], ['enter', 'jump-launch']]
        else:
            setup = [['enter', 'tab-overview'], ['select', 'destination', to],
                     ['select', 'density', 'peaceful'], ['enter', 'depart']]
        return [*setup, ['flight', name, to, site, held]]

    def export(name):
        return [['enter', 'tab-log'], ['enter', 'export'], ['download', report['journals'][name]]]

    check(report['commands'] == [
        *profile(SOURCE_SHA), *flight('climb', 'cinderEast'),
        ['enter', 'tab-market'], ['enter', 'buy-alloys'], ['enter', 'tab-jump'],
        ['enter', 'jump-charter'], ['confirm', 'SIGN FOR FREE'],
        ['enter', 'jump-jobs'], ['enter', 'jump-book-courier'], ['confirm', 'BOOK COURIER'],
        *flight('outbound', 'lyra', BEACON), ['enter', 'jump-market'], ['enter', 'jump-sell-alloys'],
        *export('abroad'), *profile(report['journals']['abroad']), ['enter', 'tab-jump'],
        *flight('return', 'reach'), *flight('descent', 'pad'), *export('home')], 'input sequence')


def check_ledger(report, original, saves):
    rows = report['receipts']
    check(len(rows) == 8, 'extra or missing orders')
    climb, buy, charter, book, dock, sale, back, home = rows
    pilot = original['player']
    check(pilot['station'] == home['station'] == 'pad' and climb['station'] == back['station'] == 'cinderEast'
          and dock['system'] == sale['system'] == 'lyra' and back['system'] == home['system'] == 'reach',
          'incorrect itinerary')
    check(climb['alloys']-buy['alloys'] == sale['alloys']-dock['alloys'] == 1
          and buy['treasury']-climb['treasury'] == 52 and dock['treasury']-sale['treasury'] > 52
          and [r['cargo'] for r in rows] == [{}]+[{'alloys': 1}]*4+[{}]*3, 'alloy custody')
    # Outbound cargo from the regular market and AI consignments must be
    # distinct. Charter takes its first shipment out of actual yard stock.
    shipments = charter['transit']
    check(shipments == book['transit'] and dock['transit'] == sale['transit']
          and buy['alloys']-charter['alloys'] == 2 and
          [(s['good'], s['qty'], s['value']) for s in shipments
           if s['from'] == 'reach' and s['to'] == 'lyra'] == [('alloys', 2, 260)], 'shipment custody')
    seen = set()
    for dispatch, save in ((charter, 'abroad'), (sale, 'return'), (back, 'home')):
        batch = dispatch['transit']
        seen.update(s['id'] for s in batch)
        account = saves[save]['player']['jump']
        check(batch and not account['lost'] and account['delivered'] == len(seen)
              and not seen.intersection(s['id'] for s in account['transit']),
              'duplicate or abandoned consignment')
    contract = book['contract']
    check(contract['kind'] == 'courier' and contract['reward'] == 680 and
          [r['contract'] for r in rows] == [None]*3+[contract]+[None]*4, 'courier custody')
    check([r['discoveries'] for r in rows] == [[]]*4+[[BEACON]]*4, 'first discovery')
    balance = pilot['credits']
    for row, delta in zip(rows, (0, -52, 0, 0, 680+65-40, dock['treasury']-sale['treasury'], 0, 0)):
        balance += delta
        check(row['entry']['delta'] == delta and row['credits'] == balance, 'settlement balance')
    for name, index in SAVES.items():
        save = saves[name]
        check(save['id'] == original['id'] and
              save['entries'] == original['entries']+[r['entry'] for r in rows[:index+1]], 'journal continuity')
        p = save['player']
        check(all(p[k] == pilot[k] for k in ('world', 'vessel', 'hull', 'equipment', 'hp', 'ammo',
                  'hangar', 'locker', 'capital', 'discoveries', 'mission'))
              and p['industry']['hold'] == pilot['industry']['hold'], 'retained property')
    abroad, final = saves['abroad']['player']['jump'], saves['home']['player']['jump']
    check(abroad['deployment']['mooring'] == 'lyraSpindle' and abroad['arrivals'] == 1
          and final['deployment'] is None and final['arrivals'] == 2 and final['fees'] == 40,
          'arrival custody or toll')


def verify_jump_voyage(out: Path, zip_sha256: str):
    d = json.loads((out/'voyage.json').read_bytes())
    check(d['status'] == 'PASS' and d['offline'] is True and not d['errors'] and not d['unexpectedRequests']
          and d['zipSha256'] == zip_sha256 and re.fullmatch('[a-f0-9]{64}', zip_sha256)
          and d['chromium'] and d['renderer'], 'offline build identity')
    profiles = d['freshProfiles']
    check(len(profiles) == len(set(profiles)) == 2 and all(re.fullmatch('[a-f0-9]{32}', p) for p in profiles),
          'expected two independent fresh profiles')
    raw = SOURCE.read_bytes()
    check(d['source'] == sha256(raw).hexdigest() == SOURCE_SHA
          and d['imports'] == [SOURCE_SHA, d['journals']['abroad']], 'restore lineage')
    check(set(d['screenshots']) == {name+'.jpg' for name in SHOTS}, 'incomplete screenshots')
    for name, digest in d['screenshots'].items():
        data = (out/name).read_bytes()
        check(data.startswith(b'\xff\xd8') and data.endswith(b'\xff\xd9')
              and sha256(data).hexdigest() == digest, name)
    check(set(d['legs']) == set(LEGS) and set(d['journals']) == set(SAVES), 'flight inventory')
    check_inputs(d)
    saves = {}
    for name, i in SAVES.items():
        data = (out/(name+'.json')).read_bytes()
        check(sha256(data).hexdigest() == d['journals'][name] == d['receipts'][i]['sha256'], name)
        saves[name] = json.loads(data)
    check_ledger(d, json.loads(raw), saves)
    ascent = [('reach', dom) for dom in ('surface', 'cloud', 'above', 'upper', 'near', 'orbit')]
    check_path(d['legs']['climb'], ascent)
    check_path(d['legs']['descent'], ascent[::-1])
    for name, i in (('outbound', 4), ('return', 6)):
        check_gate(d['legs'][name], d['receipts'][i]['entry']['action']['receipt'], name == 'outbound')
    run = subprocess.run(['bun', 'scripts/jump-replay.js', str(out.resolve())], cwd=ROOT, capture_output=True)
    check(run.returncode == 0, 'source replay failed ' + run.stderr.decode(errors='replace')[-1600:])


def compare_voyages(a: Path, b: Path):
    first, second = (json.loads((folder/'voyage.json').read_bytes()) for folder in (a, b))
    check(set(first['freshProfiles']).isdisjoint(second['freshProfiles']), 'same profile submitted twice')
    # RAF sampling ticks and rendered pixels can vary. All actual inputs, gate
    # and dock samples, transactions and exported bytes must be identical.
    for key in ('zipSha256', 'source', 'imports', 'commands', 'receipts', 'journals'):
        check(first[key] == second[key], 'repeat differs at ' + key)
    for leg in LEGS:
        for key in ('last', 'inputs', 'site', 'to', 'assisted'):
            check(first['legs'][leg][key] == second['legs'][leg][key], 'repeat differs at '+leg+' '+key)
