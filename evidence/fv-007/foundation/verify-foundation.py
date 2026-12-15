# SPDX-License-Identifier: Apache-2.0
"""Verify Git, detached receipts, Pages tar contents and archived v0.6.5 evidence without running the game."""
from hashlib import sha256
from pathlib import Path
from io import BytesIO
from zipfile import ZipFile
import json, subprocess, sys, tarfile

root, delivery = map(Path, sys.argv[1:3])
source = Path(__file__).resolve().parent
review = delivery/'FV-006E-Review.json'
receipt = json.loads(review.read_bytes())
archive = delivery/'Free-Vector-v0.6.5-Offline.zip'
hosted = json.loads((source/'Hosted.json').read_bytes())
def git(*args):
    return subprocess.check_output(['git',*args], cwd=root).decode().strip()
def sha(p):
    return sha256(p.read_bytes()).hexdigest()
def check(test, reason):
    if not test:
        raise ValueError(reason)
head,merge,tree = '9f419ff45b5d998ba045a753a4c1e71d342d5558','02da1c8bf4cb995db6d0abc456459e9f1c96cb10','980a12089a8f2cfc8569e9f8bf38a7024d63b894'
digest = 'd61ae62a95b07cbf201d985514a17c233e6fa895aa8207d91b5cd58f32302c84'
check(git('show','-s','--format=%P',merge).split()==['78510469ba31e8fa917057a69977aa783e5a696b',head], 'merge parents')
check(all(git('rev-parse',k+'^{tree}')==tree for k in [head,merge]),'tree')
check(sha(review)=='43d12b62708f3a44d4efb1a2835b4f077555baa6fe20ce5a831024bbf62e78bf' and receipt['extended'] and receipt['commit']==head and receipt['tree']==tree, 'review')
check(receipt['zipSha256']==digest==sha(archive)==sha(root/'dist'/archive.name),'independent ZIP')
ev=root/'evidence/fv-006e'
files={p.relative_to(ev).as_posix():sha(p) for p in ev.rglob('*') if p.is_file()}
check(receipt['evidence']==files,'evidence')
with ZipFile(delivery/'FV-006E-Review.zip') as bundle:
    for row in bundle.read('SHA256SUMS').decode().splitlines():
        expected,member=row.split('  ')
        check(sha256(bundle.read(member)).hexdigest()==expected,member)
    check(bundle.read(review.name)==review.read_bytes(),'detached review')
    check(all(bundle.read('evidence/fv-006e/'+name)==(ev/name).read_bytes() for name in files),'bundle evidence')
    prior=json.loads(bundle.read('FV-006E-Checks.json'))
    check(prior['head']==head and prior['tree']==tree and prior['zipSha256']==digest,'candidate checks')
    check(prior['reviewSha256']==sha(review),'prior binding')
    check({j['id'] for j in prior['jobs']}=={j['id'] for j in hosted['candidateRun']['jobs']},'prior job IDs')
for name,expected in [('pages',2),('flight',14),('candidateRun',14)]:
    r=hosted[name]
    check(len(r['jobs'])==expected and r['run']['conclusion']=='success','workflow '+name)
    check(all(j['conclusion']=='success' and False not in j.values() for j in r['jobs']),'step '+name)
pages=hosted['pages']
artifact=pages['artifact']
check(artifact['workflow_run']['head_sha']==merge==hosted['merge'] and hosted['zipSha256']==digest,'hosted ref')
check(artifact['id']==int(pages['artifactId']) and artifact['digest']=='sha256:'+pages['artifactDigest'],'Pages binding')
with ZipFile(archive) as z:
    expected={n.removeprefix('Free-Vector/'):z.read(n) for n in z.namelist()}
if len(sys.argv)>3:
    path=Path(sys.argv[3])
    check(sha(path)==pages['artifactDigest'],'Pages wrapper checksum')
    with ZipFile(path) as z, tarfile.open(fileobj=BytesIO(z.read('artifact.tar'))) as site:
        fileset=[m for m in site if not m.isdir()]
        check(len(fileset)==len(expected) and all(m.isfile() for m in fileset),'Pages file types')
        check({m.name.removeprefix('./'):site.extractfile(m).read() for m in fileset}==expected,'Pages payload')
    print('PASS  archive and Pages payload, every member byte-identical')
print('PASS  candidate, merge, tree, extended review, '+str(len(files))+' evidence files and both 14-job runs')
