#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Bind The Spectacle to its reviewed predecessor and a fresh offline flight.

From the repository root after capturing the browser observations, copy the
ZIP's sidecar into evidence/fv-008. Use the following commands with PACKAGE
set to dist/Free-Vector-v0.8.0-Offline.zip.

uv run python scripts/qualify_spectacle.py "$PACKAGE" > evidence/fv-008/qualification.json
uv run python scripts/verify_evidence.py "$PACKAGE"

After committing the qualified source and evidence, use a clean checkout.

uv run python scripts/verify_evidence.py "$PACKAGE" --extended --receipt dist/FV-008-Review.json
uv run python scripts/qualify_spectacle.py "$PACKAGE" --reproduce dist/FV-008-Reproduction.json

Receipt destinations must be new files outside the evidence tree. The
independent rebuild takes only the named inputs from a fresh Git archive.
"""
import argparse
import json
from pathlib import Path

from package_offline import ROOT, verify_archive
from qualify_sovereignty import (FOLDER as CAMPAIGN, HARDWARE, HISTORY as PREVIOUS_HISTORY,
                                 PACKAGE as OLD_PACKAGE, UPDATED, fingerprint, reproduce)
from verify_capital import manifest, read, sha

FOLDER = ROOT / 'evidence/fv-008'
PACKAGE = 'Free-Vector-v0.8.0-Offline.zip'
HEAD = '9946cb27596a0f461e364d7a5a90b6169e60a4ff'
MERGE = 'f088f9fd1d4b9cadd5f44cdbd767056d4b641006'
TREE = 'ab522273601d19d5a21eebdd4d2065ed5895408a'
ARCHIVE = '2f7ac60217ea92a1d3a762d0897a8c82cea5177cafccf31396661a5ab7df6b12'
REVIEW = '2077c059bf38e9b95972dedc76f380767fc93b84b2e7562a5731706881d558f4'
HISTORY = '4a4d216b49491264029e5d3f2031b0a81a23fc57cb9ddae2e213985e58219c92'
BASELINE = 'c8b0f0118a029dbcd2f1c3c25e77d4b6bab02db262c6d82342098e7ec9991dd7'
HOSTED = '25f7cb4d6a4ddd0bd77992d08fbc44f026c10d01de1d742a992fda960c282f52'
RUNTIME = 'f872b7f8b288c292d78bec596093314c0f429900a3598d45c86e4acffaa37322'
# The deployed FV-008 runtime. The v19 verifier separately fingerprints every
# live runtime input for FV-009 and authenticates the entire v18 manifest.
SPECTACLE_RUNTIME = '7e94c9978cd0bbd400500a1fc999804b458edbc3092f79c6e4f43541b3030446'
TOOLS = UPDATED | {'qualify_sovereignty.py'}
VIEWS = {'career-desk.js', 'sovereign-view.js', 'port-ui.js', 'career.js', 'galactic-log.js'}


def check(ok, label):
    if not ok:
        raise ValueError('The Spectacle · ' + label)


def check_origin(record):
    check(record['candidate'] == HEAD and record['merge'] == MERGE and record['tree'] == TREE
          and record['zipSha256'] == ARCHIVE and record['reviewSha256'] == REVIEW,
          'Corporate Sovereignty candidate, merge, tree, ZIP or review')


def verify_decision(base):
    check_origin(dict(base, merge=base['merged']))
    check(base['owner'] == 'Trent Slade' and base['decision'] == 'PASS' and base['hardware'] == HARDWARE
          and base['baseline'] == 'FV-007' and base['milestone'] == 'FV-008',
          'owner decision or hardware scope')


def check_hosted(hosted, index_digest):
    check_origin(hosted)
    for key, count in [('pullRequest', 15), ('postMerge', 15), ('pages', 2)]:
        jobs = hosted[key]['jobs']
        run = hosted[key]['run']
        check(run['status'] == 'completed' and run['conclusion'] == 'success'
              and len(jobs) == len({j['name'] for j in jobs}) == count
              and all(j['conclusion'] == 'success' and j['commit'] is True for j in jobs)
              and all(j['package'] is True for j in jobs if j['name'] != 'deploy')
              and any(j['replay'] is True for j in jobs), 'hosted jobs ' + key)
    pages = hosted['pages']
    artifact = pages['artifact']
    run = artifact['workflow_run']
    check(artifact['name'] == 'github-pages' and run['id'] == pages['run']['id']
          and run['head_sha'] == MERGE and run['head_branch'] == 'main'
          and pages['indexSha256'] == index_digest, 'Pages source or deployed index')


def check_http(http, runtime):
    check(http['status'] == 'PASS' and http['errors'] == http['externalRequests'] == []
          and http['final']['speed'] == 220 and http['sourceSha256'] == runtime, 'HTTP lab')


def accepted_campaign():
    foundation = FOLDER/'foundation'
    verify_decision(read(FOLDER, 'baseline'))
    check(sha(FOLDER/'baseline.json') == BASELINE and sha(foundation/'Hosted.json') == HOSTED,
          'changed decision or hosted observations')
    paths = [p for p in (ROOT/'evidence').rglob('*') if p.is_file() and FOLDER not in p.parents
             and ROOT/'evidence/fv-009' not in p.parents
             and ROOT/'evidence/fv-010' not in p.parents
             and ROOT/'evidence/fv-011' not in p.parents
             and ROOT/'evidence/fv-012' not in p.parents]
    check(len(paths) == 1438 and fingerprint(paths) == HISTORY, 'changed historical evidence')

    review = read(foundation, 'FV-007-Review')
    replay = read(foundation, 'FV-007-Reproduction')
    check(sha(foundation/'FV-007-Review.json') == REVIEW
          and review['format'] == 'free-vector.review.v17' and review['extended'] is True
          and review['commit'] == HEAD and review['tree'] == TREE and review['archive'] == OLD_PACKAGE
          and review['zipSha256'] == ARCHIVE and review['historySha256'] == PREVIOUS_HISTORY
          and read(foundation, 'FV-007-Merge-Review') == dict(review, commit=MERGE)
          and review['evidence'] == {**manifest(CAMPAIGN), 'qualification.json':sha(CAMPAIGN/'qualification.json')}
          and review['evidenceSha256'] == fingerprint(p for p in paths if CAMPAIGN in p.parents),
          'FV-007 review, merged replay or manifest')
    check(sha(foundation/'FV-007-Reproduction.json') ==
          'aea9c29a71689b424f3ba96a73cfb62950cf21d5f20bc88b6282b9bcb95f5058'
          and replay['byteIdentical'] is True and replay['evidenceSha256'] == review['evidenceSha256']
          and all(replay[k] == review[k] for k in ('commit','tree','zipSha256','archive'))
          and read(foundation, 'FV-007-Merge-Reproduction') == dict(replay, commit=MERGE),
          'FV-007 reproduction')
    index = replay['members']['Free-Vector/index.html']
    hosted = read(foundation, 'Hosted')
    check_hosted(hosted, index)
    audit = read(foundation, 'audit')
    check_origin(audit)
    check(audit['history'] == 1274 and audit['campaign'] == len(review['evidence']) == 164
          and audit['combinedSha256'] == HISTORY and audit['historySha256'] == PREVIOUS_HISTORY
          and audit['campaignSha256'] == review['evidenceSha256'] and audit['deployedIndexSha256'] == index
          and audit['reviewArchiveSha256'] == 'dbc801d6ec70d288a9501ff562e5604cc8d68354199a5b4024cfba410489246b'
          and audit['hosted'] == hosted['pullRequest']['url'] and audit['reviewFiles'] == 273
          and audit['archiveMembers'] == len(replay['members']) == 5
          and audit['reproduced'] is True and audit['mergeReviewReplayed'] is True, 'foundation audit')

    high = read(CAMPAIGN, 'candidate-1080')
    check(high['mean60Fps'] == 'FAIL' and round(high['fps'], 3) == 1.195, 'historical SwiftShader failure')
    check_http(read(CAMPAIGN, 'http'), RUNTIME)
    return ARCHIVE


def verify_campaign_tools(current):
    # The exact v17 review and 1,438-file digest above bind the old hashes.
    # Permit only these versioned replacements and compare every other byte.
    prior = read(CAMPAIGN, 'qualification')
    tools = {name: sha(ROOT/'scripts'/name) for name in TOOLS}
    views = {name: sha(ROOT/'src'/name) for name in VIEWS}
    check(current == dict(prior, tools={**prior['tools'], **tools}, modules={**prior['modules'], **views}),
          'Corporate Sovereignty qualification or tool binding')


def runtime_hash():
    return fingerprint([ROOT/'index.html', ROOT/'style.css', *ROOT.glob('src/*.js'),
                        *ROOT.glob('vendor/three/*.js')])


def spectacle_record(digest, extended=False, *, historical=False):
    from verify_spectacle import verify_presentation

    check(digest != ARCHIVE and (FOLDER/(PACKAGE+'.sha256')).read_bytes() == f'{digest}  {PACKAGE}\n'.encode(),
          'archive checksum or unchanged package')
    runtime = SPECTACLE_RUNTIME if historical else runtime_hash()
    check_http(read(FOLDER, 'http'), runtime)
    verify_presentation(FOLDER, digest, extended)
    scripts = ROOT/'scripts'
    programs = TOOLS | {'verify_vendor.py', 'smoke_orbital_sidebar.py', 'smoke_http.py', 'smoke_browser.py'}
    programs.update(p.name for p in scripts.glob('*spectacle*') if p.is_file())
    modules = ROOT.glob('src/*.js')
    if historical:
        # Re-evaluate every file named by the reviewed FV-008 qualification.
        modules = (ROOT/'src'/name for name in read(FOLDER, 'qualification')['modules'])
    return dict(format='free-vector.spectacle-qualification.v1', package=PACKAGE, zipSha256=digest,
                runtimeSource=runtime, owner='OWNER VALIDATION REQUIRED', hardware=HARDWARE,
                historySha256=HISTORY, historyFiles=1438, baselineReviewSha256=REVIEW,
                tools={name: sha(scripts/name) for name in programs},
                modules={p.name:sha(p) for p in modules}, files=manifest(FOLDER))


if __name__ == '__main__':
    from verify_evidence import verify_browser, verify_sidebar, NETWORK

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--reproduce', type=Path, metavar='RECEIPT',
                        help='rebuild the committed edition independently in a clean directory')
    args = parser.parse_args()
    check(args.zip.name == PACKAGE, 'wrong filename')
    accepted_campaign()
    digest = verify_archive(args.zip)
    verify_browser(FOLDER, digest)
    verify_sidebar(read(NETWORK, 'FV-006B-5358eb1-Review')['zipSha256'], digest, FOLDER)
    qualification = spectacle_record(digest)
    if args.reproduce:
        check(qualification == read(FOLDER, 'qualification'), 'qualification mismatch')
        reproduce(args.zip, args.reproduce, folder=FOLDER, package=PACKAGE, require=check)
    else:
        print(json.dumps(qualification, indent=2, sort_keys=True))
