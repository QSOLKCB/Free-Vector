#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Bind the historical corpus, executed voyages and offline game to one v1 review."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

import generation_history as history
from observatory import verify as verify_performance
from observatory_contract import (OBSERVATORY as BASELINE, GENERATION_I as RELEASE,
                                  GENERATION_I_REPORTS as REPORTS, generation_i_case as case,
                                  TIERS, WORKLOADS, encode, load)
from observatory_summary import report
from package_offline import ROOT
from qualify_observatory import FOLDER as PRIOR
from qualify_sovereignty import HARDWARE, reproduce
from qualify_spectacle import check_http, runtime_hash
from enterprise_inputs import SHARED_MODULES
from merchant_inputs import MERCHANT_MODULES, MERCHANT_TOOLS
from release_audit import audit
from verify_capital import manifest, read, sha
from verify_observatory import BUILD, check_render, check_smoke, check_stages, check_voyage

FOLDER = ROOT/'evidence/fv-010'
PACKAGE = 'Free-Vector-v1.0.0-Offline.zip'
APPROVAL = history.OBSERVATORY['merged']
HISTORY = APPROVAL['history']
REVIEW = APPROVAL['reviewSha256']
MEASURED = dict(commit='0d7e450c41de560b8fa43332f33d7f508ad024f8',
                tree='21e99916877073d92f143b3cddddefd63bf92529',
                zipSha256='9863a4d55ecc1c6776da606fe411aa5778a28fb415c0720146b076f210608dfe',
                runtimeSource='af014fcfb82495eef85b1006ffc9b8afa62e421445b952463b390c88c2d7e6cd',
                development=False)
LAB = 'a9ae54c94533f71875ccf9724859be00f8807f6bb5bce36f6c4985bb37ddca77'
HOSTED = '1b692563cb950a7fb88d3985286a8773c3b1a88e8817524b360e1850855573f9'
UPDATED = {'smoke_spectacle_audio.py', 'qualify_observatory.py', 'qualify_spectacle.py', 'qualify_sovereignty.py',
           'package_offline.py', 'verify_evidence.py', 'verify_observatory.py',
           'observatory.py', 'observatory_controller.py', 'observatory_contract.py',
           'observatory_render.py', 'observatory_summary.py', 'observatory-dashboard.html',
           'qualify-workstation.sh'}
VIEWS = SHARED_MODULES | MERCHANT_MODULES | {'main.js', 'port-ui.js', 'observatory-ui.js'}


def check(ok, message):
    if not ok:
        raise ValueError('Free Vector release · ' + message)


def archived_runtime():
    # Reconstruct the v19 digest from the old reviewed module hashes, original
    # entry point and stylesheet, and the byte-identical locked vendor modules.
    files = {Path('src')/k:v for k,v in read(PRIOR,'qualification')['modules'].items()}
    files[Path('index.html')] = 'b3fcc6113661d372746bb8b643733a0ab789caf51b508a189a984e1f5426371e'
    files[Path('style.css')] = '03bb3ca4e24f4de46f6138fee334fe267d8a18942b46843bc77e4228c3863e35'
    files.update({p.relative_to(ROOT):sha(p) for p in ROOT.glob('vendor/three/*.js')})
    return sha256(''.join(f'{files[p]}  {p.as_posix()}\n' for p in sorted(files)).encode()).hexdigest()


def verify_observatory_tools(current):
    prior = read(PRIOR, 'qualification')
    tools = {k:sha(ROOT/'scripts'/k) for k in UPDATED}
    views = {k:sha(ROOT/'src'/k) for k in VIEWS}
    check(current == dict(prior, tools={**prior['tools'], **tools},
                          modules={**prior['modules'], **views}), 'changed Observatory inputs')


def check_hosted(record):
    merged = history.OBSERVATORY['merged']
    for key, count in [('pull',17), ('main',17), ('pages',2)]:
        group = record[key]
        commit = merged['candidate' if key == 'pull' else 'merged']
        jobs = group['jobs']
        check(group['head'] == commit and group['tree'] == merged['tree']
              and group['zipSha256'] == history.PACKAGE
              and group['run']['status'] == 'completed' and group['run']['conclusion'] == 'success'
              and len(jobs) == len({j['id'] for j in jobs}) == count
              and all(j['conclusion'] == 'success' and j['commit'] is True
                      and (j['package'] is True or (key == 'pages' and j['name'] == 'deploy'))
                      and j['steps'] and all(step[1] == 'success' for step in j['steps']) for j in jobs)
              and any(j['replay'] is True and (key == 'pages' or j['tree'] is True) for j in jobs),
              'PR 21 ' + key)


def accepted_observatory():
    data = read(FOLDER, 'baseline')
    check(all(data[k] == APPROVAL[k] for k in ('candidate','tree','merged','reviewSha256'))
          and data['zipSha256'] == BUILD['zipSha256'] == history.PACKAGE
          and data['milestone'] == 'FV-010' and data['baseline'] == 'FV-009'
          and data['decision'] == 'PASS' and data['owner'] == 'Trent Slade'
          and data['hardware'] == HARDWARE, 'scope of implementation approval')
    foundation = FOLDER/'foundation'
    check(sha(FOLDER/'baseline.json') == 'c485fa3540f0b38fc3d9bf8bfb7c93d907dfc11e7d53b4f9c06dd969ee72580f'
          and sha(foundation/'earlier/decision.json') == '134ea386fd4da12128ac9658ddb16408f8f2d9cbb17ce4c3e53b5b2041f31acd',
          'owner decisions')
    check(sha(foundation/'FV-009-Hosted.json') == HOSTED, 'hosted receipt digest')
    check_hosted(read(foundation, 'FV-009-Hosted'))
    check(archived_runtime() == BUILD['runtimeSource'] == read(PRIOR,'qualification')['runtimeSource']
          and sha(foundation/'FV-009-Review.json') == REVIEW
          and sha(foundation/'FV-009-Reproduction.json') == APPROVAL['reproduction'],
          'historical runtime or detached receipts')
    observed = history.audit()
    check(observed['historySha256'] == HISTORY and observed == read(FOLDER,'history'),
          'historical inventory')
    return history.PACKAGE


def check_profiles(record, digest, index):
    rows = record['transfers']
    campaign = ROOT/'evidence/fv-007'
    panel = {r['name']:r for r in read(campaign/'foundation','journals')['rows']}
    outcomes = read(campaign/'playthroughs','index')['endings']
    fixtures = ['legacy-prefix','tests/fixtures/shipyard-v2.json','evidence/fv-006a/voyage/surface-v3.json',
                'evidence/fv-006d/voyage/orbital.json','evidence/fv-006e/jump/abroad.json']
    check([r['fixture'] for r in rows] == fixtures + ['mutual','office','bond'], 'profile identities')
    for row in rows:
        name = row['fixture']
        if name in outcomes:
            case = outcomes[name]
            check(row['ending'] == name and row['sourceFormat'] == 'fv.independent.v3'
                  and row['revision'] == case['completedRevision'] and row['credits'] == case['completedCredits']
                  and row['inputSha256'] == row['exportSha256'] == case['completedSha256'],
                  'completed campaign transfer ' + name)
        else:
            origin = panel[name]
            check(row['inputSha256'] == origin['source'] and row['exportSha256'] == origin['restored']
                  and row['ending'] is None and 'sovereignty' not in row['charters']
                  and row['revision'] == origin['rev'] and row['credits'] == origin['credits']
                  and row['sourceFormat'] == origin['format'] and row['station'] == origin['station'],
                  'legacy profile transfer ' + name)
    check(record['status'] == 'PASS' and record['offline'] is True and record['zipSha256'] == digest
          and record['runtimeSha256'] == index and record['errors'] == record['unexpectedRequests'] == []
          and set(record['rejected']) == {'inflated balance','conflicting ending'}
          and len(rows) == len({r['fixture'] for r in rows}) == 8
          and {r['ending'] for r in rows if r['ending']} == {'mutual','office','bond'}
          and all(r['exportSha256'] == r['secondSha256'] and len(r['exportSha256']) == 64 for r in rows),
          'portable profile transfer or conflict checks')


def verified_lab_receipts(directory):
    # The v20 review pins the earlier ZIP and every trial. Regenerate each
    # elapsed interval, result and stage seal without substituting the new ZIP.
    from observatory import dashboard, manifest as lab_manifest, reports, result_path
    sums = directory/'SHA256SUMS'
    check(sha(sums) == LAB and sums.read_bytes() == lab_manifest(directory), 'v20 laboratory seal')
    run = load(directory/'run.json')
    check(run['source'] == MEASURED and run['complete'] is True and
          all(load(directory/result_path(i))['capture'] == 'PASS' for i in range(len(run['jobs']))),
          'v20 incomplete measurements or substituted runtime')
    output = reports(directory,run)
    check(all((directory/REPORTS[k]).read_bytes() == encode(v) for k,v in output.items())
          and (directory/'dashboard.html').read_bytes() == dashboard(output), 'v20 timing summary')
    return run


def check_lab(path):
    directory = FOLDER/'performance'
    run = (verified_lab_receipts(directory) if path is None else
           verify_performance(directory,path,LAB,pinned=MEASURED))
    expected = []
    for n in (1,2,3):
        for edition in (RELEASE.builds if n%2 else reversed(RELEASE.builds)):
            expected.append(case('comparison','living',n,detail='legacy',build=edition))
        for detail in (['minimal','full'] if n%2 else ['full','minimal']):
            expected.append(case('comparison','atmosphere',n,detail=detail))
    expected += [case('hardware', name) for name in WORKLOADS]
    expected += [case('hardware', name, quality=tier) for tier in ('retro','classic','ultra')
                 for name in ('atmosphere','fleet')]
    check(run['host']['mode'] == 'swiftshader' and run['jobs'] == expected
          and all(session['started'] < session['ended'] and
                  (i == 0 or run['sessions'][i-1]['ended'] <= session['started'])
                  for i,session in enumerate(run['sessions'])), 'trial identity or sequence')
    check_stages(directory,run,MEASURED,groups=('pairs','high','tiers'))
    check_render(read(FOLDER,'render'),run['host'],MEASURED,pair=RELEASE.builds,reference=BASELINE)
    check(all(load(directory/name)['physical'] == 'NOT RUN' for name in REPORTS.values())
          and report(FOLDER).encode() == (FOLDER/'MEASUREMENTS.md').read_bytes(), 'measurement scope')


def historical_runtime():
    # Fixed v20 stylesheet and entry point. The release review binds every
    # module hash. The same pinned Three.js files ship in both editions.
    files = {Path('src')/k:v for k,v in read(FOLDER,'qualification')['modules'].items()}
    files[Path('index.html')] = '7ce5e8849ffbaadeabeea013621868622edc95aec4d2b8196287f589b2f6faec'
    files[Path('style.css')] = 'b64ad547449627ab45140c4c1a55188fc032d3e5ddc769ab431a72eab6494f1c'
    files.update({p.relative_to(ROOT):sha(p) for p in ROOT.glob('vendor/three/*.js')})
    return sha256(''.join(f'{files[p]}  {p.as_posix()}\n' for p in sorted(files)).encode()).hexdigest()


def verify_release_tools(current):
    prior = read(FOLDER,'qualification')
    tools = {name:sha(ROOT/'scripts'/name) for name in MERCHANT_TOOLS}
    modules = {name:sha(ROOT/'src'/name) for name in SHARED_MODULES | MERCHANT_MODULES | {'observatory-ui.js'}}
    check(current == dict(prior,tools={**prior['tools'],**tools},modules={**prior['modules'],**modules}),
          'v20 qualification, tools or simulation binding')


def release_record(path, extended=False):
    historical = path is None
    prior = read(FOLDER,'qualification') if historical else None
    receipt = read(FOLDER,'audit') if historical else audit(path)
    digest = receipt['zipSha256']
    runtime = historical_runtime() if historical else runtime_hash()
    check(receipt == read(FOLDER,'audit') and digest == MEASURED['zipSha256']
          and runtime == MEASURED['runtimeSource'] == receipt['runtimeSource']
          and (FOLDER/(PACKAGE+'.sha256')).read_bytes() == f'{digest}  {PACKAGE}\n'.encode(),
          'release build or audit')
    check_http(read(FOLDER,'http'),runtime)
    guide = read(FOLDER,'first-flight')
    check(guide['zipSha256'] == digest and guide['offline'] is True and guide['status'] == 'pass'
          and guide['physical'] == 'NOT RUN' and len(guide['checks']) == 4
          and guide['errors'] == guide['externalRequests'] == [], 'first flight')
    check_profiles(read(FOLDER,'profiles'),digest,receipt['members']['Free-Vector/index.html'])
    check_smoke(FOLDER/'observatory',digest)
    smoke = read(FOLDER/'observatory','report')
    check(smoke['mixerLimits'] == dict(zip(TIERS,(6,10,13,16),strict=True)) and smoke['restoredLimit'] == 10
          and all(row['build'] == 'FV-010' for row in read(FOLDER/'observatory','session')['rows']),
          'mixer and comparison identity')
    cycles = read(FOLDER,'cycles')
    check_voyage(cycles,digest,3)
    check([t['summary'] for t in cycles['data']['transitions']] ==
          [t['summary'] for t in read(PRIOR,'cycles')['data']['transitions']],
          'divergent lifecycle endpoints')
    check_lab(path)
    paths = read(FOLDER,'professions')
    check(paths['status'] == 'PASS' and len({p['name'] for p in paths['paths']}) == 8
          and subprocess.check_output(['bun','scripts/release-professions.js'],cwd=ROOT) ==
          (FOLDER/'professions.json').read_bytes(), 'independent career')
    voyage = FOLDER/'grand-voyage'
    for name, totals in [('voyage',(88254,45)), ('deployment',(25765,7))]:
        route = read(voyage,'index')['routes'][name]
        check((route['ticks'],route['orders']) == totals and route['sha256'] == sha(voyage/(name+'.json')),
              'voyage '+name)
    if extended:
        subprocess.run(['bun','scripts/grand-voyage.js','--check',str(voyage)],cwd=ROOT,check=True,
                       stdout=subprocess.PIPE)
    return dict(format='free-vector.generation-I.v1', package=PACKAGE, zipSha256=digest,
                runtimeSource=runtime, measured=MEASURED, owner='OWNER VALIDATION REQUIRED',
                hardware=HARDWARE, historySha256=HISTORY, historyFiles=1778, baselineReviewSha256=REVIEW,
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
    verify_browser(FOLDER,MEASURED['zipSha256'])
    verify_sidebar(read(NETWORK,'FV-006B-5358eb1-Review')['zipSha256'],MEASURED['zipSha256'],FOLDER)
    record = release_record(args.zip)
    if args.reproduce:
        check(record == read(FOLDER,'qualification'),'release qualification mismatch')
        reproduce(args.zip,args.reproduce,folder=FOLDER,package=PACKAGE,require=check)
    else:
        print(json.dumps(record,indent=2,sort_keys=True))
