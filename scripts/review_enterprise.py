#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Assemble after local regressions and hosted checks. Verify with Python alone."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
EV = 'evidence/fv-012/'
GAME = 'Free-Vector-v1.2.0-Offline.zip'
REVIEW = 'FV-012-Review.json'
REPRO = 'FV-012-Reproduction.json'
HOSTED = 'FV-012-Hosted.json'
BUNDLE = 'FV-012-Review.zip'
PILOT = 'Enterprise-review-pilot.json'
SAVES = {386:'Sawtooth-iron.json', 392:'Sawtooth-work.json', 399:'Sawtooth-order.json',
         400:'Sawtooth-watch.json', 403:'Meridian-restored.json'}
NOTES = 'RELEASE-NOTES-v1.2.0.md'
HISTORY = 'e9f3fbaf8e82acf2bcf61101a37a2825a361e934f637316b94cd1f5d9c62d690'
BASE_REVIEW = 'e5f7b95da2d49399b90bee89f77fb91cfb4f7f11de78efc37003cbe00596884d'
SCOPE = 'OWNER VALIDATION REQUIRED'
OUTPUTS = (GAME, GAME+'.sha256', REVIEW, REPRO)
SECTIONS = ('versions', 'rebuild', 'reference', 'bun', 'python', 'extended')
REPORTS = ('enterprise-voyage.json', 'history.json', 'history-git.json', 'professions.json', 'replay.json', 'audit.json',
           'qualification.json', *(s+'.log' for s in SECTIONS))
DOCS = ('INDUSTRIAL-EMPIRE', 'INDUSTRIAL-EMPIRE-VOYAGE', 'INDUSTRIAL-EMPIRE-FOUNDATION',
        'INDUSTRIAL-EMPIRE-CHECKPOINTS', 'PROSPECTOR', 'GENERATION-II-ROADMAP', 'GENERATION-II-FOUNDATION', 'ECONOMY',
        'ORBITAL-TRAFFIC', 'CAREER-COMPATIBILITY', 'PERFORMANCE', 'OBSERVATORY-HARDWARE', 'PLAYER-GUIDE')
TOOLS = ('review_enterprise.py', 'enterprise-regression.sh', 'qualify_enterprise.py', 'enterprise-voyage.js', 'voyage-browser.py')
JOBS = set('''flight exploration armoury living-world atmospheric-frontier underworld independent-pilot
              alien-horizons ascension orbital-network capital-fleet prospector helmsman interstellar
              corporate-sovereignty spectacle observatory release-offline merchant-network industrial-empire'''.split())


def need(ok, reason):
    if not ok:
        raise ValueError(reason)


def digest(data):
    return sha256(data).hexdigest()


def checksums(items):
    return ''.join(f'{digest(items[n])}  {n}\n' for n in sorted(items)).encode()


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True).strip()


def hosted(record, identity, counts):
    jobs, run = record['jobs'], record['run']
    need(record['sha'] == identity['commit'] and record['event'] == 'pull_request'
         and run['id'] and run['name'] == 'Flight checks' and run['status'] == 'completed'
         and run['conclusion'] == 'success' and len(jobs) == len({j['id'] for j in jobs}) == len(JOBS)
         and {j['name'] for j in jobs} == JOBS, 'PR workflow or source identity')
    for name, key in [('head','commit'), ('tree','tree'), ('zipSha256','zipSha256')]:
        need(record.get(name) == identity[key], 'Different hosted '+name)
    for job in jobs:
        need(job['commit'] is True and job['conclusion'] == 'success' and job['steps']
             and all(title and result == 'success' for title,result in job['steps'])
             and isinstance(job['observations'],list) and all(isinstance(s,str) for s in job['observations']),
             'Incomplete hosted job '+job['name'])
        need(any(identity['zipSha256'] in s for s in job['observations']),
             'Missing package in '+job['name'])
        if job['name'] == 'flight':
            lines = [s.strip() for s in job['observations']]
            need(identity['commit']+' '+identity['tree'] in lines
                 and f"{counts['bun']} pass" in lines and '0 fail' in lines and 'OK' in lines
                 and f"{counts['assertions']} expect() calls" in lines
                 and any(s.startswith(f"Ran {counts['python']} tests in ") for s in lines)
                 and 'PASS  evidence, replay and rebuild match '+identity['zipSha256'] in lines,
                 'Hosted suites or extended replay differ from this package')


def regressions(items, identity):
    # The local shell receipt is complete before the hosted run is attached.
    local = {k:items[k] for k in OUTPUTS}
    local.update({k:items['logs/'+k] for k in REPORTS})
    if PILOT in items:
        local[PILOT] = items[PILOT]
    lines = items['logs/LOCAL-SHA256SUMS'].decode().splitlines()
    expected = checksums(local).decode().splitlines()
    need(sorted(lines) == sorted(expected), 'Clean checkout checksums')
    need(digest(local['history.json']) == '58d8089283c464e4ddcde5f65d30bd6d16adb952cfea40f2274888b87df09787'
         and digest(local['professions.json']) == 'cc5e0a125c95dfe7eb5dcc53acc1c3f26ab7c5a9c937ff4ab8cab96999b7bb38'
         and digest(local['replay.json']) == '07b5715278bb3bd0dc299290fe68dbcf939ee242f8e652f6c48719faa93f942c'
         and local['enterprise-voyage.json'] == items[EV+'enterprise-voyage.json']
         and local['audit.json'] == items[EV+'audit.json']
         and local['qualification.json'] == items[EV+'qualification.json'], 'Regression snapshots')
    full = json.loads(local['history-git.json'])
    need(full['git']['status'] == full['git']['observatoryMerge'] == 'PASS'
         and full['git']['trackedFiles'] == full['historyFiles']
         and full['git']['candidateTrees'] == len(full['milestones'])
         and dict(full, git='NOT RUN') == json.loads(local['history.json']), 'Git history')
    logs = {}
    for section in SECTIONS:
        header = 'FV-012 {commit} {tree} {zipSha256} '.format(**identity) + section
        first, _, body = local[section+'.log'].decode().partition('\n')
        need(first == header, 'Different run in '+section)
        logs[section] = body.strip()
    key = identity['zipSha256']
    need('1.4.5' in logs['versions'].splitlines() and 'Python 3.' in logs['versions']
         and 'uv ' in logs['versions'] and 'git version' in logs['versions']
         and logs['rebuild'].endswith('PASS  Git history, audit and clean archive '+key)
         and logs['extended'].endswith('PASS  evidence, replay and rebuild match '+key)
         and logs['reference'].splitlines()[:3] == ['PASS  Industrial voyage matched',
                                                    'PASS  Original replay matched',
                                                    'PASS  Independent career reports matched'],
         'Missing local replay, rebuild or toolchain')
    passed = re.findall(r'(?m)^ *(\d+) pass *$', logs['bun'])
    files = re.findall(r'Ran (\d+) tests across (\d+) files', logs['bun'])
    assertions = re.findall(r'(?m)^ *(\d+) expect\(\) calls *$', logs['bun'])
    cases = re.findall(r'(?m)^Ran (\d+) tests in ', logs['python'])
    need(len(passed) == len(files) == len(cases) == len(assertions) == 1 and passed[0] == files[0][0]
         and int(passed[0]) >= 769 and int(files[0][1]) >= 129 and int(cases[0]) >= 111
         and int(assertions[0]) >= 448930
         and re.findall(r'(?m)^ *(\d+) fail *$',logs['bun']) == ['0']
         and logs['python'].endswith('\nOK'), 'Local suites')
    return dict(bun=int(passed[0]), bunFiles=int(files[0][1]), python=int(cases[0]),
                assertions=int(assertions[0]), failures=0)


def verify_game(items, identity, repro):
    need(identity['archive'] == GAME and digest(items[GAME]) == identity['zipSha256']
         and items[GAME+'.sha256'] == items[EV+GAME+'.sha256'] == checksums({GAME:items[GAME]})
         and repro['byteIdentical'] is True and repro['bytes'] == len(items[GAME])
         and repro['format'] == 'free-vector.reproduction.v1' and repro['bun'] == '1.4.5'
         and all(repro[k] == value for k,value in identity.items()), 'Different checkout or offline build')
    with ZipFile(BytesIO(items[GAME])) as game:
        files = ['index.html','LICENSE','START-HERE.txt','vendor/three/LICENSE']
        need(sorted(game.namelist()) == sorted('Free-Vector/'+k for k in files+['SHA256SUMS']),
             'Unexpected game members')
        data = {k:game.read('Free-Vector/'+k) for k in files}
        need(game.read('Free-Vector/SHA256SUMS') == checksums(data)
             and {n:digest(game.read(n)) for n in game.namelist()} == repro['members'],
             'Inner manifest or member hashes')
    audit = json.loads(items[EV+'audit.json'])
    need(audit['members'] == repro['members'] and audit['status'] == 'PASS'
         and audit['zipSha256'] == identity['zipSha256'] and audit['archive'] == GAME
         and audit['vendorLockSha256'] == repro['vendorLockSha256'] == digest(items['vendor/three/lock.json'])
         and all(digest(items[n]) == h for n,h in audit['notices'].items()), 'Audit or notices')
    return audit['runtimeSource']


def bind(items):
    review = json.loads(items[REVIEW])
    repro = json.loads(items[REPRO])
    ident = {k:review[k] for k in ('commit','tree','archive','zipSha256','evidenceSha256')}
    need(all(re.fullmatch('[a-f0-9]{40}',ident[k]) for k in ('commit','tree'))
         and review['format'] == 'free-vector.review.v22' and review['extended'] is True
         and review['historySha256'] == HISTORY and review['owner'] == SCOPE
         and review['baselineReviewSha256'] == BASE_REVIEW
         == digest(items[EV+'foundation/FV-011-Review.json']), 'Enterprise or foundation receipt')
    # Git-era evidence fingerprints sort path components, SHA256SUMS sorts whole names.
    evidence = {k.removeprefix(EV):digest(v) for k,v in items.items() if k.startswith(EV)}
    manifest = ''.join(f'{evidence[k]}  {EV}{k}\n' for k in sorted(evidence, key=PurePosixPath))
    need(review['evidence'] == evidence and digest(manifest.encode()) == ident['evidenceSha256'],
         'Incomplete or altered enterprise evidence')
    runtime = verify_game(items, ident, repro)
    frozen = json.loads(items[EV+'qualification.json'])
    need(frozen['format'] == 'free-vector.enterprise-qualification.v1'
         and frozen['package'] == GAME and frozen['zipSha256'] == ident['zipSha256']
         and frozen['runtimeSource'] == runtime and frozen['members'] == repro['members']
         and frozen['owner'] == SCOPE and frozen['baselineReviewSha256'] == BASE_REVIEW
         and frozen['hardware'] == dict(gpu='NOT RUN', peripherals='NOT RUN', endurance='NOT RUN')
         and frozen['historySha256'] == HISTORY and frozen['historyFiles'] == 1939
         and frozen['files'] == {k:v for k,v in evidence.items() if k != 'qualification.json'},
         'Frozen evidence, scope or build')
    for name in TOOLS:
        need(digest(items['scripts/'+name]) == frozen['tools'][name], 'Unbound utility '+name)
    for path in [NOTES, *('docs/'+doc+'.md' for doc in DOCS)]:
        need(items[path].strip(), 'Missing review material '+path)
    voyage = json.loads(items[EV+'enterprise-voyage.json'])
    need(PILOT in items and digest(items[PILOT]) == voyage['openingSha256']
             == 'cd9875e9598b74036d10b7c931c41e5658373f4cf0b8a22ed6cda5f47605fa8b',
             'Different or personal career')
    checkpoints = {row['after']['rev']:row['sha256'] for row in voyage['rows']}
    for rev,name in SAVES.items():
        need(digest(items[name]) == checkpoints[rev], 'Different voyage save '+name)
    counts = regressions(items, ident)
    hosted(json.loads(items[HOSTED]), ident, counts)
    return dict(**ident, runtimeSource=runtime, local=counts, hostedJobs=len(JOBS),
                historyFiles=frozen['historyFiles'], reviewSha256=digest(items[REVIEW]),
                hostedSha256=digest(items[HOSTED]), reproductionSha256=digest(items[REPRO]))


def instructions(identity):
    return f"""# Free-Vector v1.2.0 · Industrial Empire owner review

- Commit `{identity['commit']}`
- Tree `{identity['tree']}`
- Offline SHA-256 `{identity['zipSha256']}`
- Evidence SHA-256 `{identity['evidenceSha256']}`

Check the outer review ZIP against the digest supplied separately. Extract it and run
`sha256sum -c SHA256SUMS` in this folder. Extract {GAME} into a new folder.
Open `Free-Vector/index.html` offline in an isolated browser profile.

## Two trusses for Meridian

Back up your own pilot. Open **Independent Pilot → Logbook → Import file**.
Import `Sawtooth-watch.json` for the short test. Under **Traders → Freight**,
book the emergency escort to Meridian. Launch on Peaceful, keep your heading
and hold W and left Shift immediately. Both trusses must arrive. Check for
2,524 CR in sales, 2,753 CR available and a separate 1,150 CR pilot payment.
Upgrade refinery storage for 240 CR. Export and restore in a fresh profile.
Compare three serials, one iron and 2,513 CR with `Meridian-restored.json`.

Try the same departure without booking in another profile. Check the refund,
the lost unit and the surviving unit in salvage. Return to Sawtooth to claim
it once. Follow [the full voyage](docs/INDUSTRIAL-EMPIRE-VOYAGE.md) to start
from `{PILOT}`. Iron, active work and loading order checkpoints let you
inspect each stage. These are public test saves with a historical synthetic
funding study. Keep personal saves private.

## Reproduce

Use a full, clean clone with Bun 1.4.5, uv and Python 3.12 or later. From its root run

```bash
set -eu
git switch --detach {identity['commit']}
test "$(git rev-parse 'HEAD^{{tree}}')" = {identity['tree']}
bash scripts/enterprise-regression.sh
(cd dist/enterprise-review && sha256sum -c LOCAL-SHA256SUMS)
```

This local replay does not regenerate remote logs or the original timings.
Inspect [hosted jobs]({HOSTED}), [receipts](evidence/fv-012/qualification.json)
and [physical procedures](docs/OBSERVATORY-HARDWARE.md) separately.
The automated runs leave dedicated GPU, physical controls, real-time endurance
and human playthrough open. No acceptance, merge, tag or publication is implied.
""".encode()


def verify(path, expected):
    raw = path.read_bytes()
    need(digest(raw) == expected, 'Different review ZIP from the independently supplied digest')
    with ZipFile(BytesIO(raw)) as z:
        names = z.namelist()
        need(len(names) == len(set(names)) and all(n == PurePosixPath(n).as_posix()
             and not n.startswith('/') and '..' not in PurePosixPath(n).parts
             and not any(c in n for c in '\\:\r\n') for n in names), 'Review member paths')
        items = {n:z.read(n) for n in names if n != 'SHA256SUMS'}
        need(z.read('SHA256SUMS') == checksums(items), 'Review checksum manifest')
    identity = bind(items)
    need(items['OWNER-REVIEW.md'] == instructions(identity), 'Wrong owner instructions')
    return identity


def assemble(dist):
    need(not git('status','--porcelain'), 'Clean checkout required')
    target = dist/BUNDLE
    need(all(not p.exists() for p in (target, dist/(BUNDLE+'.sha256'), dist/'SHA256SUMS')),
         'Review already present. Do not overwrite earlier records.')
    items = {n:(dist/n).read_bytes() for n in (*OUTPUTS,HOSTED)}
    items[PILOT] = (dist/PILOT).read_bytes()
    for rev,name in SAVES.items():
        items[name] = subprocess.check_output(['bun','scripts/enterprise-voyage.js','--checkpoint',str(rev)], cwd=ROOT)
    for name in (*REPORTS, 'LOCAL-SHA256SUMS'):
        items['logs/'+name] = (dist/name).read_bytes()
    for p in (ROOT/EV).rglob('*'):
        if p.is_file():
            items[p.relative_to(ROOT).as_posix()] = p.read_bytes()
    for path in (NOTES,'GETTING_STARTED.md','LICENSE','vendor/three/LICENSE','vendor/three/lock.json','OFFLINE-GAMES-NOTICE.txt',
                 *('docs/'+name+'.md' for name in DOCS), *('scripts/'+name for name in TOOLS)):
        items[path] = (ROOT/path).read_bytes()
    identity = bind(items)
    need(git('log','-1','--format=%H %T').split() == [identity['commit'],identity['tree']]
         and not git('status','--porcelain'), 'Different local commit, tree or uncommitted files')
    items['OWNER-REVIEW.md'] = instructions(identity)
    items['SHA256SUMS'] = checksums(items)
    with ZipFile(target,'x') as archive:
        for key,data in sorted(items.items()):
            info = ZipInfo(key, (1980,1,1,0,0,0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info,data,compress_type=ZIP_DEFLATED,compresslevel=9)
    bundle = target.read_bytes()
    result = digest(bundle)
    need(verify(target,result) == identity, 'Self-verification failed')
    with (dist/(BUNDLE+'.sha256')).open('xb') as sidecar:
        sidecar.write(checksums({BUNDLE:bundle}))
    with (dist/'SHA256SUMS').open('xb') as manifest:
        manifest.write(checksums({**{n:items[n] for n in OUTPUTS}, BUNDLE:bundle}))
    print(result, BUNDLE)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command',required=True)
    pack = commands.add_parser('assemble', help='Use the completed regression directory plus '+HOSTED)
    pack.add_argument('directory',type=Path,nargs='?',default=ROOT/'dist/enterprise-review')
    check = commands.add_parser('verify', help='Read and validate a detached ZIP without Git')
    check.add_argument('zip',type=Path)
    check.add_argument('sha256',help='Independent expected digest of the review ZIP')
    args = parser.parse_args()
    if args.command == 'assemble':
        assemble(args.directory)
    else:
        print('PASS', json.dumps(verify(args.zip,args.sha256), indent=2, sort_keys=True))
