# SPDX-License-Identifier: Apache-2.0
"""FV-009 evidence boundary. Read-only, with no browser or GPU requirement."""
import math
import re

from observatory import dashboard, manifest, reports, result_path, runtime, seal
from observatory_contract import (SPECTACLE as BASELINE, CAREER, ENDURANCE, ARCHIVED_REPORTS as REPORTS,
                                  SIZE, TAPES, TIERS, WORKLOADS,
                                  archived_case as case, encode, input_hash, load, sha, verify_trace)
from qualify_observatory import check
from verify_capital import read
from verify_observatory_cpu import verify_cpu

# These are the actual measurement inputs. The final detached receipts include
# the completed evidence tree and MUST reproduce exactly the same ZIP and runtime.
FIRST = dict(commit='82406aaa1ff4aa83b16fe71b368ff2cb154acc38',
             tree='f8b452d1fd046e015e08c389d789d5c891d97f6a',
             zipSha256='509efc6f63088f729ef2f56ab5433fa805d4985770ced94d62fd9fa053701edf',
             runtimeSource='df6cc01f12ba3303fc0fd30ee3b16dc55da62f558f69a230dfd170a3aa56aca4',
             development=False)
FIRST_MANIFEST = 'a961cd8dc2aae2e97ff1c62cc360470c7b49dc33e0884a214ff88324432e1b91'
BUILD = dict(commit='35b6e53499ef69dbfdadfa2b4887facb1ba3942b',
             tree='08575600a56843905b4365b8a4f3a74cc8ac9b8f',
             zipSha256='8c31ae5ffaa435d0aee188bea00bb603fadcba733eeb6dcb3267345fa071ac05',
             runtimeSource='a7ad081faae4caa7da6effe3db6011b93ee5443ce10b7bb841c6808bfd32e90d',
             development=False)
LAB_MANIFEST = 'dd5f2afc8aa5fbbd01108553734ecdb7407abce6784d1779f35c27e9752638d6'
CASES = ('atmosphere','fleet')


def check_smoke(folder, digest):
    r = read(folder, 'report')
    check(r['status'] == 'pass' and r['zipSha256'] == digest and r['errors'] == r['external'] == []
          and r['workloadIds'] == list(WORKLOADS) and r['tiers'] == list(TIERS)
          and r['unchangedCareerSha256'] == CAREER and r['preferencesUnchanged'] is True
          and r['exported'] is True and r['exportSha256'] == sha(folder/'session.json')
          and r['stopped'] is True and r['visibility'] == 'synthetic visibilitychange'
          and r['restarted'] is True and r['contextLoss'] == 'WEBGL_lose_context and reload'
          and 'swiftshader' in r['renderer'].lower(), 'offline controls and recovery')
    if digest == BUILD['zipSha256']:
        check(r.get('mixerLimits') == dict(retro=6, classic=10, high=13, ultra=16)
              and r.get('restoredLimit') == 10, 'recording or retained audio budget')
    check(set(r['screenshots']) == {'live.png','comparison.png','recovery.png'}
          and all(sha(folder/key) == checksum for key, checksum in r['screenshots'].items()),
          'recording desk screenshots')
    session = read(folder,'session')
    rows = session['rows']
    check(session['schema'] == 'free-vector.observatory.session.v1' and len(rows) == 4,
          'quality comparison export')
    for tier, row in zip(TIERS, rows, strict=True):
        check(row['quality'] == row['config']['quality'] == tier and row['config']['audio'] is True
              and row['id'] == 'fleet' and row['phase'] == 'complete'
              and row['status'] == 'INCOMPLETE' and row['seconds'] == 1 and not row['errors']
              and row['config']['seed'] == 49619 and row['frames'] > 0 and row['ticks'] > 0,
              'probe improperly qualified')
    last = session['latest']
    check(last['config'] == rows[-1]['config'] and last['metrics'] == rows[-1]['metrics']
          and last['frames'] == len(last['intervalsMs']) == rows[-1]['frames'], 'last full record')
    verify_trace(last, ['fleet'])


def check_voyage(v, digest, cycles=1):
    data = v['data']
    check(v['schema'] == 'free-vector.observatory.voyage.v1' and v['performance'] == 'NOT RUN'
          and v['status'] == 'pass' and v['clock'] == 'controlled RAF' and v['cycleTicks'] == 28055
          and v['quality'] == 'retro' and v['zipSha256'] == digest and v['errors'] == v['external'] == []
          and v['contextLosses'] == 0 and v['careerAfter'] == CAREER and data['warmupTicks'] == 0
          and data['ticks'] == 28055*cycles+2400 and data['config']['hz'] == 120 and data['phase'] == 'stopped'
          and data['status'] == 'INCOMPLETE' and not data['errors'] and data['transitionCount'] == 14*cycles
          and data['resources']['samples'] == data['frames'] == len(data['intervalsMs'])
          and data['resources']['peak']['peakVoices'] <= 24 and data['resources']['peak']['particles'] <= 32,
          'controlled voyage or restore')
    verify_trace(data, WORKLOADS)
    plans = [t['summary'] for t in data['transitions']] + [data['workload']]
    check(cycles in (1,3) and len(v['checkpoints']) == len(plans) == 14*cycles+1
          and all(plan == plans[n%14] for n, plan in enumerate(plans)), 'complete repeated flight')
    total = 0
    for plan, checkpoint in zip(plans,v['checkpoints'],strict=True):
        name = plan['id']
        total += TAPES[name]['limit']
        check(plan['done'] and total == checkpoint['recordingTick'] and plan['hash'] == checkpoint['hash']
              and plan['events'] == checkpoint['events'] and checkpoint['id'] == name
              and checkpoint['missionClass'] == plan['kind'] and checkpoint['tick'] == plan['tick']
              and checkpoint['draw']['audioState'] == 'running'
              and checkpoint['draw']['calls'] > 0 and checkpoint['draw']['triangles'] > 0,
              'flight endpoint '+name)
        if name in ('station','transitions'):
            r = plan['settlement']
            expected = ('cinderWest',4065,568,5) if name == 'station' else ('outpost',2897,500,4)
            check((r['station'],r['credits'],r['sale'],r['rev']) == expected and r['purchase'] == -103
                  and r['arrival'] == 0 and r['credits'] == r['departureCredits'] + r['sale'], 'voyage custody')
        else:
            check(plan['settlement'] is None, 'unexpected payment')
    expected_limit = 13 if digest == FIRST['zipSha256'] else 6
    check(data['config']['quality'] == v['quality'] and data['config']['audio'] is True
          and all(point['audio']['active'] is True and point['audio']['backgroundLimit'] == expected_limit
                  for point in [*v['checkpoints'], *v['markers']]), 'wrong tier across transitions')
    if cycles == 3:
        # Compare the identical atmospheric endpoint after each warm circuit.
        # Absolute GL handle counts include the probe's own creation boundary.
        stable = ('activeGeometryBytes','activeMapBytes','activeMaterials','audioBankBytes',
                  'calls','geometries','loops','terrainCacheBytes','textures','triangles')
        def retained(draw):
            return (*(draw[k] for k in stable), draw['createBuffer']-draw['deleteBuffer'],
                    draw['createTexture']-draw['deleteTexture'])
        ends = [retained(c['draw']) for c in v['checkpoints'][14::14]]
        check(len(ends) == 3 and len(set(ends)) == 1, 'warm circuit resource growth')
    required = [('tunnel',687,'portal'),('destruction',858,'destroyed'),('carrier',272,'launch'),
                ('carrier',1570,'recover'),('mining',304,'oreCut'),('jump',1938,'jump'),('jump',2118,'arrive')]
    check([(point['id'],point['tick'],point['event']) for point in v['markers']] == required*cycles,
          'missing late events')
    for point in v['markers']:
        check(point['events'][point['event']] > 0 and point['hash'] == input_hash(point['id'],point['tick']),
              'invalid marker')


def valid_ms(ms):
    return type(ms) in (float,int) and math.isfinite(ms) and ms > 0


def check_render(record, host, build=BUILD, *, pair=('FV-008','FV-009'), reference=BASELINE):
    before, after = pair
    check(record['schema'] == 'free-vector.observatory.render.v1' and record['status'] == 'COMPLETE'
          and record['browserSha256'] == host['executableSha256']
          and record['packages'] == {before:reference['zipSha256'], after:build['zipSha256']}
          and len(record['runs']) == 6, 'fixed-frame diagnostic binding')
    for i, run in enumerate(record['runs']):
        trial = i//2+1
        check(run['trial'] == trial and run['build'] == (before if i in (0,3,4) else after)
              and run['chromium'] == host['browser'] and 'swiftshader' in run['renderer'].lower()
              and len(run['rows']) == 6 and valid_ms(run['wallMs']), 'diagnostic order or identity')
        for index, row in enumerate(run['rows']):
            pair = record['runs'][i^1]['rows'][index]
            check(row['id'] == ('sunrise' if index < 3 else 'destruction') and row['tick'] == 30*(index%3+1)
                  and row['seed'] == 49619 and row['buffer'] == SIZE and row['quality'] == 'high'
                  and row['post']['passes'] == row['copies'] == 1 and not row['post']['fallback']
                  and row['post']['rgbaBytes'] == 8294400 and re.fullmatch('[0-9a-f]{64}',row['rgba'])
                  and all(row[k] == pair[k] for k in ('pos','q','calls','triangles','particles','post','textures','geometries','rgba'))
                  and valid_ms(row['serialMs']) and math.isclose(row['serialMs'],
                      row['readbackMs']+row['controlledStepAndSubmitMs'],abs_tol=1e-6),
                  'unequal frame or diagnostic schedule')
            check((row['timer'] == 'available' and len(row['splitMs']) == 3 and all(map(valid_ms,row['splitMs'])))
                  or (row['timer'] in ('UNAVAILABLE','disjoint') and row['splitMs'] is None),
                  'unsupported timer promoted')


def check_stages(folder, run, build, *, groups=('pairs', 'high', 'tiers', 'remaining')):
    # The original stage reports use local indices. Reconstruct every byte
    # from the combined folder rather than retaining duplicate trial payloads.
    from pathlib import Path
    from tempfile import TemporaryDirectory
    import shutil

    stages = folder.parent/'stages'
    offset = 0
    for session,name in zip(run['sessions'],groups,strict=True):
        stage = load(stages/(name+'.json'))
        sums = stages/(name+'.sha256')
        check(stage['complete'] is True and stage['source'] == build and stage['host'] == run['host']
              and session == dict(started=stage['started'],ended=stage['ended'],manifest=sha(sums)),
              'stage provenance')
        with TemporaryDirectory() as tmp:
            directory = Path(tmp)
            (directory/'trials').mkdir()
            for j, job in enumerate(stage['jobs']):
                check(job == run['jobs'][offset], 'substituted stage')
                shutil.copyfile(folder/result_path(offset),directory/result_path(j))
                offset += 1
            # Historical and current verification can run in different threads.
            # Never redirect process-wide stdout during a replay.
            seal(directory,stage,quiet=True)
            check((directory/'SHA256SUMS').read_bytes() == sums.read_bytes(), 'independent stage seal')
    check(offset == len(run['jobs']), 'incomplete stage series')


def check_measurements(folder, build=BUILD, expected_manifest=LAB_MANIFEST):
    sums = folder/'SHA256SUMS'
    check(sha(sums) == expected_manifest and manifest(folder) == sums.read_bytes(), 'portable manifest')
    run = load(folder/'run.json')
    host = run['host']
    check(run['complete'] is True and run['source'] == build and host['mode'] == 'swiftshader'
          and host['browser'] == '151.0.7922.34' and host['bun'] == '1.4.5'
          and host['viewport'] == SIZE and host['dpr'] == 1 and host['adaptive'] is False,
          'software source, identity or completion')
    expected = []
    for n in (1,2,3):
        for edition in (['FV-008','FV-009'] if n%2 else ['FV-009','FV-008']):
            expected.append(case('comparison','living',n,detail='legacy',build=edition))
        for detail in (['minimal','full'] if n%2 else ['full','minimal']):
            expected.append(case('comparison','atmosphere',n,detail=detail))
    expected += [case('hardware', name) for name in WORKLOADS]
    expected += [case('hardware', name,quality=q) for q in ('retro','classic','ultra') for name in CASES]
    expected += [case('hardware', name,quality=q) for q in ('retro','classic','ultra')
                 for name in WORKLOADS if name not in CASES]
    check(len(expected) == 68 and run['jobs'] == expected, 'changed trial sequence')
    for i, session in enumerate(run['sessions']):
        check((not i or run['sessions'][i-1]['ended'] <= session['started'])
              and session['started'] < session['ended'], 'concurrent measurements')
    check_stages(folder,run,build)
    records = reports(folder,run)
    for i, job in enumerate(expected):
        trial = load(folder/result_path(i))
        check(trial['capture'] == 'PASS' and not trial['errors'], 'missing or incomplete trial')
        if job['detail'] != 'full':
            continue
        data = trial['data']
        gpu = data['gpu']
        check(gpu['submitted'] == gpu['pending']+gpu['sampleCount']+gpu['discarded']
              and (gpu['meanMs'] is not None) == (gpu['sampleCount'] > 0)
              and data['resources']['samples'] == data['frames']
              and data['resources']['first']['audioState'] == data['resources']['last']['audioState'] == 'running'
              and data['resources']['peak']['peakVoices'] <= 24, 'resource capture or invalid GPU times')
    for key,record in records.items():
        check((folder/REPORTS[key]).read_bytes() == encode(record) and record['physical'] == 'NOT RUN',
              'report or hardware scope')
    check((folder/'dashboard.html').read_bytes() == dashboard(records)
          and len(records['comparison']['pairs']) == 6
          and {r['id'] for r in records['endurance']['rows']} == set(ENDURANCE)
          and all(r['status'] == 'NOT RUN' for r in records['endurance']['rows']), 'dashboard or coverage')
    return host


def verify_first_run(folder):
    # Permanently preserve both reviewed counterexamples, including incorrect
    # mixer observations. The old reports have no authority over the retest.
    first = folder/'first-run'
    records = folder/'review-corrections'
    check(sha(records/'FV-009-Review.json') == 'd701c223df0125146202dd10b7287d9f13ad2637275aab65f6ade8f592ee9ce9'
          and sha(records/'FV-009-Reproduction.json') == '5f1c2b715d0e428032e0c2e8b588f091825445758680388d19354d9294c2215e'
          and sha(records/'FV-009-Hosted.json') == 'c56d74e3681ccde0b0ab49b87e9625033cc98d315cef2fb119fdc72b94035a35',
          'first checkout receipts')
    original = read(records,'FV-009-Review')
    files = {p.relative_to(first).as_posix():sha(p) for p in first.rglob('*') if p.is_file()}
    digest = FIRST['zipSha256']
    check(original['extended'] and original['zipSha256'] == digest
          and original['commit'] == '790355dd0b1f01171d09fc3ebd41ab4384ced4c0'
          and original['tree'] == 'fb37034c558c8b8bb334b023cefad9d4144be4fe'
          and original['evidence'] == files and len(files) == 119, 'first checkout evidence changed')
    check_smoke(first/'observatory', digest)
    check_voyage(read(first,'voyage'), digest)
    check_voyage(read(first,'cycles'), digest, 3)
    host = check_measurements(first/'performance',FIRST,FIRST_MANIFEST)
    check_render(read(first,'render'), host, FIRST)


def verify_observatory(folder,digest,extended=False, *, measured_runtime=None):
    if measured_runtime is None:
        measured_runtime = runtime()
    check(BUILD['zipSha256'] == digest and measured_runtime == BUILD['runtimeSource'], 'measured package or runtime changed')
    verify_first_run(folder)
    verify_cpu(folder,extended)
    check_smoke(folder/'observatory',digest)
    for name, count in [('voyage',1),('cycles',3)]:
        before = read(folder/'first-run',name)['data']
        after = read(folder,name)
        check_voyage(after,digest,count)
        # Only compare the input and simulation summaries. Driver timing,
        # instantaneous mixer activity and browser resource use can vary.
        current = after['data']
        check(before['workload'] == current['workload']
              and [t['summary'] for t in before['transitions']] ==
                  [t['summary'] for t in current['transitions']],
              'admitted endpoints changed with audio correction')
    host = check_measurements(folder/'performance')
    check_render(read(folder,'render'),host)
    from observatory_summary import report
    check(report(folder).encode() == (folder/'MEASUREMENTS.md').read_bytes(), 'stale performance summary')
