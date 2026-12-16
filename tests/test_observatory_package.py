# SPDX-License-Identifier: Apache-2.0
"""Never promote an interrupted or unlike flight into a verified comparison."""
from copy import deepcopy
import json
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from qualify_observatory import FOLDER
from verify_observatory import (BUILD, check_measurements, check_render, check_smoke,
                                 check_voyage, read, runtime, verify_first_run)


class PackageObservatory(unittest.TestCase):
    def test_first_checkout_retains_problem_and_all_seals(self):
        verify_first_run(FOLDER)

    def test_recorded_identity_and_series_boundary(self):
        from qualify_release import archived_runtime, historical_runtime, MEASURED
        self.assertEqual(archived_runtime(), BUILD['runtimeSource'])
        self.assertEqual(historical_runtime(), MEASURED['runtimeSource'])
        from qualify_merchant import merchant_runtime
        self.assertEqual(merchant_runtime(), read(FOLDER.parent/'fv-011','audit')['runtimeSource'])
        from hashlib import sha256
        from observatory_contract import ROOT, sha
        old = FOLDER.parent/'fv-012'
        files = {'src/'+k:v for k,v in read(old,'qualification')['modules'].items()}
        files['index.html'] = '34b56499cf22d3f495864c2c7a4a8564f6ea62a1cf7d7f0c6a3f62db595f9385'
        files['style.css'] = 'b64ad547449627ab45140c4c1a55188fc032d3e5ddc769ab431a72eab6494f1c'
        files.update({p.relative_to(ROOT).as_posix():sha(p) for p in ROOT.glob('vendor/three/*.js')})
        digest = sha256(''.join(f'{files[k]}  {k}\n' for k in sorted(files)).encode()).hexdigest()
        self.assertEqual(digest, read(old,'audit')['runtimeSource'])
        self.assertEqual(runtime(), read(sorted((ROOT/'qualification').iterdir())[-1],'audit')['runtimeSource'])
        original = FOLDER/'performance'
        check_measurements(original)
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)/'copy'
            shutil.copytree(original,folder)
            row = folder/'trials/0000.json'
            row.write_bytes(row.read_bytes().replace(b'"FV-008"',b'"FV-009"'))
            with self.assertRaisesRegex(ValueError,'manifest'):
                check_measurements(folder)

    def test_identical_work_and_valid_timer_scopes(self):
        record = read(FOLDER,'render')
        host = read(FOLDER/'performance','run')['host']
        check_render(record,host)
        for key,value in [('tick',0),('copies',0),('buffer',[1280,720]),('timer','pending'),
                          ('splitMs',[-1,2,3]),('rgba','0'*64),('calls',0),('pos',[0,0,0])]:
            test = deepcopy(record)
            test['runs'][0]['rows'][0][key]=value
            with self.subTest(key=key), self.assertRaises(ValueError):
                check_render(test,host)

    def test_early_quit_cannot_qualify_and_repeat_cannot_pay(self):
        record = read(FOLDER,'voyage')
        check_voyage(record,BUILD['zipSha256'])
        for key,value in [('performance','PASS'),('clock','real'),('contextLosses',1),('careerAfter','0'*64)]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                check_voyage(dict(record, **{key:value}), BUILD['zipSha256'])
        falsified = deepcopy(record)
        legs = falsified['data']['transitions']
        payment = next(t['summary']['settlement'] for t in legs if t['summary']['id']=='station')
        payment['credits']+=payment['sale']
        with self.assertRaisesRegex(ValueError,'custody'):
            check_voyage(falsified, BUILD['zipSha256'])

    def test_warm_resources_are_reused(self):
        baseline = read(FOLDER,'cycles')
        check_voyage(baseline,BUILD['zipSha256'],3)
        for key in ('createBuffer','deleteTexture','loops','geometries','terrainCacheBytes'):
            test = deepcopy(baseline)
            test['checkpoints'][28]['draw'][key] += 1
            with self.subTest(key=key), self.assertRaisesRegex(ValueError,'resource growth'):
                check_voyage(test,BUILD['zipSha256'],3)

    def test_swapping_a_saved_mixer_for_a_flight_tier_is_detected(self):
        record = read(FOLDER,'voyage')
        record['checkpoints'][5]['audio']['backgroundLimit'] = 13
        with self.assertRaisesRegex(ValueError,'tier across transitions'):
            check_voyage(record,BUILD['zipSha256'])
        with TemporaryDirectory() as tmp:
            copy = Path(tmp)/'smoke'
            shutil.copytree(FOLDER/'observatory',copy)
            r = read(copy,'report')
            r['mixerLimits']['ultra'] = 6
            (copy/'report.json').write_text(json.dumps(r))
            with self.assertRaisesRegex(ValueError,'audio budget'):
                check_smoke(copy, BUILD['zipSha256'])

    def test_mixer_checks_use_the_recorded_sound_configuration(self):
        original = read(FOLDER,'voyage')
        for key, value in [('quality','high'), ('audio',False)]:
            with self.subTest(key=key):
                record = deepcopy(original)
                record['data']['config'][key] = value
                with self.assertRaisesRegex(ValueError,'tier across transitions'):
                    check_voyage(record,BUILD['zipSha256'])
        for active in (False, 'false'):
            with self.subTest(active=active):
                original['markers'][0]['audio']['active'] = active
                with self.assertRaisesRegex(ValueError,'tier across transitions'):
                    check_voyage(original,BUILD['zipSha256'])

    def test_one_second_probe_has_no_authority(self):
        path = FOLDER/'observatory'
        check_smoke(path, BUILD['zipSha256'])
        with TemporaryDirectory() as tmp:
            copy = Path(tmp)/'archive'
            shutil.copytree(path,copy)
            data = read(copy,'session')
            file = copy/'session.json'
            from hashlib import sha256
            report = read(copy,'report')
            for key, value in [('status','PASS'), ('quality','classic'), ('audio',False)]:
                with self.subTest(key=key):
                    altered = deepcopy(data)
                    row = altered['rows'][0]
                    target = row if key == 'status' else row['config']
                    target[key] = value
                    file.write_text(json.dumps(altered))
                    report['exportSha256']=sha256(file.read_bytes()).hexdigest()
                    (copy/'report.json').write_text(json.dumps(report))
                    with self.assertRaisesRegex(ValueError,'probe improperly qualified'):
                        check_smoke(copy,BUILD['zipSha256'])
