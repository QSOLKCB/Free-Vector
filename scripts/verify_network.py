# SPDX-License-Identifier: Apache-2.0
"""Independent checks on the four-leg commercial route. Python standard library only."""
from hashlib import sha256
import json
import math
from pathlib import Path

SOURCE = '4a64b0f074bc0b21a5a871091ada4e0bc2915cd64dc90eac571ea85562bffd24'
POSITIONS = {'pad': [14540, 2270, -10700], 'orbit': [14540, 18500, -20200],
             'cinderWest': [8940, 23500, -54200], 'cinderEast': [20140, 23500, -54200]}
LEGS = {'ascent': ('pad', 'orbit'), 'exchange': ('orbit', 'cinderWest'),
        'delivery': ('cinderWest', 'cinderEast'), 'return': ('cinderEast', 'pad')}
ORDERS = {'charter': 'charter', 'purchase': 'buy', 'ascent': 'flight', 'exchange': 'flight',
          'sold': 'sell', 'fuel': 'buy', 'fitted': 'equip', 'job': 'accept', 'delivery': 'flight',
          'traded': 'sell', 'return': 'flight'}
MILESTONES = {'cloud', 'picket', 'beacon', 'entry', 'sling', 'meridian', 'freight',
              'yards', 'descent', 'reentry', 'home'}
CAPTURES = MILESTONES | {'network', 'market', 'outfit', 'contracts', 'paid', 'shipyard',
                         'restored', 'docked', 'pathfinder', 'corsair', 'titan'}


def check(ok, name):
    if not ok:
        raise ValueError('Commercial voyage · ' + name)


def balance(p):
    """Opening inventories reconstructed over all disjoint accounts."""
    job = p['mission'] or {}
    markets = list(p['markets'].values())
    totals = {'cash': p['credits'] + job.get('reward', 0) + sum(m['credits'] for m in markets)}
    freight = p['transit']
    check(len({f['id'] for f in freight}) == len(freight), 'Repeated shipment')
    for good, produced in p['produced'].items():
        amounts = [p['cargo'].get(good, 0)] + [m['stock'][good] for m in markets]
        amounts += [f['qty'] for f in freight if f['good'] == good]
        if job.get('good') == good:
            amounts.append(job['qty'])
        check(all(type(n) is int and n >= 0 for n in amounts), 'Invalid inventory ' + good)
        totals[good] = sum(amounts) + p['consumed'][good] - produced
    check(all(type(n) is int and n >= 0 for n in [p['credits']] + [m['credits'] for m in markets]),
          'Invalid treasury')
    return totals


def verify_orders(states, deltas):
    """Check exact local stock movements in addition to total conservation."""
    for old, new, port, good, moved in [
        ('charter', 'purchase', 'pad', 'machinery', -1),
        ('exchange', 'sold', 'cinderWest', 'machinery', 2),
        ('sold', 'fuel', 'cinderWest', 'fuel', -1),
        ('fuel', 'fitted', 'cinderWest', 'fuel', 0),
        ('fitted', 'job', 'cinderWest', 'fuel', -4),
        ('delivery', 'traded', 'cinderEast', 'fuel', 1),
    ]:
        before, after = states[old], states[new]
        extra = after['mission']['reward'] if new == 'job' else 0
        stock = dict(before['markets'][port]['stock'])
        stock[good] += moved
        expected = {'credits': before['markets'][port]['credits'] - deltas[new] - extra,
                    'stock': stock}
        check(before['station'] == after['station'] == port and before['day'] == after['day']
              and after['markets'] == {**before['markets'], port: expected}, 'Local settlement ' + new)


def verify_leg(name, leg, receipt, before, after):
    origin, target = LEGS[name]
    start, end = POSITIONS[origin], POSITIONS[target]
    action, events = receipt['action'], leg['log']
    check(leg['action'] == action and leg['world'] == 'cinder' and leg['seed'] == 49619 and
          leg['density'] == ('peaceful' if name == 'return' else 'frontier') and
          leg['done'] and not leg['premature'] and not leg['discontinuities'] and
          leg['first']['tick'] <= 30 and leg['maxTicks'] <= 30 and leg['samples'] > 40 and
          leg['last']['status'] == 'won' and leg['last']['station'] == target, 'Observer ' + name)
    check(events[0]['type'] == 'launch' and events[0]['tick'] == 0 and events[0]['pos'] == start and
          events[-1]['type'] == 'won' and events[-1]['tick'] == action['ticks'] == leg['last']['tick'] and
          events[-1]['pos'] == leg['last']['pos'] and math.dist(events[-1]['pos'], end) <=
          (180 if target == 'pad' else 240), 'Physical gate ' + name)
    for series in (events, leg['route']):
        for a, b in zip(series, series[1:]):
            dt = b['tick'] - a['tick']
            check(dt >= 0 and math.dist(a['pos'], b['pos']) <= dt * 800/120 + .0001 and
                  0 < a['speed'] <= 800, 'Invalid step ' + name)
    layers = ['surface', 'cloud', 'above', 'upper', 'near', 'orbit']
    transitions = [(e['from'], e['to']) for e in events if e['type'] == 'domain']
    layers = layers if name == 'ascent' else layers[::-1] if name == 'return' else ['orbit']
    check(transitions == list(zip(layers, layers[1:])), 'Layer sequence ' + name)
    gate = 'orbital:v1/cinder' if target == 'orbit' else None if target == 'pad' else target
    check(after.get('berth') == ({'domain': 'orbit', 'id': gate} if gate else None) and
          after['station'] == action['to'] == ('pad' if target == 'orbit' else target) and
          action.get('outpost') == gate and after['hp'] == action['hp'] and
          after['ammo'] == action['ammo'] and after['day'] == before['day'] + 1 and
          after['stats']['flights'] == before['stats']['flights'] + 1 and
          all(before[key] == after[key] for key in ('vessel', 'hull', 'world', 'cargo', 'equipment',
                                                     'locker', 'hangar')), 'Checkpoint state ' + name)
    changes = [e for e in events if e['type'] in ('laneEnter', 'laneExit')]
    if name in ('exchange', 'delivery'):
        lane = 'lane:v1/cinder/' + origin + '/' + target
        check([e['type'] for e in changes] == ['laneEnter', 'laneExit'] and
              all((e['id'], e['from'], e['to']) == (lane, origin, target) for e in changes) and
              [x['lane'] for x in leg['lanes']] == [lane, None] and leg['peak']['speed'] == 800 and
              0 < changes[0]['tick'] < changes[1]['tick'] < action['ticks'], 'Lane ' + name)
        # These controller flights follow the departure chord with no steering.
        # Their first fixed-tick sample beyond each aperture must be within one step.
        length = math.dist(start, end)
        for event, along in zip(changes, [2500, length-2500]):
            centre = [a + (b-a)*along/length for a, b in zip(start, end)]
            check(math.dist(centre, event['pos']) <= 800/120 + .0001, 'Unexpected lane plane ' + name)
    else:
        check(not changes, 'Unrequested lane ' + name)
    if name == 'delivery':
        check(not action.get('events'), 'Extra courier rewards')
        return
    expected = []
    for event in events:
        if event['type'] == 'destroy' and event.get('bounty'):
            expected.append(('bounty', event['id']))
        elif event['type'] == 'pickup' and event.get('wreck'):
            expected.append(('salvage', event['wreck']))
    pairs = [(kind, f"v1/{before['rev']}/{kind}/{key}") for kind, key in expected]
    actual = [(e['kind'], e['id']) for e in action.get('events', [])]
    check(sorted(pairs) == sorted(actual) and len(actual) == len(set(actual)) and
          sum(450 if k == 'bounty' else 320 for k, _ in actual) == receipt['delta'], 'Rewards ' + name)
    if name == 'ascent':
        kills = {e['id'] for e in events if e['type'] == 'destroy' and e.get('bounty') and e['domain'] == 'orbit'}
        check(any(e['type'] == 'pickup' and (e.get('wreck') or '').removeprefix('wreck:') in kills
                  and e['domain'] == 'orbit' for e in events), 'No matching orbital kill and salvage')


def verify_network(folder, digest):
    folder = Path(folder)
    read = lambda name: (folder / name).read_bytes()
    report = json.loads(read('voyage.json'))
    check(report['status'] == 'PASS' and report['offline'] and report['zipSha256'] == digest and
          not report['errors'] and not report['unexpectedRequests'] and report['source'] == SOURCE,
          'Offline ZIP and pilot')
    shots = report['screenshots']
    check(set(shots) == {x + '.jpg' for x in CAPTURES} and len(set(shots.values())) == len(shots) and
          set(report['milestones']) == MILESTONES, 'Missing or repeated captures')
    for name, expected in shots.items():
        raw = read(name)
        check(raw.startswith(b'\xff\xd8') and sha256(raw).hexdigest() == expected, name)
    check(report['heldArrivals'] == list(LEGS) and report['reconnectChecks'] ==
          ['#port-charter', '#port-equip-pulsar'] and all(report['previews'][k]['hull'] == k and
          report['previews'][k]['opaque'] > 500 for k in ('starhawk', 'pathfinder', 'corsair', 'titan'))
          and report['legs']['delivery']['peak']['pulsarBolts'] >= 2, 'Controller and inspection')
    source = Path(__file__).resolve().parents[1] / 'evidence/fv-006a/voyage/return-v3.json'
    check(sha256(source.read_bytes()).hexdigest() == SOURCE, 'Source bytes')
    log = json.loads(source.read_bytes())
    check(set(report['journals']) == set(ORDERS) and set(report['legs']) == set(LEGS) and
          report['reopened'] == report['journals']['traded'], 'Checkpoint set or restore')
    states, deltas = {}, {}
    for name, kind in ORDERS.items():
        data = read(name + '.json')
        check(sha256(data).hexdigest() == report['journals'][name], 'Journal hash ' + name)
        nxt = json.loads(data)
        before, after = log['player'], nxt['player']
        receipt = nxt['entries'][-1]
        check(nxt['entries'][:-1] == log['entries'] and nxt['id'] == log['id'] and
              receipt['id'] == f"{log['id']}/{before['rev']+1}" and len(nxt['entries']) == after['rev'] and
              receipt['action']['type'] == kind and receipt['delta'] == after['credits'] - before['credits'],
              'Receipt ' + name)
        states[name], deltas[name] = after, receipt['delta']
        if name == 'charter':
            extra = set(after['markets']) - set(before['markets'])
            check(len(extra) == 14 and after['network'] == {'version': 1, 'through': before['rev']} and
                  all(after['markets'][k]['credits'] == 750000 for k in extra) and
                  all(after['markets'][k] == m for k, m in before['markets'].items()) and
                  all(after[k] == v for k, v in before.items() if k not in ('rev', 'markets')) and
                  balance(after)['cash'] == 35502500, 'Charter endowment')
        else:
            check(balance(after) == balance(states['charter']), 'Conservation ' + name)
        if name in LEGS:
            verify_leg(name, report['legs'][name], receipt, before, after)
        log = nxt
    verify_orders(states, deltas)
    check(states['purchase']['cargo'] == {'machinery': 2} and not states['sold']['cargo'] and
          deltas['sold'] > -2*deltas['purchase'] > 0 and states['fuel']['cargo'] == {'fuel': 1} and
          not states['traded']['cargo'] and deltas['traded'] > -deltas['fuel'] > 0, 'Trade and profit')
    check(deltas['fitted'] == -850 and states['fitted']['equipment'] == states['return']['equipment']
          == ['fusion', 'pulsar'], 'Persistent Pulsar')
    job = states['job']['mission']
    check(job['kind'] == 'courier' and job['from'] == 'cinderWest' and job['to'] == 'cinderEast' and
          job['good'] == 'fuel' and job['qty'] > 0 and not deltas['job'] and
          report['legs']['delivery']['action']['proof'] == job['id'] and
          not states['delivery']['mission'] and deltas['delivery'] == job['reward'] > 0 and
          states['delivery']['stats']['missions'] == states['return']['stats']['missions']
          == states['job']['stats']['missions'] + 1, 'Courier did not settle exactly once')
