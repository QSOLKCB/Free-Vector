#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Assemble a detached FV-010 review or verify it without checking out the game."""
import argparse
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path, PurePosixPath
import re
import subprocess
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
EV = ROOT/'evidence/fv-010'
GAME = 'Free-Vector-v1.0.0-Offline.zip'
QUAL = 'Free-Vector-v1.0.0-Qualification.json'
NOTES = 'Free-Vector-v1.0.0-Release-Notes.md'
REVIEW = 'FV-010-Review.json'
REPRO = 'FV-010-Reproduction.json'
HOSTED = 'FV-010-Hosted.json'
BUNDLE = 'FV-010-Review.zip'


def need(test, reason):
    if not test:
        raise ValueError(reason)


def digest(data):
    return sha256(data).hexdigest()


def encode(record):
    return (json.dumps(record, indent=2, sort_keys=True, allow_nan=False)+'\n').encode()


def git(*args):
    return subprocess.check_output(['git',*args], cwd=ROOT, text=True).strip()


def checksums(items):
    return ''.join(f'{digest(items[key])}  {key}\n' for key in sorted(items)).encode()


def hosted(record, identity):
    jobs = record['jobs']
    need(record['event'] == 'pull_request' and record['run']['name'] == 'Flight checks'
         and record['run']['status'] == 'completed' and record['run']['conclusion'] == 'success'
         and record['head'] == identity['commit'] and record['tree'] == identity['tree']
         and record['zipSha256'] == identity['zipSha256']
         and len(jobs) == len({j['id'] for j in jobs}) == len({j['name'] for j in jobs}) == 18
         and all(j['conclusion'] == 'success' and j['commit'] is True and j['package'] is True
                 and j['steps'] and all(s[1]=='success' for s in j['steps']) for j in jobs)
         and any(j['tree'] and j['replay'] and j['name']=='flight' for j in jobs)
         and any(j['name']=='release-offline' for j in jobs), 'Hosted checks or identity')


def bind(items):
    review = json.loads(items[REVIEW])
    repro = json.loads(items[REPRO])
    ident = {k:review[k] for k in ('commit','tree','archive','zipSha256','evidenceSha256','historySha256')}
    need(all(re.fullmatch('[0-9a-f]{40}',ident[k]) for k in ('commit','tree'))
         and all(repro[k] == ident[k] for k in ident if k != 'historySha256')
         and review['format'] == 'free-vector.review.v20' and review['extended'] is True
         and repro['byteIdentical'] is True and review['archive'] == GAME
         and ident['zipSha256'] == digest(items[GAME])
         and items[GAME+'.sha256'] == checksums({GAME:items[GAME]}), 'Detached checkout or archive')
    with ZipFile(BytesIO(items[GAME])) as game:
        need(len(game.namelist()) == 5 and repro['members'] ==
             {n:digest(game.read(n)) for n in game.namelist()}, 'Runtime members')
    evidence = {name.removeprefix('evidence/fv-010/'):digest(data) for name,data in items.items()
                if name.startswith('evidence/fv-010/')}
    # Historical fingerprints order path components. The portable SHA256SUMS
    # orders complete strings instead. Keep both conventions unchanged.
    lines = ''.join(f'{evidence[key]}  evidence/fv-010/{key}\n' for key in sorted(evidence,key=PurePosixPath))
    need(review['evidence'] == evidence and digest(lines.encode()) == ident['evidenceSha256'],
         'Unbound release evidence')
    frozen = json.loads(items['evidence/fv-010/qualification.json'])
    need(frozen['members'] == repro['members'] and frozen['historySha256'] == ident['historySha256']
         and frozen['zipSha256'] == ident['zipSha256'] and frozen['historyFiles'] == 1778
         and frozen['files'] == {k:v for k,v in evidence.items() if k!='qualification.json'},
         'Frozen qualification')
    need(frozen['hardware'] == dict(gpu='NOT RUN',peripherals='NOT RUN',endurance='NOT RUN')
         and frozen['owner'] == 'OWNER VALIDATION REQUIRED'
         and frozen['measured']['zipSha256'] == ident['zipSha256']
         and frozen['measured']['runtimeSource'] == frozen['runtimeSource'], 'Frozen scope or runtime')
    for name in ('review_release.py','release-regression.sh'):
        need(digest(items['scripts/'+name]) == frozen['tools'][name], 'Unbound qualification utility')
    need(digest(items['evidence/fv-007/playthroughs/index.json']) ==
         'b3a0e2bb6249eabe6d90020238a88c9de2a7c1629229faed3cebccc5706848c4','Campaign evidence index')
    host = json.loads(items[HOSTED])
    hosted(host, ident)
    return dict(**ident, reviewSha256=digest(items[REVIEW]), reproductionSha256=digest(items[REPRO]),
                hostedSha256=digest(items[HOSTED]), releaseNotesSha256=digest(items[NOTES]),
                runtimeSource=frozen['runtimeSource'], members=repro['members'])


def verify(path, expected):
    payload = path.read_bytes()
    need(re.fullmatch('[0-9a-f]{64}',expected) and digest(payload) == expected,
         'Different review ZIP from the supplied digest')
    with ZipFile(BytesIO(payload)) as bundle:
        names = bundle.namelist()
        need(len(names) == len(set(names)) and all(not Path(n).is_absolute() and '..' not in Path(n).parts
             and '\\' not in n for n in names), 'Member paths')
        items = {n:bundle.read(n) for n in names if n!='SHA256SUMS'}
        need(bundle.read('SHA256SUMS') == checksums(items), 'Dossier checksums')
    identity = bind(items)
    need(owner_instructions(identity) == items['OWNER-REVIEW.md'], 'Owner instructions')
    need(encode(qualification(items,identity)) == items[QUAL], 'Qualification differs from its evidence')
    return identity


def local_results(items, identity):
    logs = {}
    for section in ('bun','python','extended','rebuild','reference','versions'):
        content = items['logs/'+section+'.log'].decode()
        header = 'FV-010 {commit} {tree} {zipSha256} '.format(**identity) + section
        need(content.startswith(header+'\n'),'Wrong or missing local run header for '+section)
        logs[section] = content.split('\n',1)[1].strip()
    need('1.4.5' in logs['versions'] and 'Python 3.' in logs['versions']
         and 'uv ' in logs['versions'] and 'git version' in logs['versions'], 'Missing toolchain')
    key = identity['zipSha256']
    need(logs['rebuild'].endswith('PASS  Git history, audit and clean archive '+key)
         and logs['extended'].endswith('PASS  evidence, replay and rebuild match '+key)
         and logs['reference'].splitlines() == ['PASS  Original replay matched',
                                                'PASS  Independent career reports matched'],
         'Incomplete replay or reproduction')
    counts = re.findall(r'(?m)^ *(\d+) pass *$',logs['bun'])
    files = re.findall(r'Ran (\d+) tests across (\d+) files',logs['bun'])
    cases = re.findall(r'(?m)^Ran (\d+) tests in ',logs['python'])
    need(len(counts) == len(files) == len(cases) == 1 and files[0][0] == counts[0]
         and int(counts[0]) >= 707 and int(files[0][1]) >= 117 and int(cases[0]) >= 96
         and re.findall(r'(?m)^ *(\d+) fail *$',logs['bun']) == ['0']
         and logs['python'].endswith('\nOK'), 'Incomplete local suites')
    summary = next(j['observations'] for j in json.loads(items[HOSTED])['jobs'] if j['name']=='flight')
    need(counts[0]+' pass' in [line.strip() for line in summary]
         and any(line.startswith('Ran '+cases[0]+' tests in ') for line in summary),
         'Local and hosted suite counts differ')
    return dict(bun=int(counts[0]), bunFiles=int(files[0][1]), python=int(cases[0]), failures=0,
                tools=logs['versions'].splitlines(),
                logs={key:digest(value) for key,value in items.items() if key.startswith('logs/')})


def qualification(items, identity):
    def data(rel):
        return json.loads(items['evidence/fv-010/'+rel])
    history = data('history.json')
    software = data('performance/FV-010-Hardware-Report.json')
    lifecycle = data('cycles.json')
    hardware = {k:'NOT RUN' for k in ('dedicatedGPU','keyboardMouse','gamepad','stick','throttle',
                                      'pedals','mixed','terrain20m','commerce30m','fleet30m','mixed60m')}
    return dict(format='free-vector.generation-I.detached.v1',candidate=identity,
                  source='https://github.com/QSOLKCB/Free-Vector/commit/'+identity['commit'],
                  status='OWNER VALIDATION REQUIRED',generationI='OPEN',local=local_results(items,identity),
                  historical=dict(files=history['historyFiles'],sha256=history['historySha256'],
                                  references=history['manifestEntries'],milestones=history['milestones']),
                  hosted=json.loads(items[HOSTED]),observatory=data('qualification.json')['measured'],
                  software=[dict(workload=r['id'],tier=r['quality'],status=r['status'],metrics=r['metrics'])
                            for r in software['rows']],hardware=hardware,
                  controllers='Browser navigation and rearming used synthetic input',
                  ownerPlaythrough='NOT RUN',ownerDecisions=dict(accept='PENDING',merge='PENDING',tagPublish='PENDING'),
                  runtime=data('audit.json'),lifecycle=dict(ticks=lifecycle['data']['ticks'],
                        transitions=lifecycle['data']['transitionCount'],clock=lifecycle['clock']),
                  campaign=dict(decisionSequences=729,endingReplays=json.loads(
                      items['evidence/fv-007/playthroughs/index.json'])['endings']),
                  profiles=data('profiles.json'),professions=[p['name'] for p in data('professions.json')['paths']],
                  grandVoyage=data('grand-voyage/index.json'),
                  limits=['Software rendering cannot establish dedicated performance.',
                          'Recorded and simulated input cannot establish a human playthrough.',
                          'A controlled clock does not establish endurance.'])


def owner_instructions(identity):
    return f'''# Trent’s review · Free-Vector v1.0.0 candidate

The game is the inner {GAME}. Keep it with its .sha256 sidecar. Extract it before opening Free-Vector/index.html.

- Candidate `{identity["commit"]}`
- Tree `{identity["tree"]}`
- Game SHA-256 `{identity["zipSha256"]}`
- Evidence manifest SHA-256 `{identity["evidenceSha256"]}`

Read docs/PLAYER-GUIDE.md and the human flight checklist in docs/FINAL-QUALIFICATION.md. The campaign review contains spoilers. Open evidence/fv-010/performance/dashboard.html for the offline timing tables. Links to older repository history in the Markdown guides require the full source checkout.

## Workstation

Use a new folder on the reference workstation with the display awake and a visible desktop Chromium browser. Allow at least 191 minutes for measurements plus setup, browser launches and regressions.

```bash
set -eu
git clone https://github.com/QSOLKCB/Free-Vector.git FV-010-lab
cd FV-010-lab
git fetch origin refs/pull/22/head
test "$(git rev-parse FETCH_HEAD)" = {identity["commit"]}
git switch --detach {identity["commit"]}
test "$(git rev-parse 'HEAD^{{tree}}')" = {identity["tree"]}
test "$(cut -d' ' -f1 evidence/fv-010/{GAME}.sha256)" = {identity["zipSha256"]}
bash scripts/qualify-workstation.sh "$HOME/FV-010-owner"
```

Complete the physical input procedure in docs/OBSERVATORY-HARDWARE.md separately. Return the verified owner folder and controller receipts, independent checksum digests and your playthrough notes. Exclude personal saves. Keep any incomplete attempts with their observed status.

Give three separate decisions covering candidate acceptance, permission to merge, and permission to tag v1.0.0 and publish. None of these is implied by automated tests.
'''.encode()


def assemble(dist, output):
    need(not git('status','--porcelain'), 'Dirty checkout')
    items = {n:(dist/n).read_bytes() for n in (GAME,GAME+'.sha256',REVIEW,REPRO,HOSTED)}
    for name in ['bun','python','extended','rebuild','reference','versions']:
        items['logs/'+name+'.log'] = (dist/(name+'.log')).read_bytes()
    items[NOTES] = (ROOT/'RELEASE-NOTES-v1.0.0.md').read_bytes()
    for p in EV.rglob('*'):
        if p.is_file():
            items[p.relative_to(ROOT).as_posix()] = p.read_bytes()
    for name in ('PLAYER-GUIDE', 'FINAL-QUALIFICATION', 'GENERATION-I-REPORT', 'GENERATION-I-INVARIANTS',
                 'FINAL-CAMPAIGN-REVIEW','GRAND-VOYAGE','CAREER-QUALIFICATION','CAREER-COMPATIBILITY',
                 'OBSERVATORY-HARDWARE','RELEASE-PROVENANCE','FREE-VECTOR-RELEASE-CHECKPOINTS'):
        path = 'docs/'+name+'.md'
        items[path] = (ROOT/path).read_bytes()
    for name in ('LICENSE','OFFLINE-GAMES-NOTICE.txt','vendor/three/LICENSE','scripts/review_release.py',
                 'scripts/release-regression.sh','evidence/fv-007/playthroughs/index.json'):
        items[name] = (ROOT/name).read_bytes()
    identity = bind(items)
    need([identity['commit'],identity['tree']] == git('log','-1','--format=%H %T').split(), 'Wrong checkout')
    items[QUAL] = encode(qualification(items,identity))
    items['OWNER-REVIEW.md'] = owner_instructions(identity)
    items['SHA256SUMS'] = checksums(items)
    output.mkdir(parents=True,exist_ok=False)
    for name in [GAME,GAME+'.sha256',REVIEW,REPRO,QUAL,NOTES]:
        (output/name).write_bytes(items[name])
    target = output/BUNDLE
    with ZipFile(target,'x') as bundle:
        for name, payload in sorted(items.items()):
            info = ZipInfo(name,(1980,1,1,0,0,0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            bundle.writestr(info,payload,compress_type=ZIP_DEFLATED,compresslevel=9)
    result = digest(target.read_bytes())
    need(verify(target,result) == identity,'Review self-check')
    print(result, BUNDLE)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command',required=True)
    pack = commands.add_parser('assemble')
    pack.add_argument('receipts',type=Path)
    pack.add_argument('output',type=Path)
    check = commands.add_parser('verify')
    check.add_argument('zip',type=Path)
    check.add_argument('sha256',help='Independent expected digest of the detached review ZIP')
    args = parser.parse_args()
    if args.command == 'assemble':
        assemble(args.receipts,args.output)
    else:
        print('PASS',verify(args.zip,args.sha256))
