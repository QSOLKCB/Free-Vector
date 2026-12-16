#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Rebuild HEAD away from the working directory. Bind the executable voyages and studies."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from subprocess import check_output, run
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from release_audit import ROOT, ARCHIVE, VERSION, audit

SERIES = {'1.3.0': ('013','command'), '1.4.0': ('014','colony'),
          '1.5.0': ('015','region'), '2.0.0': ('020','frontier')}
BASE = '93c2b8939e3be42958e03889e1b2180c3753c623'


def git(*args):
    return check_output(['git',*args],cwd=ROOT,text=True).strip()


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def commit_identity():
    head, tree, *parents = git('log','-1','--format=%H %T %P').split()
    # Keep the existing receipt field and Git's ordered, complete parent list.
    return head, tree, ' '.join(parents)


def verify(path, out, extended):
    head, tree, parent = commit_identity()
    if git('status','--porcelain') or git('diff','--name-only',BASE,head,'--','evidence'):
        raise ValueError('Require clean source and original evidence')
    n, current = SERIES[VERSION]
    folder = ROOT/'qualification'/n
    report = audit(path)
    if report != json.loads((folder/'audit.json').read_bytes()) or (
            folder/(ARCHIVE+'.sha256')).read_text() != f'{digest(path)}  {ARCHIVE}\n':
        raise ValueError('Archive, source or pin mismatch')
    out.mkdir(parents=True,exist_ok=True)
    identity = dict(commit=head,tree=tree,parent=parent,version=VERSION,zipSha256=digest(path))
    with TemporaryDirectory() as tmp:
        checkout = Path(tmp)/'source'
        git('worktree','add','--detach','--quiet',str(checkout),head)
        try:
            run([sys.executable,'-B','scripts/package_offline.py'],cwd=checkout,check=True)
            twin = checkout/'dist'/ARCHIVE
            if twin.read_bytes()!=path.read_bytes() or ZipFile(twin).testzip():
                raise ValueError('Independent reconstruction failed')
            result = dict(**identity,independentSha256=digest(twin),bytes=twin.stat().st_size,status='PASS')
            (out/f'FV-{n}-Reproduction.json').write_text(json.dumps(result,indent=2)+'\n')
        finally:
            git('worktree','remove',str(checkout))
    if extended:
        for num, suite in SERIES.values():
            for study in ('histories','voyage'):
                name = suite+'-'+study
                cmd = ['bun','scripts/'+name+'.js']
                if study=='voyage' and suite==current:
                    cmd.append(str((out/'Pilot.json').resolve()))
                actual = check_output(cmd,cwd=ROOT)
                if actual!=(ROOT/'qualification'/num/(name+'.json')).read_bytes():
                    raise ValueError('Reference divergence in '+name)
                (out/(name+'.json')).write_bytes(actual)
            if num==n:
                break
    files = {f.relative_to(ROOT).as_posix():digest(f) for f in sorted((ROOT/'qualification').glob('*/*'))}
    record = dict(**identity,status='PASS',extended=extended,audit=report,records=files,
                  historicalEvidence=git('rev-parse',head+':evidence'),hardware='NOT RUN',owner='PENDING')
    (out/f'FV-{n}-Qualification.json').write_text(json.dumps(record,indent=2)+'\n')
    print('PASS',identity)


if __name__=='__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('zip',type=Path)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--extended',action='store_true')
    args=parser.parse_args()
    verify(args.zip,args.out,args.extended)
