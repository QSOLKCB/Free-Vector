# SPDX-License-Identifier: Apache-2.0
"""Counterexamples for the independent packaged voyage verifier."""
from copy import deepcopy
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from verify_jump_voyage import LEGS, check_plane, compare_voyages


class JumpVoyage(unittest.TestCase):
    def test_aperture_is_swept_and_requires_clearance(self):
        # At 120 Hz a 240 m/s flight covers two metres per tick. Both
        # endpoints remain near the plane even for the rejected witnesses.
        crossing = dict(previous=[0, 0, -4999], pos=[0, 0, -5001],
                        vel=[0, 0, -240], q=[0, 0, 0, 1])
        check_plane(crossing)
        changes = [
            ('direction', dict(previous=[0, 0, -4998], pos=[0, 0, -4999])),
            ('direction', dict(previous=crossing['pos'], pos=crossing['previous'], vel=[0, 0, 240])),
            ('unswept', dict(previous=[0, 0, -4950])),
            ('rim', dict(previous=[347, 0, -4999], pos=[347, 0, -5001])),
            ('orientation', dict(q=[0, 0, 0, 2])),
            ('approach', dict(q=[0, 1, 0, 0])),
            ('approach', dict(pos=[0, 0, -5002], vel=[0, 0, -360])),
            ('approach', dict(pos=[1, 0, -5001], vel=[120, 0, -240])),
        ]
        for reason, change in changes:
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, reason):
                check_plane({**crossing, **change})

    def test_station_ingress_has_its_own_speed_limit(self):
        dock = dict(previous=[0, 0, -0.5], pos=[0, 0, 0.5], vel=[0, 0, 120], q=[0, 1, 0, 0])
        check_plane(dock, dock=True)
        with self.assertRaisesRegex(ValueError, 'mooring'):
            check_plane(dict(dock, pos=[0, 0, 1.5], vel=[0, 0, 240]), dock=True)

    def test_independent_runs_must_agree_even_if_observed_at_different_frames(self):
        # Minimal already-verified comparison inputs. The live browser and
        # Bun replay separately validate the full receipts and their contents.
        leg = dict(last={'tick': 3000}, inputs=[], site=None, to='reach', assisted=True, samples=100)
        first = dict(zipSha256='a'*64, source='b'*64, imports=['b'*64], freshProfiles=['a', 'b'],
                     commands=[['enter', 'depart']], receipts=[dict(credits=300)], journals={'home': 'c'*64},
                     legs={key: deepcopy(leg) for key in LEGS})
        with TemporaryDirectory() as folder:
            a, b = Path(folder)/'one', Path(folder)/'two'
            a.mkdir()
            b.mkdir()
            (a/'voyage.json').write_text(json.dumps(first))
            with self.assertRaisesRegex(ValueError, 'same profile'):
                compare_voyages(a, a)
            second = deepcopy(first)
            second['freshProfiles'] = ['c', 'd']
            second['legs']['return']['samples'] += 1
            (b/'voyage.json').write_text(json.dumps(second))
            compare_voyages(a, b)
            for field in ('commands', 'receipts', 'journals'):
                (b/'voyage.json').write_text(json.dumps(dict(second, **{field: []})))
                with self.subTest(field=field), self.assertRaisesRegex(ValueError, field):
                    compare_voyages(a, b)
            second['legs']['return']['last']['tick'] += 1
            (b/'voyage.json').write_text(json.dumps(second))
            with self.assertRaisesRegex(ValueError, 'return last'):
                compare_voyages(a, b)
