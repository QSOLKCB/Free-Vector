# SPDX-License-Identifier: Apache-2.0
"""Reject changed histories, mislabelled profiles and selective reporting."""
from copy import deepcopy
from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'scripts'))
from qualify_observatory import FOLDER
from verify_observatory_cpu import check_chains, check_cold, check_cpu, compact_hash, read, verify_cpu

AUDIT = FOLDER/'cpu-audit'


class ObservatoryCPU(unittest.TestCase):
    def test_every_trial_matters_even_away_from_the_median(self):
        verify_cpu(FOLDER)
        with TemporaryDirectory() as directory:
            copy = Path(directory)/'cpu-audit'
            shutil.copytree(AUDIT, copy)
            sample = copy/'cpu.json'
            cpu = read(copy, 'cpu')
            slowest = max((t for t in cpu['trials'] if t['arm']=='reference' and not t['sampled']),
                          key=lambda t:t['rows'][1]['wallMs'])
            # Shift only the slowest observation's per-process system time.
            # All reported medians and checksums of simulation work still agree.
            slowest['rows'][1]['systemMs'] += 1
            check_cpu(cpu)
            import json
            sample.write_text(json.dumps(cpu), encoding='utf-8')
            with self.assertRaisesRegex(ValueError, 'CPU observation cpu.json'):
                verify_cpu(Path(directory))

    def test_history_reordering_rehashing_and_coverage(self):
        for name in ('reference','lifecycles'):
            life = name == 'lifecycles'
            source = read(FOLDER, name)
            for change in ('omitted','reordered','replacement','duplicate'):
                tampered = deepcopy(source)
                chains = tampered['chains']
                if change == 'omitted':
                    chains.pop()
                elif change == 'reordered':
                    chains.reverse()
                elif change == 'replacement':
                    chains[-1][-1] = '0'*64
                else:
                    chains[-1][-1] = chains[0][-1]
                tampered['digest'] = compact_hash(chains)
                with self.subTest(name=name, change=change), self.assertRaisesRegex(ValueError, 'history'):
                    check_chains(tampered, lifecycle=life)
        for field in ('ticks','active','sweeps','hits','misses'):
            bad = read(FOLDER, 'reference')
            bad['totals'][field] -= 1
            with self.subTest(field=field), self.assertRaisesRegex(ValueError, 'coverage'):
                check_chains(bad, lifecycle=False)
        for change in (dict(contexts=True), dict(peakVoices=25), dict(rearmed=999), dict(suspensions=0),
                       dict(queriesReleased=3999), dict(disposals=999), dict(audioOff=0),
                       dict(particlesOff=0), dict(switches=0), dict(paused=0), dict(incomplete=0)):
            with self.subTest(change=change), self.assertRaisesRegex(ValueError, 'coverage'):
                check_chains(dict(source, **change), lifecycle=True)

    def test_order_host_timing_mode_and_work(self):
        for change in ('host','source','order','missing','sampled','incomplete','profile','samples','receipt',
                       'endpoint','interval','summary'):
            bad = read(AUDIT, 'cpu')
            trial = bad['trials'][2]
            if change == 'host':
                bad['cpu'] = 'unmeasured'
            elif change == 'source':
                bad['source']['reference'] = bad['source']['candidate']
            elif change == 'order':
                bad['trials'].reverse()
            elif change == 'missing':
                bad['trials'].pop()
            elif change == 'sampled':
                trial['sampled'] = False
            elif change == 'incomplete':
                trial['status'] = 'INCOMPLETE'
            elif change == 'profile':
                del trial['profile']
            elif change == 'samples':
                trial['profile']['groups']['collision'] += 1
            elif change == 'receipt':
                trial['rows'][1]['receipt']['fired'] -= 1
            elif change == 'endpoint':
                trial['rows'][-1]['sha256'] = 'f'*64
            elif change == 'interval':
                trial['rows'][0]['wallMs'] = float('nan')
            else:
                bad['summary']['candidate']['sampledRatio'] = 1
            with self.subTest(change=change), self.assertRaises(ValueError):
                check_cpu(bad)

    def test_cold_and_warm_flights_are_distinct(self):
        baseline = check_cpu(read(AUDIT, 'cpu'))
        for change in ('script','round','work','hash','mean'):
            bad = read(AUDIT, 'cold')
            if change == 'script':
                bad['script'] += ' '
            elif change == 'round':
                bad['trials'][-1]['round'] = 1
            elif change == 'work':
                bad['trials'][1]['rows'][-1]['ticks'] = 500
            elif change == 'hash':
                bad['trials'][2]['rows'][-2]['sha256'] = 'f'*64
            else:
                metrics = bad['summary']['candidate']['wallMs']
                metrics['first'] = metrics['warmPairMean']
            with self.subTest(change=change), self.assertRaises(ValueError):
                check_cold(bad, baseline)
