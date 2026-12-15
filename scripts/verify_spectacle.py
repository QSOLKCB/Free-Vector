# SPDX-License-Identifier: Apache-2.0
"""Independent checks for the FV-008 observation files and their local media."""
from array import array
from collections import Counter
from hashlib import sha256
import json
from math import ceil, isclose, isfinite
import re
from statistics import mean
import subprocess
import sys
import wave

from qualify_jump import check_performance
from qualify_spectacle import ARCHIVE, CAMPAIGN, FOLDER, MERGE, ROOT, RUNTIME, SPECTACLE_RUNTIME, TREE, check
from verify_capital import read, sha, verify_workloads

TIERS = ('retro', 'classic', 'high', 'ultra')
SCENES = dict(sunrise=540, storm=1216, tunnel=1260, mining=332, launch=1140, combat=150,
              destruction=884, station=4530, jump=2028, frontier=2960)
WORLDS = ('cinder', 'iskra', 'vesper', 'aurelia', 'pelagos', 'brimstone', 'noctis')
EXPOSURES = {**SCENES, **dict.fromkeys(WORLDS, 300), 'shadow':4405, 'campaign':690,
             'shield':65, 'capital':615, 'aperture':1450}
SAMPLES = ('destruction', 'sunrise', 'mining', 'jump')
FX = dict(events=(4,8,16,24), sparks=(16,72,200,420), sprites=(12,36,84,128), rings=(4,8,18,32),
          fragments=(4,16,46,90), smoke=(0,12,32,56), lights=(0,1,1,2), particles=(32,128,334,636))
PLATES = (0,384,768,1536)
LAMPS = (0,64,128,256)
AMBIENT = (0,80,176,304)


def natural(n):
    return type(n) is int and n >= 0


def number(n):
    return type(n) in (int, float) and isfinite(n)


def hex_hash(s):
    return isinstance(s, str) and re.fullmatch('[0-9a-f]{64}', s)


def check_histories(report):
    scenarios = ('training','carrier','slip','broadside','launch','wreck','assault','jump','campaign','mining')
    required = dict(training=['destroy'], carrier=['dock'], slip=['dock'], broadside=['fire'],
                    launch=['launch','hit'], wreck=['destroyed','wreck'], assault=['fire'], jump=['jump','arrive'])
    rows = report['windows']
    check(report['schema'] == 'FV-008-traces/1' and report['hz'] == 120
          and report['histories'] == report['unique'] == len(rows) == 1000
          and len({r['trace'] for r in rows}) == len(rows), 'history count or shared trace')
    chain = sha256()
    events, coverage, operations, routes = Counter(), Counter(), Counter(), Counter()
    ticks = 0
    for i, row in enumerate(rows):
        case = scenarios[i%10]
        if case == 'mining' and i//10%5 > 1:
            case = 'training'
        check(row['scenario'] == case and row['seed'] == (49619+i*0x9e3779b9) & 0xffffffff
              and natural(row['start']) and natural(row['ticks']) and row['ticks'] > 4
              and all(hex_hash(row[k]) for k in ('initial','inputs','trace'))
              and all(natural(v) and v for v in row['events'].values())
              and all(row['events'].get(k) for k in required.get(case, ())), f'history window {i}')
        check(('op' in row) == (case == 'campaign') and ('route' in row) == (case == 'jump'),
              'campaign or route identity')
        if case == 'campaign':
            operations[row['op']] += 1
        if case == 'jump':
            routes[row['route']] += 1
        if case == 'mining':
            check(bool(row['events'].get('oreCut')) != bool(row['events'].get('oreCollect')), 'mining window')
        events.update(row['events'])
        coverage[case] += 1
        ticks += row['ticks']
        chain.update(row['trace'].encode('ascii'))
    check(dict(events) == report['events'] and dict(coverage) == report['coverage']
          and events['oreCut'] == events['oreCollect'] == 20
          and dict(operations) == report['operations'] == {f'cs{i:02}':6 if i <= 10 else 5 for i in range(1,19)}
          and dict(routes) == report['routes'] == {'jump:v1/'+r:25 for r in
              ('reach/lyra', 'lyra/reach', 'lyra/veil', 'veil/lyra')}, 'scenario or operation coverage')
    check(ticks == report['ticks'] == 30221 and report['comparisons'] == ticks*7
          and report['digest'] == chain.hexdigest() == '6d47b0761e7aa76bc43003a32c67693fbef9abba8929e7a4aec196c32f15cb58',
          'authoritative trace chain')
    arms = report['arms']
    check(set(arms) == {*TIERS, 'reference', 'muted', 'noParticles', 'switching'}, 'comparison arms')
    for name, arm in arms.items():
        basic = name == 'reference'
        silent = basic or name == 'muted'
        switching = name == 'switching'
        tier = name if name in TIERS else ('ultra' if switching else 'high')
        index = TIERS.index(tier)
        check(arm['digest'] == report['digest'] and arm['audioTicks'] == (0 if silent else ticks)
              and arm['switches'] == (ticks-len(rows) if switching else 0)
              and arm['redraws'] == (0 if basic else len(rows))
              and arm['draws'] == sum(arm['tiers'].values()) == (0 if basic else ticks+len(rows))
              and all(natural(n) and n for n in arm['tiers'].values())
              and set(arm['tiers']) == (set(TIERS) if switching else set() if basic else {tier}),
              'per-tick comparison ' + name)
        for key, limit in [('voices',24), ('plates',PLATES[index]), ('particles',FX['particles'][index]),
                           ('fragments',FX['fragments'][index])]:
            off = basic or limit == 0 or (silent and key == 'voices') or (
                name == 'noParticles' and key in ('particles','fragments'))
            count = arm[key]
            check(natural(count) and (count == 0 if off else 0 < count <= limit), name + ' ' + key)


def check_scene(stats, tier):
    index = TIERS.index(tier)
    check(all(natural(stats[k]) and stats[k] > 0 for k in ('calls','triangles','geometries','textures')),
          'missing WebGL counters')
    view = stats['presentation']
    fx, ships, env = view['fx'], view['ships'], view['environment']
    check(all(natural(fx[k]) and fx[k] <= limits[index] for k, limits in FX.items())
          and all(natural(n) and n for n in fx['kinds'].values())
          and fx['events'] == sum(fx['kinds'].values()) and fx['disposed'] is False
          and fx['particles'] == sum(fx[k] for k in ('sparks','sprites','rings','smoke'))
          and natural(fx['batches']) and fx['batches'] <= 5, 'destruction pool')
    check(ships['plateLimit'] == PLATES[index] and ships['lampLimit'] == LAMPS[index]
          and natural(ships['plates']) and ships['plates'] <= PLATES[index]
          and natural(ships['lamps']) and ships['lamps'] <= LAMPS[index]
          and natural(env['instances']) and env['instances'] <= env['capacity'] <= AMBIENT[index]
          and natural(env['particles']) and natural(env['lights'])
          and env['particles']+env['lights'] <= env['instances'], 'ship or environment limits')
    if 'audio' in stats:
        sound = stats['audio']
        check(natural(sound['voices']) and natural(sound['peakVoices']) and natural(sound['loops'])
              and sound['voices'] <= sound['peakVoices'] <= 24 and sound['loops'] <= 21, 'voice budget')
    post = view['post']
    check(natural(post['passes']) and post['passes'] <= (1 if index >= 2 else 0)
          and natural(post['rgbaBytes']) and post['rgbaBytes'] <= 4*6500000, 'finishing pass budget')


def check_smoke(report, digest):
    scenes = report['scenes']
    switches, fallback = report['switches'], report['copyFallback']
    check(report['status'] == 'pass' and report['errors'] == report['external'] == [] and report['zipSha256'] == digest
          and isinstance(report['renderer'], str) and report['renderer'] and report['chromium']
          and report['clock'] == 'controlled RAF' and report['syntheticPad'] is report['hud'] is report['camera'] is True
          and [r['id'] for r in scenes] == list(SCENES)
          and [r['tier'] for r in switches] == [*TIERS, *reversed(TIERS)]
          and natural(report['restarts']) and report['restarts'] == len(scenes)+len(switches)
          and report['quality'] == list(TIERS) and natural(report['careerMutations'])
          and report['careerMutations'] == 0, 'packaged showcase')
    for row in scenes:
        stats = row['stats']
        check_scene(stats, 'high')
        check(row['seed'] == 49619 and row['tick'] == 30 and row['status'] == 'flying'
              and len(row['pos']) == 3 and len(row['q']) == 4 and all(number(x) for x in row['pos']+row['q'])
              and isclose(sum(x*x for x in row['q']), 1, abs_tol=1e-6)
              and row['memory'] == [[stats['geometries'],stats['textures']]]*2
              and natural(row['audioVoices']) and row['audioVoices'] <= 24, 'scene restart ' + row['id'])
    for i, row in enumerate(switches):
        post = row['post']
        check(len(row['memory']) == 2 and all(natural(n) and n > 0 for n in row['memory'])
              and row['memory'] == switches[-1-i]['memory'] and post['fallback'] is False
              and post['passes'] == int(row['tier'] in ('high','ultra'))
              and post['rgbaBytes'] == 4*960*540*post['passes'], 'quality transitions')
    check(fallback['fallback'] is True and fallback['passes'] == fallback['rgbaBytes'] == 0, 'WebGL fallback')


def check_restarts(scenes):
    # Chromium checks pose equality across each pause and restart. Independently
    # recreate each recorded input prefix through the source flight controller.
    replay = """
        import {SCENES,createShowcase} from './src/showcase.js';
        console.log(JSON.stringify(SCENES.map(({id})=>{
          const flight=createShowcase(id);
          for(let i=0;i<30;i++)flight.step();
          const state=flight.state,ship=state.player??state;
          return {id,seed:flight.seed,tick:state.tick,status:state.status,pos:ship.pos,q:ship.q};
        })));
    """
    expected = json.loads(subprocess.check_output(['bun','-e',replay], cwd=ROOT))
    check([{k:row[k] for k in ('id','seed','tick','status','pos','q')} for row in scenes] == expected,
          'packaged poses differ from source')


def check_pose(pose, name, tier):
    camera, settings = pose['camera'], pose['settings']
    expected = {'shield':'combat', 'capital':'destruction', 'aperture':'jump'}.get(name, name)
    check(pose['id'] == expected and pose['tick'] == EXPOSURES[name] and pose['seed'] == 49619
          and pose['status'] == 'flying' and settings['quality'] == tier
          and settings['resolution'] == settings['exposure'] == 100 and settings['fov'] == 62
          and all(settings[key] is True for key in
                  ('effects','particles','detail','lights','weather','bloom','motion','flashes','feedback'))
          and settings['shake'] is False and settings['reducedMotion'] is False
          and camera['cockpit'] is (name in ('mining','aperture','shield'))
          and isclose(camera['aspect'], 16/9) and 30 < camera['fov'] < 120
          and pose['ship'] and (name not in WORLDS or pose['world'] == name)
          and pose['phase'] == {'aperture':'departure','jump':'transit','frontier':'arrival'}.get(name)
          and (name != 'campaign' or pose['operation'] == 'cs01'), 'camera or flight ' + name)
    for transform in (pose, camera):
        q = transform['q']
        check(len(transform['pos']) == 3 and len(q) == 4
              and all(number(x) for x in transform['pos']+q)
              and isclose(sum(x*x for x in q), 1, abs_tol=1e-6), 'invalid transform ' + name)


def check_captures(folder):
    report = read(folder, 'captures')
    sources = report['sources']
    check(report['status'] == 'PASS' and report['errors'] == [] and report['fullMatrix'] is True
          and report['viewport'] == dict(width=1152, height=648) and report['renderer']['device']
          and report['chromium'] and report['viewerSha256'] == sha(folder/'index.html'), 'capture gallery')
    check(sources['before'] == dict(commit=MERGE, tree=TREE, sourceSha256=RUNTIME)
          and sources['after']['sourceSha256'] == SPECTACLE_RUNTIME
          and sources['shared'] == dict(driverSha256=sha(ROOT/'scripts/capture_spectacle.py'),
              rigSha256=sha(ROOT/'scripts/spectacle-captures.js'), showcaseSha256=sha(ROOT/'src/showcase.js')),
          'capture input binding')
    pairs = report['pairs']
    check(set(pairs) == {tier+'/'+name for tier in TIERS for name in (EXPOSURES if tier == 'high' else SAMPLES)},
          'capture matrix')
    for key, pair in pairs.items():
        tier, name = key.split('/')
        pose = pair['match']
        check_pose(pose, name, tier)
        # A single shared match object is written only when both exposures
        # agree. The harness preserves a second pose on a mismatch.
        check('mismatch' not in pair and
              dict(pose, settings=dict(pose['settings'], quality='high')) == pairs['high/'+name]['match'],
              'different tier pose ' + key)
        for side in ('before','after'):
            shot = pair[side]
            filename = key+'-'+side+'.jpg'
            data = (folder/filename).read_bytes()
            check(shot['file'] == filename and shot['bytes'] == len(data)
                  and data.startswith(b'\xff\xd8') and data.endswith(b'\xff\xd9')
                  and shot['sha256'] == sha256(data).hexdigest()
                  and shot['buffer'] == ([568,320] if tier == 'retro' else [1152,648])
                  and number(shot['drawMs']) and shot['drawMs'] > 0
                  and shot['stats']['calls'] > 0 and shot['stats']['triangles'] > 0,
                  'capture bytes, resolution or metrics ' + filename)
        control = key in ('retro/sunrise', 'retro/jump')
        check(pair['identicalJPEG'] is control and (pair['before']['sha256'] == pair['after']['sha256']) == control,
              'unexpected identical or changed exposure ' + key)
        stats = pair['after']['stats']
        check_scene(stats, tier)
        expected = dict(combat='fighter', destruction='capital', shield='shield', mining='extract').get(name)
        if expected and tier == 'high':
            check(stats['presentation']['fx']['kinds'].get(expected, 0) > 0, 'missing ' + expected + ' effect')


def check_pcm(path, demo):
    check(path.name == demo['name'], 'WAV name')
    check(sha(path) == demo['sha256'], 'WAV digest')
    with wave.open(str(path), 'rb') as audio:
        check(audio.getnchannels() == 2 and audio.getsampwidth() == 2 and audio.getcomptype() == 'NONE'
              and audio.getframerate() == demo['rate'] == 48000
              and audio.getnframes() == demo['frames'] == 1280000, 'WAV format')
        samples = array('h', audio.readframes(demo['frames']))
    if sys.byteorder != 'little':
        samples.byteswap()
    # The report contains pre-quantisation Web Audio measurements. A
    # nearest-integer signed PCM encoding can differ by half a sample unit.
    check(len(samples) == 2*demo['frames'], 'truncated WAV')
    peak = max(max(samples), -min(samples))/32767
    rms = (sum(n*n for n in samples)/len(samples))**.5/32767
    check(abs(peak-demo['peak']) <= .51/32767 and abs(rms-demo['rms']) <= .51/32767,
          'WAV sample statistics')


def check_sound(folder, digest):
    report = read(folder, 'sound')
    files = ('audio.js','jump-sound.js','spectacle-audio.js','spectacle-audio-bank.js')
    check(report['status'] == 'PASS' and report['errors'] == report['externalRequests'] == []
          and report['source'] == {name:sha(ROOT/'src'/name) for name in files}, 'audio source or network')
    package = report['package']
    check(package['zipSha256'] == digest and package['mute'] is True and package['reloaded'] is True
          and package['defaults'] == dict(master='72', engineVol='80', effectsVol='80', environmentVol='80',
                                          music='36', radioVol='80'), 'packaged mixer controls')
    for key in ('fixed','resumed'):
        mix = package[key]
        check(mix['active'] is True and mix['state'] == 'running' and mix['engine'] == .23
              and mix['adaptive'] is mix['reverb'] is mix['spatial'] is False
              and mix['musicScene'] == 'original' and mix['backgroundLimit'] == 6,
              'packaged mixer ' + key)
    signal, resume = report['signal'], report['resume']
    for mix in (signal['asleep'], resume['awake'], package['fixed'], package['resumed']):
        check(natural(mix['voices']) and natural(mix['peakVoices']) and mix['voices'] <= mix['peakVoices'] <= 24
              and natural(mix['loops']) and 0 < mix['loops'] <= 21, 'audio resources')
    check(signal['before'] == signal['after'] and signal['sceneTransitions'] == 1000
          and signal['priority'] == [16,23,24] and signal['asleep']['state'] == 'suspended'
          and signal['asleep']['active'] is False and signal['asleep']['voices'] == 0
          and resume['awake']['state'] == 'running' and resume['awake']['active'] is True and resume['closed'] is True,
          'audio lifecycle')
    levels = signal['levels']
    check(all(.002 < levels[k] < 1 for k in ('flight','engineOnly','musicOnly'))
          and all(0 <= levels[k] < .0001 for k in ('mute','paused','engineOff'))
          and .002 < resume['rms'] < 1, 'audio signal levels')
    stereo, demo = report['stereo'], report['demo']
    check(stereo['left'][0] > 4*stereo['left'][1] >= 0 and stereo['right'][1] > 4*stereo['right'][0] >= 0
          and stereo['peakVoices'] == 24 and all(.002 < r['rms'] <= r['peak'] < 1 for r in (stereo, demo)),
          'stereo placement or clipping')
    check([row['scene'] for row in demo['chapters']] == [
        'exploration','approach','tunnel','industry','briefing','combat','fleet','gate','transit','commerce','recovery']
          and all(0 <= a['seconds'] < b['seconds'] < demo['frames']/demo['rate']
                  for a,b in zip(demo['chapters'], demo['chapters'][1:])), 'score cues')
    check(re.fullmatch(r'[A-Za-z0-9_.-]+\.wav', demo['name']) and hex_hash(demo['sha256'])
          and demo['rate'] == 48000 and demo['frames'] == 1280000 and 0 < demo['peakVoices'] <= 24,
          'detached WAV receipt')

def check_timing(row, fleet=False):
    intervals = sorted(row['intervalMs' if fleet else 'intervalsMs'])
    span = row['last']['tick']-row['first']['tick']
    seconds = sum(intervals)/1000
    check(len(intervals) == row['frames'] and intervals and intervals[0] > 0 and span > 0
          and isclose(seconds, row['elapsedSeconds' if fleet else 'seconds'])
          and isclose(row['ticksPerSecond'], span/seconds), 'frame intervals or tick rate')
    if fleet:
        check(seconds >= row['seconds']-.01 and row['p95Ms'] == intervals[ceil(.95*len(intervals))-1]
              and row['residentDelta'] == {k:row['after'][k]-row['before'][k] for k in
                                            ('geometries','textures','jsHeapUsedBytes')},
              'fleet duration, cadence or resource growth')
    else:
        check(row['warmupMs'] == 2000 and row['viewport'] == dict(width=1920, height=1080)
              and seconds+1e-6 >= row['requestedSeconds'] == 15 and row['ticks'] == span
              and row['maxFrameMs'] == intervals[-1] and row['frameMs'] ==
              {f'p{p}':intervals[ceil(len(intervals)*p/100)-1] for p in (50,95,99)}, 'High frame statistics')


def check_snapshot(state, summary):
    gpu = state['stats']
    view = gpu.get('presentation', {})
    fx, env = view.get('fx', {}), view.get('environment', {})
    sound = gpu.get('audio', view.get('audio', {}))
    values = dict(tick=state['tick'], terrainGeometryBytes=gpu['terrain']['geometryBytes'],
                  postRgbaBytes=view.get('post', {}).get('rgbaBytes'), fragments=fx.get('fragments'),
                  destructionParticles=fx.get('particles'), ambientParticles=env.get('particles'),
                  audioVoices=sound.get('voices'), peakAudioVoices=sound.get('peakVoices'),
                  audioLoops=sound.get('loops'), combatInstances=gpu.get('combat', {}).get('instances'))
    for key in ('calls','triangles','textures','geometries','textureBytes'):
        values[key] = gpu[key]
    optional = dict(shipLamps=view.get('ships', {}).get('lamps'),
                    ambientLights=env.get('lights'), destructionLights=fx.get('lights'))
    check(all(summary[k] == v for k,v in values.items())
          and all(summary[k] == v for k,v in optional.items() if k in summary), 'resource observations')


def check_performance_comparison(folder, digest):
    baseline = read(folder, 'baseline-1080')
    repeat = read(folder, 'baseline-1080-repeat')
    current = read(folder, 'candidate-1080')
    previous = read(CAMPAIGN, 'candidate-1080')
    fleet = read(folder, 'fleet-performance')
    summary = read(folder, 'comparison')
    tools = summary['tools']
    files = summary['files']
    check(summary['status'] == 'PASS' and summary['software'] is True and summary['hardware'] ==
          dict(dedicatedGpu='NOT RUN',physicalController='NOT RUN',hardwareEndurance='NOT RUN')
          and tools['drivers'] == {name:sha(ROOT/'scripts'/name) for name in ('benchmark.py','benchmark_capital.py')}
          and hex_hash(tools['chromeSha256'])
          and [f['name'] for f in files] == ['baseline-1080.json','candidate-1080.json','fleet-performance.json',
                                            'baseline-1080-repeat.json']
          and all(f['sha256'] == sha(folder/f['name']) for f in files), 'benchmark files and hardware scope')
    overlap = summary['baselineOverlap']
    check(overlap['scope'] and overlap['firstBaselineProcess'] and overlap['possibleConcurrentStaticGalleryDecode'],
          'missing baseline overlap disclosure')
    check(all(current[k] == baseline[k] == repeat[k] for k in
              ('cpu','os','chromium','gpu','drawingBuffer','warmupMs','requestedSeconds','viewport'))
          and all(current[f][k] == baseline[f][k] == repeat[f][k] for f in ('first','last')
                  for k in ('quality','mode','ruleset','speed','cockpit','seed','region','screen')),
          'changed benchmark environment or workload')
    for label, raw, archive in [('prior007',previous,ARCHIVE), ('baseline',baseline,ARCHIVE),
                                ('baselineRepeat',repeat,ARCHIVE), ('candidate',current,digest)]:
        check_performance(raw, archive)
        check_timing(raw)
        high = summary[label]
        check(high['meanMs'] == mean(raw['intervalsMs']) and all(high[k] == raw[k] for k in
              ('zipSha256','cpu','chromium','gpu','frames','seconds','fps','frameMs','maxFrameMs',
               'ticks','ticksPerSecond','mean60Fps')), 'changed benchmark summary ' + label)
        for frame in ('first','last'):
            check_snapshot(raw[frame], high['snapshots'][frame])
            if label == 'candidate':
                check_scene(raw[frame]['stats'], 'high')
    for suffix in ('','Repeat'):
        a, b = summary['baseline'+suffix], summary['candidate']
        delta = {key:b[key]-a[key] for key in ('fps','meanMs','ticksPerSecond')}
        for frame in ('first','last'):
            delta[frame] = {k:b['snapshots'][frame][k]-a['snapshots'][frame][k] for k in
                            ('calls','triangles','textures','geometries','textureBytes','terrainGeometryBytes')}
        check(summary['candidateMinusBaseline'+suffix] == delta, 'incorrect measurement delta')
    verify_workloads(fleet, digest)
    check(fleet['viewport'] == dict(width=1280, height=720) and fleet['playwright'] == tools['playwright']
          and len(summary['fleet']) == len(fleet['workloads']) == 7, 'fleet protocol')
    for i, work in enumerate(fleet['workloads']):
        check_timing(work, True)
        check((work['seconds'],work['tickSpan']) == ((20,1800) if i == 6 else (4,300))
              and summary['fleet'][i] == dict(seconds=work['elapsedSeconds'],
                  **{k:work[k] for k in ('workload','frames','fps','observed60Fps','p95Ms','residentDelta')}),
              'fleet limits or summary ' + work['workload'])


def verify_presentation(folder, digest, extended=False):
    check_histories(read(folder, 'traces'))
    smoke = read(folder/'browser', 'spectacle')
    check_smoke(smoke, digest)
    check_restarts(smoke['scenes'])
    check_sound(folder/'browser', digest)
    check_captures(folder/'captures')
    check_performance_comparison(folder/'performance', digest)
    if extended:
        actual = subprocess.check_output(['bun', 'scripts/spectacle-traces.js'], cwd=ROOT)
        check(actual == (folder/'traces.json').read_bytes(), 'different presentation history replay')


if __name__ == '__main__':
    import argparse
    from pathlib import Path

    parser = argparse.ArgumentParser(description='Check the detached FV-008 stereo recording against its receipt.')
    parser.add_argument('recording', type=Path)
    check_pcm(parser.parse_args().recording, read(FOLDER/'browser', 'sound')['demo'])
    print('PASS  detached PCM digest, format and measured levels')
