# SPDX-License-Identifier: Apache-2.0
"""Independent checks on the serial CPU comparisons and exact Bun replays."""
from hashlib import sha256
import json
from math import isfinite
import re
from statistics import median
import subprocess

from qualify_observatory import HEAD, MERGE, ROOT, TREE, check
from verify_capital import read, sha

# The CPU experiments predate the completed UI and packaging. Pin the two
# optimised source files so a later change cannot inherit their measurements.
SOURCE = dict(reference=dict(commit=HEAD, tree=TREE),
              candidate=dict(commit='98790d07adc388324d0de7d382f2bea7b77c355c',
                             tree='6bff83db1323ca6151d110da47e159b9f2e8d487'))
CONTROL = {name:dict(commit=MERGE, tree=TREE) for name in SOURCE}
INPUTS = {
    'src/capital-combat.js': '80cfa8c80eba569963fc41cea35ac090ae4e6b57808288213519b3fa9b706b6e',
    'src/capital-hulls.js': 'f87ac751565d18ffb3324aa6280a5de65b0319b8a81eba7ef919c83766df6a14',
    'scripts/observatory-cpu.js': '980078e94e7126fc60a4b2ac3f7cc70b9847f105e20c0ff1196c3e6bc29f8d07',
    'scripts/observatory-replay.js': '53856bbc93a80c77b930008b9694fadf7aca5947b83f08684f7a64d373e3d5ff',
    'scripts/observatory-lifecycles.js': 'd91d3a720af6f8b66f09b35f428eb12050c5d77cf4eed4743852e52d9f6ddea9',
    'tests/spectacle-audio-context.js': '443a1c8da46602509c13f9749700f49009dee3652ce1db5c593a46a9553109d4',
}
ORIGINALS = {
    'cpu.json': '6dddd7acf5664d3241018db74f28bfb084bae83f8be9e2431346ca072c7c4414',
    'cold.json': 'b9465787be26294faf7b5755c4fe1583e52a46390b589b808746a35888b8f770',
    'baseline-control.json': '20c437dd4d05cd293aa413483799d22702e78d8a15dafda1bb2a35888bc4fa4d',
    'dirty-rejection.json': 'a1428a9060289e4b5eed1f2b05dd1a733523b8e63a85d7509aafe6faee92250c',
    'exploration.json': '1a9aed8b50cb1bddbcd4f80e1f69e28b6e8db61ba99897f592303a4d5b336477',
    'discovery.cpuprofile': '4d7c54d7c8580f1ceb6927e35308f84447389dcfeb311387cbed81a4f83c3126',
}
HOST = dict(bun='1.4.5', os=['linux','6.18.64'], cpu='INTEL(R) XEON(R) PLATINUM 8573C')
METRICS = ('wallMs','userMs','systemMs')
CASES = ('sunrise','destruction','campaign','combat','jump','terrain','controller','ledger','presentation')
GROUPS = set('collision weapons behaviour terrain streaming controller campaign accounting fleet flight '
             'event presentation other'.split())


def compact_hash(value):
    return sha256(json.dumps(value, sort_keys=True, separators=(',',':'), allow_nan=False).encode()).hexdigest()


def check_chains(report, *, lifecycle):
    chains = report['chains']
    check(len(chains) == report['histories'] == 1000, 'history count')
    if lifecycle:
        digest = '9dbc3086797d40370ac5ae40ed3f96ed48db8248eae23099cbce7ad206158d22'
        cases = ('shrike','longhaul','resolute')
        expected = dict(format='free-vector.observatory.lifecycles.v1', status='PASS',
                        scope='synthetic controller, Web Audio and GL devices', hz=120, unique=1000,
                        comparisons=8000, paused=1000, reconnections=1000, rearmed=1000, suspensions=1000,
                        muted=1000, audioOff=4000, particlesOff=4000, switches=7000,
                        tiers=dict(retro=2000, classic=2000, high=2000, ultra=2000), peakVoices=24,
                        disposals=1000, releases=15000, queriesReleased=4000, incomplete=1000,
                        contexts=1, buffers=102)
    else:
        digest = '97f4ff1dbd3828328d2f9d3f4ed830f2252a0cbc98af46dc597feb06c0d77f78'
        cases = ('combat','destruction','launch','campaign','destruction')
        expected = dict(schema='free-vector.observatory.equality.v1',
                        comparison='initial + every 120 Hz tick, all own enumerable state, topology, signed zero, exact sweeps',
                        totals=dict(ticks=38048, active=37409, sweeps=108000, hits=62563, misses=45437))
    # Reject numeric lookalikes such as true for one context.
    check(compact_hash({k:report.get(k) for k in expected}) == compact_hash(expected), 'history coverage')
    for i, row in enumerate(chains):
        seed = ((i+1)*2654435761 + 49619) & 0xffffffff
        key = [seed, cases[i%len(cases)]]
        if not lifecycle:
            key.append(24+seed%29)
        check(isinstance(row,list) and row[:-1] == key and isinstance(row[-1],str)
              and re.fullmatch('[0-9a-f]{64}', row[-1]), 'history sequence')
    check(len({r[-1] for r in chains}) == 1000 and compact_hash(chains) == report['digest'] == digest,
          'history digest or duplicate chain')


def valid_time(value):
    return type(value) in (int,float) and isfinite(value) and value >= 0


def check_trial(trial, task, ids):
    check(type(trial['exit']) is int and trial['exit'] == 0 and trial['status'] == 'PASS'
          and all(type(trial[k]) is type(v) and trial[k] == v for k,v in task.items())
          and [r['id'] for r in trial['rows']] == list(ids), 'trial order, completion or coverage')
    check(all(all(valid_time(r[k]) for k in METRICS) and r['wallMs'] > 0 for r in trial['rows']),
          'invalid CPU interval')


def check_profile(profile):
    samples, groups, top = profile['samples'], profile['groups'], profile['top']
    check(set(groups) == GROUPS and type(samples) is int and sum(groups.values()) == samples
          and all(type(v) is int and v >= 0 for v in groups.values())
          and len(top) == len({name for name,_ in top}) == 30
          and all(type(v) is int and v > 0 for _,v in top)
          and sum(v for _,v in top) <= samples
          and all(a[1] >= b[1] for a,b in zip(top,top[1:])), 'CPU sample attribution')


def arms(index):
    return ('reference','candidate') if index%2 == 0 else ('candidate','reference')


def check_cpu(report, *, control=False):
    plan = [dict(round=i+1, arm=name, sampled=sampled)
            for i in range(1 if control else 3) for sampled in (False,True) for name in arms(i+sampled)]
    check(report['schema'] == 'FV-009-cpu-1' and report['status'] == 'PASS'
          and report['source'] == (CONTROL if control else SOURCE)
          and report['runnerSHA256'] == INPUTS['scripts/observatory-cpu.js']
          and all(report[k] == v for k,v in HOST.items()) and report['arch'] == 'x64'
          and report['seed'] == 49619 and report['quality'] == 'high' and report['profileIntervalUs'] == 1000
          and report['plan'] == plan and len(report['trials']) == len(plan), 'CPU source, host or plan')
    summary = {}
    for task, trial in zip(plan, report['trials']):
        check_trial(trial, task, CASES)
        check(('profile' in trial) == task['sampled'], 'CPU sampling mode')
        if task['sampled']:
            check_profile(trial['profile'])
        work = [[r['id'], r['receipt'], r['sha256']] for r in trial['rows']]
        check(compact_hash(work) == '892fcadc2866fdd6d9fe4802cce5aa169410e29eb0537a88ce16b283e031a754',
              'CPU endpoint or receipt')
    for arm in SOURCE:
        times = {False:[], True:[]}
        for trial in report['trials']:
            if trial['arm'] == arm:
                times[trial['sampled']].append([r['wallMs'] for r in trial['rows']])
        # Match the producer's ordered binary64 additions. Python 3.12 sum()
        # can compensate rounding, changing the last bit of the recomputation.
        def total(row):
            result = 0.
            for value in row:
                result += value
            return result
        plain, profiled = [median(map(total, rows)) for rows in times.values()]
        summary[arm] = dict(medianWallMs=dict(zip(CASES, map(median, zip(*times[False])))),
                            medianTotalMs=plain, medianProfiledTotalMs=profiled, sampledRatio=profiled/plain)
    check(summary == report['summary'], 'CPU medians or profiling overhead')
    return {r['id']:r for r in report['trials'][0]['rows']}


def check_cold(report, baseline):
    check(report['schema'] == 'FV-009-cpu-destruction-1' and report['status'] == 'PASS'
          and report['source'] == SOURCE and all(report[k] == v for k,v in HOST.items())
          and report['seed'] == 49619 and report['rounds'] == 6 and len(report['trials']) == 12
          and sha256(report['script'].encode()).hexdigest() == report['runnerSHA256']
          == 'a9c924d81bf6034e6c4c010ead29e59267c2748fac053fadbe656d474a208635', 'cold source or plan')
    for i, trial in enumerate(report['trials']):
        task = dict(round=i//2+1, arm=arms(i//2)[i%2])
        check_trial(trial, task, ['sunrise']+['destruction']*3)
        for row in trial['rows']:
            expected = baseline[row['id']]
            check(row['ticks'] == expected['receipt']['ticks'] and row['sha256'] == expected['sha256'],
                  'cold endpoint')
    for arm in SOURCE:
        trials = [t['rows'] for t in report['trials'] if t['arm'] == arm]
        for metric in METRICS:
            stats = {name:median(r[i][metric] for r in trials)
                     for i,name in enumerate(('sunrise','first','second','third'))}
            stats['warmPairMean'] = median((r[2][metric]+r[3][metric])/2 for r in trials)
            check(report['summary'][arm][metric] == stats, 'cold or repeat median')


def verify_cpu(folder, extended=False):
    for path, digest in INPUTS.items():
        check(sha(ROOT/path) == digest, 'CPU experiment input ' + path)
    audit = folder/'cpu-audit'
    check_cpu(read(audit, 'baseline-control'), control=True)
    check_cold(read(audit, 'cold'), check_cpu(read(audit, 'cpu')))
    dirty = read(audit, 'dirty-rejection')
    check(dirty['status'] == 'FAIL' and dirty['trials'] == [] and 'Commit source' in dirty['error']
          and read(audit,'exploration')['preflight']['status'] == 'FAIL', 'dirty source controls')
    # Preserve every individual observation, even those away from the median.
    for name, digest in ORIGINALS.items():
        check(sha(audit/name) == digest, 'CPU observation ' + name)
    for name, program in [('reference','observatory-replay'), ('lifecycles','observatory-lifecycles')]:
        check_chains(read(folder,name), lifecycle=name=='lifecycles')
        if extended:
            replay = subprocess.check_output(['bun', 'scripts/'+program+'.js'], cwd=ROOT)
            check(replay == (folder/(name+'.json')).read_bytes(), 'different ' + name + ' replay')
