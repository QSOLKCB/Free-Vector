# SPDX-License-Identifier: Apache-2.0
"""Synthetic release gates. These checks contain no physical measurements."""
import json
from pathlib import Path
import subprocess
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/"scripts"))
from observatory_contract import BASELINE, ENDURANCE, ROOT, SIZE, WORKLOADS
from observatory_controller import confirmed
from verify_workstation import check_scope, owner_schedule, verdicts


class WorkstationAcceptance(unittest.TestCase):
    def setUp(self):
        self.source = dict(commit="a"*40, tree="b"*40, runtimeSource="c"*64, zipSha256="d"*64, development=False)
        self.host = dict(mode="dedicated", expectGpu="Test 983", viewport=SIZE, dpr=1, adaptive=False,
                         gpu=[dict(name="NVIDIA Test 983", driver="test", vramMiB=16384)])
        self.run = dict(host=self.host, source=self.source, jobs=owner_schedule(), complete=True,
                        started="2026-01-01T00:00:00+00:00", ended="2026-01-01T04:00:00+00:00")

    def test_owner_commands_bind_the_observatory_commit_tree_and_package(self):
        baseline = json.loads((ROOT/"evidence/fv-010/baseline.json").read_bytes())
        self.assertEqual(BASELINE, dict(commit=baseline["candidate"], tree=baseline["tree"],
                                        zipSha256=baseline["zipSha256"]))
        script = ROOT/"scripts/qualify-workstation.sh"
        procedure = script.read_text()
        for name in [*BASELINE.values(), "Free-Vector-v1.0.0-Offline.zip", "Free-Vector-v0.9.0-Offline.zip",
                     "scripts/verify_workstation.py", "--suite full"]:
            self.assertIn(name, procedure)
        subprocess.run(["bash", "-n", script], check=True)

    def test_no_serial_shortcut_or_substituted_source(self):
        self.assertEqual(len(self.run["jobs"]), 184)
        self.assertEqual(check_scope(self.run, self.source, "Test 983"), 14400)
        for change in (dict(complete=False), dict(jobs=self.run["jobs"][:-1]),
                       dict(ended="2026-01-01T02:30:00+00:00"), dict(source=dict(self.source, commit="e"*40)),
                       dict(source=dict(self.source, zipSha256="e"*64)), dict(source=dict(self.source, development=True))):
            with self.subTest(change=change.keys()), self.assertRaises(ValueError):
                check_scope(dict(self.run, **change), self.source, "Test 983")

    def test_wrong_gpu_or_viewport_cannot_qualify(self):
        for changes in (dict(mode="swiftshader", expectGpu=""), dict(gpu=[]), dict(adaptive=True),
                        dict(dpr=2), dict(viewport=[1280, 720])):
            with self.assertRaises(ValueError):
                check_scope(dict(self.run, host=dict(self.host, **changes)), self.source, "Test 983")
        with self.assertRaises(ValueError):
            check_scope(self.run, self.source, "Different 100")

    def test_one_failed_repeat_visible_even_when_average_exceeds_target(self):
        matrix = [dict(id=name, quality="high", trial=n, status="PASS", metrics=dict(fps=65, p99Ms=17))
                  for name in WORKLOADS for n in (1, 2, 3)]
        matrix[1].update(status="FAIL", metrics=dict(fps=59, p99Ms=186))
        soaks = [dict(id=name, completed=True, status="FAIL", elapsedMs=length*1000, simulationSeconds=length)
                 for name, (length, _) in ENDURANCE.items()]
        rows = verdicts(matrix, soaks)
        self.assertEqual(rows["high"]["atmosphere"],
                         dict(individualFps=[65, 59, 65], mean60Fps="FAIL", worstP99Ms=186))
        self.assertEqual(rows["high"]["terrain"]["mean60Fps"], "PASS")
        self.assertEqual(rows["endurance"]["soak"]["mean60Fps"], "FAIL")
        with self.assertRaises(ValueError):
            verdicts(matrix[1:], soaks)
        soaks[-1]["elapsedMs"] -= 1
        with self.assertRaises(ValueError):
            verdicts(matrix, soaks)

    def test_focus_and_reconnection_need_current_prompt_activity(self):
        empty = dict(events={}, devices={}, changes=[])
        keyboard = dict(empty, events=dict(keydown=1, mousemove=2))
        self.assertTrue(confirmed("keyboard-mouse", "steering", keyboard))
        self.assertFalse(confirmed("keyboard-mouse", "throttle", empty))
        self.assertFalse(confirmed("keyboard-mouse", "focus", keyboard))
        keyboard["events"].update(blur=1, focus=1)
        self.assertTrue(confirmed("keyboard-mouse", "focus", keyboard))
        pad = dict(empty, devices={"A":dict(mapping="standard", pressedSamples=1, axes=[])})
        removed = dict(event="gamepaddisconnected", slot=0, model="Pad 1")
        attached = dict(event="gamepadconnected", slot=1, model="Pad 1")
        for events in ([], [attached, removed], [removed, dict(attached, model="Pad 2")]):
            self.assertFalse(confirmed("gamepad", "reconnect", dict(pad, changes=events)))
        self.assertTrue(confirmed("gamepad", "reconnect", dict(pad, changes=[removed, attached])))
