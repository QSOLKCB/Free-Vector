#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Bind the Flight Observatory observations to the reviewed offline edition.

After the packaged and HTTP flights and copying the ZIP's .sha256 sidecar
to evidence/fv-009, run from the repository root with PACKAGE set to
dist/Free-Vector-v0.9.0-Offline.zip.

uv run python scripts/qualify_observatory.py "$PACKAGE" > evidence/fv-009/qualification.json
uv run python scripts/verify_evidence.py "$PACKAGE"

Commit the qualification and source together. From a clean checkout write
the detached receipts to new files outside the evidence tree.

uv run python scripts/verify_evidence.py "$PACKAGE" --extended --receipt dist/FV-009-Review.json
uv run python scripts/qualify_observatory.py "$PACKAGE" --reproduce dist/FV-009-Reproduction.json
"""
import argparse
import json
from pathlib import Path

from package_offline import ROOT, verify_archive
from enterprise_inputs import SHARED_MODULES
from merchant_inputs import MERCHANT_MODULES
from qualify_sovereignty import HARDWARE, fingerprint, reproduce
from qualify_spectacle import (FOLDER as SPECTACLE, HISTORY as PREVIOUS_HISTORY,
                               MERGE as PARENT, PACKAGE as OLD_PACKAGE, REVIEW as PREVIOUS_REVIEW,
                               SPECTACLE_RUNTIME, check_http, runtime_hash)
from verify_capital import manifest, read, sha

FOLDER = ROOT/'evidence/fv-009'
PACKAGE = 'Free-Vector-v0.9.0-Offline.zip'
HEAD = '17d2a3658069683da57e60bcd12f479d9563dda2'
MERGE = '30d637434d4ea8e9b6859a41015b54f0118ce0ac'
TREE = 'dab52b0613a34706dccff5061fa84109ba594eac'
ARCHIVE = '62cb9cf131a4b6d1a629c5c2fd2aaac4af94f8e713bcb94b5f2a04251db35ae3'
REVIEW = 'e7ab0ee84a7ba6188c1398be613d55879a6e0143a0cb47deaa694c67a9a7f644'
REVIEW_ZIP = '7dec6301c5c00f1f1e11af4f439cad4fb39a3679c7cb451252f5142a79d79124'
REPRODUCTION = '745f4dec377ac746537d394ead959e4ebf3f874eed1ed2c8f3a1276ec7642d7b'
HOSTED = 'cdac379eb11cc7c6c16c2af472ace02c2eda372b178063b2a04e00a406060b6c'
BASELINE = '87c9c297a7a08d051bbbebb84247abcc17fe7e3f229819f234543eaa33b30820'
HISTORY = '3175c0a7766996ef640dbcc38e0e42c6fe07260a3c8f340f96bbf7dc5ac22aa0'
TOOLS = {'smoke_spectacle_audio.py', 'qualify_sovereignty.py', 'qualify_spectacle.py', 'verify_spectacle.py',
         'package_offline.py', 'verify_evidence.py'}
MODULES = SHARED_MODULES | MERCHANT_MODULES | {'main.js', 'view.js', 'capital-combat.js', 'capital-hulls.js', 'port-ui.js'}


def check(ok, label):
    if not ok:
        raise ValueError('Flight Observatory · ' + label)


def verify_decision(base):
    check(base['milestone'] == 'FV-009' and base['baseline'] == 'FV-008'
          and base['candidate'] == HEAD and base['tree'] == TREE and base['merged'] == MERGE
          and base['zipSha256'] == ARCHIVE and base['reviewSha256'] == REVIEW
          and base['owner'] == 'Trent Slade' and base['decision'] == 'PASS'
          and base['hardware'] == HARDWARE, 'Spectacle owner decision or hardware scope')


def check_hosted(hosted, index_digest):
    pr = hosted['pr']
    candidate = hosted['prChecks']
    check(hosted['format'] == 'free-vector.spectacle.postmerge.v1'
          and pr['number'] == 20 and pr['merged'] is True and pr['base'] == PARENT
          and hosted['parents'] == [PARENT, HEAD] and hosted['merge'] == MERGE
          and pr['head'] == hosted['head'] == candidate['head'] == HEAD
          and hosted['tree'] == candidate['tree'] == TREE
          and hosted['zipSha256'] == candidate['zipSha256'] == ARCHIVE
          and hosted['reviewJSON'] == candidate['reviewSha256'] == REVIEW
          and candidate['reproductionSha256'] == REPRODUCTION and hosted['reviewZip'] == REVIEW_ZIP,
          'PR #20 identity or detached receipts')
    for key, count in [('prChecks', 16), ('postMerge', 16), ('pages', 2)]:
        group = hosted[key]
        run = group['workflow' if key == 'prChecks' else 'run']
        jobs = group['jobs']
        pages = key == 'pages'
        check(run['status'] == 'completed' and run['conclusion'] == 'success'
              and len(jobs) == len({j['name'] for j in jobs}) == count
              and all(j['commit'] is True and j['conclusion'] == 'success'
                      and (j['package'] is True or (pages and j['name'] == 'deploy'))
                      and j['steps'] and all(step[1] == 'success' for step in j['steps']) for j in jobs),
              'hosted jobs ' + key)
        flight = next((j for j in jobs if j['name'] == ('build' if pages else 'flight')), None)
        check(flight and flight['replay'] is True and (pages or flight['tree'] is True)
              and any(line.endswith('PASS  evidence, replay and rebuild match ' + ARCHIVE)
                      for line in flight['observations']), 'hosted replay ' + key)
    site = hosted['deployment']
    check(site['matchesOfflineIndex'] is True and site['indexSha256'] == index_digest
          and site['url'] == 'https://qsolkcb.github.io/Free-Vector/', 'Pages deployment')


def check_failures(comparison):
    for label, fps in [('prior007', 1.195), ('baseline', 1.242), ('baselineRepeat', .714), ('candidate', .476)]:
        row = comparison[label]
        check(row['mean60Fps'] == 'FAIL' and round(row['fps'], 3) == fps, 'historical High ' + label)
    fleet = comparison['fleet']
    rates = [round(row['fps'], 3) for row in fleet]
    check(len(rates) == 7 and (min(rates), max(rates)) == (3.323, 8.889)
          and all(row['observed60Fps'] == 'FAIL' for row in fleet), 'historical Retro fleet')


def accepted_spectacle():
    foundation = FOLDER/'foundation'
    verify_decision(read(FOLDER, 'baseline'))
    check(sha(FOLDER/'baseline.json') == BASELINE and sha(foundation/'FV-008-Postmerge.json') == HOSTED,
          'changed decision or hosted observations')
    paths = [p for p in (ROOT/'evidence').rglob('*') if p.is_file() and FOLDER not in p.parents
             and ROOT/'evidence/fv-010' not in p.parents
             and ROOT/'evidence/fv-011' not in p.parents
             and ROOT/'evidence/fv-012' not in p.parents]
    check(len(paths) == 1536 and fingerprint(paths) == HISTORY, 'changed historical evidence')
    review = read(foundation, 'FV-008-Review')
    replay = read(foundation, 'FV-008-Reproduction')
    prior = {**manifest(SPECTACLE), 'qualification.json':sha(SPECTACLE/'qualification.json')}
    check(sha(foundation/'FV-008-Review.json') == REVIEW and review['extended'] is True
          and review['format'] == 'free-vector.review.v18' and review['archive'] == OLD_PACKAGE
          and review['commit'] == HEAD and review['tree'] == TREE and review['zipSha256'] == ARCHIVE
          and review['baselineReviewSha256'] == PREVIOUS_REVIEW and review['historySha256'] == PREVIOUS_HISTORY
          and review['evidence'] == prior and len(prior) == 98
          and review['evidenceSha256'] == fingerprint(p for p in paths if SPECTACLE in p.parents),
          'Spectacle review or manifest')
    check(sha(foundation/'FV-008-Reproduction.json') == REPRODUCTION
          and replay['format'] == 'free-vector.reproduction.v1' and replay['byteIdentical'] is True
          and len(replay['members']) == 5
          and all(replay[k] == review[k] for k in ('commit','tree','archive','zipSha256','evidenceSha256')),
          'Spectacle reproduction')
    check_hosted(read(foundation, 'FV-008-Postmerge'), replay['members']['Free-Vector/index.html'])
    check_http(read(SPECTACLE, 'http'), SPECTACLE_RUNTIME)
    check_failures(read(SPECTACLE/'performance', 'comparison'))
    return ARCHIVE


def verify_spectacle_tools(current):
    # The pinned v18 review authenticates all 137 former modules and 14 tools.
    # Compare each one again, substituting only these exact, v19-bound names.
    prior = read(SPECTACLE, 'qualification')
    tools = {name:sha(ROOT/'scripts'/name) for name in TOOLS}
    modules = {name:sha(ROOT/'src'/name) for name in MODULES}
    check(current == dict(prior, tools={**prior['tools'], **tools}, modules={**prior['modules'], **modules}),
          'Spectacle qualification or tool binding')


def observatory_record(digest, extended=False, *, historical=False):
    from verify_observatory import verify_observatory

    check(digest != ARCHIVE and (FOLDER/(PACKAGE+'.sha256')).read_bytes() == f'{digest}  {PACKAGE}\n'.encode(),
          'archive checksum or unchanged package')
    prior = read(FOLDER, 'qualification') if historical else None
    runtime = prior['runtimeSource'] if historical else runtime_hash()
    tools = prior['tools'] if historical else [p.name for p in (ROOT/'scripts').iterdir()
        if p.is_file() and p.suffix in ('.js', '.py', '.html', '.css', '.sh', '.json')]
    modules = prior['modules'] if historical else [p.name for p in ROOT.glob('src/*.js')]
    check_http(read(FOLDER, 'http'), runtime)
    verify_observatory(FOLDER, digest, extended, measured_runtime=runtime)
    return dict(format='free-vector.observatory-qualification.v1', package=PACKAGE, zipSha256=digest,
                runtimeSource=runtime, owner='OWNER VALIDATION REQUIRED', hardware=HARDWARE,
                historySha256=HISTORY, historyFiles=1536, baselineReviewSha256=REVIEW,
                tools={name:sha(ROOT/'scripts'/name) for name in tools},
                modules={name:sha(ROOT/'src'/name) for name in modules}, files=manifest(FOLDER))


if __name__ == '__main__':
    from verify_evidence import NETWORK, verify_browser, verify_sidebar

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--reproduce', type=Path, metavar='RECEIPT',
                        help='rebuild the committed edition independently in a clean directory')
    args = parser.parse_args()
    check(args.zip.name == PACKAGE, 'wrong filename')
    accepted_spectacle()
    digest = verify_archive(args.zip)
    verify_browser(FOLDER, digest)
    verify_sidebar(read(NETWORK, 'FV-006B-5358eb1-Review')['zipSha256'], digest, FOLDER)
    qualification = observatory_record(digest)
    if args.reproduce:
        check(qualification == read(FOLDER, 'qualification'), 'qualification mismatch')
        reproduce(args.zip, args.reproduce, folder=FOLDER, package=PACKAGE, require=check)
    else:
        print(json.dumps(qualification, indent=2, sort_keys=True))
