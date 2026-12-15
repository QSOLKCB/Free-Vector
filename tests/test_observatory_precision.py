# SPDX-License-Identifier: Apache-2.0
"""Keep the v1 observation bytes stable on both sides of Python's sum changes."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from observatory_contract import encode, interval_total, metrics


class SealedIntervals(unittest.TestCase):
    # Literal intervals from 790355d, including the original JSON integer types.
    # Keep the cases independent of later reruns with different timings.
    def test_0021_requires_compensation_for_float_intervals(self):
        times = [16.599999999999454, 416.60000000000036, 16.700000000000728,
                 866.6999999999989, 3299.8999999999996, 16.600000000000364,
                 16.600000000000364, 100.10000000000036, 683.2999999999993,
                 1433.2000000000007, 650, 933.2999999999993, 1333.300000000001,
                 683.2999999999993, 1333.2999999999993, 3033.2000000000007,
                 1366.5999999999985]
        self.assertEqual(encode(interval_total(times)), b'16199.3\n')
        self.assertEqual(metrics(times, 379)['ticksPerSecond'], 23.39607266980672)

    def test_0062_requires_direct_integer_additions(self):
        times = [99.90000000000055, 33.399999999999636, 1799.8999999999996,
                 2633.2000000000007, 16.69999999999891, 433.3000000000011, 400,
                 1899.8999999999996, 466.60000000000036, 33.399999999999636,
                 16.600000000000364, 500, 600, 466.6999999999989, 1133.2000000000007,
                 466.7000000000007, 1066.5999999999985, 1066.6000000000022, 100,
                 466.6999999999971, 566.6000000000022, 1733.2999999999993]
        self.assertEqual(encode(interval_total(times)), b'15999.300000000001\n')
        self.assertEqual(metrics(times, 516)['ticksPerSecond'], 32.25141099923121)

    def test_integer_totals_and_slowest_tails(self):
        self.assertEqual(encode(interval_total([16, 17])), b'33\n')
        for count, key in ((300, 'low1Fps'), (3000, 'low01Fps')):
            times = [0.01] * (count - 3) + [.3, .1, .2]
            self.assertEqual(metrics(times, count)[key], 5000.0)
