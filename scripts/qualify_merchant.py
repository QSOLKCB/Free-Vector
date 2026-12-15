#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Bind the optional merchant charter, sealed v1.0.0 history and v1.1.0 package."""
import argparse
from hashlib import sha256
import json
from math import isclose, isfinite
from pathlib import Path
from statistics import median
import re
import subprocess

from observatory_contract import FREE_VECTOR as BASELINE, MERCHANT, schedule
from enterprise_inputs import ENTERPRISE_MODULES, ENTERPRISE_TOOLS
from package_offline import ROOT
from qualify_release import (FOLDER as PRIOR, HISTORY as PRIOR_HISTORY, MEASURED,
                             PACKAGE as PRIOR_PACKAGE, REVIEW as PRIOR_REVIEW,
                             accepted_observatory, check_profiles, historical_runtime)
from qualify_sovereignty import HARDWARE, fingerprint, reproduce
from qualify_spectacle import check_http, runtime_hash
from release_audit import audit
from verify_capital import manifest, read, sha
from verify_spectacle import check_sound

FOLDER = ROOT/'evidence/fv-011'
PACKAGE = 'Free-Vector-v1.1.0-Offline.zip'
MERGE = 'e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af'
REVIEW = '9f3bf795369ac4ada53e2dd6254a4b8aa026e3ef8ce417cf95175fba94f84827'
REPRODUCTION = '4a4f0080fe71e93c9c84eab40e92befcab0fe8aeda0064dae4eaeadfd8dfca6a'
HISTORY = '245561ab8d40f9210665e2f3dffa2a60c97fd62bde328fabf15b9fcb7f4158bc'
DECISION = 'a0e2e24a91de9aee2d842b3c18d8b70138c30006f47ddee055906c6cc470b6c3'
PREFLIGHT = dict(commit='6c47b365e21dc25049d2f102741707d3fe1890bd', tree='0cc6c28423a6de4092572bb683e8768e061d67ec',
             zipSha256='ae8887c198bfa894282b577a1e810a38a18e99b28381d9314bf96657dcb276ed',
             runtimeSource='c41239cd95bc3f570286c3ab1fa6c56fdeab77ff1f72a4caf1ef6bec00993ebd',
             development=False)
FIRST_CPU = '09a1e5404aa8ce84d547860a6db7c9971fb8054f1b6f384547ed0ed34a481f06'
FIRST_MANIFEST = '244a6dc20e553f333a50aaefc5361f174b0f953929a9ba59ecfd25ff00a167bd'
TIMED = dict(commit='a47d2f2c0833968323d10cfc0d89c5f5f118fe78', tree='bf3be078cea0883f69ff633237c879066d507957',
             zipSha256='41cc029f30d21e6e6cf303d09be28939528616d7b55d7156da2eaa8f5141d4a7',
             runtimeSource='e992f52931168d56f96353b47d904f9a20bbad499f6e128f8c891bf917413581',
             development=False)
CPU = '4ee3b5c0d1ecf78aab14c44247bbb4ba3275631c32c06996f17d13c6cbfc94dc'
PERFORMANCE = '0098728fb0568ec1c850cea0d482b5c77b29e8bee3384511b354900efd1f6636'
CORPORA = ('merchant-corpus', 'merchant-actors', 'merchant-migrations', 'merchant-voyage')


def check(value, reason):
    if not value:
        raise ValueError('Merchant Network · ' + reason)


def valid_hash(value):
    return isinstance(value, str) and re.fullmatch('[a-f0-9]{64}', value)


def check_decision(record):
    check(dict(commit=record['candidate'], tree=record['tree'], zipSha256=record['zipSha256']) == BASELINE
          and record['merged'] == MERGE and record['reviewSha256'] == REVIEW
          and record['decision'] == 'PASS' and record['owner'] == 'Trent Slade'
          and record['baseline'] == 'FV-010' and record['milestone'] == 'FV-011'
          and record['humanPlaythrough'] == 'Outstanding' and record['hardware'] == HARDWARE,
          'implementation decision or qualification scope')


def accepted_release():
    check_decision(read(FOLDER,'baseline'))
    prior_files = [p for p in (ROOT/'evidence').rglob('*') if p.is_file() and FOLDER not in p.parents
                   and ROOT/'evidence/fv-012' not in p.parents]
    check(len(prior_files) == 1861 and fingerprint(prior_files) == HISTORY, 'Generation I evidence')
    original = read(PRIOR,'qualification')
    foundation = FOLDER/'foundation'
    review = read(foundation,'FV-010-Review')
    repro = read(foundation,'FV-010-Reproduction')
    check(sha(FOLDER/'baseline.json') == DECISION and sha(foundation/'FV-010-Review.json') == REVIEW
          and sha(foundation/'FV-010-Reproduction.json') == REPRODUCTION, 'baseline receipts')
    check(review['format'] == 'free-vector.review.v20' and review['extended'] is True
          and review['historySha256'] == PRIOR_HISTORY and review['baselineReviewSha256'] == PRIOR_REVIEW
          and review['archive'] == PRIOR_PACKAGE and all(review[k] == BASELINE[k] for k in BASELINE)
          and review['evidence'] == {**manifest(PRIOR), 'qualification.json':sha(PRIOR/'qualification.json')}
          and review['evidenceSha256'] == fingerprint(p for p in prior_files if PRIOR in p.parents),
          'v20 review or inventory')
    check(repro['format'] == 'free-vector.reproduction.v1' and repro['byteIdentical'] is True
          and repro['members'] == original['members'] == read(PRIOR,'audit')['members']
          and all(repro[k] == review[k] for k in (*BASELINE,'evidenceSha256','archive'))
          and repro['zipSha256'] == MEASURED['zipSha256'] == original['zipSha256']
          and original['runtimeSource'] == historical_runtime() == MEASURED['runtimeSource'],
          'v1.0.0 reproduction, game or source mismatch')
    return review['zipSha256']


def check_histories(corpus, actors, migration):
    check(all(r['status'] == 'PASS' for r in (corpus,actors,migration)), 'unfinished corpus')
    check(corpus['format'] == 'fv.merchant.corpus.v1' and valid_hash(corpus['hash'])
          and all(type(corpus[k]) is int and corpus[k] >= 1000
                  for k in ('shipments','equivalence','contracts')), 'economic coverage')
    logical = corpus['logical']
    check(corpus['shipments'] == corpus['contracts'] == corpus['equivalence']
          and corpus['protected'] + corpus['declined'] == corpus['contracts']
          and 0 < corpus['cancelled'] < corpus['contracts'] <= corpus['repeated']
          and 0 < corpus['declined'] == corpus['recovered'] <= corpus['partial']
          <= corpus['losses'] < corpus['closures']
          and corpus['protected'] > 0 and corpus['transitions'] > corpus['contracts'],
          'missing economic branches')
    check(logical['days'] >= 4096 and logical['seed'] == 49619
          and 0 < logical['maxBytes'] <= 40000 and 0 < logical['peakRecent'] <= 33
          and 0 < logical['peakActive'] <= 28, 'long economic history or residency')
    check(actors['format'] == 'fv.merchant.actors.v1' and valid_hash(actors['hash'])
          and type(actors['histories']) is int and actors['histories'] >= 1000
          and actors['checks'] >= actors['histories'] and actors['peak'] == 2
          and actors['lanes'] == 14 and actors['passages'] == 4, 'actor coverage or residency')
    check(migration['format'] == 'free-vector.merchant-migrations.v1'
          and migration['sources'] == dict(v1=250,v2=250,v3=500)
          and all(type(migration[k]) is int and migration[k] == 1000
                  for k in ('histories','interrupted','duplicate','prefix','restored','conflicts'))
          and valid_hash(migration['sha256']), 'journal restoration or cutover')


def check_voyage(record):
    """Independently reconcile all committed orders and observed deliveries."""
    rows = record['rows']
    previous = record['opening']
    check(record['format'] == 'fv-011.merchant-voyage.v1' and record['status'] == 'PASS'
          and record['hz'] == 120 and previous['rev'] == 409
          and record['openingSha256'] == 'd79bb6b23e76670dfdd6f4e11798514c70040ffc3f2e3a1b8c647865415148b8'
          and record['duplicates'] == len(rows) > 0, 'voyage opening or duplicate replays')
    legs, orders, checkpoints = [], [], {}
    for row in rows:
        ticket, entry, after, leg = row['ticket'], row['entry'], row['after'], row['flight']
        check(ticket['rev'] == previous['rev'] == after['rev'] - 1
              and entry['id'] == f"{ticket['id']}/{after['rev']}"
              and previous['credits'] + entry['delta'] == after['credits'] >= 0
              and previous['day'] + int(leg is not None) == after['day']
              and valid_hash(row['sha256']), 'voyage ledger')
        orders.append(entry['action']['type'])
        if leg:
            job = previous['job']
            if job:
                check(entry['delta'] == job['reward'] and after['job'] is None,
                      'pilot freight or escort payment')
            check(leg['ticks'] > 0 and valid_hash(leg['traceSha256']), 'flight trace')
            legs.append(leg)
        checkpoints[after['rev']] = row['sha256']
        previous = after
    check(orders == ['jumpCharter','merchantCharter','merchantDispatch','merchantBook','flight',
                     'merchantBook','flight','process','shift','collect','buy','jumpFlight','jumpSell','jumpExport']
          and record['boundarySha256'] == rows[0]['sha256']
          and len(legs) == 3 and record['ticks'] == sum(leg['ticks'] for leg in legs)
          and [e['type'] for e in legs[-1]['events']] == ['jump','arrive','dock'],
          'merchant voyage objectives or passage')
    east, west = 'cinderEast', 'cinderWest'
    routes = [(east,west,'machinery'),(west,east,'rawore')]
    deliveries = record['deliveries']
    check(len(deliveries) == len({item['id'] for item in deliveries}) == 2, 'delivery identities')
    for leg, item, expected in zip(legs[:2],deliveries,routes,strict=True):
        load = leg['shipment']
        check((item['from'],item['to'],item['good']) == expected
              and all(item[k] == load[k] for k in ('id','carrier','from','to','good','qty'))
              and item['paid'] == load['value'] and item['refund'] == 0
              and item['lost'] == item['salvage'] == item['returned'] == 0
              and item['stockAfter'] - item['stockBefore'] == item['delivered'] == load['qty'] > 0
              and [e['type'] for e in leg['events']] == ['laneEnter','laneExit']
              and [a['phase'] for a in leg['actors']] == ['departure','lane','approach','moored']
              and all(a['id'] == load['id'] and a['carrier'] == load['carrier'] for a in leg['actors']),
              'physical commercial delivery')
    passage = record['passageDelivery']
    flight = legs[-1]
    merchant, load = flight['convoy'], flight['shipment']
    gate, arrival, berth = (merchant[k] for k in ('gate','exit','moored'))
    check(passage['kind'] == 'jump' and load['custody'] == 'transit'
          and (load['from'],load['to'],load['good']) == ('reach','lyra','alloys')
          and all(passage[k] == load[k] for k in ('from','to','good','qty'))
          and all(merchant[k] == load[k] == passage[k] for k in ('id','carrier'))
          and gate['previous'][2] > -5000 >= gate['pos'][2] and arrival['pos'][2] >= -5000
          and -gate['vel'][2] == arrival['vel'][2] > 0
          and gate['tick'] + 180 == arrival['tick'] < flight['events'][0]['tick']
          and merchant['rendezvous']['tick'] == flight['events'][1]['tick'] < berth['tick'] < flight['ticks']
          and berth['previous'][2] < 0 <= berth['pos'][2]
          and passage['paid'] == load['value'] and passage['refund'] == 0
          and passage['lost'] == passage['salvage'] == passage['returned'] == 0
          and passage['stockAfter'] - passage['stockBefore'] == passage['delivered'] == load['qty'] > 0
          and passage['departure'] == load['rev'] and passage['day'] == load['due']
          and passage['receipt'] == rows[-3]['after']['rev'], 'interstellar manifest or crossing')
    # These branches fork from the same ledger. Neither can fund the main trip.
    cancel = record['cancelled']
    refund = cancel['receipt']
    freight = rows[3]['after']['job']
    check(cancel['entry']['delta'] == 0 and refund['id'] == freight['id']
          and refund['returned'] == freight['qty'] > 0 and refund['delivered'] == refund['paid'] == 0
          and refund['refund'] == freight['value'] + freight['reward'], 'freight refund')
    fork = record['unattended']
    loss, recovery = fork['loss'], fork['recovered']
    shipment = legs[1]['shipment']
    check(loss['id'] == shipment['id'] == recovery['parent'] and fork['entry']['delta'] == 0
          and loss['delivered'] == loss['paid'] == loss['returned'] == 0
          and loss['refund'] == shipment['value'] and loss['lost'] + loss['salvage'] == shipment['qty']
          and loss['lost'] == loss['salvage'] == recovery['recovered'] == recovery['delivered'] == 1
          and recovery['stockAfter'] - recovery['stockBefore'] == recovery['recovered']
          and recovery['fee'] == fork['recovery'][-1]['entry']['delta'] > 0
          and fork['flight']['actors'][-1]['phase'] == 'lost', 'partial loss or recovery')
    restored = record['restored']
    check(record['final'] == previous and previous['system'] == 'lyra'
          and record['restores'] == len({r['rev'] for r in restored}) == len(restored) >= 2
          and all(checkpoints[r['rev']] == r['sha256'] for r in restored)
          and record['checkpointSha256'] == rows[-1]['sha256'] == restored[-1]['sha256'],
          'voyage restore or final berth')


def check_browser(record, digest, index):
    check(record['status'] == 'PASS' and record['zipSha256'] == digest
          and record['runtimeSha256'] == index and record['offline'] is True
          and record['physical'] == 'NOT RUN' and record['errors'] == record['unexpectedRequests'] == []
          and record['quality'] == 'retro'
          and record['checks'] == ['charter','controller','comparison','contracts','export','restore'],
          'offline merchant interface')
    leg = record['legs']['delivery']
    receipts = record['settled']
    check(not leg['premature'] and leg['discontinuities'] == 0 and len(leg['lanes']) == 2
          and len(receipts) == len({r['id'] for r in receipts}) == 2
          and all(r['delivered'] == r['qty'] == r['stockAfter'] - r['stockBefore'] > 0 for r in receipts),
          'offline commercial crossing or inventory')


def check_cost(record):
    phases = ('ordinary', 'unloaded', 'visible')
    trials = record['trials']
    check(record['format'] == 'fv.merchant.cost.v1' and record['hz'] == 120
          and record['reference'] == 'station' and record['seed'] == 49619
          and record['input'] == dict(throttle=1, boost=True) and record['bun'] == '1.4.5'
          and record['density'] == 'peaceful'
          and [t['mode'] for t in trials] == [phases[(i+j)%3] for i in range(3) for j in range(3)],
          'merchant cost protocol')
    fields = ('totalMs', 'projectionMs', 'simulationMs', 'settlementMs')
    for t in trials:
        check(t['ticks'] == 1911 and t['samples'] == 956
              and t['peak'] == (2 if t['mode'] == 'visible' else 0)
              and all(isfinite(t[k]) and t[k] >= 0 for k in fields)
              and isclose(t['totalMs'], t['projectionMs'] + t['simulationMs'])
              and valid_hash(t['receipt']) and valid_hash(t['settled']), 'merchant cost trial')
    check(len({t['receipt'] for t in trials}) == 1
          and len({t['settled'] for t in trials if t['mode'] != 'ordinary'}) == 1
          and len({t['settled'] for t in trials}) == 2, 'merchant timing replay')
    check(record['medians'] == {m:{k:median(t[k] for t in trials if t['mode'] == m)
                                   for k in fields} for m in phases}, 'merchant timing medians')


def preflight():
    # Reconstruct the earlier observations solely against their recorded
    # source and package identities. Never substitute the corrected archive.
    from observatory import dashboard, manifest as lab_manifest, reports, result_path
    from observatory_contract import encode, load
    prior = FOLDER/'preflight'
    directory = prior/'performance'
    check(sha(prior/'merchant-cost.json') == FIRST_CPU
          and sha(directory/'SHA256SUMS') == FIRST_MANIFEST
          and (directory/'SHA256SUMS').read_bytes() == lab_manifest(directory),
          'preflight seal')
    check_cost(read(prior, 'merchant-cost'))
    run = load(directory/'run.json')
    check(run['source'] == PREFLIGHT and run['complete'] and run['host']['mode'] == 'swiftshader'
          and run['jobs'] == schedule(argparse.Namespace(suite='compare', repetitions=3), MERCHANT)
          and all(load(directory/result_path(i))['capture'] == 'PASS' for i in range(len(run['jobs']))),
          'preflight comparison source or schedule')
    outputs = reports(directory, run)
    check(all((directory/MERCHANT.filenames[k]).read_bytes() == encode(v) for k,v in outputs.items())
          and (directory/'dashboard.html').read_bytes() == dashboard(outputs), 'preflight reports')
    audit_record = read(prior, 'audit')
    check(audit_record['zipSha256'] == PREFLIGHT['zipSha256']
          and audit_record['runtimeSource'] == PREFLIGHT['runtimeSource'], 'preflight audit')
    check_browser(read(prior,'merchant-browser'), PREFLIGHT['zipSha256'],
                  audit_record['members']['Free-Vector/index.html'])


def check_measurements(digest, runtime):
    preflight()
    check(digest == TIMED['zipSha256'] and runtime == TIMED['runtimeSource']
          and sha(FOLDER/'merchant-cost.json') == CPU, 'merchant timing source')
    check_cost(read(FOLDER, 'merchant-cost'))
    # Recompute every trial from the sealed raw intervals. The successor
    # archive cannot serve as a stand-in for the measured FV-011 package.
    from observatory import dashboard, manifest as lab_manifest, reports, result_path
    from observatory_contract import encode, load
    directory = FOLDER/'performance'
    seal = directory/'SHA256SUMS'
    check(sha(seal) == PERFORMANCE and seal.read_bytes() == lab_manifest(directory),
          'merchant performance seal')
    run = load(directory/'run.json')
    check(run['source'] == TIMED and run['complete'] and
          all(load(directory/result_path(i))['capture'] == 'PASS' for i in range(len(run['jobs']))),
          'merchant performance source or capture')
    outputs = reports(directory, run)
    check(all((directory/MERCHANT.filenames[k]).read_bytes() == encode(v) for k,v in outputs.items())
          and (directory/'dashboard.html').read_bytes() == dashboard(outputs), 'merchant performance reports')
    expected = schedule(argparse.Namespace(suite='reference', repetitions=3), MERCHANT)
    check(run['jobs'] == expected and run['host']['mode'] == 'swiftshader',
          'incomplete merchant comparison or different renderer')


def merchant_runtime():
    files = {Path('src')/k:v for k,v in read(FOLDER,'qualification')['modules'].items()}
    files[Path('index.html')] = '87b6cb06256c7626ce5d1c96577c6341e7860fdd4c75244a190552d2493bd9d5'
    files[Path('style.css')] = 'b64ad547449627ab45140c4c1a55188fc032d3e5ddc769ab431a72eab6494f1c'
    files.update({p.relative_to(ROOT):sha(p) for p in ROOT.glob('vendor/three/*.js')})
    return sha256(''.join(f'{files[p]}  {p.as_posix()}\n' for p in sorted(files)).encode()).hexdigest()


def verify_merchant_tools(current):
    prior = read(FOLDER, 'qualification')
    tools = {name:sha(ROOT/'scripts'/name) for name in ENTERPRISE_TOOLS}
    modules = {name:sha(ROOT/'src'/name) for name in ENTERPRISE_MODULES}
    check(current == dict(prior, tools={**prior['tools'],**tools}, modules={**prior['modules'],**modules}),
          'v21 qualification, tools or simulation binding')


def merchant_record(path, extended=False):
    historical = path is None
    prior = read(FOLDER, 'qualification') if historical else None
    receipt = read(FOLDER, 'audit') if historical else audit(path)
    digest = receipt['zipSha256']
    runtime = merchant_runtime() if historical else runtime_hash()
    check(receipt == read(FOLDER,'audit') and digest != BASELINE['zipSha256']
          and runtime == receipt['runtimeSource'] and runtime != MEASURED['runtimeSource']
          and (FOLDER/(PACKAGE+'.sha256')).read_bytes() == f'{digest}  {PACKAGE}\n'.encode(),
          'merchant package or audit')
    check_measurements(digest, runtime)
    check_http(read(FOLDER,'http'),runtime)
    guide = read(FOLDER,'first-flight')
    check(guide['zipSha256'] == digest and guide['offline'] is True and guide['status'] == 'pass'
          and guide['physical'] == 'NOT RUN' and len(guide['checks']) == 4
          and guide['errors'] == guide['externalRequests'] == [], 'pilot orientation')
    index = receipt['members']['Free-Vector/index.html']
    check_profiles(read(FOLDER,'profiles'),digest,index)
    check_sound(FOLDER, digest)
    check_browser(read(FOLDER,'merchant-browser'),digest,index)
    desktop = read(FOLDER/'desk', 'desktop')
    check_browser(desktop,digest,index)
    check(desktop['screenshots'] == {
        name: dict(width=1440, height=900, sha256=sha(FOLDER/'desk'/(name+'.jpg')))
        for name in ('shortage','convoys','quotes','receipts')
    }, 'merchant desktop capture')
    check_histories(*(read(FOLDER,key) for key in CORPORA[:3]))
    check_voyage(read(FOLDER,'merchant-voyage'))
    if extended:
        for name in CORPORA:
            result = subprocess.check_output(['bun',f'scripts/{name}.js'],cwd=ROOT)
            check(result == (FOLDER/(name+'.json')).read_bytes(), 'divergent '+name)
    return dict(format='free-vector.merchant-qualification.v1', package=PACKAGE, zipSha256=digest,
                runtimeSource=runtime, owner='OWNER VALIDATION REQUIRED', hardware=HARDWARE,
                historySha256=HISTORY, historyFiles=1861, baselineReviewSha256=REVIEW,
                tools={p.name:sha(p) for p in (ROOT/'scripts').iterdir() if p.is_file()
                       and p.suffix in ('.js','.py','.html','.css','.sh','.json')
                       and (not historical or p.name in prior['tools'])},
                modules={p.name:sha(p) for p in ROOT.glob('src/*.js')
                         if not historical or p.name in prior['modules']},
                members=receipt['members'], files=manifest(FOLDER))


if __name__ == '__main__':
    from verify_evidence import NETWORK, verify_browser, verify_sidebar

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip',type=Path)
    parser.add_argument('--reproduce',type=Path,metavar='RECEIPT')
    args = parser.parse_args()
    accepted_observatory()
    accepted_release()
    record = merchant_record(args.zip)
    verify_browser(FOLDER,record['zipSha256'])
    verify_sidebar(read(NETWORK,'FV-006B-5358eb1-Review')['zipSha256'],record['zipSha256'],FOLDER)
    if args.reproduce:
        check(record == read(FOLDER,'qualification'),'merchant qualification mismatch')
        reproduce(args.zip,args.reproduce,folder=FOLDER,package=PACKAGE,require=check)
    else:
        print(json.dumps(record,indent=2,sort_keys=True))
