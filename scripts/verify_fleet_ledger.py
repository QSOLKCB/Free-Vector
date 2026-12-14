# SPDX-License-Identifier: Apache-2.0
"""Check browser exports against the v3 reader and an independent settlement calculation."""
from copy import deepcopy
from hashlib import sha256
import json
import math
from pathlib import Path
import subprocess

from verify_network import balance

ROOT = Path(__file__).resolve().parents[1]
ORIGINAL = ROOT / 'evidence/fv-006b/voyage/traded.json'
EDGES = [('historical', 'wing-paid'), ('funded', 'boarded'), ('boarded', 'fitted'),
         ('fitted', 'captain-paid'), ('captain-paid', 'fighter')]
YARD = 'cinderEast'
# Replay canonical journals all the way from genesis. Also submit each single
# transaction on its predecessor and retry with the original admission ticket.
REPLAY = """
import assert from 'node:assert/strict';
import {galacticLog, restoreGalactic} from './src/galactic-log.js';
const {raw,edges}=await Bun.stdin.json();
for(const bytes of Object.values(raw)){
  assert.equal(JSON.stringify(await restoreGalactic(bytes)),bytes);
}
for(const [a,b] of edges){
  const slot=galacticLog(null,null);
  await slot.restore(raw[a]);
  const ticket=slot.ticket, receipt=JSON.parse(raw[b]).entries.at(-1);
  for(let i=0;i<2;i++){
    assert.deepEqual(await slot.commit(ticket,receipt.action),receipt);
    assert.equal(slot.raw,raw[b]);
  }
}
"""


def check(valid, label):
    if not valid:
        raise ValueError('Fleet ledger · ' + label)


def commerce(p):
    """One chartered day. Project the complete stock and shipment vectors."""
    p['day'] += 1
    market, incoming = p['markets'], p['transit']
    p['transit'] = []
    for f in incoming:
        market[f['to']]['stock'][f['good']] += f['qty']

    def consume(port, good, limit):
        stock = market[port]['stock']
        used = min(stock[good], limit)
        stock[good] -= used
        p['consumed'][good] += used

    def lane(epoch, good, origin, target):
        stock = market[origin]['stock']
        extra = min(4, max(72 - stock[good], 0))
        p['produced'][good] += extra
        stock[good] += extra
        consume(target, good, 3)
        amount = min(3, stock[good], 18 - market[target]['stock'][good])
        if amount > 0:
            stock[good] -= amount
            suffix = good if epoch == 'v1' else '/'.join((origin, target, good))
            key = f"freight:{epoch}/{p['seed']}/{p['day']}/{suffix}"
            p['transit'].append({'id': key, 'from': origin, 'to': target, 'good': good, 'qty': amount})

    for row in ('water pool magma', 'provisions outpost pool', 'rawore ruin yard', 'fuel magma ruin',
                'alloys yard reach', 'medgel reach pad', 'machinery pad outpost'):
        lane('v1', *row.split())
    for row in ('iskra water fuel rawore', 'vesper crystals rawore provisions',
                'aurelia fuel machinery provisions', 'pelagos cultures medgel provisions',
                'brimstone alloys rawore fuel', 'noctis circuits machinery rawore'):
        world, *products = row.split()
        for i, good in enumerate(products):
            lane('v3', good, world + str(i+1), world + str((i+1) % 3 + 1))
    for row in ('yard circuits', 'iskra1 machinery', 'iskra2 machinery', 'vesper1 alloys',
                'aurelia1 water', 'aurelia2 circuits', 'pelagos1 fuel', 'brimstone1 cultures',
                'noctis1 crystals', 'noctis2 medgel'):
        consume(*row.split(), 4)
    for row in ('cinder fuel alloys machinery rawore', 'iskra medgel machinery water fuel',
                'vesper circuits fuel crystals rawore', 'aurelia alloys provisions fuel machinery',
                'pelagos water circuits cultures medgel', 'brimstone machinery medgel alloys rawore',
                'noctis crystals fuel circuits machinery'):
        world, west, east, import_w, import_e = row.split()
        w, e = world + 'West', world + 'East'
        lane('orbit1', west, w, e)
        consume(w, import_w, 4)
        lane('orbit1', east, e, w)
        consume(e, import_e, 4)


def arrival(p, trip, heavy):
    """Derive the order from ship identity, damage, combat and actual pickups."""
    fleet = p['capital']
    ship = fleet['ships'][0] if heavy else p
    vessel = fleet['active'] if heavy else p['vessel']
    port = 'slip/' + YARD if heavy else 'watch/ark'
    start, end = trip['initial'], trip['final']
    check(start['hull'] == ('shrike' if heavy else 'fighter') and start['seed'] == p['seed']
          and start['upgrades'] == ship.get('upgrades', []) and start['id'] == vessel == end['player']
          and start['home'] == port == end['home'] and start['difficulty'] == 'cadet'
          and start['world'] == end['world'] == p['world'] == 'cinder'
          and start['scenario'] == end['scenario'] == 'assault' and end['escort'] is False
          and end['status'] == 'won' and 'premature' not in trip, 'Departure and return')
    kills, losses, debris, claims, docks = 0, {}, {}, [], []
    for e in end['log']:
        kind = e['type']
        if kind == 'destroyed' and e['id'] in ('raider0', 'raider1'):
            check(e['id'] not in losses, 'Repeated enemy loss')
            losses[e['id']] = e['tick']
            kills += int(e['source'] == vessel)
        if kind in ('wreck', 'salvage'):
            key = f"wreck/{p['rev']}/{e['source']}"
            check(key == e['id'] and e['source'] in losses and losses[e['source']] <= e['tick'],
                  'Unmatched wreck')
            if kind == 'wreck':
                check(key not in debris, 'Duplicate debris')
                debris[key] = e
            else:
                check(key in debris and debris[key]['pos'] == e['pos'] and key not in claims
                      and debris[key]['tick'] <= e['tick'] <= end['tick'], 'Invalid salvage')
                claims.append(key)
        if kind == 'dock':
            docks.append(e)
    check(kills == end['kills'] and claims == end['salvage'] and f"wreck/{p['rev']}/raider1" in claims,
          'Kill count or salvaged identities')
    check(len(docks) == 1 and docks[0]['id'] == vessel and docks[0]['dock'] == port
          and docks[0]['tick'] == end['tick'] and 0 < docks[0]['hp'] <= ship['hp'], 'Recovery')
    ship['hp'] = math.ceil(docks[0]['hp'])
    delta = min(2400 * len(claims), p['markets'][YARD]['credits'])
    for field, amount in [('flights', 1), ('kills', kills), ('salvage', len(claims)),
                          ('freelance', delta), ('earned', delta)]:
        p['stats'][field] += amount
    commerce(p)
    return dict(type='capitalFlight', rev=p['rev'], vessel=vessel, station=YARD, scenario='assault',
                difficulty='cadet', dock=port, diverted=False, ticks=end['tick'], hp=ship['hp'],
                kills=kills, salvage=claims, escort=False), delta


def settlement(before, after, name, voyages):
    p = deepcopy(before['player'])
    fleet = p.setdefault('capital', dict(version=1, through=p['rev'], active=None, ships=[]))
    if name == 'boarded':
        serial = f"capital:v1/{p['rev']+1}"
        fleet['active'] = serial
        fleet['ships'].append(dict(id=serial, hull='shrike', station=YARD, hp=390, upgrades=[]))
        action, delta = dict(type='capitalBuy', id='shrike'), -150000
    elif name == 'fitted':
        fleet['ships'][0]['upgrades'].append('turret')
        action, delta = dict(type='capitalFit', id='turret'), -16000
    elif name == 'fighter':
        fleet['active'] = None
        action, delta = dict(type='capitalBoard', id=p['vessel']), 0
    else:
        action, delta = arrival(p, voyages[name.split('-')[0]], name == 'captain-paid')
    p['rev'] += 1
    p['credits'] += delta
    p['markets'][YARD]['credits'] -= delta
    # Retained Kestrel, Fusion and Pulsar. Empty personal hold and no locker.
    assets = [5500, 1100, 850]
    if fleet['ships']:
        assets.append(150000)
        if fleet['ships'][0]['upgrades']:
            assets.append(16000)
    p['peakWorth'] = max(p['peakWorth'], p['credits'] + sum(price*7//10 for price in assets))
    receipt = after['entries'][-1]
    check(after['entries'][:-1] == before['entries'] and receipt['id'] == f"{before['id']}/{p['rev']}"
          and receipt['delta'] == delta and receipt['action'] == action, 'Receipt ' + name)
    check(after['player'] == p, 'Checkpoint or account mismatch ' + name)


def verify_ledger(folder: Path, r: dict):
    names = {name for edge in EDGES for name in edge}
    hashes = r['journals']
    check(set(hashes) == names and r['restored'] == hashes['captain-paid']
          and r['academy']['unchanged'] == hashes['fighter'] and r['academy']['career'] is None,
          'Export, restore or Academy isolation')
    raw, logs = {}, {}
    for name in sorted(names):
        data = (folder / (name + '.json')).read_bytes()
        check(sha256(data).hexdigest() == hashes[name], 'Journal hash ' + name)
        raw[name], logs[name] = data.decode('utf-8'), json.loads(data)
    check(raw['historical'].encode() == ORIGINAL.read_bytes()
          and hashes['historical'] == 'b0b6b0924a03d2677f76009fec888c99444fd5a514c039d96088a7f495f94a7a',
          'Historical v3 journal')
    old, funded = logs['historical'], logs['funded']
    opening = balance(old['player'])
    check(opening['cash'] == 35502500 and funded['entries'][:len(old['entries'])] == old['entries']
          and funded['player']['credits'] == 403725 and funded['player']['day'] == old['player']['day'] + 90
          and 'capital' not in funded['player'], 'Funding history')
    for name, log in logs.items():
        p = log['player']
        check(all(log[k] == old[k] for k in ('format', 'id', 'seed', 'migration', 'expansion'))
              and p['rev'] == len(log['entries']) and p['station'] == YARD and p['mission'] is None
              and all(p[k] == old['player'][k] for k in ('berth', 'vessel', 'hull', 'equipment', 'ammo',
                                                         'hangar', 'locker', 'cargo', 'network'))
              and balance(p) == opening, 'Captain, cargo or cash ' + name)
    for a, b in EDGES:
        settlement(logs[a], logs[b], b, r['voyages'])
    subprocess.run(['bun', '-e', REPLAY], input=json.dumps(dict(raw=raw, edges=EDGES)).encode(),
                   cwd=ROOT, check=True)
