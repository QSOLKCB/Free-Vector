# SPDX-License-Identifier: Apache-2.0
"""Counterexamples to altered approvals, incomplete branch coverage and mixed packages."""
from copy import deepcopy
from pathlib import Path
import json
import shutil
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from qualify_sovereignty import (ARCHIVE, FOLDER, JUMP, ROOT, UPDATED, accepted_jump, check_campaign_browser,
                                 check_histories, check_tactical, read, sha, verify_decision, verify_jump_tools)


class SovereignEvidence(unittest.TestCase):
    def test_scope_and_previous_evidence(self):
        self.assertEqual(accepted_jump(), ARCHIVE)
        baseline = read(FOLDER, 'baseline')
        for field in ('candidate', 'merged', 'tree', 'zipSha256', 'reviewSha256', 'owner', 'decision'):
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, 'owner decision'):
                verify_decision(dict(baseline, **{field:'altered'}))
        for field in baseline['hardware']:
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, 'hardware scope'):
                verify_decision(dict(baseline, hardware=dict(baseline['hardware'], **{field:'PASS'})))

    def test_previous_checks_keep_every_unmodified_binding(self):
        current = read(JUMP, 'qualification')
        for name in UPDATED:
            current['tools'][name] = sha(ROOT/'scripts'/name)
        verify_jump_tools(current)
        for field, name in [('tools','qualify_jump.py'), ('tools','package_offline.py'),
                            ('modules','stellar.js'), ('files','jump/voyage.json')]:
            modified = deepcopy(current)
            self.assertIn(name, modified[field])
            modified[field][name] = '0'*64
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'tool binding'):
                verify_jump_tools(modified)

    def test_campaign_coverage(self):
        # Synthetic minima only. The extended verifier regenerates all executions.
        observation = dict(status='PASS', progression=1000, economic=1000, failed=1000,
                           restored=1000, branches=729, endings=dict(mutual=243,office=243,bond=243),
                           format='free-vector.sovereignty.corpus.v1', seed=0x7007a5,
                           distinctPathsWithCrew=1000, rewards=18000, duplicateRefusals=36000,
                           awards=dict(min=100,max=12000), overridden=246, profiles=[350,350,300],
                           interrupted=dict(campaignStart=250,campaignAccept=250,campaignDecline=250,campaignFlight=250),
                           closedJournalChain='a'*64, interruptionChain='b'*64, decisionChain='c'*64)
        check_histories(observation)
        for field in ('progression', 'economic', 'failed', 'restored'):
            for value in (999, 1000.0, True):
                with self.subTest(field=field, value=value), self.assertRaises(ValueError):
                    check_histories(dict(observation, **{field:value}))
        for values in [dict(status='FAIL'), dict(branches=728), dict(branches=729.0),
                       dict(rewards=18001), dict(interrupted={'campaignStart':1000}), dict(overridden=0),
                       dict(decisionChain='bad'), dict(duplicateRefusals=35999), dict(profiles=[500,500,0]),
                       dict(endings={'a':400,'b':300,'c':28}), dict(endings={'a':400,'b':329}),
                       dict(endings={'a':400,'b':329,'c':0}), dict(endings={'a':400,'b':328,'c':True})]:
            with self.subTest(values=values), self.assertRaises(ValueError):
                check_histories(dict(observation, **values))

    def test_tactical_route_rejections(self):
        matrix = read(FOLDER, 'tactical-flight')
        check_tactical(matrix)
        for hull, op, kit in [('shrike','cs01',''), ('resolute','cs09',''),
                              ('longhaul','cs10',''), ('kestrel','cs01','turret+shield')]:
            modified = deepcopy(matrix)
            modified['rows'][0][:3] = hull, op, kit
            with self.subTest(hull=hull, op=op), self.assertRaisesRegex(ValueError, 'coverage'):
                check_tactical(modified)
        for name in ('deck','slip','durationTicks','peaceful','withWing','maxTicks'):
            altered = deepcopy(matrix)
            altered['stats'][name] += 1
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'flight counts'):
                check_tactical(altered)

    def test_unbound_or_duplicate_browser_capture(self):
        # A deliberately synthetic report over three known JPEG fixtures.
        with TemporaryDirectory() as temp:
            out = Path(temp)
            shots = {}
            for image in ('menu.jpg', 'cockpit.jpg', 'map.jpg'):
                shutil.copyfile(JUMP/image, out/image)
                shots[image] = sha(out/image)
            saves = {name:name*64 for name in 'abc'}
            practice = dict(before=saves['a'], after=saves['a'], ticks=100)
            decision = dict(before='d'*64, after='e'*64, choiceId='cs03-mutual')
            report = dict(status='PASS', offline=True, zipSha256=ARCHIVE, errors=[], unexpectedRequests=[],
                          keyboard=True, controller=True, mouse=True, endings=['a','b','c'], screenshots=shots,
                          restored=saves, practice=practice, decision=decision)

            def validate(**values):
                (out/'browser.json').write_text(json.dumps(dict(report, **values)), encoding='utf-8')
                check_campaign_browser(out, ARCHIVE, saves)

            validate()
            for change in [dict(offline=False), dict(zipSha256='a'*64), dict(errors=['page error']),
                           dict(unexpectedRequests=['unexpected']), dict(mouse=False), dict(controller=1),
                           dict(restored=dict(saves, a=saves['b'])),
                           dict(practice=dict(practice, after=saves['b'])), dict(practice=dict(practice, ticks=0)),
                           dict(decision=dict(decision, before='e'*64)), dict(decision=dict(decision, choiceId='')),
                           dict(keyboard=False), dict(endings=['a','b','b']), dict(endings=['a','b']),
                           dict(endings=['a','b','c','c']), dict(screenshots={}),
                           dict(screenshots={**shots,'../escape.jpg':'a'*64})]:
                with self.subTest(change=change), self.assertRaises(ValueError):
                    validate(**change)
            (out/'menu.jpg').write_bytes(b'altered')
            with self.assertRaisesRegex(ValueError, 'screenshot'):
                validate()
