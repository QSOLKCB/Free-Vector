# SPDX-License-Identifier: Apache-2.0
"""Negative controls on temporary copies only. Run from the clean Jump Gate merge."""
import json, shutil, sys, tempfile
from pathlib import Path
sys.path.insert(0, str(Path('scripts').resolve()))
from verify_jump_voyage import compare_voyages
from qualify_jump import verify_heavy

root = Path(sys.argv[1])
cases = [
    ('jump', 'voyage', 'receipts', lambda d: d['receipts'][4].update(credits=999999)),
    ('heavy', 'heavy', 'abort changed checkpoint', lambda d: d['aborts']['transit'].update(sha256='0'*64))
]
for key, name, rejection, modify in cases:
    with tempfile.TemporaryDirectory() as temp:
        path = Path(temp)/key
        shutil.copytree(root/key, path)
        file = path/(name+'.json')
        data = json.loads(file.read_bytes())
        def verify():
            if key == 'jump':
                compare_voyages(Path('evidence/fv-006e/jump'), path)
            else:
                verify_heavy(path, data['zipSha256'])
        verify()
        modify(data)
        file.write_text(json.dumps(data), encoding='utf-8')
        try:
            verify()
        except (ValueError, AssertionError, RuntimeError, SystemExit) as e:
            if rejection not in str(e):
                raise
            print('Rejected altered record', str(e))
        else:
            raise ValueError('alteration passed ' + key)
