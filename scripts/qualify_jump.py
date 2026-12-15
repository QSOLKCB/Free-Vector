#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Bind a Jump Gate review to its exact archive and the accepted Helmsman tree."""
import argparse
from hashlib import sha256
import json
import math
from pathlib import Path
import platform
import re
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from package_offline import ROOT, verify_archive
from qualify_helm import FOLDER as HELM, UPDATED
from verify_capital import manifest, read, sha, verify_voyages, verify_workloads
from verify_helmsman import verify_helmsman
from verify_network import verify_network
from verify_prospector import verify_prospector

FOLDER = ROOT / 'evidence/fv-006e'
PACKAGE = 'Free-Vector-v0.6.5-Offline.zip'
MERGE = '78510469ba31e8fa917057a69977aa783e5a696b'
HARDWARE = dict(gpu='NOT RUN', peripherals='NOT RUN', endurance='NOT RUN')
PROGRAMS = {'stellar': 'stellar-corpus.js', 'jump-flight': 'jump-flight-corpus.js',
            'jump-ledger': 'jump-ledger-corpus.js'}
ROUTES = {'reach>lyra', 'lyra>reach', 'lyra>veil', 'veil>lyra'}


def check(ok, label):
    if not ok:
        raise ValueError('Jump Gate · ' + label)


def accepted_helm():
    base = read(FOLDER, 'baseline')
    review = read(FOLDER, 'FV-006D-HF1-Review')
    check(sha(FOLDER/'baseline.json') == 'f274478ce35ad73b49083dd083806d5a0f0647186cea1e3c94ab7e71c2f4239f'
          and sha(FOLDER/'FV-006D-HF1-Review.json') == base['reviewSha256'] ==
          'e7671d634f21f3405f0006ca0208d2e830a084ddfe756da606f2386f1d75b26b'
          and review['extended'] and base['decision'] == 'PASS'
          and base['candidate'] == review['commit'] and base['tree'] == review['tree']
          and base['zipSha256'] == review['zipSha256'] and base['merged'] == MERGE
          and read(FOLDER, 'FV-006D-HF1-Merge') == dict(review, commit=MERGE)
          and review['evidence'] == {**manifest(HELM), 'qualification.json': sha(HELM/'qualification.json')},
          'accepted candidate, merge replay or historical evidence')
    # The preflight precedes acceptance. It cannot confer either owner approval or hardware status.
    hosted = read(FOLDER, 'Hosted')
    high = read(HELM, 'candidate-1080')
    check(sha(FOLDER/'Hosted.json') == '316a9a66090345f34f67da17fb8f040ad3c56121eed9d23dcb508f167b800c53'
          and hosted['head'] == review['commit'] and hosted['merge'] == MERGE
          and hosted['pages']['deploymentVersion'] == MERGE and hosted['pages']['deployed']
          and hosted['pages']['zipSha256'] == hosted['zipSha256'] == review['zipSha256']
          and hosted['hardware'] == base['hardware'] == HARDWARE
          and high['mean60Fps'] == 'FAIL' and round(high['fps'], 3) == 1.032,
          'preflight scope or retained performance failure')
    return review['zipSha256']


def verify_helm_tools(current):
    # The signed-off review binds the original manifests. Only the packager and
    # outer verifier change between editions. Pin their successors in jump_record.
    prior = read(HELM, 'qualification')
    registered = read(FOLDER, 'baseline')['recordedTools']
    replaced = {name: sha(ROOT/'scripts'/name) for name in UPDATED}
    check(registered == {name: prior['tools'][name] for name in UPDATED}
          and current == dict(prior, tools={**prior['tools'], **replaced}),
          'Helmsman qualification or tool binding')


def check_references():
    studies = FOLDER/'studies'
    preflight = {
        'gate-probe.js': '30bcb887fc55ca6ed53ff60167675ccaa9002385d6aecce128a2a2c28e529d7e',
        'gate-probe.json': 'f4851e8e51e31a89beecdb16fa35c9cea3410cef884c6064d7914e9155940f7a',
        'sources.json': '8017df4e85944440bfa9e6fbc9f7379167bf8ca2e0bc04e11aad524a9238f64e',
        'pickup.json': '7f26860b4ddacccc16a064061ef0c94de4cfefc9d49d516c03b6248099055b77',
        'carrier-reference.json': 'b44d6d4123b4e5787b3c8cfd90275b0108e96c834ebaac614b93f20c382a9c50',
    }
    check(all(sha(studies/name) == expected for name, expected in preflight.items()),
          'donor provenance or original counterexamples')
    check(read(studies, 'pickup') == read(ROOT/'evidence/fv-006d/studies', 'pickup')
          and [(r['distance'], r['initialJump']) for r in read(studies, 'gate-probe')] ==
          [(559, True), (560, True), (561, False)], 'collection and proximity witnesses')


def check_corpora(stars, flights, ledger):
    def count(value, minimum=1):
        return type(value) is int and value >= minimum

    check(all(isinstance(row['sha256'], str) and re.fullmatch('[0-9a-f]{64}', row['sha256'])
              for row in (stars, flights, ledger)),
          'trace digest')
    check(stars['status'] == 'PASS' and stars['systems'] == 3 and stars['worlds'] == 7
          and stars['connections'] == len(ROUTES) and count(stars['frameCases'], 4000)
          and count(stars['routeCases'], 1000) and count(stars['hops']) and count(stars['rejected'])
          and 0 <= stars['maxPosition'] < 1e-7 and 0 <= stars['maxVelocity'] < 1e-9
          and 0 <= stars['maxForward'] < 1e-12, 'stellar registry, frames or route coverage')
    routes = flights['routes']
    check(flights['format'] == 'free-vector.jump-flight.v1' and flights['hz'] == 120
          and set(routes) == ROUTES and all(count(n) for n in routes.values())
          and sum(routes.values()) == flights['histories'] == flights['arrivals'] ==
          flights['receipts'] >= 1000 and count(flights['heavy'])
          and flights['heavy'] <= routes['reach>lyra'] + routes['lyra>reach']
          and count(flights['peaceful']) and flights['peaceful'] < flights['histories']
          and count(flights['escorts']) and count(flights['convoyLosses'])
          and flights['escorts'] + flights['convoyLosses'] <= flights['histories'] - flights['peaceful']
          and count(flights['discoveries']) and count(flights['largestReceipt'])
          and flights['largestReceipt'] < 8192 and 0 <= flights['maxExitError'] < 1e-8,
          'directed passage coverage')
    counts = flights['crossings']
    check(count(flights['approaches'], 1000) and all(count(n) for n in counts.values())
          and sum(counts.values()) == flights['approaches']
          and {'accepted', 'direction', 'speed', 'angle', 'alignment', 'clearance', 'duplicate'} <= counts.keys(),
          'gate admission coverage')
    check(ledger['format'] == 'free-vector.jump-ledger.v1' and ledger['status'] == 'PASS'
          and count(ledger['economicHistories'], 1000) and count(ledger['restorationHistories'], 1000)
          and all(count(ledger[name]) for name in ('losses', 'escorts', 'freight', 'courier', 'cancellations',
                                                    'refused', 'legacy', 'writes', 'reopened', 'shipments'))
          and ledger['shipments'] >= ledger['economicHistories']
          and ledger['freight'] + ledger['courier'] == 2 * ledger['economicHistories']
          and ledger['reopened'] >= ledger['restorationHistories'] >= ledger['legacy']
          and ledger['writes'] >= ledger['restorationHistories'],
          'shipment or restoration coverage')


def check_performance(high, digest):
    check(high['status'] == 'PASS' and high['offline'] and not high['errors'] and high['zipSha256'] == digest
          and high['softwareRequested'] and high['living'] and 'SwiftShader' in high['gpu']
          and high['drawingBuffer'] == [1920, 1080] and high['requestedSeconds'] == 15
          and high['first']['quality'] == high['last']['quality'] == 'high'
          and high['frames'] > 0 and high['seconds'] > 0
          and math.isclose(high['fps'], high['frames']/high['seconds'])
          and high['mean60Fps'] == ('PASS' if high['fps'] >= 60 else 'FAIL'),
          'HIGH software measurement')


def verify_heavy(folder, digest):
    h = read(folder, 'heavy')
    check(h['status'] == 'PASS' and h['zipSha256'] == digest and h['offline']
          and not h['errors'] and not h['unexpectedRequests']
          and h['imports'] == [sha(HELM/'voyages/fitted.json')], 'heavy package or fixture')
    check(set(h['screenshots']) == {'shrike.jpg', 'chart.jpg', 'denial.jpg'}
          and all(sha(folder/name) == value for name, value in h['screenshots'].items()),
          'heavy instrument captures')
    rows = h['receipts']
    check([row['revision'] for row in rows] == [376, 377, 378]
          and [row['credits'] for row in rows] == [237725, 237685, 237685]
          and [row['system'] for row in rows] == ['reach', 'lyra', 'reach']
          and [row['entry']['delta'] for row in rows] == [0, -40, 0], 'heavy double charge or missing dock')
    aborts = h['aborts']
    check(set(aborts) == {'departure', 'transit'} and
          all(b['sha256'] == rows[0]['sha256'] for b in aborts.values()) and
          0 < aborts['departure']['tick'] < aborts['transit']['tick'], 'abort changed checkpoint')
    capital = read(HELM/'voyages', 'fitted')['player']['capital']
    active, = [ship for ship in capital['ships'] if ship['id'] == capital['active']]
    check(h['moorings'] == [dict(active, station='lyraSpindle'), active], 'deployed twice')
    for n, dock in enumerate(h['moorings'], start=1):
        r = rows[n]['entry']['action']['receipt']
        g, e, s = (r['samples'][key] for key in ('gate', 'exit', 'dock'))
        check(r['vessel'] == active['id'] and r['hp'] == active['hp']
              and r['berth'] == dock['station'] and r['rev'] == rows[n-1]['revision']
              and r['from'] == rows[n-1]['system'] and r['to'] == rows[n]['system']
              and g['previous'][2] > -5000 >= g['pos'][2] and e['tick'] == g['tick']+180
              and s['tick'] > e['tick']+120 and s['previous'][2] < 0 <= s['pos'][2],
              'heavy gate or receiving plane')


def jump_record(digest, extended=False):
    from verify_jump_voyage import verify_jump_voyage, compare_voyages

    check((FOLDER/(PACKAGE+'.sha256')).read_text() == f'{digest}  {PACKAGE}\n', 'archive checksum')
    check_references()
    check_corpora(*(read(FOLDER, name) for name in PROGRAMS))
    for folder in ('jump', 'repeat'):
        verify_jump_voyage(FOLDER/folder, digest)
    compare_voyages(FOLDER/'jump', FOLDER/'repeat')
    verify_heavy(FOLDER/'heavy', digest)
    verify_helmsman(FOLDER/'helm', digest)
    verify_voyages(FOLDER/'voyages', digest)
    verify_prospector(FOLDER/'voyage', digest)
    verify_network(FOLDER/'network', digest)
    verify_workloads(read(FOLDER, 'fleet-performance'), digest)
    check_performance(read(FOLDER, 'candidate-1080'), digest)
    if extended:
        for stem, program in PROGRAMS.items():
            raw = subprocess.check_output(['bun', 'scripts/'+program], cwd=ROOT)
            check(raw == (FOLDER/(stem+'.json')).read_bytes(), 'divergent '+stem)
    programs = UPDATED.union(PROGRAMS.values(), {'qualify_jump.py', 'verify_jump_voyage.py',
                                                'smoke_jump.py', 'smoke_jump_controls.py', 'jump-replay.js'})
    modules = sorted([ROOT/'src/stellar.js', *ROOT.glob('src/jump-*.js')])
    return dict(format='free-vector.jump-qualification.v1', package=PACKAGE, zipSha256=digest,
                runtimeSource=read(FOLDER, 'http')['sourceSha256'], owner='OWNER VALIDATION REQUIRED',
                hardware=HARDWARE, tools={name: sha(ROOT/'scripts'/name) for name in programs},
                modules={path.name: sha(path) for path in modules}, files=manifest(FOLDER))


def reproduce(path, receipt):
    """Rebuild in a clean directory using only the named commit's build inputs."""
    def git(*args):
        return subprocess.check_output(['git', *args], cwd=ROOT)

    check(not git('status', '--porcelain'), 'reproduction requires a clean checkout')
    commit, tree = git('log', '-1', '--format=%H %T').decode().split()
    digest = verify_archive(path)
    check(read(FOLDER, 'qualification')['zipSha256'] == digest, 'reviewed package mismatch')
    with TemporaryDirectory() as tmp:
        snapshot = Path(tmp)
        inputs = ['src', 'vendor/three', 'scripts/package_offline.py', 'scripts/verify_vendor.py',
                  'package.json', 'index.html', 'style.css', 'LICENSE', 'OFFLINE-GAMES-NOTICE.txt']
        with (snapshot/'inputs.tar').open('wb') as stream:
            subprocess.run(['git', 'archive', '--format=tar', commit, '--', *inputs],
                           stdout=stream, cwd=ROOT, check=True)
        with tarfile.open(snapshot/'inputs.tar') as files:
            files.extractall(snapshot, filter='data')
        subprocess.run([sys.executable, 'scripts/package_offline.py'], cwd=snapshot, check=True)
        rebuilt = snapshot/'dist'/PACKAGE
        check(verify_archive(rebuilt) == digest and rebuilt.read_bytes() == path.read_bytes(),
              'independent archive differs')
        with ZipFile(rebuilt) as z:
            members = {name: sha256(z.read(name)).hexdigest() for name in z.namelist()}
        result = dict(format='free-vector.reproduction.v1', commit=commit, tree=tree,
                      archive=PACKAGE, zipSha256=digest, bytes=rebuilt.stat().st_size, members=members,
                      vendorLockSha256=sha(snapshot/'vendor/three/lock.json'), inputs=inputs,
                      bun=subprocess.check_output(['bun', '--version'], text=True).strip(),
                      python=platform.python_version(), byteIdentical=True)
    check(not git('status', '--porcelain') and git('rev-parse', 'HEAD').decode().strip() == commit,
          'checkout changed during reproduction')
    with receipt.open('x', encoding='utf-8') as stream:
        stream.write(json.dumps(result, indent=2, sort_keys=True)+'\n')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--reproduce', type=Path, metavar='RECEIPT',
                        help='rebuild the committed edition independently in a clean directory')
    args = parser.parse_args()
    check(args.zip.name == PACKAGE, 'wrong filename')
    accepted_helm()
    if args.reproduce:
        reproduce(args.zip, args.reproduce)
    else:
        print(json.dumps(jump_record(verify_archive(args.zip)), indent=2, sort_keys=True))
