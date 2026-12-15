# SPDX-License-Identifier: Apache-2.0
"""Guard against relabelled histories, lost controls and inflated performance claims."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from qualify_jump import (HELM, ROOT, UPDATED, accepted_helm, check_corpora, check_performance,
                          check_references, read, sha, verify_helm_tools)


class JumpEvidence(unittest.TestCase):
    def test_owner_and_original_hardware_boundaries(self):
        original = accepted_helm()
        check_references()
        high = read(HELM, 'candidate-1080')
        check_performance(high, original)
        for change in (dict(mean60Fps='PASS'), dict(softwareRequested=False),
                       dict(zipSha256='1'*64), dict(frames=high['frames']+1)):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, 'software measurement'):
                check_performance(dict(high, **change), original)

    def test_original_and_replaced_programs(self):
        record = read(HELM, 'qualification')
        for name in UPDATED:
            record['tools'][name] = sha(ROOT/'scripts'/name)
        verify_helm_tools(record)
        for name in ('qualify_helm.py', 'package_offline.py', 'verify_evidence.py', 'helm-courses.js'):
            changed = deepcopy(record)
            changed['tools'][name] = '0'*64
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'tool binding'):
                verify_helm_tools(changed)

    def test_missing_directions_or_unearned_histories(self):
        # Deliberately synthetic boundary fixture, independent of the hosted capture.
        stars = dict(status='PASS', systems=3, worlds=7, connections=4, frameCases=4000,
                     hops=8000, rejected=100, maxPosition=1e-12, maxVelocity=1e-12, maxForward=1e-15,
                     routeCases=1000, sha256='a'*64)
        flight = dict(format='free-vector.jump-flight.v1', hz=120, approaches=1000,
                      histories=1000, arrivals=1000, receipts=1000, heavy=250, sha256='b'*64,
                      peaceful=300, escorts=100, convoyLosses=120, discoveries=200,
                      largestReceipt=8191, maxExitError=1e-12,
                      routes={'reach>lyra': 250, 'lyra>reach': 250, 'lyra>veil': 250, 'veil>lyra': 250},
                      crossings=dict(accepted=400, direction=100, speed=100, clearance=100,
                                     alignment=100, angle=100, duplicate=100))
        books = dict(format='free-vector.jump-ledger.v1', status='PASS', economicHistories=1000,
                     restorationHistories=1000, shipments=1200, refused=1000, legacy=3,
                     cancellations=150, freight=1100, courier=900, losses=250, escorts=300,
                     writes=2000, reopened=1000, sha256='c'*64)
        check_corpora(stars, flight, books)
        wrong = flight['routes'].copy()
        wrong['reach>veil'] = wrong.pop('veil>lyra')
        for index, change in [
            (0, dict(frameCases=3999)), (0, dict(worlds=6)), (0, dict(sha256='bad')),
            (0, dict(rejected=0)), (0, dict(maxVelocity=1e-9)), (0, dict(maxForward=float('nan'))),
            (1, dict(routes=wrong)), (1, dict(arrivals=999)), (1, dict(receipts=1001)),
            (1, dict(heavy=0)), (1, dict(heavy=501)), (1, dict(approaches=999)),
            (1, dict(approaches=1001)), (1, dict(maxExitError=1e-8)), (1, dict(largestReceipt=8192)),
            (1, dict(peaceful=800)), (1, dict(convoyLosses=0)),
            (1, dict(crossings=dict(flight['crossings'], duplicate=0, accepted=500))),
            (2, dict(economicHistories=999, restorationHistories=1001)),
            (2, dict(economicHistories=1001, restorationHistories=999)),
            (2, dict(reopened=0)), (2, dict(refused=False)), (2, dict(courier=899)),
            (2, dict(cancellations=0)), (2, dict(legacy=1001))
        ]:
            rows = [stars, flight, books]
            rows[index] = dict(rows[index], **change)
            with self.subTest(change=change), self.assertRaises(ValueError):
                check_corpora(*rows)
