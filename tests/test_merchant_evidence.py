# SPDX-License-Identifier: Apache-2.0
"""The v1.1 review must independently detect false custody and package claims."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from enterprise_inputs import SHARED_MODULES
from merchant_inputs import MERCHANT_MODULES, MERCHANT_TOOLS
from qualify_merchant import (BASELINE, FOLDER, PRIOR, ROOT, accepted_release, check_browser, check_decision,
                              check_cost, check_histories, check_voyage, read, sha)
from qualify_release import verify_release_tools


class MerchantEvidence(unittest.TestCase):
    def test_preserved_release_is_bound_to_the_progression_decision(self):
        self.assertEqual(accepted_release(),BASELINE['zipSha256'])
        decision = read(FOLDER,'baseline')
        for field in ['candidate','tree','merged','zipSha256','reviewSha256','decision','owner','humanPlaythrough']:
            with self.subTest(field=field), self.assertRaisesRegex(ValueError,'scope'):
                check_decision(dict(decision,**{field:'different'}))
        with self.assertRaises(ValueError):
            check_decision(dict(decision, hardware=dict(decision['hardware'],gpu='PASS')))

    def test_replacements_still_bind_exact_files_and_the_frozen_record(self):
        old = read(PRIOR,'qualification')
        current = deepcopy(old)
        for key,folder,changes in [('modules','src',SHARED_MODULES | MERCHANT_MODULES | {'observatory-ui.js'}),
                                  ('tools','scripts',MERCHANT_TOOLS)]:
            current[key] = {k:sha(ROOT/folder/k) for k in old[key]}
            self.assertEqual({k for k in old[key] if old[key][k] != current[key][k]},changes)
        verify_release_tools(current)
        for key,names in [('modules',SHARED_MODULES | MERCHANT_MODULES | {'sovereignty.js','observatory-ui.js'}),
                          ('tools',MERCHANT_TOOLS | {'release-professions.js'}),
                          ('files',{'grand-voyage/voyage.json','performance/SHA256SUMS'})]:
            for name in names:
                with self.subTest(name=name), self.assertRaisesRegex(ValueError,'binding'):
                    verify_release_tools(dict(current,**{key:{**current[key],name:'0'*64}}))

    def test_refuse_smaller_or_disjoint_experiments(self):
        studies = [read(FOLDER,'merchant-'+suffix) for suffix in ['corpus','actors','migrations']]
        check_histories(*studies)
        for i,fields in enumerate([['contracts','shipments','equivalence'],
                                   ['histories','lanes','passages','peak'],
                                   ['histories','interrupted','restored','duplicate','conflicts','prefix']]):
            for key in fields:
                bad = deepcopy(studies)
                bad[i][key] -= 1
                with self.subTest(field=key), self.assertRaises(ValueError):
                    check_histories(*bad)

        for key,value in [('days',4095),('peakActive',29),('peakRecent',34),('maxBytes',40001)]:
            bad = deepcopy(studies)
            bad[0]['logical'][key] = value
            with self.subTest(field=key), self.assertRaisesRegex(ValueError,'residency'):
                check_histories(*bad)

    def test_reconcile_quantities_money_actors_and_journal(self):
        witness = read(FOLDER,'merchant-voyage')
        check_voyage(witness)
        for path in [('rows',1,'entry','delta'),('deliveries',0,'stockAfter'),('deliveries',1,'carrier'),
                     ('deliveries',0,'paid'),('deliveries',0,'salvage'),('rows',4,'flight','actors',0,'phase'),
                     ('cancelled','receipt','refund'),('unattended','recovered','parent'),
                     ('unattended','loss','salvage'),('unattended','loss','paid'),
                     ('passageDelivery','stockAfter'),('passageDelivery','carrier'),
                     ('rows',-3,'flight','convoy','exit','tick'),
                     ('restored',0,'sha256'),('duplicates',),('ticks',),('openingSha256',)]:
            bad = deepcopy(witness)
            target = bad
            for name in path[:-1]:
                target = target[name]
            original = target[path[-1]]
            target[path[-1]] = original+1 if type(original) is int else 'diverged'
            with self.subTest(path=path), self.assertRaises(ValueError):
                check_voyage(bad)

    def test_browser_proof_links_the_physical_leg_and_both_manifests(self):
        data = read(FOLDER,'merchant-browser')
        audited = read(FOLDER,'audit')
        expected = audited['zipSha256'], audited['members']['Free-Vector/index.html']
        check_browser(data,*expected)
        for field,value in [('zipSha256','0'*64),('runtimeSha256','0'*64),('physical','PASS'),('offline',False),
                            ('checks',data['checks'][:-1]),('settled',[data['settled'][0]]*2)]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                check_browser(dict(data,**{field:value}),*expected)
        data['legs']['delivery']['premature'] = True
        with self.assertRaisesRegex(ValueError,'crossing'):
            check_browser(data,*expected)

    def test_projection_cost_rejects_missing_or_divergent_replays(self):
        source = read(FOLDER,'merchant-cost')
        check_cost(source)
        for field,value in [('ticks',1912), ('mode','ordinary'), ('peak',0), ('settled','0'*64),
                            ('receipt','1'*64), ('totalMs',float('inf')), ('settlementMs',1000)]:
            record = deepcopy(source)
            for t in record['trials']:
                if t['mode'] == 'visible':
                    t[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                check_cost(record)
        with self.assertRaises(ValueError):
            check_cost(dict(source,trials=source['trials'][:-1]))
