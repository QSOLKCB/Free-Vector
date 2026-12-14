# SPDX-License-Identifier: Apache-2.0
"""Counterexamples against the physical and accounting oracles."""
from copy import deepcopy
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/'scripts'))
from verify_capital import check_sortie
from verify_fleet_ledger import settlement

FOLDER = ROOT/'evidence/fv-006c/voyages'


def load(stem):
    return json.loads((FOLDER/(stem+'.json')).read_bytes())


class FleetEvidence(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.sorties = load('voyages')['voyages']

    def test_remote_dock_and_tangent(self):
        for name, original in self.sorties.items():
            heavy = name=='captain'
            check_sortie(original, heavy)
            for axis in (0, 2):
                trip = deepcopy(original)
                dock, won = trip['final']['log'][-2:]
                shift = dock['radius']-dock['craftRadius']+1e-6 if axis==0 else 5
                for point in (dock['previous'],dock['pos'],won['pos']):
                    point[axis] += shift if axis==2 or dock['pos'][0]>=dock['gate'][0] else -shift
                with self.assertRaises(ValueError):
                    check_sortie(trip, heavy)

    def test_cosmetic_engine_and_duplicate_recovery(self):
        for mode in ('impaired','salvage'):
            trip = deepcopy(self.sorties['wing'])
            entry = next(e for e in trip['final']['log'] if e['type']==mode)
            if mode=='impaired':
                entry['limit'] = entry['normalLimit']
            else:
                trip['final']['salvage'].append(entry['id'])
            with self.assertRaises(ValueError):
                check_sortie(trip, False)

    def test_conservation_cannot_identify_a_payer(self):
        before, after = load('fitted'), load('captain-paid')
        settlement(before, after, 'captain-paid', self.sorties)
        markets = after['player']['markets']
        markets['cinderEast']['credits'] += 1
        markets['cinderWest']['credits'] -= 1
        with self.assertRaises(ValueError):
            settlement(before, after, 'captain-paid', self.sorties)
