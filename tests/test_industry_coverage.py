# SPDX-License-Identifier: Apache-2.0
"""The industrial checks must reject different coverage with plausible totals."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from qualify_industry import FOLDER, baseline, check_industry, read


class IndustryCoverage(unittest.TestCase):
    def setUp(self):
        self.rows = [read(FOLDER, k) for k in ('prospect-corpus', 'industry', 'industrial-flight')]
        check_industry(*self.rows)

    def test_approved_history_including_loss_witnesses(self):
        self.assertEqual(baseline(), 'd70c8ee86f6efdf82047e92f7c9cdafe012c29eba25557c1329f8b49f3295e4e')

    def test_missing_or_relabelled_coverage_cannot_pass(self):
        for index, mutate in (
            (0, lambda g: g.update(loose=g['loose'] - 2)),
            (0, lambda g: g['byWorld'].update(iskra=143, cinder=145)),
            (1, lambda b: b['interruptions'].update(process=2999, flight=1001)),
            (1, lambda b: b['products'].update(array=0)),
            (2, lambda s: s['circuits'][0].update(hull=s['circuits'][1]['hull'])),
        ):
            rows = deepcopy(self.rows)
            mutate(rows[index])
            with self.assertRaises(ValueError):
                check_industry(*rows)
