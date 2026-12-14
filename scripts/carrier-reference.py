# SPDX-License-Identifier: Apache-2.0
"""Run only the pinned INVARIANT carrier references in a temporary directory."""
import argparse
import hashlib
import json
import platform
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

PIN = 'eeaffa40ff2243c8350b72304ec45f6e3d502802'
TREE = '75714e3566b85a49fdf26d57e7172024df664985'
SOURCES = {
    'LICENSE': 'c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4',
    'docs/CARRIER-PRESERVATION.md': 'd1106f0eb55df9efe0406c7ad19cafc3bc9b0596218493c242e2fb7ec05eb6a0',
    'evidence/INV-016-017-observation.json': '3558a2f788a16c288e280c464d60a13c6a01ce34173e7a621d80bf577435879d',
    'invariants/INV-016.md': '7990f981f42d224ba5b6924df4406d60bab991ad1183253d66634bc8c5ebf1ad',
    'invariants/INV-017.md': 'a7f00c36d03810da5d55ac578ec9208fe79894c21cb9e988fa9bb644c8cf34eb',
    'invariants/inv016.py': 'a7cd6fb0dca8f992b4a1234e9afe551fa30b58821b91837ddd4e51f38086aac7',
    'invariants/inv017.py': '2d24d860df359f856031d9b05cd013f1bece3bba15871f545e78b3954ab4f344',
    'tests/test_inv016.py': '0300fd152d7ea5bb7cbe63ec875fbbddc24054320ad684649630b2f7f4f422fd',
    'tests/test_inv017.py': 'cac9e399d5516a079db6c19d9fb3602462938ca158fe0a8b977b2a36e1cabe97',
}
RUNNER = """
import json, sys, unittest
sys.path.insert(0, '.')
suite = unittest.defaultTestLoader.discover('tests', pattern='test_inv01[67].py')
names = [test.id() for module in suite for cls in module for test in cls]
result = unittest.TextTestRunner(verbosity=2).run(suite)
if not result.wasSuccessful() or result.skipped or result.testsRun != 8 or len(set(names)) != 8:
    sys.exit(1)
print(json.dumps(names))
"""


def reproduce(source, root):
    def git(*args):
        return subprocess.check_output(['git', '-C', source, *args])

    if git('rev-parse', PIN+'^{tree}').decode().strip() != TREE:
        raise ValueError('Unexpected donor tree')
    records = {}
    for name, expected in SOURCES.items():
        blob = git('rev-parse', PIN+':'+name).decode().strip()
        content = git('cat-file', 'blob', blob)
        digest = hashlib.sha256(content).hexdigest()
        if digest != expected or hashlib.sha1(f'blob {len(content)}\0'.encode()+content).hexdigest() != blob:
            raise ValueError('Unexpected donor content for '+name)
        records[name] = dict(blob=blob, sha256=digest)
        dest = root/name
        dest.parent.mkdir(exist_ok=True)
        dest.write_bytes(content)
    donor = json.loads((root/'evidence/INV-016-017-observation.json').read_text())
    if any(records[k]['blob'] != v for k, v in donor['source_git_blobs'].items()):
        raise ValueError('Donor observation references different files')
    # Each pinned suite checks the final case counts with assertEqual.
    tests = json.loads(subprocess.check_output([sys.executable, '-I', '-B', '-S', '-c', RUNNER], cwd=root))
    return dict(source='QSOLKCB/INVARIANT', license='Apache-2.0', commit=PIN, tree=TREE,
                files=records, scope='Isolated upstream reference only', python=platform.python_version(),
                result='PASS', tests=tests, counts=donor['counts'],
                upstreamNegativeRun=donor['negative_run'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Trusted local Git repository containing '+PIN)
    with TemporaryDirectory() as tmp:
        print(json.dumps(reproduce(parser.parse_args().source, Path(tmp)), indent=2))
