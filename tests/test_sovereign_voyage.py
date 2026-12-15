# SPDX-License-Identifier: Apache-2.0
"""Counterexamples at the campaign, flight and physical archive boundaries."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from verify_sovereign_voyage import (ROOT, SOURCE, CONTROL, read, extraction,
                                     verify_campaign, verify_route)

FOLDER = ROOT/'evidence/fv-007/playthroughs'


class CampaignVoyage(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.saved = read(FOLDER/'mutual-pilot.json')
        cls.route = read(FOLDER/'mutual.json')['rows']
        cls.summary = read(FOLDER/'index.json')['endings']['mutual']
        cls.original = read(ROOT/SOURCE)
        cls.controls = read(ROOT/CONTROL)['legs']

    def verify(self, rows=None, saved=None):
        verify_route('mutual', saved or self.saved, rows or self.route, self.summary,
                     self.original, self.controls)

    def test_every_ending_returns_to_paid_commerce(self):
        verify_campaign(FOLDER)

    def test_command_vessel_requires_real_swept_slip(self):
        row = next(row for row in self.route if row['input'].get('op') == 'cs14' and row['events'])
        event = row['events'][-1]
        vessel = row['after']['vessel']
        extraction(event, vessel)
        for why, patch in [
            ('carrier or slip', dict(dock='watch/ark')),
            ('direction', dict(previous=event['pos'])),
            ('speed', dict(velocity=[0, 0, 200001])),
            ('unswept', dict(velocity=[0, 0, 1000])),
            ('rim', dict(target=[event['target'][0]+280000, *event['target'][1:]])),
        ]:
            with self.subTest(reason=why), self.assertRaisesRegex(ValueError, why):
                extraction(dict(event, **patch), vessel)

    def test_failed_sortie_and_repeated_economy_are_unrewarded(self):
        for why, target in [('checkpoint changed', 'failed'), ('trust conservation', 'fund'),
                            ('balance', 'credits')]:
            rows = deepcopy(self.route)
            if target == 'failed':
                next(row for row in rows if row['failure'])['sha256'] = '0'*64
            else:
                rows[-1]['after'][target] += 1
            with self.subTest(target=target), self.assertRaisesRegex(ValueError, why):
                self.verify(rows=rows)

    def test_changed_command_and_foreign_evidence_are_refused(self):
        rows = deepcopy(self.route)
        flight = next(row for row in rows if row['input'].get('attempt') == 'extract')
        flight['entry']['action']['proof']['tape'] = '00000VVVVV_V_0'
        with self.assertRaisesRegex(ValueError, 'guided control tape'):
            self.verify(rows=rows)
        saved = deepcopy(self.saved)
        saved['player']['sovereignty']['evidence'][0]['state'] = 'cs03-bond'
        with self.assertRaisesRegex(ValueError, 'evidence disclosure'):
            self.verify(saved=saved)
        saved = deepcopy(self.saved)
        saved['player']['sovereignty']['ending'] = 'office'
        with self.assertRaisesRegex(ValueError, 'wrong or incomplete resolution'):
            self.verify(saved=saved)

    def test_reused_mining_and_jump_inputs_are_physically_bound(self):
        rows = deepcopy(self.route)
        next(r for r in rows if r['input'].get('site','') and r['input']['kind']=='flight')['input']['edges'].pop()
        with self.assertRaisesRegex(ValueError, 'historical mining'):
            self.verify(rows=rows)
        rows = deepcopy(self.route)
        jump = next(r for r in rows if r['input']['kind'] == 'jump' and r['input']['to'] == 'veil')
        sample = jump['entry']['action']['receipt']['samples']['gate']
        sample['previous'] = sample['pos']
        with self.assertRaisesRegex(ValueError, 'jump sweep'):
            self.verify(rows=rows)
