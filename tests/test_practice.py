# SPDX-License-Identifier: Apache-2.0
import json
from pathlib import Path
import unittest

from scripts.verify_voyage import verify_practice_layers


class PracticeSampling(unittest.TestCase):
    def setUp(self):
        path = Path(__file__).resolve().parents[1] / "evidence/fv-006a/practice/practice.json"
        self.trace = json.loads(path.read_bytes())
        self.up = self.trace["ascent"]

    def test_first_frame_after_cloud_entry(self):
        verify_practice_layers(self.up, True)
        verify_practice_layers(self.trace["descent"], False)
        # Recorded first cloud frame at tick 30, after the boundary at tick 27.
        self.up["phases"].pop(0)
        self.up["first"] = self.up["phases"][0]
        verify_practice_layers(self.up, True)
        self.up["log"].pop(1)
        with self.assertRaisesRegex(ValueError, "Missing or duplicate"):
            verify_practice_layers(self.up, True)

    def test_corrupt_sample_or_missing_interior_frame_is_refused(self):
        self.up["phases"][2]["pos"][1] = 8000
        with self.assertRaisesRegex(ValueError, "inconsistent"):
            verify_practice_layers(self.up, True)
        del self.up["phases"][2]
        with self.assertRaisesRegex(ValueError, "disagree"):
            verify_practice_layers(self.up, True)
