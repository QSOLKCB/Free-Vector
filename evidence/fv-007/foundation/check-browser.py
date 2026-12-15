# SPDX-License-Identifier: Apache-2.0
"""Run from the PR #18 merge with a directory containing fresh jump/ and heavy/ captures."""
import json
import sys
from hashlib import sha256
from pathlib import Path

sys.path.insert(0, str(Path('scripts').resolve()))
from qualify_jump import FOLDER, verify_heavy
from verify_jump_voyage import verify_jump_voyage, compare_voyages

def read(path):
    return json.loads(path.read_bytes())

def check(ok, label):
    if not ok:
        raise ValueError(label)

def digest(path):
    return sha256(path.read_bytes()).hexdigest()

out = Path(sys.argv[1])
host = read(Path(__file__).with_name('Hosted.json'))
package = digest(Path('dist/Free-Vector-v0.6.5-Offline.zip'))
check(package == host['zipSha256'], 'offline digest')
verify_jump_voyage(out/'jump', package)
for reference in ('jump', 'repeat'):
    compare_voyages(FOLDER/reference, out/'jump')
verify_heavy(out/'heavy', package)
historical = read(FOLDER/'heavy/heavy.json')
current = read(out/'heavy/heavy.json')
check(set(historical['freshProfiles']).isdisjoint(current['freshProfiles']), 'same heavy browser profile')
for key in ('commands', 'receipts', 'moorings', 'imports'):
    check(historical[key] == current[key], 'heavy mismatch in ' + key)
for label, record in current['aborts'].items():
    check(record['sha256'] == historical['aborts'][label]['sha256'], 'different checkpoint after ' + label)
report = dict(commit=host['merge'], tree=host['tree'], zipSha256=package,
              scope='Packaged offline Chromium replay. Synthetic controls and software renderer. No hardware claim.')
for folder, name in [('jump', 'voyage'), ('heavy', 'heavy')]:
    path = out/folder/(name+'.json')
    data = read(path)
    report[folder] = dict(
        status=data['status'], chromium=data['chromium'], renderer=data['renderer'],
        viewport=data['viewport'], quality=data['quality'], browserErrors=data['errors'],
        unexpectedRequests=data['unexpectedRequests'], receiptSha256=digest(path),
        profiles=data['freshProfiles'], commands=len(data['commands']),
        transactions=[{k:r[k] for k in ('revision', 'credits', 'system', 'station', 'sha256')}
                      for r in data['receipts']], screenshots=data['screenshots'])
    for key in ('journals', 'aborts', 'moorings'):
        if key in data:
            report[folder][key] = data[key]
print(json.dumps(report, indent=2, ensure_ascii=False, allow_nan=False))
