# SPDX-License-Identifier: Apache-2.0
"""Checks that also run in a one-commit CI checkout without a remote."""
from pathlib import Path
import json
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
import generation_history as history


class GenerationHistory(unittest.TestCase):
    def test_portable_report_matches_the_record(self):
        with patch.object(history, 'git', side_effect=AssertionError('requires history')):
            report = history.audit()
        saved = (history.ROOT/'evidence/fv-010/history.json').read_text()
        self.assertEqual(json.dumps(report, sort_keys=True, indent=2) + '\n', saved)
        self.assertEqual(report['git'], 'NOT RUN')
        self.assertEqual(report['historyFiles'], 1778)
        self.assertEqual(report['manifestPaths'], 1537)
        self.assertEqual(report['preManifestPaths'], 241)
        self.assertEqual(report['reviewCount'], 25)
        self.assertEqual(report['manifestEntries'], 2548)
        self.assertEqual(sum(report['qualificationInventories'].values()), 1116)
        self.assertEqual(sorted(report['performanceInventories'].values()), [73, 73])
        self.assertEqual(report['packageReceipts'], 22)
        rows = {row['pr']: row for row in report['milestones']}
        self.assertEqual(list(rows), [1, *range(3, 22)])
        for pr, expected in [(5, 'ACCEPTED BASELINE'), (8, 'NO SEPARATE PASS'),
                             (9, 'PASS'), (16, 'HOTFIX ONLY'), (17, 'PASS'), (21, 'PASS')]:
            self.assertEqual(rows[pr]['decision'], expected)
        source = report['observatory']['approvedSource']
        self.assertEqual(rows[21]['candidate'], history.OBSERVATORY[source]['candidate'])
        self.assertEqual(rows[21]['zipSha256'], history.PACKAGE)

    def test_changed_observatory_receipt_cannot_borrow_the_earlier_decision(self):
        root = history.ROOT/'evidence/fv-010/foundation'
        earlier = json.loads((root/'earlier/decision.json').read_bytes())
        merged = json.loads((root/'merged/FV-009-Review.json').read_bytes())
        self.assertEqual(earlier['zipSha256'], merged['zipSha256'])
        self.assertNotEqual(earlier['candidate'], merged['commit'])
        self.assertNotEqual(earlier['tree'], merged['tree'])
        with self.assertRaisesRegex(ValueError, 'owner decision'):
            history.check_observatory(earlier, 'merged')
        with self.assertRaisesRegex(ValueError, 'owner decision'):
            history.check_observatory(dict(earlier, candidate=merged['commit'], tree=merged['tree']), 'merged')

    def test_superseded_reviews_remain_separate(self):
        report = json.loads((history.ROOT/'evidence/fv-010/history.json').read_bytes())
        versions = {r['directory']: r for r in report['reviews']}
        for current, old, count in [('fv-006b', 'fv-006b-5358eb1', 64),
                                    ('fv-009', 'fv-009/first-run', 119)]:
            self.assertNotEqual(versions[current]['zipSha256'], versions[old]['zipSha256'])
            self.assertEqual(versions[old]['entries'], count)

    def test_reject_changed_scope_or_head(self):
        data = json.loads((history.ROOT/'evidence/fv-010/baseline.json').read_bytes())
        version = 'merged' if data['merged'] else 'earlier'
        with self.assertRaisesRegex(ValueError, 'owner decision'):
            history.check_observatory(data, 'earlier' if version == 'merged' else 'merged')
        for key in ('candidate', 'tree', 'zipSha256', 'reviewSha256', 'owner', 'decision',
                    'merged', 'hardware', 'baseline', 'milestone'):
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, 'owner decision'):
                history.check_observatory(dict(data, **{key: 'altered'}), version)

    def test_manifest_rejects_omissions_aliases_additions_and_changed_content(self):
        base = Path('fv-007')
        files = {base/'a': 'x', base/'sub/b': 'y', Path('fv-006/a'): 'x'}
        good = {'a': 'x', 'sub/b': 'y'}
        self.assertEqual(history.review_manifest(files, base, dict(evidence=good)),
                         {base/'a', base/'sub/b'})
        for bad in [{'a': 'x'}, {'../fv-006/a': 'x', 'sub/b': 'y'},
                    dict(good, extra='z'), dict(good, a='z')]:
            with self.subTest(bad=bad), self.assertRaisesRegex(ValueError, 'manifest'):
                history.review_manifest(files, base, dict(evidence=bad))

    def test_nested_digests_use_the_original_location(self):
        first = Path('fv-009/first-run')
        earlier = {Path('fv-008/a'): 'x'}
        later = {Path('fv-009/b'): 'y'}
        files = {**earlier, first/'b': 'y', Path('fv-009/b'): 'z'}
        review = dict(evidence={'b': 'y'}, evidenceSha256=history.fingerprint(later),
                      historySha256=history.fingerprint(earlier))
        self.assertEqual(history.review_manifest(files, first, review), {first/'b'})
        for key in ('evidenceSha256', 'historySha256'):
            with self.subTest(key=key), self.assertRaises(ValueError):
                history.review_manifest(files, first, dict(review, **{key: '0'*64}))
