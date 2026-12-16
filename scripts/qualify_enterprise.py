#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Reconcile the FV-012 evidence and bind the optional enterprise to the offline build."""
import argparse
from collections import Counter
import json
from math import isfinite
from pathlib import Path
from statistics import median
import re
import subprocess

from observatory import verify as verify_performance
from observatory_contract import BASELINE, load, schedule
from package_offline import ROOT
from qualify_merchant import (FOLDER as PRIOR, HISTORY as PRIOR_HISTORY, PACKAGE as PRIOR_PACKAGE,
                              REVIEW as PRIOR_REVIEW, accepted_release, merchant_runtime)
from qualify_sovereignty import HARDWARE, fingerprint, reproduce
from qualify_spectacle import check_http, runtime_hash
from release_audit import ARCHIVE as PACKAGE, audit
from verify_capital import manifest, read, sha

FOLDER = ROOT/'evidence/fv-012'
MERGE = '189d292dbcdfa6ad4ada344ce2bdf38f63e74d97'
REVIEW = 'e5f7b95da2d49399b90bee89f77fb91cfb4f7f11de78efc37003cbe00596884d'
REPRODUCTION = 'cb38b72d5ff4f8c32c84c6d99d103baba533e96dac862192cb33f617cd30f542'
HISTORY = 'e9f3fbaf8e82acf2bcf61101a37a2825a361e934f637316b94cd1f5d9c62d690'
STUDIES = ('registry', 'production', 'transport', 'voyage')


def check(ok, reason):
    if not ok:
        raise ValueError('Industrial Empire · ' + reason)


def digest(value):
    return isinstance(value, str) and re.fullmatch('[a-f0-9]{64}', value)


def check_decision(base):
    check(base['decision'] == 'PASS' and base['owner'] == 'Trent Slade'
          and base['scope'] == 'PASS — authorise FV-012 from merged PR #23'
          and base['milestone'] == 'FV-012' and base['baseline'] == 'FV-011'
          and base['merged'] == MERGE and base['reviewSha256'] == REVIEW
          and dict(commit=base['candidate'], tree=base['tree'], zipSha256=base['zipSha256']) == BASELINE
          and base['humanPlaythrough'] == 'Outstanding' and base['hardware'] == HARDWARE,
          'progression decision or scope')


def check_hosted(record):
    check(record['tree'] == BASELINE['tree'] and record['zipSha256'] == BASELINE['zipSha256']
          and record['pullRequest'] == 23 and record['repository'] == 'QSOLKCB/Free-Vector',
          'wrong hosted reference')
    expected = [(49571373848, BASELINE['commit'], 'pull_request', 19),
                (49573414722, MERGE, 'push', 19), (49573413444, MERGE, 'push', 2)]
    by_id = {run['id']:run for run in record['checks']}
    check(len(record['checks']) == len(by_id) == len(expected)
          and set(by_id) == {r[0] for r in expected}, 'missing or duplicate run')
    for identity in expected:
        run = by_id[identity[0]]
        check((run['id'], run['sha'], run['event'], run['jobs']) == identity and
              run['jobs'] == run['success'] == run['exactLogCommit'] and run['allStepsPassed'] is True
              and run['status'] == 'completed' and run['conclusion'] == 'success',
              'incomplete hosted checks or wrong source')
        lines = {j['name']: [s.strip() for s in j['observations']] for j in run['logs']}
        if run['jobs'] == 19:
            flight = lines['flight']
            check(run['matchingZip'] == 19 and run['sha']+' '+BASELINE['tree'] in flight
                  and all(s in flight for s in ['739 pass','0 fail','447469 expect() calls','OK',
                      'PASS  evidence, replay and rebuild match '+BASELINE['zipSha256']])
                  and any(s.startswith('Ran 105 tests in ') for s in flight), 'hosted regression evidence')
        else:
            check(run['matchingZip'] == 1 and 'Reported success!' in lines['deploy'] and
                  any(s.startswith('Created deployment for '+MERGE) for s in lines['deploy']),
                  'unverified Pages deployment')


def accepted_merchant():
    check_decision(read(FOLDER, 'baseline'))
    paths = [p for p in (ROOT/'evidence').rglob('*') if p.is_file() and FOLDER not in p.parents]
    check(len(paths) == 1939 and fingerprint(paths) == HISTORY, 'pre-enterprise evidence changed')
    foundation = FOLDER/'foundation'
    check(sha(foundation/'hosted-011.json') == '667a2f1e09442807ab7eb7b8ac19c86226435ccacff2e50bc9bcc9c9f9c37570',
          'changed hosted observations')
    check_hosted(read(foundation,'hosted-011'))
    prior = read(PRIOR, 'qualification')
    review = read(foundation, 'FV-011-Review')
    repro = read(foundation, 'FV-011-Reproduction')
    check(sha(foundation/'FV-011-Review.json') == REVIEW
          and sha(foundation/'FV-011-Reproduction.json') == REPRODUCTION
          and all(review[k] == repro[k] == v for k,v in BASELINE.items())
          and review['format'] == 'free-vector.review.v21' and review['extended'] is True
          and review['archive'] == repro['archive'] == PRIOR_PACKAGE
          and review['evidence'] == {**manifest(PRIOR), 'qualification.json':sha(PRIOR/'qualification.json')}
          and review['evidenceSha256'] == repro['evidenceSha256'] == fingerprint(p for p in paths if PRIOR in p.parents)
          and review['historySha256'] == PRIOR_HISTORY and review['baselineReviewSha256'] == PRIOR_REVIEW
          and repro['format'] == 'free-vector.reproduction.v1' and repro['byteIdentical'] is True
          and repro['members'] == prior['members'] == read(PRIOR,'audit')['members']
          and prior['runtimeSource'] == merchant_runtime(), 'Merchant Network foundation')
    return BASELINE['zipSha256']


def check_histories(registry, production, transport):
    check(registry['format'] == 'fv.enterprise.registry.v1' and registry['status'] == 'PASS'
          and registry['sources'] == dict(v1=250, v2=250, v3=500)
          and registry['ownership'] == registry['finance'] == registry['migration'] == 1000
          and registry['transitions'] >= 9000 and digest(registry['sha256']), 'registry histories')
    batches = dict(steel=750, coolant=500, cathode=500, lens=250, truss=250, pump=250, cell=250, array=250)
    check(production['format'] == 'fv.enterprise.production.v1'
          and production['productionHistories'] == production['warehouseHistories'] == 1000
          and production['events'] > 25000 and production['verifiedOperations'] == 14750
          and production['transfers'] == 7750 and production['batches'] == batches
          and digest(production['traceSha256']), 'recipe and warehouse coverage')
    stress = production['longRun']
    check(stress['shifts'] == 4096 and stress['events'] > 4100 and stress['seed'] == 49619
          and stress['iron'] == 2*stress['steel'] == 60 and stress['fees'] == 64*stress['steel']
          and stress['maintenance'] == 200 and digest(stress['checkpointSha256']), 'industrial stress')
    t = transport
    check(t['format'] == 'fv.enterprise.transport.v1' and t['status'] == 'PASS'
          and t['histories'] == t['failed']+t['delivered'] == sum(t['lanes'].values()) == 1000
          and t['kinds'] == dict(sale=334, buy=333, move=333) and len(t['lanes']) == 14
          and min(t['lanes'].values()) == 71 and t['transitions'] >= 15000 and digest(t['sha256'])
          and 0 < t['partial'] == t['recovered'] < t['failed']
          and 0 < t['recalled'] < t['cancelled'] and 0 < t['escorted'] < t['delivered'],
          'transport histories')
    totals = t['totals']
    check(all(type(v) is int and v > 0 for v in totals.values())
          and totals['loaded'] == sum(totals[k] for k in ('delivered','lost','salvage','returned'))
          and totals['escrow'] == totals['paid'] + totals['refunded']
          and totals['salvage'] == t['partial'], 'commercial custody or escrow')
    check(set(t['examples']) == {'sale','move','buy','guarded','failed','recalled'}, 'missing transport case')
    for case, row in t['examples'].items():
        check(row['id'].startswith('merchant:v1/') and row['carrier'] == 'carrier:v1/packet/'+row['id']
              and row['from'] != row['to'] and row['receipt'] > row['departure']
              and row['qty'] == sum(row[k] for k in ('delivered','lost','salvage','returned')) > 0
              and row['stockAfter'] - row['stockBefore'] == row['delivered'] + row['returned']
              and not (row['paid'] and row['refund']), 'shipment identity or stock '+case)


def check_voyage(record):
    """Recompute revisions, cash postings, titles and batch custody across the reference flight."""
    v = record
    check(v['format'] == 'fv.enterprise.voyage.v1' and v['status'] == 'PASS' and v['hz'] == 120
          and v['openingSha256'] == sha(ROOT/'evidence/fv-006c/voyages/fighter.json')
          and v['ticks'] == sum(r['flight']['ticks'] for r in v['rows'] if r['flight']) > 0
          and v['totalCredits'] == 35502500, 'unqualified voyage start or flight')
    captain = '9e03231d327cff9a1ec8d74103d8c801'
    prev, funds = v['opening'], 0
    balances, batches, serials, pending, checkpoints = Counter(), Counter(), set(), {}, {}
    for row in v['rows']:
        entry, after = row['entry'], row['after']
        rev, kind = after['rev'], entry['action']['type']
        check(row['ticket'] == dict(id=captain,rev=prev['rev']) and rev == prev['rev']+1
              and entry['id'] == f'{captain}/{rev}' and digest(row['sha256'])
              and prev['credits'] + entry['delta'] == after['credits'] >= 0
              and after['day'] == prev['day'] + int(kind == 'flight')
              and after['shift'] == prev.get('shift',0) + int(kind in ('flight','worksShift')),
              'ticket, credit or clock at '+str(rev))
        checkpoints[rev] = row['sha256']
        account = entry.get('enterprise', {})
        if kind == 'acquireWorks':
            deed = account['change']
            check(deed['to'] == captain and deed['serial'] == 'works:v1/'+captain+'/'+deed['id']
                  and deed['from'] == 'port/'+prev['station'] and deed['serial'] not in serials
                  and deed['price'] == -entry['delta'] > 0, 'deed')
            serials.add(deed['serial'])
        for post in account.get('postings', []):
            category, amount, ref = post['category'], post['delta'], post['ref']
            check(post['rev'] == rev and type(amount) is int and amount != 0, 'posting')
            balances[category] += amount
            if category not in ('lease', 'acquisition'):
                funds += amount
            if category == 'processing':
                check(ref not in pending and amount in (-64,-140), 'batch fee')
                pending[ref] = 'steel' if amount == -64 else 'truss'
            if category == 'contracts':
                check(ref == v['shipment']['id'] and rev == v['delivery']['receipt']
                      and amount == v['delivery']['paid'], 'commercial settlement')
        for batch in account.get('batches', []):
            check(batch['result'] == 'completed' and pending.pop(batch['id'],None) == batch['good'],
                  'unfunded or repeated completion')
            batches[batch['good']] += 1
        sites = after['facilities']
        check(len(sites) == len(serials) and {s['serial'] for s in sites} == serials
              and sorted(w for s in sites for w in s['work']) == sorted(pending)
              and after.get('funds',0) == account.get('funds',0) == funds >= 0,
              'title, reserved work or operating funds')
        prev = after
    check(not pending and batches == dict(steel=4,truss=2) and prev == v['final']
          and [s['stock'] for s in prev['facilities']] == [{'iron':1},{},{}]
          and prev['facilities'][1]['modules'] == ['storage']
          and v['duplicates'] == len(v['rows']) == 26 and v['boundarySha256'] == checkpoints[379]
          and all(checkpoints[r['rev']] == r['sha256'] for r in v['restored'])
          and v['checkpointSha256'] == checkpoints[403] == v['restored'][-1]['sha256'], 'restore or output')
    check(balances == Counter(v['accounts']) and funds == 2513 and balances['processing'] == -536
          and balances['transport'] == -75 and balances['contracts'] == 2524
          and v['statement'] == dict(revenue=2524,expenses=911,costs=3251,funds=funds,inventory=145,
                                     profit=-727,escrow=0,operatingResult=1613), 'financial reconciliation')
    packet, delivered = v['shipment'], v['delivery']
    branches = v['negatives']
    loss = branches['unescorted']['loss']
    check(packet['parent'] == v['quote']['offer'] and packet['id'] == loss['id'] == delivered['id']
          and packet['carrier'] == loss['carrier'] == delivered['carrier'] == 'carrier:v1/packet/'+packet['id']
          and delivered['stockAfter']-delivered['stockBefore'] == delivered['delivered'] == packet['qty'] == 2
          and packet['good'] == delivered['good'] == 'truss' and packet['value'] == loss['refund'] == 2524
          and loss['paid'] == delivered['refund'] == 0 and loss['lost'] == loss['salvage'] == 1
          and set(branches) == {'full','shortages','interrupted','cancelled','unescorted'},
          'transport, receipt or failed branch')


def check_browser(record, package, page):
    check(record['status'] == 'PASS' and record['zipSha256'] == package
          and record['runtimeSha256'] == page and record['offline'] is True
          and record['errors'] == record['unexpectedRequests'] == [] and record['physical'] == 'NOT RUN'
          and record['checks'] == ['charter','controller','acquisition','funds','warehouse',
                                    'production','freight','export','restore']
          and record['agreement']['to'] == 'cinderWest' and record['agreement']['qty'] == 1
          and record['serial'].endswith('/complex/cinderEast') and record['funds'] == 572
          and record['source'] == sha(ROOT/'evidence/fv-006d/voyage/orbital.json')
          and record['reconnectChecks'] == ['#port-mn-join','#port-ep-join','#port-ep-lease']
          and len(set(record['journals'].values())) == len(record['journals']) == 13,
          'offline enterprise browser')


def check_escort(record, voyage, archive, measured):
    """Compare the two browser profiles with the fixed-input voyage, allowing live flight timing."""
    r = record
    references = {str(x['after']['rev']):x['sha256'] for x in voyage['rows']
                  if x['after']['rev'] in (400, 401, 403)}
    check(r['status'] == 'PASS' and r['sidecarMatched'] and r['offline'] and r['bun'] == '1.4.5'
          and not r['errors'] and not r['unexpectedRequests']
          and r['scriptSha256'] == sha(ROOT/'scripts/voyage-browser.py')
          and r['sourceCommit'] == measured['commit'] and r['sourceTree'] == measured['tree']
          and r['zipSha256'] == archive['zipSha256']
          and r['runtimeSha256'] == archive['members']['Free-Vector/index.html']
          and r['voyageSha256'] == sha(FOLDER/'enterprise-voyage.json')
          and r['reference'] == references and r['bookedSha256'] == references['401'], 'escort inputs')
    check(r['allPlayerFieldsEqual'] and r['exportRestoredByteForByte'] and digest(r['playerSha256'])
          and digest(r['interactiveSha256']) and [x['rev'] for x in r['cleanRestores']] == [400,403]
          and [x['sha256'] for x in r['cleanRestores']] == [references['400'], r['interactiveSha256']]
          and all(0 < x['bytes'] <= 3000000 for x in r['cleanRestores']), 'escort restoration')
    arrival, upgrade = (x['entry'] for x in voyage['rows'][-2:])
    action = r['arrival']['action']
    guard = action['guard']
    check(0 < guard['entry'][0] < guard['exit'][0] <= 1515 and action['ticks'] > guard['exit'][0]
          and guard['shipment'] == voyage['delivery']['id']
          and dict(action, ticks=arrival['action']['ticks'], guard=arrival['action']['guard']) == arrival['action']
          and dict(r['arrival'], action=arrival['action']) == arrival and r['upgrade'] == upgrade
          and r['serial'] == voyage['final']['facilities'][1]['serial'], 'escort settlement')
    fields = {'ALL COSTS':'costs', 'IN ESCROW':'escrow', 'NET AFTER ASSET TRADES':'profit',
              'OPERATING BALANCE':'funds', 'OPERATING RESULT':'operatingResult', 'REVENUE':'revenue',
              'RUNNING COSTS':'expenses'}
    check(r['accounts'] == {title:format(voyage['statement'][k], ',d')+' cr' for title,k in fields.items()},
          'displayed account amounts')


def check_cost(data):
    modes = ('merchant','registered','producing')
    trials = data['trials']
    check(data['format'] == 'fv.enterprise.cost.v1' and data['reference'] == 'station'
          and data['input'] == dict(throttle=1, boost=True)
          and data['openingSha256'] == sha(ROOT/'evidence/fv-006d/voyage/orbital.json')
          and data['bun'] == '1.4.5' and data['hz'] == 120 and data['action']['ticks'] == 1911
          and data['action']['to'] == 'cinderWest' and data['action']['lost'] is False
          and [t['mode'] for t in trials] == [modes[(i+j)%3] for i in range(9) for j in range(3)],
          'CPU observations or ordering')
    fields = ('simulationMs','settlementMs','checkpointBytes')
    for t in trials:
        check(t['ticks'] == 1911 and digest(t['after']) and 0 <= t['p95Ms'] <= t['p99Ms'] <= t['simulationMs']
              and all(isfinite(t[k]) and t[k] > 0 for k in fields), 'timing or missing state')
    check(len({t['after'] for t in trials}) == len(modes), 'unexpected CPU endpoints')
    for mode in modes:
        group = [t for t in trials if t['mode'] == mode]
        check(len({(t['after'], t['checkpointBytes']) for t in group}) == 1
              and data['medians'][mode] == {k:median(t[k] for t in group) for k in fields},
              'cost medians or divergent state')


def check_geometry(data):
    trials = data['trials']
    control = trials['merchant']
    sources = {p.relative_to(ROOT).as_posix():p for g in ('src/*.js','vendor/three/*.js') for p in ROOT.glob(g)}
    # Replay the archived measurement against the source inventory it measured.
    frozen = read(FOLDER,'qualification')['modules']
    digests = {k: frozen[v.name] if k.startswith('src/') else sha(v) for k,v in sources.items() if not k.startswith('src/') or v.name in frozen}
    check(data['format'] == 'free-vector.enterprise-geometry.v1' and data['quality'] == 'high'
          and data['scriptSha256'] == sha(ROOT/'scripts/enterprise-geometry.py')
          and len(data['inputs']) == 117 and all(digests.get(k) == v for k,v in data['inputs'].items())
          and set(trials) == {'merchant','registered','leased'} and control['HZ'] == 120
          and control['arrival']['station'] == 'pad', 'render observations or changed sources')
    for variant, trial in trials.items():
        check(all(trial[k] == control[k] for k in ('HZ','seed','owner','boost','renderer','arrival'))
              and trial['actions'][-1] == control['actions'][-1]
              and set(trial['frames']) == {'1150','1550'}, 'unmatched approach')
        for distance, sample in trial['frames'].items():
            before = control['frames'][distance]
            delta = {k:sample['metrics'][k]-v for k,v in before['metrics'].items()}
            check(sample['flight'] == before['flight'] and sample['flight']['buffer'] == [1600,900]
                  and delta == sample['deltaFromMerchant'], 'camera, approach or metric difference')
            if variant == 'leased':
                image = 'works-'+distance+'.jpg'
                check(sample['image'] == dict(file=image,sha256=sha(FOLDER/'geometry'/image))
                      and 0 < delta['calls'] <= 3 and delta['textures'] == 1 and delta['siteTriangles'] > 0,
                      'occupied site resources')
            else:
                check(not any(delta.values()), 'unoccupied site resources')


def check_measurements(path, runtime, package):
    check_cost(read(FOLDER,'enterprise-cost'))
    check_geometry(read(FOLDER/'geometry','geometry'))
    lab = FOLDER/'performance'
    source = load(lab/'run.json')['source']
    check(source['runtimeSource'] == runtime and source['zipSha256'] == package
          and source['commit'] == 'a7bd7d60beab73460d2049fb28c14c87607b2cac'
          and source['tree'] == '78f0c1f6e91dc5ab9ec666b564aaff7dba781bb8',
          'unbound timing source')
    run = verify_performance(lab, path, sha(lab/'SHA256SUMS'), pinned=source)
    check(run['jobs'] == schedule(argparse.Namespace(suite='reference', repetitions=3))
          and run['host']['mode'] == 'swiftshader', 'timing schedule or renderer')
    return source


def enterprise_record(path, extended=False):
    receipt = audit(path)
    runtime, package = runtime_hash(), receipt['zipSha256']
    check(receipt == read(FOLDER,'audit') and runtime == receipt['runtimeSource']
          and package != BASELINE['zipSha256']
          and (FOLDER/(PACKAGE+'.sha256')).read_bytes() == f'{package}  {PACKAGE}\n'.encode(),
          'release audit or archive')
    check_http(read(FOLDER,'http'), runtime)
    browser = read(FOLDER,'enterprise-browser')
    check_browser(browser,package,receipt['members']['Free-Vector/index.html'])
    check(browser['screenshots'] == {k:sha(FOLDER/'desk'/(k+'.jpg'))
                                     for k in ('dealer','production','overview','freight','accounts')},
          'enterprise screenshots')
    measured = check_measurements(path, runtime, package)
    registry, production, transport, voyage = [read(FOLDER,'enterprise-'+s) for s in STUDIES]
    check_histories(registry, production, transport)
    check_voyage(voyage)
    check_escort(read(FOLDER, "voyage-browser"), voyage, receipt, measured)
    if extended:
        for name in STUDIES:
            study = 'enterprise-'+name
            output = subprocess.check_output(['bun', f'scripts/{study}.js'], cwd=ROOT)
            check(output == (FOLDER/(study+'.json')).read_bytes(), 'divergent '+study)
    return dict(format='free-vector.enterprise-qualification.v1', package=PACKAGE, zipSha256=package,
                runtimeSource=runtime, measured=measured, owner='OWNER VALIDATION REQUIRED', hardware=HARDWARE,
                historySha256=HISTORY, historyFiles=1939, baselineReviewSha256=REVIEW,
                tools={p.name:sha(p) for p in (ROOT/'scripts').iterdir() if p.is_file()
                       and p.suffix in ('.js','.py','.html','.css','.sh','.json')},
                modules={p.name:sha(p) for p in ROOT.glob('src/*.js')},
                members=receipt['members'], files=manifest(FOLDER))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip',type=Path)
    parser.add_argument('--reproduce',type=Path,metavar='RECEIPT')
    args = parser.parse_args()
    accepted_release()
    accepted_merchant()
    record = enterprise_record(args.zip)
    if args.reproduce:
        check(record == read(FOLDER,'qualification'),'enterprise qualification mismatch')
        reproduce(args.zip,args.reproduce,folder=FOLDER,package=PACKAGE,require=check)
    else:
        print(json.dumps(record,indent=2,sort_keys=True))
