# SPDX-License-Identifier: Apache-2.0
"""Mutations must fail even if aggregate cargo or pilot balances still add up."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from enterprise_inputs import ENTERPRISE_MODULES, ENTERPRISE_TOOLS
from qualify_enterprise import (BASELINE, FOLDER, PRIOR, ROOT, STUDIES, accepted_merchant, check_browser,
                                check_cost, check_decision, check_escort, check_geometry, check_histories, check_hosted, check_voyage, read, sha)
from qualify_merchant import verify_merchant_tools


class EnterpriseEvidence(unittest.TestCase):
    def test_progression_and_archived_jobs(self):
        self.assertEqual(accepted_merchant(), BASELINE['zipSha256'])
        decision = read(FOLDER,'baseline')
        for key in ('candidate','merged','tree','zipSha256','reviewSha256','owner','decision','scope'):
            with self.subTest(key=key), self.assertRaises(ValueError):
                check_decision(dict(decision, **{key:'different'}))
        for index in range(3):
            hosted = read(FOLDER/'foundation','hosted-011')
            hosted['checks'][index]['success'] -= 1
            with self.subTest(index=index), self.assertRaises(ValueError):
                check_hosted(hosted)

    def test_only_the_named_merchant_replacements_changed(self):
        prior = read(PRIOR,'qualification')
        current = deepcopy(prior)
        for key, folder, changed in [('tools','scripts',ENTERPRISE_TOOLS),('modules','src',ENTERPRISE_MODULES)]:
            current[key] = {name:sha(ROOT/folder/name) for name in prior[key]}
            self.assertEqual({name for name,v in current[key].items() if v != prior[key][name]}, changed)
        verify_merchant_tools(current)
        for key, names in [('tools',ENTERPRISE_TOOLS),('modules',ENTERPRISE_MODULES),('files',{'merchant-voyage.json'})]:
            for name in names:
                with self.subTest(name=name), self.assertRaises(ValueError):
                    verify_merchant_tools(dict(current,**{key:{**current[key],name:'0'*64}}))

    def test_refuse_missing_coverage_and_inconsistent_terminals(self):
        studies = [read(FOLDER,'enterprise-'+s) for s in STUDIES[:3]]
        check_histories(*studies)
        for index, fields in enumerate([['ownership','finance','migration'],['productionHistories','warehouseHistories'],
                                        ['histories','delivered','recovered']]):
            for field in fields:
                changed = deepcopy(studies)
                changed[index][field] -= 1
                with self.subTest(field=field), self.assertRaises(ValueError):
                    check_histories(*changed)
        for path in [(1,'batches','steel'),(1,'longRun','shifts'),(1,'longRun','fees'),
                     (2,'totals','paid'),(2,'totals','lost'),(2,'examples','buy','stockAfter'),
                     (2,'examples','sale','carrier'),(2,'examples','recalled','returned')]:
            changed = deepcopy(studies)
            leaf = changed
            for key in path[:-1]:
                leaf = leaf[key]
            value = leaf[path[-1]]
            leaf[path[-1]] = value+1 if type(value) is int else 'different'
            with self.subTest(path=path), self.assertRaises(ValueError):
                check_histories(*changed)

    def test_ownership_postings_batches_and_delivery(self):
        route = read(FOLDER,'enterprise-voyage')
        check_voyage(route)
        for path in [('rows',3,'entry','enterprise','change','to'),('rows',10,'ticket','rev'),
                     ('rows',10,'entry','delta'),('rows',14,'entry','enterprise','postings',0,'delta'),
                     ('rows',15,'entry','enterprise','batches',1,'id'),('rows',16,'after','day'),
                     ('rows',18,'after','funds'),('rows',-2,'entry','enterprise','postings',0,'ref'),
                     ('delivery','stockAfter'),('delivery','paid'),('delivery','carrier'),('statement','revenue'),
                     ('negatives','unescorted','loss','refund'),('duplicates',),('restored',0,'sha256')]:
            record = deepcopy(route)
            leaf = record
            for key in path[:-1]:
                leaf = leaf[key]
            value = leaf[path[-1]]
            leaf[path[-1]] = value+1 if type(value) is int else 'different'
            with self.subTest(path=path), self.assertRaises(ValueError):
                check_voyage(record)

    def test_browser_rejects_old_package_or_incomplete_restore(self):
        record, audit = read(FOLDER,'enterprise-browser'), read(FOLDER,'audit')
        identity = audit['zipSha256'], audit['members']['Free-Vector/index.html']
        check_browser(record,*identity)
        for field,value in [('zipSha256',BASELINE['zipSha256']),('runtimeSha256','0'*64),
                            ('offline',False),('physical','PASS'),('checks',record['checks'][:-1]),
                            ('agreement',dict(record['agreement'],qty=2)), ('unexpectedRequests',['external'])]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                check_browser(dict(record, **{field:value}), *identity)

    def test_paired_cost_and_geometry_experiments_reject_substitutions(self):
        cost = read(FOLDER,'enterprise-cost')
        check_cost(cost)
        for key, value in [('after','0'*64), ('simulationMs',float('inf')), ('mode','registered'), ('ticks',1910)]:
            changed = deepcopy(cost)
            changed['trials'][0][key] = value
            with self.subTest(key=key), self.assertRaises(ValueError):
                check_cost(changed)
        cost['medians']['producing']['checkpointBytes'] += 1
        with self.assertRaises(ValueError):
            check_cost(cost)
        geometry = read(FOLDER/'geometry','geometry')
        check_geometry(geometry)
        for key, field in [('metrics','calls'), ('flight','tick'), ('deltaFromMerchant','textures')]:
            changed = deepcopy(geometry)
            changed['trials']['leased']['frames']['1150'][key][field] += 1
            with self.subTest(key=key), self.assertRaises(ValueError):
                check_geometry(changed)

    def test_keyboard_crossing_uses_the_same_ledger_and_shows_cleared_escrow(self):
        record = read(FOLDER, 'voyage-browser')
        source = dict(commit=record['sourceCommit'], tree=record['sourceTree'])
        args = (read(FOLDER, 'enterprise-voyage'), read(FOLDER, 'audit'), source)
        check_escort(record, *args)
        for path,value in [(('accounts','IN ESCROW'), '-0 cr'), (('arrival','delta'), 2300),
                           (('arrival','action','guard','exit',0), 1516), (('cleanRestores',1,'rev'), 402),
                           (('bookedSha256',), '0'*64), (('allPlayerFieldsEqual',), False)]:
            changed = deepcopy(record)
            leaf = changed
            for key in path[:-1]:
                leaf = leaf[key]
            leaf[path[-1]] = value
            with self.subTest(path=path), self.assertRaises(ValueError):
                check_escort(changed, *args)
