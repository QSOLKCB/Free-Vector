# SPDX-License-Identifier: Apache-2.0
"""Negative controls for the FV-008 review and historical source handoff."""
from copy import deepcopy
import json
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from qualify_sovereignty import JUMP, UPDATED, verify_jump_tools
from qualify_spectacle import (ARCHIVE, CAMPAIGN, FOLDER, ROOT, RUNTIME, TOOLS, VIEWS, accepted_campaign,
                               check_hosted, check_http, read, sha, verify_campaign_tools, verify_decision)
from verify_evidence import verify_browser


class SpectacleEvidence(unittest.TestCase):
    def test_foundation_and_scope(self):
        self.assertEqual(accepted_campaign(), ARCHIVE)
        base = read(FOLDER, 'baseline')
        for key in ('candidate', 'merged', 'tree', 'zipSha256', 'reviewSha256', 'owner', 'decision',
                    'baseline', 'milestone'):
            with self.subTest(key=key), self.assertRaises(ValueError):
                verify_decision(dict(base, **{key: 'altered'}))
        for key in base['hardware']:
            with self.subTest(key=key), self.assertRaisesRegex(ValueError, 'hardware scope'):
                verify_decision(dict(base, hardware=dict(base['hardware'], **{key:'PASS'})))

    def test_ci_and_deployment_must_agree(self):
        obs = read(FOLDER/'foundation', 'Hosted')
        index = read(FOLDER/'foundation', 'FV-007-Reproduction')['members']['Free-Vector/index.html']
        check_hosted(obs, index)
        for workflow in ('pullRequest', 'postMerge', 'pages'):
            for key in ('conclusion', 'commit', 'package'):
                report = deepcopy(obs)
                report[workflow]['jobs'][0][key] = False
                with self.subTest(workflow=workflow, key=key), self.assertRaisesRegex(ValueError, 'hosted jobs'):
                    check_hosted(report, index)
            report = deepcopy(obs)
            report[workflow]['jobs'].pop()
            with self.assertRaisesRegex(ValueError, 'hosted jobs'):
                check_hosted(report, index)
        with self.assertRaisesRegex(ValueError, 'Pages source'):
            check_hosted(obs, '0'*64)
        obs['pages']['artifact']['workflow_run']['head_sha'] = obs['candidate']
        with self.assertRaisesRegex(ValueError, 'Pages source'):
            check_hosted(obs, index)

    def test_only_named_view_and_tool_replacements_are_admitted(self):
        def check_jump(record):
            verify_jump_tools(record, spectacle=True)

        for folder, tools, modules, unchanged, verify in (
                (JUMP, UPDATED, {'jump-view.js'}, 'jump-flight.js', check_jump),
                (CAMPAIGN, TOOLS, VIEWS, 'sovereign-flight.js', verify_campaign_tools)):
            current = read(folder, 'qualification')
            for key in tools:
                current['tools'][key] = sha(ROOT/'scripts'/key)
            for key in modules:
                current['modules'][key] = sha(ROOT/'src'/key)
            verify(current)
            for field, names in [('tools', tools), ('modules', modules | {unchanged}), ('files', {'http.json'})]:
                for name in names:
                    changed = deepcopy(current)
                    self.assertIn(name, changed[field])
                    changed[field][name] = '0'*64
                    with self.subTest(name=name), self.assertRaisesRegex(ValueError, 'tool binding'):
                        verify(changed)
            with self.assertRaisesRegex(ValueError, 'tool binding'):
                verify(dict(current, zipSha256='0'*64))

    def test_mixed_runtime_and_package_are_refused(self):
        http = read(CAMPAIGN, 'http')
        check_http(http, RUNTIME)
        for change in [dict(errors=['exception']), dict(status='FAIL'), dict(sourceSha256='0'*64),
                       dict(externalRequests=['unexpected']), dict(final={'speed': 0})]:
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, 'HTTP lab'):
                check_http(dict(http, **change), RUNTIME)
        report = read(CAMPAIGN, 'browser')
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for name in report['screenshots']:
                shutil.copyfile(CAMPAIGN/name, folder/name)

            def validate(**change):
                (folder/'browser.json').write_text(json.dumps(dict(report, **change)), encoding='utf-8')
                verify_browser(folder, ARCHIVE)

            validate()
            for change in [dict(zipSha256='0'*64), dict(offline=False), dict(externalRequests=['unexpected']),
                           dict(impact={'status':'won'}), dict(screenshots={}), dict(errors=['broken'])]:
                with self.subTest(change=change), self.assertRaises(ValueError):
                    validate(**change)
            (folder/'cockpit.jpg').write_bytes(b'changed')
            with self.assertRaisesRegex(ValueError, 'cockpit.jpg'):
                validate()
