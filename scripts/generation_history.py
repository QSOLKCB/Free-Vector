# SPDX-License-Identifier: Apache-2.0
"""Audit Generation I evidence through the accepted Observatory head.

The normal check uses only a shallow checkout. --git additionally resolves
historical commits, trees, merge parents and tracked evidence objects locally.
Neither mode builds games or treats a package receipt as a fresh ZIP hash.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = '8c31ae5ffaa435d0aee188bea00bb603fadcba733eeb6dcb3267345fa071ac05'
# The later verifier changed exactly one historical record. The game ZIP
# stayed identical, so it cannot by itself identify the approved source.
OBSERVATORY = {
    'earlier': dict(
        candidate='55c09336538ca107864511ffbf65be73f67f85e2',
        tree='a07f95df89e73ca8a68055e8c49000000982e468',
        merged=None,
        history='b60bd7cd426a420f0e3fea26a0c2a4ca4024584ac67504b84a3155a633a3abd4',
        reviewSha256='5e372cc251a61298aadcb2efab7383a30a0cca216cca3874aec3fe91ca5d3edc',
        reproduction='17ac2360d2dbf64f47c228d194c9c55ba3e1c4f1c5d67e2e35a72031ee8b4d52'),
    'merged': dict(
        candidate='76b28a68b0c6bb62738dfc26a977b7717ff7b161',
        tree='5c2c3716eab14a6c41c7c22cfc60788336797c58',
        merged='abf92a86c5c7c47817291d512cdc473445f75891',
        history='6239ae18756f3a7f51e3e26455ac17276fd4e98fce31adf3650bf3c4607e645a',
        reviewSha256='2df7f6797167ed65eef8bcfdda6e5b5391d8bbf91af6d5f50cf1a85720ef8678',
        reproduction='5ad2026a23bffc02fb1e8b17b8c4ceb01dd7c2e2c28741662758892bb7701dab'),
}
# PR #2 only enabled Pages. PR #8 has a detached review but no baseline.json.
PILOT_MERGE = 'd9ba1b4ddd5b8ae69f9c6ebeae6f2653416ad668'
SERIES = ('', 'fv-002', 'fv-003', 'fv-004', 'fv-004b', 'fv-005', 'fv-005b',
          'planetary-skies', 'fv-005c', 'fv-005d', 'fv-006', 'fv-006a', 'fv-006b',
          'fv-006c', 'fv-006d', 'fv-006d-hf1', 'fv-006e', 'fv-007', 'fv-008', 'fv-009')


def require(value, reason):
    if not value:
        raise ValueError(reason)


def fingerprint(files):
    lines = ''.join(f'{files[p]}  evidence/{p.as_posix()}\n' for p in sorted(files))
    return sha256(lines.encode()).hexdigest()


def inventory(folder):
    files = {}
    for path in folder.rglob('*'):
        rel = path.relative_to(folder)
        require(not path.is_symlink(), f'symbolic link in evidence {rel}')
        if rel.parts[0] not in {'fv-010', 'fv-011', 'fv-012'} and path.is_file():
            files[rel] = sha256(path.read_bytes()).hexdigest()
    digest = fingerprint(files)
    match = [label for label, ref in OBSERVATORY.items() if ref['history'] == digest]
    require(len(files) == 1778 and len(match) == 1, 'changed historical evidence')
    return files, match[0]


def directory(files, base):
    return {p.relative_to(base).as_posix(): digest for p, digest in files.items()
            if (base in p.parents if base.parts else p.parent == base)}


def review_manifest(files, base, data):
    members = directory(files, base)
    require(members == data['evidence'], f'incomplete or altered manifest for {base}')
    if 'evidenceSha256' in data:
        # The superseded captures were originally under fv-009, without first-run/.
        original = Path(base.parts[0])
        require(fingerprint({original/name: digest for name, digest in members.items()})
                == data['evidenceSha256'], f'evidence digest for {base}')
        later = SERIES[SERIES.index(original.name):]
        require(fingerprint({p: digest for p, digest in files.items() if p.parts[0] not in later})
                == data['historySha256'], f'prior history for {base}')
    return {base/name for name in members}


def receipts(folder, files, version):
    packages = {}
    qualifications = {}
    measurements = {}
    for path in files:
        if path.name == 'SHA256SUMS':
            entries = (folder/path).read_text().splitlines()
            local = directory(files, path.parent)
            del local[path.name]
            require(sorted(entries) == sorted(f'{digest}  {name}' for name, digest in local.items()),
                    f'performance inventory {path}')
            measurements[path.as_posix()] = len(local)
        if path.name == 'qualification.json':
            record = json.loads((folder/path).read_bytes())
            if 'files' in record:
                local = directory(files, path.parent)
                del local[path.name]
                require(local == record['files'], f'qualification inventory {path}')
                qualifications[path.as_posix()] = len(local)
        if path.name.endswith('.zip.sha256'):
            digest, name = (folder/path).read_text().split()
            require(path.name == name + '.sha256' and digest not in packages,
                    f'package receipt {path}')
            packages[digest] = (path.parent, name)

    final = Path('fv-010/foundation/FV-009-Review.json')
    current = OBSERVATORY[version]['reviewSha256']
    require(sha256((folder/final).read_bytes()).hexdigest() == current, 'Observatory review')
    reviews = sorted(p for p in files if p.name.lower().endswith(('-review.json', '-merge.json'))) + [final]
    covered = set()
    records = []
    for path in reviews:
        review = json.loads((folder/path).read_bytes())
        base, name = packages[review['zipSha256']]
        require(name == review['archive'], f'archive name {path}')
        matched = review_manifest(files, base, review)
        covered.update(matched)
        records.append(dict(path=path.as_posix(), sha256=files.get(path, current),
                            commit=review['commit'], tree=review['tree'], directory=base.as_posix(),
                            zipSha256=review['zipSha256'], entries=len(matched)))
    legacy = {p for p in files if p.parts[0] in SERIES[1:5] or len(p.parts) == 1}
    require(len(records) == 25 and len(qualifications) == 8 and len(measurements) == 2
            and len(legacy) == 241 and set(files) - covered == legacy,
            'historical review coverage')
    return packages, records, len(covered), qualifications, measurements


def check_observatory(data, version):
    ref = OBSERVATORY[version]
    require(all(data[k] == ref[k] for k in ('candidate', 'tree', 'merged', 'reviewSha256'))
            and data['zipSha256'] == PACKAGE and data['decision'] == 'PASS'
            and data['owner'] == 'Trent Slade'
            and data['baseline'] == 'FV-009' and data['milestone'] == 'FV-010'
            and data['hardware'] == dict(gpu='NOT RUN', peripherals='NOT RUN', endurance='NOT RUN'),
            'Observatory owner decision or hardware scope')


def compare_observatory(folder, files, version):
    base = folder/'fv-010/foundation'
    earlier = base/'earlier/decision.json'
    require(sha256(earlier.read_bytes()).hexdigest() ==
            '134ea386fd4da12128ac9658ddb16408f8f2d9cbb17ce4c3e53b5b2041f31acd',
            'earlier owner decision')
    check_observatory(json.loads(earlier.read_bytes()), 'earlier')
    members = {}
    for label, ref in OBSERVATORY.items():
        root = base/label
        review = (root/'FV-009-Review.json').read_bytes()
        reproduction = (root/'FV-009-Reproduction.json').read_bytes()
        require(sha256(review).hexdigest() == ref['reviewSha256']
                and sha256(reproduction).hexdigest() == ref['reproduction'], f'{label} receipts')
        data, replay = json.loads(review), json.loads(reproduction)
        # Reconstruct both historical sets without overwriting the original.
        snapshot = files.copy()
        snapshot[Path('fv-009/qualification.json')] = sha256((root/'FV-009-qualification.json').read_bytes()).hexdigest()
        require(fingerprint(snapshot) == ref['history'], f'{label} qualification')
        review_manifest(snapshot, Path('fv-009'), data)
        require(data['commit'] == ref['candidate'] and data['tree'] == ref['tree']
                and data['zipSha256'] == PACKAGE and replay['byteIdentical']
                and all(replay[k] == data[k] for k in ('commit', 'tree', 'zipSha256', 'evidenceSha256')),
                f'{label} reproduction')
        members[label] = replay['members']
    require(members['earlier'] == members['merged'] and len(members['merged']) == 5,
            'Observatory package members')
    return dict(approvedSource=version, matchedMembers=5, changedEvidence=['fv-009/qualification.json'],
                receipts=OBSERVATORY)


def catalogue(folder, packages, reviews, version):
    rows = []
    for pr, name, successor in zip([1, *range(3, 22)], SERIES, (*SERIES[1:], 'fv-010'), strict=True):
        path = Path(successor)/('FV-005B-Review.json' if pr == 8 else 'baseline.json')
        data = json.loads((folder/path).read_bytes())
        if pr == 21:
            check_observatory(data, version)
        digest = data['zipSha256']
        base, archive = packages[digest]
        require(base == Path(name), f'wrong archive for #{pr}')
        head = data['commit'] if pr == 8 else data['candidate']
        merge = PILOT_MERGE if pr == 8 else data.get('merged', data.get('merge'))
        if pr >= 7:
            refs = [r for r in reviews if r['commit'] == head and r['tree'] == data['tree']
                    and r['zipSha256'] == digest]
            expected = data.get('receiptSha256', data.get('reviewSha256'))
            require(refs and (not expected or any(r['sha256'] == expected for r in refs)),
                    f'detached candidate review for #{pr}')
        rows.append(dict(pr=pr, directory=base.as_posix(), candidate=head, tree=data['tree'],
                         merge=merge, archive=archive, zipSha256=digest, source=path.as_posix(),
                         decision={8:'NO SEPARATE PASS', 16:'HOTFIX ONLY'}.get(pr, data.get('decision'))))
    return rows


def git(*args):
    return subprocess.check_output(['git', '--no-replace-objects', *args], cwd=ROOT, text=True).strip()


def tracked_evidence(head):
    tracked = {}
    for entry in git('ls-tree', '-r', head, '--', 'evidence').splitlines():
        meta, path = entry.split('\t')
        tracked[path] = meta.split()[-1]
    return tracked


def git_audit(rows, reviews, files):
    # Check repository content by object ID, independent of the SHA-256 receipts.
    paths = ['evidence/' + p.as_posix() for p in sorted(files)]
    ids = subprocess.check_output(['git', 'hash-object', '--no-filters', '--stdin-paths'], cwd=ROOT,
                                  text=True, input='\n'.join(paths) + '\n').splitlines()
    working = dict(zip(paths, ids, strict=True))
    require(git('rev-parse', '--is-shallow-repository') == 'false', 'full Git history required')
    require(working == tracked_evidence(rows[-1]['candidate']), 'accepted evidence objects')
    change = 'evidence/fv-009/qualification.json'
    for label, ref in OBSERVATORY.items():
        require(git('rev-parse', ref['candidate'] + '^{tree}') == ref['tree'], f'{label} source')
        expected = working.copy()
        expected[change] = git('hash-object', '--no-filters', f'evidence/fv-010/foundation/{label}/FV-009-qualification.json')
        require(tracked_evidence(ref['candidate']) == expected, f'{label} evidence objects')
    merged = OBSERVATORY['merged']
    require(git('rev-parse', merged['merged'] + '^2') == merged['candidate']
            and git('rev-parse', merged['merged'] + '^{tree}') == merged['tree'], 'PR #21 merge')

    for row in rows:
        head, merge, tree = row['candidate'], row['merge'], row['tree']
        require(git('rev-parse', head + '^{tree}') == tree, f'candidate tree {head}')
        if merge:
            require(git('rev-parse', merge + '^2') == head and
                    git('rev-parse', merge + '^{tree}') == tree, f'merge parent or tree {merge}')
        prefix = 'evidence/' + row['directory'] + '/'
        expected = {p: oid for p, oid in working.items()
                    if (p.count('/') == 1 if row['pr'] == 1 else p.startswith(prefix))}
        tracked = {p: oid for p, oid in tracked_evidence(head).items()
                   if row['pr'] == 1 or p.startswith(prefix)}
        require(tracked == expected, f'tracked historical evidence {head}')
    for r in reviews:
        require(git('rev-parse', r['commit'] + '^{tree}') == r['tree'], f"review tree {r['path']}")
    return dict(candidateTrees=len(rows), mergeParents=sum(bool(r['merge']) for r in rows),
                reviewTrees=len(reviews), trackedFiles=len(working), observatoryMerge='PASS', status='PASS')


def audit(full=False):
    folder = ROOT/'evidence'
    files, version = inventory(folder)
    packages, reviews, covered, qualifications, measurements = receipts(folder, files, version)
    rows = catalogue(folder, packages, reviews, version)
    return dict(format='free-vector.generation-history.v1', historySha256=OBSERVATORY[version]['history'],
                observatory=compare_observatory(folder, files, version),
                historyFiles=len(files), reviewCount=len(reviews),
                manifestEntries=sum(r['entries'] for r in reviews), manifestPaths=covered,
                preManifestPaths=len(files)-covered, packageReceipts=len(packages),
                milestones=rows, reviews=reviews, qualificationInventories=qualifications,
                performanceInventories=measurements,
                git=git_audit(rows, reviews, files) if full else 'NOT RUN',
                scope='Historical evidence and package receipts through FV-009. No ZIP rebuild or hardware verdict.',
                status='PASS')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--git', action='store_true', help='also check historical Git objects and parents')
    print(json.dumps(audit(parser.parse_args().git), indent=2, sort_keys=True))
