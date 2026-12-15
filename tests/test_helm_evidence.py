# SPDX-License-Identifier: Apache-2.0
"""Keep the correction, counterexamples and unchanged references checkable."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from qualify_helm import (FOLDER, PREVIOUS, ROOT, UPDATED, courses, original, read,
                          sha, turns, verify_industry_tools)


class HelmEvidence(unittest.TestCase):
    def test_original_and_replacement_tools(self):
        self.assertEqual(original(), read(FOLDER, 'baseline')['zipSha256'])
        current = read(PREVIOUS, 'qualification')
        for name in UPDATED:
            current['tools'][name] = sha(ROOT / 'scripts' / name)
        verify_industry_tools(current)
        for key in ['verify_evidence.py', 'package_offline.py', 'qualify_industry.py']:
            changed = deepcopy(current)
            changed['tools'][key] = '0' * 64
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, 'tool binding'):
                verify_industry_tools(changed)

    def test_turns_preserve_references_and_bound_all_rates(self):
        old, new = [read(FOLDER, 'turns-' + suffix) for suffix in ('before', 'after')]
        turns(old, new)
        for hull, device, key in [('atlas', 'gamepad', 'left'), ('fighter', 'keyboard', 'right'),
                                  ('shrike', 'mouse30', 'right'), ('longhaul', 'mouse4', 'left'),
                                  ('resolute', 'gamepad', 'peakRadPerSecond')]:
            changed = deepcopy(new)
            changed['hulls'][hull][device][key] = 0
            with self.subTest(hull=hull), self.assertRaisesRegex(ValueError, hull):
                turns(old, changed)
        old['hulls']['shrike'] = new['hulls']['shrike']
        with self.assertRaisesRegex(ValueError, 'original clamp'):
            turns(old, new)

    def test_admission_limits_and_settlement(self):
        old, new = [read(FOLDER, 'courses-' + suffix) for suffix in ('before', 'after')]
        sweep = read(FOLDER, 'slip-sweep')
        courses(old, new, sweep)
        for field, value in [('closing', 0), ('closing', 201), ('drift', 200), ('lipMM', -1)]:
            changed = deepcopy(new)
            changed['launches'][0]['entry'][field] = value
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, 'slip crossing'):
                courses(old, changed, sweep)
        for field in ('writes', 'reopenedRetry', 'delta'):
            changed = deepcopy(new)
            changed['settlements'][0][field] += 1
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, 'single settlement'):
                courses(old, changed, sweep)
        with self.assertRaisesRegex(ValueError, 'approach coverage'):
            courses(old, new, dict(sweep, entries=1007))
        with self.assertRaisesRegex(ValueError, 'failure witnesses'):
            courses(new, new, sweep)
