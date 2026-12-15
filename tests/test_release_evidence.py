# SPDX-License-Identifier: Apache-2.0
"""The same archive can have different approvals. Keep both history and live evidence bound."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from contextlib import redirect_stdout
from io import StringIO
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from qualify_release import (FOLDER, MEASURED, PRIOR, UPDATED, VIEWS, check_hosted, check_profiles,
                             read, verify_observatory_tools, sha, ROOT)
from verify_observatory import check_smoke, check_voyage


class ReleaseEvidence(unittest.TestCase):
    def test_stage_regeneration_writes_same_seal_without_swallowing_output(self):
        import observatory
        run = read(PRIOR/'performance','run')
        stream = StringIO()
        with TemporaryDirectory() as tmp, redirect_stdout(stream), patch.object(observatory,'reports',return_value={}):
            folder = Path(tmp)
            observatory.seal(folder,run,quiet=True)
            self.assertEqual(stream.getvalue(),'')
            expected = (folder/'SHA256SUMS').read_bytes()
            observatory.seal(folder,run)
            self.assertIn('SHA256SUMS',stream.getvalue())
            self.assertEqual(expected,(folder/'SHA256SUMS').read_bytes())

    def test_hosted_rejects_wrong_revision_incomplete_or_unbuilt(self):
        record = read(FOLDER/'foundation','FV-009-Hosted')
        check_hosted(record)
        for name in ('pull','main','pages'):
            for field, value in [('commit',False), ('package',False), ('conclusion','skipped')]:
                bad = deepcopy(record)
                row = next(j for j in bad[name]['jobs'] if j['name'] != 'deploy')
                row[field] = value
                with self.subTest(name=name, field=field), self.assertRaisesRegex(ValueError, 'PR 21'):
                    check_hosted(bad)
            with self.assertRaisesRegex(ValueError, 'PR 21'):
                check_hosted(dict(record,**{name:dict(record[name],head='0'*40)}))

    def test_portable_exports_match_the_specific_history(self):
        record = read(FOLDER,'profiles')
        digest = MEASURED['zipSha256']
        index = read(FOLDER,'audit')['members']['Free-Vector/index.html']
        check_profiles(record,digest,index)
        for n in range(8):
            for key in ('inputSha256','secondSha256','credits','revision','ending'):
                bad = deepcopy(record)
                bad['transfers'][n][key] = 'forged'
                with self.subTest(n=n,key=key), self.assertRaises(ValueError):
                    check_profiles(bad,digest,index)
        for key,value in [('zipSha256','0'*64),('runtimeSha256','0'*64),('offline',False),
                          ('unexpectedRequests',['outside']),('transfers',record['transfers'][:-1])]:
            with self.subTest(field=key), self.assertRaises(ValueError):
                check_profiles(dict(record,**{key:value}),digest,index)

    def test_predecessor_tools_and_simulation_are_still_checked(self):
        prior = read(PRIOR,'qualification')
        current = deepcopy(prior)
        for group,folder,changed in [('tools','scripts',UPDATED),('modules','src',VIEWS)]:
            actual = {k:sha(ROOT/folder/k) for k in prior[group]}
            self.assertEqual({k for k,v in actual.items() if prior[group][k] != v}, changed)
            current[group] = actual
        verify_observatory_tools(current)
        for name in ('main.js','capital-hulls.js','galactic-log.js','sovereignty.js'):
            bad = deepcopy(current)
            bad['modules'][name] = '0'*64
            with self.subTest(module=name), self.assertRaises(ValueError):
                verify_observatory_tools(bad)

    def test_controlled_lifecycle_cannot_become_a_performance_pass(self):
        digest = MEASURED['zipSha256']
        check_smoke(FOLDER/'observatory',digest)
        cycles = read(FOLDER,'cycles')
        check_voyage(cycles,digest,3)
        with self.assertRaises(ValueError):
            check_voyage(dict(cycles,performance='PASS'),digest,3)
        cycles['data']['config']['audio'] = False
        with self.assertRaisesRegex(ValueError,'tier across transitions'):
            check_voyage(cycles,digest,3)
