# SPDX-License-Identifier: Apache-2.0
"""Negative controls for the v18 to v19 review boundary."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from qualify_observatory import (ARCHIVE, FOLDER, MODULES, ROOT, SPECTACLE, TOOLS, accepted_spectacle,
                                 check_failures, check_hosted, read, sha, verify_decision, verify_spectacle_tools)


class FlightObservatoryEvidence(unittest.TestCase):
    def test_exact_review_and_limited_acceptance(self):
        self.assertEqual(accepted_spectacle(), ARCHIVE)
        base = read(FOLDER, 'baseline')
        for key in ('candidate', 'merged', 'tree', 'zipSha256', 'reviewSha256', 'owner', 'decision',
                    'baseline', 'milestone'):
            with self.subTest(field=key), self.assertRaisesRegex(ValueError, 'owner decision'):
                verify_decision(dict(base, **{key:'altered'}))
        for key in base['hardware']:
            with self.subTest(field=key), self.assertRaisesRegex(ValueError, 'hardware scope'):
                verify_decision(dict(base, hardware=dict(base['hardware'], **{key:'PASS'})))

    def test_candidate_merge_and_pages_are_separately_required(self):
        foundation = FOLDER/'foundation'
        hosted = read(foundation, 'FV-008-Postmerge')
        index = read(foundation, 'FV-008-Reproduction')['members']['Free-Vector/index.html']
        check_hosted(hosted, index)
        for key in ('head', 'merge', 'tree', 'zipSha256', 'reviewJSON', 'reviewZip', 'parents'):
            with self.subTest(field=key), self.assertRaisesRegex(ValueError, 'PR #20'):
                check_hosted(dict(hosted, **{key:'altered'}), index)
        for workflow in ('prChecks', 'postMerge', 'pages'):
            for key in ('commit', 'package', 'conclusion', 'steps'):
                changed = deepcopy(hosted)
                changed[workflow]['jobs'][0][key] = False
                with self.subTest(workflow=workflow, field=key), self.assertRaisesRegex(ValueError, 'hosted jobs'):
                    check_hosted(changed, index)
            changed = deepcopy(hosted)
            changed[workflow]['jobs'].pop()
            with self.assertRaisesRegex(ValueError, 'hosted jobs'):
                check_hosted(changed, index)
            for key in ('replay', 'observations'):
                changed = deepcopy(hosted)
                flight = next(j for j in changed[workflow]['jobs'] if j['name'] in ('flight', 'build'))
                flight[key] = []
                with self.subTest(workflow=workflow, field=key), self.assertRaisesRegex(ValueError, 'hosted replay'):
                    check_hosted(changed, index)
        with self.assertRaisesRegex(ValueError, 'Pages deployment'):
            check_hosted(hosted, '0'*64)

    def test_failure_history_stays_visible(self):
        comparison = read(SPECTACLE/'performance', 'comparison')
        check_failures(comparison)
        for key in ('prior007', 'baseline', 'baselineRepeat', 'candidate'):
            for change in (dict(mean60Fps='PASS'), dict(fps=60)):
                with self.subTest(row=key, change=change), self.assertRaisesRegex(ValueError, 'historical High'):
                    check_failures(dict(comparison, **{key:dict(comparison[key], **change)}))
        fleet = comparison['fleet']
        with self.assertRaisesRegex(ValueError, 'Retro fleet'):
            check_failures(dict(comparison, fleet=fleet[:-1]))
        with self.assertRaisesRegex(ValueError, 'Retro fleet'):
            check_failures(dict(comparison, fleet=[dict(fleet[0], observed60Fps='PASS'), *fleet[1:]]))

    def test_historical_runtime_and_only_named_replacements(self):
        current = read(SPECTACLE, 'qualification')
        for name in TOOLS:
            current['tools'][name] = sha(ROOT/'scripts'/name)
        for name in MODULES:
            current['modules'][name] = sha(ROOT/'src'/name)
        verify_spectacle_tools(current)
        with self.assertRaisesRegex(ValueError, 'tool binding'):
            verify_spectacle_tools(dict(current, runtimeSource='0'*64))
        for field, names in [('tools', TOOLS | {'spectacle-traces.js'}),
                             ('modules', MODULES | {'showcase.js', 'career.js', 'spectacle-audio.js'}),
                             ('files', {'traces.json', 'http.json', 'performance/candidate-1080.json'})]:
            for name in names:
                self.assertIn(name, current[field])
                altered = dict(current, **{field:{**current[field], name:'0'*64}})
                with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'tool binding'):
                    verify_spectacle_tools(altered)
