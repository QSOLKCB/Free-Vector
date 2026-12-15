# SPDX-License-Identifier: Apache-2.0
"""Counterexamples for the packaged industrial voyage and its input replay."""
from copy import deepcopy
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
from verify_prospector import SOURCE, check_accounts, check_leg

FOLDER = ROOT / 'evidence/fv-006d/voyage'


class ProspectorEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.report = json.loads((FOLDER / 'voyage.json').read_bytes())

    def test_partial_transfer_and_misattributed_reserve(self):
        leg = self.report['legs']['orbital']
        receipt = self.report['receipts'][4]
        check_leg(leg, True, receipt)
        # A three-unit batch credited as one, discarding its two loose units.
        broken = deepcopy(leg)
        first_pickup = broken['transfers'][2]
        first_pickup['collected'] -= 2
        first_pickup['free'] += 2
        with self.assertRaisesRegex(ValueError, 'Scan, cut and collect'):
            check_leg(broken, True, receipt)
        # A perfectly balanced extraction from the wrong vein.
        broken, false_receipt = deepcopy(leg), deepcopy(receipt)
        false_action = false_receipt['entry']['action']
        false_action['mining']['lots'][0]['id'] = 'rock:v1/cinder/49619/11/-1/1'
        broken['action'] = false_action
        with self.assertRaisesRegex(ValueError, 'Deposit identity'):
            check_leg(broken, True, false_receipt)

    def test_per_material_balance_and_escrow(self):
        before = json.loads(SOURCE.read_bytes())['player']
        after = json.loads((FOLDER / 'surface.json').read_bytes())['player']
        records = self.report['receipts']
        check_accounts(records, before, after)
        switched = deepcopy(records)
        switched[4]['industry']['hold'] = {'iron': 8, 'steel': 1}
        with self.assertRaisesRegex(ValueError, 'Unbalanced iron'):
            check_accounts(switched, before, after)
        double = deepcopy(records)
        double[5]['market'] += double[5]['industry']['contract']['pay']
        with self.assertRaisesRegex(ValueError, 'Unbalanced payment'):
            check_accounts(double, before, after)

    def test_false_input_with_unchanged_receipts(self):
        # All observed positions and journal bytes remain intact. The command
        # trace must independently reproduce them, even before the first cut.
        replay = ['bun', 'scripts/prospector-replay.js']
        subprocess.run([*replay, FOLDER], cwd=ROOT, check=True)
        with TemporaryDirectory() as tmp:
            altered = deepcopy(self.report)
            mouse = next(i for i in altered['legs']['orbital']['inputs'] if i[1] == 'mouse')
            mouse[2] += 1 if mouse[2] < 160 else -1
            (Path(tmp) / 'voyage.json').write_text(json.dumps(altered))
            for stem in self.report['journals']:
                name = stem + '.json'
                (Path(tmp) / name).write_bytes((FOLDER / name).read_bytes())
            result = subprocess.run([*replay, tmp], cwd=ROOT, capture_output=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn(b'Route drift', result.stderr)
