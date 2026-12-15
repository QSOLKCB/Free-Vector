# SPDX-License-Identifier: Apache-2.0
"""Check campaign evidence without trusting the reported ending or saved balances."""
from hashlib import sha256
from pathlib import Path
import argparse
import json
import math
import subprocess

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'evidence/fv-006d/studies/return/surface.json'
OPENING = '8681138bd9553bb45e235982e036680da36b2d0c7c026ccf1fa58f72aa0060a9'
CONTROL = 'evidence/fv-006d/voyage/voyage.json'
INPUTS = 'e915731b0e23d6f91bac284d08848d7ee7b8570b3a086671467a4e563492fd58'
BRANCHES = ('mutual', 'office', 'bond')
OPS = [f'cs{i:02}' for i in range(1, 19)]
SYSTEMS = ['reach']*6 + ['lyra', 'lyra', 'veil', 'veil', 'lyra'] + ['reach']*7
MOORINGS = dict(reach='cinderEast', lyra='lyraSpindle', veil='veilVault')
# Independent itinerary, including discovery awards, contract disbursements and tolls.
LEGS = [('reach', 'lyra', 'distress', 155+680-40), ('lyra', 'veil', 'wreck', 110+1480-60),
        ('veil', 'lyra', 'waypoint', 75), ('lyra', 'reach', 'beacon', 65)]


def check(ok, message):
    if not ok:
        raise ValueError('Campaign voyage · ' + message)


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def read(path):
    return json.loads(path.read_bytes())


def extraction(event, vessel):
    """Read the mission dock vector independently. Millimetre samples can round at the plane."""
    heavy = vessel.startswith('capital:')
    radius = 78643.516 if heavy else 9300 if vessel == 'airframe:v2/0' else 13046.797
    rim = 275000 if heavy else 65000
    check(event['dock'] == ('slip/cinderEast' if heavy else 'watch/ark'), 'carrier or slip')
    a, b, v, gate = (event[k] for k in ('previous', 'pos', 'velocity', 'target'))
    check(all(len(point) == 3 and all(type(n) is int for n in point) for point in (a, b, v, gate)),
          'extraction vectors')
    check(a[2] <= gate[2] <= b[2] and a[2] < b[2] and math.hypot(*v[:2]) < v[2] <= 200000,
          'extraction direction or speed')
    check(all(abs(b[k]-a[k]-v[k]/120) <= 1.01 for k in range(3)), 'unswept extraction')
    part = (gate[2]-a[2])/(b[2]-a[2])
    offset = math.hypot(*(a[k]+(b[k]-a[k])*part-gate[k] for k in range(2)))
    check(offset+radius < rim, 'extraction rim')


def verify_assist(command, proof, ticks, vessel, revision):
    # A recorded guided flight holds the neutral 11-symbol command over
    # the entire operation. Decode its three-symbol duration independently.
    alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_'
    duration = ''.join(alphabet[(ticks >> bit) & 63] for bit in (12, 6, 0))
    check(120 <= ticks <= 21600 and command['attempt'] == 'extract' and not command['held']
          and command['options']['assist'] and proof == dict(version=1, rev=revision, vessel=vessel,
          op=command['op'], ticks=ticks, tape=duration+'00VVVVV_V_0', **command['options']),
          'guided control tape')


def check_jump(row, leg):
    origin, dest, site, payment = LEGS[leg]
    action = row['entry']['action']
    proof = action['receipt']
    signal = f'survey:v1/{dest}/{site}'
    check(proof['gate'] == f'jump:v1/{origin}/{dest}' and proof['exit'] == f'jump:v1/{dest}/{origin}'
          and proof['berth'] == MOORINGS[dest] and proof['discoveries'] == [signal]
          and row['input']['site'] == signal and row['input']['to'] == dest
          and row['entry']['delta'] == payment and (proof['contract'] is not None) == (leg < 2),
          'wrong jump, discovery or delivery')
    samples = proof['samples']
    gate, arrival, dock = (samples[name] for name in ('gate', 'exit', 'dock'))
    check(0 < samples['clear']['tick'] < gate['tick'] and gate['tick']+180 == arrival['tick']
          and arrival['tick'] < samples['released']['tick'] < dock['tick'] == row['ticks']
          and math.hypot(*samples['clear']['pos']) >= 600
          and math.dist(samples['released']['pos'], arrival['pos']) >= 600,
          'arrival or departure clearance')
    # The outward Lyra–Veil normal is inclined. All other departure gates face north.
    outward = [.8, 0, -.6] if leg == 1 else [0, 0, -1]
    for frame, normal, plane, radius, limit in (
        (gate, outward, 5000, 160 if leg in (1, 2) else 360, 350),
        (dock, [0, 0, 1], 0, 275, 200)
    ):
        a, b, v = (frame[key] for key in ('previous', 'pos', 'vel'))
        start, end = [sum(x*y for x, y in zip(pt, normal))-plane for pt in (a, b)]
        check(start < 0 <= end and math.hypot(*v) <= limit and
              math.dist(b, [x+y/120 for x, y in zip(a, v)]) < 1e-7, 'jump sweep or speed')
        part = -start/(end-start)
        offset = math.hypot(*(x+(y-x)*part-z*plane for x, y, z in zip(a, b, normal)))
        check(offset+13.0468 < radius, 'jump rim')


def verify_route(branch, saved, rows, summary, original, controls):
    player = saved['player']
    case = player['sovereignty']
    check(saved['id'] == original['id'] and saved['seed'] == original['seed']
          and saved['entries'][:378] == original['entries'] and case['through'] == 378,
          'authentic pilot history')
    check(case['ending'] == summary['ending'] == branch and case['accepted'] is None,
          'wrong or incomplete resolution')
    check([r['op'] for r in case['receipts']] == OPS == [e['op'] for e in case['evidence']]
          and len({e['id'] for e in case['evidence']}) == 18, 'objective or documentary custody')
    check([d['choice'] for d in case['decisions']] == [op+'-'+branch for op in OPS[2::3]]
          and all(d['faction'] == branch for d in case['decisions'])
          and case['rep'][branch] == 100 and all(-100 <= v <= 100 for v in case['rep'].values()),
          'faction mandates')
    entries = []
    rev, credits, paid = 378, 242525, 0
    takeoffs = transits = missions = decisions = failures = restored = ticks = field = 0
    accepted = pending = None
    for i, row in enumerate(rows):
        command, entry, after = row['input'], row['entry'], row['after']
        ticks += row['ticks']
        if command['kind'] == 'sortie':
            field += row['ticks']
        if entry is None:
            check(row['sha256'] == rows[i-1]['sha256'] and after == rows[i-1]['after'],
                  'failed or restored checkpoint changed')
            if command['kind'] == 'archive':
                check(i == len(rows)-3 and rows[i-1]['sha256'] == summary['completedSha256']
                      and entries == saved['entries'][378:] and credits == player['credits'] == summary['completedCredits']
                      and rev == player['rev'] == summary['completedRevision'], 'completed export')
                restored += 1
            else:
                check(command['kind'] == 'sortie' and command['attempt'] == 'overrun'
                      and command['op'] == accepted == 'cs01' and row['failure'] and row['ticks'] > 0
                      and rows[i+1]['input']['op'] == 'cs01', 'missing failed operation or retry')
                failures += 1
            continue
        entries.append(entry)
        rev += 1
        credits += entry['delta']
        a = entry['action']
        kind = a['type']
        check(entry['id'] == f"{saved['id']}/{rev}" and after['revision'] == rev
              and after['credits'] == credits and row['failure'] is None, 'receipt identity or balance')
        if kind.startswith('campaign'):
            check(a['rev'] == rev-1 and not restored, 'stale mission order')
            if kind != 'campaignFlight':
                check(entry['delta'] == 0, 'unexpected decision reward')
        if command['kind'] == 'order':
            check(command['action'] == a and not row['ticks'] and not row['events'], 'menu drift')
        if kind == 'campaignAccept':
            check(accepted is pending is None and a['op'] == OPS[missions], 'invalid mission admission')
            accepted = a['op']
        elif kind == 'campaignDecline':
            check(accepted == a['op'], 'invalid stand down')
            accepted = None
        elif kind == 'campaignFlight':
            op = OPS[missions]
            system = SYSTEMS[missions]
            events = row['events']
            berth = 'pad' if missions in (0, 3) else MOORINGS[system]
            check(accepted == a['op'] == command['op'] == op and after['berth'] == berth
                  and after['system'] == system and command['options']['peaceful'] == (branch == 'office'),
                  'operation location or eligibility')
            heavy = branch == 'mutual' and 12 <= missions <= 14
            check(after['vessel'].startswith('capital:') == heavy, 'wrong command vessel')
            ids = [op+'/field/1', op+'/field/2']+([op+'/field/3'] if op == 'cs18' else [])+[op+'/extract']
            check([event['id'] for event in events] == ids and events[-1]['tick'] == row['ticks']
                  and all(0 < x['tick'] < y['tick'] for x, y in zip(events, events[1:])),
                  'missing or reordered extraction')
            extraction(events[-1], after['vessel'])
            verify_assist(command, a['proof'], row['ticks'], after['vessel'], rev-1)
            receipt, evidence = case['receipts'][missions], case['evidence'][missions]
            check(receipt['events'] == events and evidence['id'] == 'case:v1/'+op
                  and receipt['vessel'] == after['vessel']
                  and all(r['berth'] == berth and r['system'] == system for r in (receipt, evidence)),
                  'action and extract differ')
            check(receipt['rev'] == evidence['rev'] == rev and receipt['reward'] == entry['delta'] > 0
                  and receipt['ticks'] == row['ticks'], 'unearned reward or evidence')
            paid += entry['delta']
            accepted = None
            missions += 1
            if missions % 3 == 0:
                pending = op
        elif kind == 'campaignDecide':
            decision = case['decisions'][decisions]
            check(pending == decision['op'] == a['op'] and decision['rev'] == rev
                  and decision['choice'] == a['choice'] == case['evidence'][missions-1]['state'],
                  'conflicting disclosure')
            check(all(file['state'] == a['choice'] and file['disclosed'] == rev and file['rev'] < rev
                      for file in case['evidence'][missions-3:missions]), 'evidence disclosure')
            pending = None
            decisions += 1
        elif kind == 'flight':
            check(a['ticks'] == row['ticks'] and a['to'] == command['to'] and not a['lost']
                  and {'surface','cloud','upper','near','orbit'} <= {e['domain'] for e in row['events']},
                  'incomplete local flight')
            if takeoffs in (2, 3):
                sample = controls['orbital' if takeoffs == 2 else 'surface']
                qty = 9 if takeoffs == 2 else 3
                check(command['edges'] == sample['inputs'] and command['site'] == sample['siteId']
                      and a['mining']['lots'] == [dict(id=sample['siteId'], cut=qty, taken=qty)],
                      'historical mining inputs or recovered quantity')
            takeoffs += 1
        elif kind == 'jumpFlight':
            check_jump(row, transits)
            transits += 1
        check(after['paid'] == paid and after['fund'] == 12000-paid, 'investigation trust conservation')

    check((missions, decisions, failures, restored, takeoffs, transits) == (18, 6, 1, 1, 6, 4),
          'incomplete campaign itinerary')
    check(case['paid'] == paid == summary['awards'] and case['fund'] == 12000-paid
          and rev == summary['finalRevision'] and credits == summary['finalCredits'] == 203955+paid
          and len(entries) == summary['orders'] and ticks == summary['simulationTicks']
          and field == summary['campaignTicks'], 'simulation totals or final accounting')
    check(rows[-2]['entry']['action']['to'] == 'pad' and rows[-1]['entry']['action'] == dict(type='buy', good='fuel', qty=1)
          and rows[-1]['sha256'] == summary['finalSha256'], 'ordinary commerce after resolution')
    fleet = case['receipts'][12:15]
    check(all(case['receipts'][idx]['escort'] for idx in (5, 8, 12)) and fleet[2]['recovered'],
          'incomplete escort or salvage')
    if branch == 'office':
        check(all(not r['kills'] and r['peaceful'] for r in case['receipts']), 'Peaceful combat')
    else:
        check(fleet[1]['disabled'] and fleet[1]['shielded'] and fleet[1]['recovered']
              and fleet[0]['launches'] > 0 and fleet[0]['wing'], 'fleet controls or extraction')
    works = player['industry']
    check(works['mined'] == {'iron':12} and works['made'] == {'steel':4, 'truss':1}
          and works['used'] == {'iron':8, 'steel':2} and works['hold'] == {'iron':4}
          and works['consumed'] == {'steel':2, 'truss':1} and not works['jobs'] and not works['lost'], 'industrial mass balance')
    check(player['jump']['arrivals'] == 4 and player['jump']['fees'] == 100 and not player['jump']['contract']
          and player['capital'] == original['player']['capital'] and not player['jump']['deployment']
          and player['vessel'] != original['player']['vessel']
          and [h['vessel'] for h in player['hangar']] == [original['player']['vessel']], 'unresolved transit or fleet custody')


def verify_campaign(folder: Path, extended=False):
    folder = Path(folder).resolve()
    index = read(folder/'index.json')
    check(index['format'] == 'fv-007.voyage.v1' and index['hz'] == 120
          and set(index['endings']) == set(BRANCHES), 'voyage format or coverage')
    check(digest(ROOT/SOURCE) == OPENING and digest(ROOT/CONTROL) == INPUTS
          and index['source'] == dict(path=SOURCE, sha256=OPENING, revision=378, credits=242525)
          and index['mining'] == dict(path=CONTROL, sha256=INPUTS), 'starting input binding')
    original = read(ROOT/SOURCE)
    controls = read(ROOT/CONTROL)['legs']
    first = read(folder/'first-decision.json')
    check(digest(folder/'first-decision.json') == index['firstDecisionSha256']
          and first['player']['sovereignty']['evidence'][-1]['state'] == 'sealed'
          and not first['player']['sovereignty']['decisions'], 'premature first decision')
    timings = read(folder/'timings.json')
    check(set(timings['ms']) == set(BRANCHES) and all(type(v) is int and v > 0 for v in timings['ms'].values()),
          'automated elapsed time')
    for branch, summary in index['endings'].items():
        archive = folder/(branch+'-pilot.json')
        tape = folder/(branch+'.json')
        check(digest(archive) == summary['completedSha256'] and digest(tape) == summary['controlsSha256'],
              'journal or input digest')
        saved = read(archive)
        route = read(tape)
        check(route['branch'] == branch and route['format'] == 'fv-007.route.v1', 'invalid branch')
        if branch == 'mutual':
            check(first['entries'] == saved['entries'][:first['player']['rev']], 'first decision prefix')
        verify_route(branch, saved, route['rows'], summary, original, controls)
    if extended:
        subprocess.run(['bun', 'scripts/sovereign-voyage.js', '--check', str(folder)], cwd=ROOT, check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path)
    parser.add_argument('--extended', action='store_true')
    args = parser.parse_args()
    verify_campaign(args.folder, args.extended)
    print('PASS  three complete Corporate Sovereignty playthroughs')
