#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Check the optional campaign, exact package and inherited qualification boundaries."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import platform
import re
import subprocess
import sys
import tarfile
from tempfile import TemporaryDirectory
from zipfile import ZipFile

from package_offline import ROOT, verify_archive
from qualify_jump import (FOLDER as JUMP, HARDWARE, UPDATED, check_performance, verify_heavy)
from verify_capital import manifest, read, sha, verify_voyages, verify_workloads
from verify_helmsman import verify_helmsman
from verify_jump_voyage import verify_jump_voyage
from verify_network import verify_network
from verify_prospector import verify_prospector

FOLDER = ROOT / 'evidence/fv-007'
PACKAGE = 'Free-Vector-v0.7.0-Offline.zip'
HEAD = '9f419ff45b5d998ba045a753a4c1e71d342d5558'
MERGE = '02da1c8bf4cb995db6d0abc456459e9f1c96cb10'
TREE = '980a12089a8f2cfc8569e9f8bf38a7024d63b894'
ARCHIVE = 'd61ae62a95b07cbf201d985514a17c233e6fa895aa8207d91b5cd58f32302c84'
REVIEW = '43d12b62708f3a44d4efb1a2835b4f077555baa6fe20ce5a831024bbf62e78bf'
# Sorted SHA-256, two spaces, repository-relative UTF-8 path, LF. All 1,274
# pre-campaign evidence files at the merge, including negative results.
HISTORY = '10bc02673e0311fca7e4a6916209b2df3af16723e9930571b842ab4ba6a27513'
RUNTIME = '35590dc92bf3737737a74fa4d8346dfce85448d9ad46e214d06626b26d88b56a'


def check(ok, label):
    if not ok:
        raise ValueError('Corporate Sovereignty · ' + label)


def fingerprint(paths):
    body = ''.join(f'{sha(p)}  {p.relative_to(ROOT).as_posix()}\n' for p in sorted(paths))
    return sha256(body.encode()).hexdigest()


def verify_decision(base):
    check(base['candidate'] == HEAD and base['merged'] == MERGE and base['tree'] == TREE
          and base['zipSha256'] == ARCHIVE and base['reviewSha256'] == REVIEW
          and base['owner'] == 'Trent Slade' and base['decision'] == 'PASS'
          and base['hardware'] == HARDWARE, 'Jump Gate owner decision or hardware scope')


def accepted_jump():
    foundation = FOLDER/'foundation'
    base = read(FOLDER, 'baseline')
    verify_decision(base)
    check(sha(FOLDER/'baseline.json') == '6a8c7dba8ef04283f351c3be399e5ef708e76216667c9d1175418412559dcc1c'
          and sha(foundation/'Hosted.json') == 'f16f05103779c31d8311318533d95cf6d935d6e1b4385b42a7d886d2791676fa',
          'owner decision or hosted observations changed')
    reviewed = read(foundation, 'FV-006E-Review')
    check(sha(foundation/'FV-006E-Review.json') == REVIEW
          and reviewed['extended'] and reviewed['commit'] == HEAD and reviewed['tree'] == TREE
          and reviewed['zipSha256'] == ARCHIVE and reviewed['evidence'] ==
          {**manifest(JUMP), 'qualification.json': sha(JUMP/'qualification.json')}
          and read(foundation, 'merge-review') == dict(reviewed, commit=MERGE)
          and read(foundation, 'merge-reproduction') ==
          dict(read(foundation, 'FV-006E-Reproduction'), commit=MERGE),
          'Jump Gate review, merge or reproduction')
    # Freeze the pre-campaign set. The next review checks this set plus
    # every file under FV-007 together, including its qualification record.
    paths = (p for p in (ROOT/'evidence').rglob('*') if p.is_file()
             and FOLDER not in p.parents and ROOT/'evidence/fv-008' not in p.parents
             and ROOT/'evidence/fv-009' not in p.parents
             and ROOT/'evidence/fv-010' not in p.parents
             and ROOT/'evidence/fv-011' not in p.parents
             and ROOT/'evidence/fv-012' not in p.parents)
    check(fingerprint(paths) == HISTORY, 'historical evidence changed')
    hosted = read(foundation, 'Hosted')
    check(hosted['candidate'] == HEAD and hosted['merge'] == MERGE and hosted['zipSha256'] == ARCHIVE
          and hosted['pages']['artifact']['workflow_run']['head_sha'] == MERGE
          and all(hosted[workflow]['run']['conclusion'] == 'success'
                  and len(hosted[workflow]['jobs']) == count
                  and all(j['conclusion'] == 'success' for j in hosted[workflow]['jobs'])
                  for workflow, count in [('candidateRun',14), ('flight',14), ('pages',2)]),
          'Jump Gate hosted qualification')
    high = read(JUMP, 'candidate-1080')
    http = read(JUMP, 'http')
    check(high['mean60Fps'] == 'FAIL' and round(high['fps'], 3) == 0.935 and
          http['status'] == 'PASS' and not http['errors'] and not http['externalRequests'] and
          http['final']['speed'] == 220 and http['sourceSha256'] == RUNTIME,
          'historical software failure or source binding')
    return ARCHIVE


def verify_jump_tools(current, *, spectacle=False, merchant=False):
    # The old review authenticates the old tools. The new record below pins
    # their replacements. Every other historical program and module must agree.
    prior = read(JUMP, 'qualification')
    registered = read(FOLDER, 'baseline')['recordedTools']
    updated = {name: sha(ROOT/'scripts'/name) for name in UPDATED}
    modules = prior['modules']
    if spectacle:
        modules = {**modules, 'jump-view.js': sha(ROOT/'src/jump-view.js')}
    if merchant:
        modules = {**modules, **{k:sha(ROOT/'src'/k) for k in ('jump-flight.js','jump-hud.js')}}
    check(registered == {name: prior['tools'][name] for name in UPDATED}
          and current == dict(prior, tools={**prior['tools'], **updated}, modules=modules),
          'Jump Gate qualification or tool binding')


def check_histories(report):
    check(report['status'] == 'PASS' and
          all(type(report[k]) is int and report[k] >= 1000
              for k in ('progression', 'economic', 'failed', 'restored')),
          'campaign coverage')
    ends = report['endings']
    check(type(report['branches']) is int and report['branches'] == 3**6
          and isinstance(ends, dict) and len(ends) >= 3
          and all(type(count) is int and count > 0 for count in ends.values())
          and sum(ends.values()) == report['branches'],
          'decision coverage')
    check(report['format'] == 'free-vector.sovereignty.corpus.v1' and report['seed'] == 0x7007a5
          and report['progression'] == report['economic'] == report['restored'] == report['distinctPathsWithCrew']
          and report['rewards'] == 18*report['progression'] and report['duplicateRefusals'] == 2*report['rewards']
          and 0 < report['awards']['min'] <= report['awards']['max'] <= 12000
          and report['overridden'] == 246 and ends == dict(mutual=243,office=243,bond=243)
          and len(report['profiles']) == 3 and all(type(n) is int and n > 0 for n in report['profiles'])
          and sum(report['profiles']) == report['progression']
          and set(report['interrupted']) == {'campaignStart','campaignAccept','campaignDecline','campaignFlight'}
          and all(type(n) is int and n > 0 for n in report['interrupted'].values())
          and sum(report['interrupted'].values()) == report['failed']
          and all(re.fullmatch('[0-9a-f]{64}', report[k]) for k in
                  ('closedJournalChain','interruptionChain','decisionChain')), 'settlement, branch or interruption trace')


def check_tactical(report):
    # Independent eligibility table. The four special equipment fixtures
    # supplement the bare capital hulls. No heavy craft goes to Veil or lands.
    regular = ('kestrel swift atlas peregrine nomad vindicator spectre leviathan wraith '
               'sovereign starhawk pathfinder corsair titan seeker excavator mule harvester').split()
    heavy = ['shrike','resolute','longhaul']
    expected = {(h, f'cs{n:02}', '') for h in regular for n in range(1,19)}
    expected.update((h, f'cs{n:02}', '') for h in heavy for n in range(1,19) if n not in (1,4,9,10))
    expected.update((h, f'cs{n:02}', 'turret+shield') for h in heavy for n in (6,12,13,14))
    rows, stats = report['rows'], report['stats']
    check(report['format'] == 'free-vector.sovereign-flight.v1' and report['status'] == 'PASS'
          and re.fullmatch('[a-f0-9]{64}', report['receiptStreamSha256'])
          and len(rows) == len(expected) and all(len(row) == 7 for row in rows)
          and {tuple(row[:3]) for row in rows} == expected, 'hull or operation coverage')
    ticks = [value for row in rows for value in row[3:]]
    check(all(type(n) is int and 120 <= n <= 21600 for n in ticks)
          and all(type(n) is int and n > 0 for n in stats.values())
          and stats['flights'] == len(ticks) == 1512
          and stats['durationTicks'] == sum(ticks) and stats['maxTicks'] == max(ticks)
          and stats['deck'] == 1296 and stats['slip'] == 216
          and stats['launches'] >= stats['withWing'] == stats['peaceful'] == 756
          and stats['drives'] <= stats['recoveries'] <= len(ticks)
          and stats['escorts'] <= len(ticks), 'tactical extraction or flight counts')


def check_campaign_browser(folder, digest, saves):
    obs = read(folder, 'browser')
    check(obs['status'] == 'PASS' and obs['offline'] is True and obs['zipSha256'] == digest
          and obs['errors'] == obs['unexpectedRequests'] == []
          and all(obs[k] is True for k in ('keyboard', 'controller', 'mouse')),
          'campaign browser controls or offline identity')
    check(len(obs['endings']) == len(saves) and set(obs['endings']) == set(saves)
          and obs['restored'] == saves, 'browser endings or imported pilots')
    practice, decision = obs['practice'], obs['decision']
    check(practice['before'] == practice['after'] and practice['before'] in saves.values()
          and type(practice['ticks']) is int and practice['ticks'] > 0, 'practice wrote a reward')
    check(all(re.fullmatch('[0-9a-f]{64}', decision[k]) for k in ('before', 'after'))
          and decision['before'] != decision['after']
          and decision['choiceId'] == 'cs03-mutual', 'decision did not commit')
    shots = obs['screenshots']
    check(isinstance(shots, dict) and len(shots) >= 3, 'campaign screenshots')
    for name, claimed in shots.items():
        check(re.fullmatch(r'[A-Za-z0-9_-]+\.(jpg|png)', name), 'screenshot name')
        path = folder/name
        data = path.read_bytes()
        check(sha256(data).hexdigest() == claimed and
              ((name.endswith('.jpg') and data.startswith(b'\xff\xd8') and data.endswith(b'\xff\xd9')) or
               (name.endswith('.png') and data.startswith(b'\x89PNG\r\n\x1a\n'))),
              'screenshot ' + name)


def check_flights(folder, digest):
    """Check fresh browser captures against controls and the reviewed career."""
    verify_jump_voyage(folder/'jump', digest)
    verify_heavy(folder/'heavy', digest)
    for name, fields in (('jump/voyage', ('commands','imports','receipts','journals')),
                         ('heavy/heavy', ('commands','imports','receipts','moorings'))):
        before, now = (read(p,name) for p in [JUMP,folder])
        check(set(before['freshProfiles']).isdisjoint(now['freshProfiles'])
              and all(before[key] == now[key] for key in fields),
              'different interstellar inputs or receipts at ' + name)
    verify_helmsman(folder/'helm', digest)
    verify_voyages(folder/'voyages', digest)
    verify_prospector(folder/'voyage', digest)
    verify_network(folder/'network', digest)
    verify_workloads(read(folder, 'fleet-performance'), digest)
    check_performance(read(folder, 'candidate-1080'), digest)


def campaign_record(digest, extended=False):
    from verify_sovereign_voyage import verify_campaign

    check((FOLDER/(PACKAGE+'.sha256')).read_text() == f'{digest}  {PACKAGE}\n', 'archive checksum')
    replay = subprocess.check_output(['bun', 'scripts/sovereign-migration.js'], cwd=ROOT)
    check(replay == (FOLDER/'migration.json').read_bytes(), 'historical campaign activation changed')
    history = read(FOLDER, 'histories')
    check_histories(history)
    check_tactical(read(FOLDER, 'tactical-flight'))
    verify_campaign(FOLDER/'playthroughs', extended)
    itinerary = read(FOLDER/'playthroughs', 'index')
    trips = itinerary['endings']
    endings = {row['ending'] for row in trips.values()}
    check(len(endings) == len(trips) and endings == set(history['endings']), 'playthrough endings')
    check_campaign_browser(FOLDER/'campaign', digest,
                           {key: row['completedSha256'] for key, row in trips.items()})
    subprocess.run(['bun', 'scripts/sovereign-browser.js', str(FOLDER/'campaign')], cwd=ROOT, check=True)
    # The first vote made in the packaged UI must produce the very same
    # canonical receipt as the corresponding step of the independent voyage.
    decision = read(FOLDER/'campaign', 'browser')['decision']
    rows = read(FOLDER/'playthroughs', 'mutual')['rows']
    votes = [r['sha256'] for r in rows if r['entry'] and
             r['entry']['action'].get('choice') == decision['choiceId']]
    check(decision['before'] == itinerary['firstDecisionSha256']
          and votes == [decision['after']], 'browser decision diverges from the voyage')
    check_flights(FOLDER, digest)
    if extended:
        for report, script in [('histories','sovereign-corpus'), ('tactical-flight','sovereign-flight-matrix')]:
            actual = subprocess.check_output(['bun', 'scripts/'+script+'.js'], cwd=ROOT)
            check(actual == (FOLDER/(report+'.json')).read_bytes(), 'divergent ' + report)
    tools = UPDATED | {p.name for p in (ROOT/'scripts').glob('*sovereign*') if p.is_file()}
    modules = [ROOT/'src'/s for s in ('career.js','galactic-log.js','port-ui.js','career-desk.js')]
    modules.extend(ROOT.glob('src/sovereign*.js'))
    return dict(format='free-vector.campaign-qualification.v1', package=PACKAGE, zipSha256=digest,
                runtimeSource=read(FOLDER, 'http')['sourceSha256'], owner='OWNER VALIDATION REQUIRED',
                hardware=HARDWARE, historySha256=HISTORY, baselineReviewSha256=REVIEW,
                tools={name: sha(ROOT/'scripts'/name) for name in tools},
                modules={p.name: sha(p) for p in modules}, files=manifest(FOLDER))


def reproduce(path, receipt, *, folder=FOLDER, package=PACKAGE, require=check):
    """Independently build only committed inputs in an empty directory."""
    def git(*args):
        return subprocess.check_output(['git', *args], cwd=ROOT, text=True).strip()

    require(not git('status', '--porcelain'), 'reproduction requires a clean checkout')
    commit, tree = git('log', '-1', '--format=%H %T').split()
    digest = verify_archive(path)
    qualification = read(folder, 'qualification')
    require(qualification['zipSha256'] == digest and qualification['package'] == path.name == package
            and qualification['files'] == manifest(folder)
            and (folder/(package+'.sha256')).read_bytes() == f'{digest}  {package}\n'.encode(),
            'reviewed package or manifest mismatch')
    inputs = ['src', 'vendor/three', 'scripts/package_offline.py', 'scripts/verify_vendor.py',
              'package.json', 'index.html', 'style.css', 'LICENSE', 'OFFLINE-GAMES-NOTICE.txt']
    with TemporaryDirectory() as tmp:
        snapshot = Path(tmp)
        with (snapshot/'inputs.tar').open('wb') as stream:
            subprocess.run(['git', 'archive', '--format=tar', commit, '--', *inputs],
                           stdout=stream, cwd=ROOT, check=True)
        with tarfile.open(snapshot/'inputs.tar') as archive:
            archive.extractall(snapshot, filter='data')
        subprocess.run([sys.executable, 'scripts/package_offline.py'], cwd=snapshot, check=True)
        rebuilt = snapshot/'dist'/package
        require(verify_archive(rebuilt) == digest and rebuilt.read_bytes() == path.read_bytes(),
                'independent archive differs')
        with ZipFile(rebuilt) as z:
            members = {name: sha256(z.read(name)).hexdigest() for name in z.namelist()}
        result = dict(format='free-vector.reproduction.v1', commit=commit, tree=tree,
                      archive=package, zipSha256=digest, bytes=rebuilt.stat().st_size, members=members,
                      vendorLockSha256=sha(snapshot/'vendor/three/lock.json'), inputs=inputs,
                      evidenceSha256=fingerprint(p for p in folder.rglob('*') if p.is_file()),
                      bun=subprocess.check_output(['bun', '--version'], text=True).strip(),
                      python=platform.python_version(), byteIdentical=True)
    require(not git('status', '--porcelain') and git('rev-parse', 'HEAD') == commit,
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
    accepted_jump()
    if args.reproduce:
        reproduce(args.zip, args.reproduce)
    else:
        print(json.dumps(campaign_record(verify_archive(args.zip)), indent=2, sort_keys=True))
