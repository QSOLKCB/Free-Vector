# SPDX-License-Identifier: Apache-2.0
"""Reject plausible but altered Academy observations, without starting a browser."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from verify_helmsman import verify_helm_before, verify_helmsman

FOLDER = ROOT / 'evidence/fv-006d-hf1/helm'


class HelmsmanEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report = json.loads((FOLDER / 'helm.json').read_bytes())
        cls.digest = (FOLDER.parent / 'Free-Vector-v0.6.4-HF1-Offline.zip.sha256').read_text().split()[0]

    def test_preserve_cancellations_and_recover_all_hulls(self):
        verify_helm_before(FOLDER.parent / 'helm-before',
                           'be62b5c0da37f7a68f491ebbe8e83516f59d92b2425531075f562b0d0e93e5e0')
        verify_helmsman(FOLDER, self.digest)

    def test_assistance_must_survive_noise_until_an_unbroken_return(self):
        for name, reason in [('dropout', 'guidance'), ('incorrect range', 'departure distance'),
                             ('jump', 'discontinuity'), ('missing pulse', 'noise exposure')]:
            with self.subTest(name=name):
                report = deepcopy(self.report)
                flight = report['flights']['longhaul']
                stage = next(row for row in flight['samples'] if row['inbound'])
                if name == 'dropout':
                    stage['assist'] = None
                elif name == 'incorrect range':
                    stage['clearance'] += 1
                elif name == 'jump':
                    stage['pos'][0] += 1000
                else:
                    pulse = next(row for row in flight['commands'] if row[1:] == ['stick', .23])
                    pulse[2] = 0
                with self.assertRaisesRegex(ValueError, reason):
                    verify_helmsman(FOLDER, self.digest, report)

    def test_debrief_must_match_a_single_physical_crossing(self):
        for name in ('overspeed', 'duplicate', 'outward', 'drift', 'on plane'):
            with self.subTest(name=name):
                report = deepcopy(self.report)
                flight = report['flights']['longhaul']
                dock = flight['log'][-2]
                if name == 'duplicate':
                    flight['log'].insert(-1, deepcopy(dock))
                else:
                    if name == 'on plane':
                        dock['previous'][2] = dock['gate'][2]
                    else:
                        # Keep the per-tick displacement and speed consistent.
                        dock['vel'] = {'overspeed': [0, 0, 201], 'drift': [150, 0, 125],
                                       'outward': [0, 0, -100]}[name]
                        dock['previous'] = [x - v / 120 for x, v in zip(dock['pos'], dock['vel'], strict=True)]
                flight['final']['log'] = deepcopy(flight['log'])
                reason = 'single recovery' if name == 'duplicate' else 'slip velocity or crossing'
                with self.assertRaisesRegex(ValueError, reason):
                    verify_helmsman(FOLDER, self.digest, report)
