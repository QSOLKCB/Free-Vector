# SPDX-License-Identifier: Apache-2.0
"""Audit a real packaged game and internally consistent repacks."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from package_offline import PREFIX, manifest, verify_archive
from release_audit import ARCHIVE, audit, check_text


class ReleaseAudit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        folder = TemporaryDirectory()
        cls.addClassCleanup(folder.cleanup)
        cls.path = Path(folder.name) / ARCHIVE
        subprocess.run([sys.executable, str(ROOT/'scripts/package_offline.py'), '--output', folder.name],
                       check=True, stdout=subprocess.PIPE)
        with ZipFile(cls.path) as archive:
            cls.originals = {i: archive.read(i) for i in archive.infolist()}

    def test_detached_report_is_reproducible(self):
        report = json.loads(subprocess.check_output([sys.executable, str(ROOT/'scripts/release_audit.py'),
                                                     str(self.path)]))
        self.assertEqual(report, audit(self.path))
        self.assertEqual(report['status'], 'PASS')
        self.assertEqual(report['zipSha256'], sha256(self.path.read_bytes()).hexdigest())
        self.assertEqual(report['members'], {i.filename: sha256(data).hexdigest()
                                             for i, data in self.originals.items()})
        self.assertIn('src/first-flight.js', report['modules'])
        self.assertNotIn('src/replay.js', report['modules'])

    def test_consistent_repack_rejected(self):
        # Recompute both checksum layers. The existing ZIP rules pass, so each
        # rejection below must be made by the independent release audit.
        for file, old, new, error in [
            ('START-HERE.txt', b'OFFLINE GAMES', b'OMITTED', 'donor notice'),
            ('index.html', b"default-src 'none'", b"default-src *", 'CSP'),
            ('index.html', b'</head>', b'<link rel="preconnect" href="//example.invalid"></head>',
             'resource reference'),
            ('index.html', b'</body>', b'<!-- private draft --></body>', 'rebuild mismatch'),
        ]:
            with self.subTest(file=file, error=error), TemporaryDirectory() as desk:
                path = Path(desk) / ARCHIVE
                files = {i.filename.removeprefix(PREFIX): data for i, data in self.originals.items()}
                del files['SHA256SUMS']
                self.assertIn(old, files[file])
                files[file] = files[file].replace(old, new, 1)
                files['SHA256SUMS'] = manifest(files)
                with ZipFile(path, 'w') as z:
                    for info in self.originals:
                        z.writestr(info, files[info.filename.removeprefix(PREFIX)])
                path.with_suffix('.zip.sha256').write_bytes(manifest({ARCHIVE: path.read_bytes()}))
                self.assertEqual(verify_archive(path), sha256(path.read_bytes()).hexdigest())
                with self.assertRaisesRegex(ValueError, error):
                    audit(path)

    def test_static_indicators(self):
        check_text('Wake · They sent a corvette to fetch a box?')
        for value, label in [
            ('fetch (resource)', 'network API'), ('navigator.sendBeacon(path)', 'network API'),
            ('https://example.invalid/file', 'nonlocal URL'),
            ('window.__fvBenchmark = {}', 'development code'),
            ('{"format":"fv.independent.v2"}', 'saved pilot'),
            ('password = "synthetic"', 'credential marker'),
            ('/home/pilot/draft/', 'private path'),
        ]:
            with self.subTest(label=label), self.assertRaisesRegex(ValueError, label):
                check_text(value)
