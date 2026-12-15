# SPDX-License-Identifier: Apache-2.0
"""Mutate real observations in memory and require the presentation verifier to refuse them."""
from copy import deepcopy
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from qualify_spectacle import ARCHIVE, CAMPAIGN, FOLDER, PACKAGE
from verify_spectacle import (TIERS, check_captures, check_histories, check_pcm, check_pose,
                              check_scene, check_smoke, check_sound, check_timing, read)


class SpectacleVerifier(unittest.TestCase):
    def test_trace_coverage_and_lifetime_counters(self):
        observation = read(FOLDER, 'traces')
        check_histories(observation)
        for arm, field, wrong in [('reference','digest','0'*64), ('muted','voices',1), ('high','voices',25),
                                  ('retro','particles',33), ('classic','redraws',999), ('ultra','audioTicks',0),
                                  ('switching','switches',0), ('noParticles','fragments',1)]:
            with self.subTest(arm=arm, field=field), self.assertRaises(ValueError):
                candidate = deepcopy(observation)
                candidate['arms'][arm][field] = wrong
                check_histories(candidate)
        for key, wrong in [('seed',0), ('events',{}), ('inputs','missing'), ('trace','0'*64), ('ticks',0)]:
            with self.subTest(key=key), self.assertRaises(ValueError):
                check_histories(dict(observation, windows=[dict(observation['windows'][0], **{key:wrong}),
                                                            *observation['windows'][1:]]))
        with self.assertRaisesRegex(ValueError, 'shared trace'):
            check_histories(dict(observation, windows=observation['windows'][1:]))

    def test_visual_evidence_and_effect_bounds(self):
        folder = FOLDER/'captures'
        check_captures(folder)
        pairs = read(folder, 'captures')['pairs']
        pose = pairs['high/shield']['match']
        for bad in [dict(tick=pose['tick']+1), dict(seed=0), dict(camera=dict(pose['camera'], q=[1,1,1,1])),
                    dict(settings=dict(pose['settings'], quality='retro'))]:
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                check_pose(dict(pose, **bad), 'shield', 'high')
        for layer, field in [('fx','particles'), ('fx','fragments'), ('fx','batches'), ('fx','lights'),
                             ('ships','lamps'), ('environment','particles'), ('post','rgbaBytes')]:
            for tier in TIERS:
                stats = deepcopy(pairs[tier+'/destruction']['after']['stats'])
                stats['presentation'][layer][field] = 99999999
                with self.subTest(layer=layer, field=field, tier=tier), self.assertRaises(ValueError):
                    check_scene(stats, tier)

    def test_audio_ownership_voice_and_lifecycle(self):
        digest = (FOLDER/(PACKAGE+'.sha256')).read_text().split()[0]
        source = FOLDER/'browser'
        check_sound(source, digest)
        with self.assertRaisesRegex(ValueError, 'packaged mixer'):
            check_sound(source, ARCHIVE)
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            for owner, field, value in [('signal','sceneTransitions',999), ('signal','priority',[16,23,25]),
                                        ('resume','closed',False), ('package','mute',False),
                                        ('stereo','right',[.1,.01]), ('demo','name','../outside.wav'),
                                        ('demo','peak',1), ('demo','sha256','invalid')]:
                report = read(source, 'sound')
                report[owner][field] = value
                (folder/'sound.json').write_text(json.dumps(report), encoding='utf-8')
                with self.subTest(owner=owner, field=field), self.assertRaises(ValueError):
                    check_sound(folder, digest)
            demo = read(source, 'sound')['demo']
            wrong = folder/demo['name']
            wrong.write_bytes(b'not the measured recording')
            with self.assertRaisesRegex(ValueError, 'WAV digest'):
                check_pcm(wrong, demo)

    def test_benchmark_observations(self):
        high = read(CAMPAIGN, 'candidate-1080')
        check_timing(high)
        for change in [dict(requestedSeconds=5), dict(frames=1), dict(ticksPerSecond=0),
                       dict(warmupMs=0), dict(viewport=dict(width=1280,height=720)), dict(maxFrameMs=1)]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                check_timing(dict(high, **change))
        workload = read(CAMPAIGN, 'fleet-performance')['workloads'][-1]
        check_timing(workload, True)
        for change in [dict(p95Ms=1), dict(residentDelta={}), dict(elapsedSeconds=1)]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                check_timing(dict(workload, **change), True)

    def test_showcase_cannot_write_career(self):
        digest = (FOLDER/(PACKAGE+'.sha256')).read_text().split()[0]
        data = read(FOLDER/'browser', 'spectacle')
        scenes, switches = data['scenes'], data['switches']
        check_smoke(data, digest)
        for change in [dict(scenes=data['scenes'][:-1]), dict(restarts=9), dict(careerMutations=1),
                       dict(quality=['high']), dict(errors=['browser error']), dict(zipSha256=ARCHIVE),
                       dict(syntheticPad=False), dict(switches=switches[:-1]), dict(external=['external service']),
                       dict(copyFallback=dict(fallback=True,passes=0,rgbaBytes=5)),
                       dict(switches=[dict(switches[0], memory=[99,99]), *switches[1:]]),
                       dict(scenes=[dict(scenes[0], memory=[[4,3],[5,4]]), *scenes[1:]])]:
            with self.subTest(change=change), self.assertRaises(ValueError):
                check_smoke(dict(data, **change), digest)
