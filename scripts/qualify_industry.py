#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Bind the numbered Prospector observations to one verified portable build."""
import argparse
import json
import math
from pathlib import Path
import subprocess

from package_offline import ROOT, verify_archive
from verify_capital import (manifest, read, sha, tool_manifest, verify_voyages,
                            verify_workloads)
from verify_network import verify_network

FOLDER = ROOT / 'evidence/fv-006d'
HISTORY = FOLDER.parent / 'fv-006c'
WORLDS = {'cinder', 'iskra', 'vesper', 'aurelia', 'pelagos', 'brimstone', 'noctis'}
PACKAGE = 'Free-Vector-v0.6.4-Offline.zip'
PROGRAMS = {'industrial-flight': 'industrial-flight', 'industry': 'industry-corpus',
            'prospect-corpus': 'prospect-corpus'}


def check(condition, label):
    if not condition:
        raise ValueError('Prospector • ' + label)


def baseline():
    b = read(FOLDER, 'baseline')
    r = read(FOLDER, 'FV-006C-Review')
    check(sha(FOLDER / 'FV-006C-Review.json') == b['reviewSha256'] ==
          '35ff32a33fdc3f8a89db9329ba08250b4b527bd2e16f594f7ccb901d60dd2b99'
          and b['candidate'] == r['commit'] and b['tree'] == r['tree'] and r['extended']
          and b['decision'] == 'PASS' and b['zipSha256'] == r['zipSha256']
          and b['merged'] == '5d49b5a3ee13584a3e6307265ea16c21460c0c9e'
          and read(FOLDER, 'FV-006C-Merge') == dict(r, commit=b['merged'])
          and r['evidence'] == dict(manifest(HISTORY), **{'qualification.json': sha(HISTORY/'qualification.json')}),
          'accepted candidate, merged tree or historical bytes')
    high = read(HISTORY, 'candidate-1080')
    check(b['software60FPS'] == high['mean60Fps'] == 'FAIL'
          and b['swiftShader1080HighFPS'] == round(high['fps'], 3) == .979
          and all(b[key] == 'NOT RUN' for key in ('dedicatedGPU', 'physicalPeripherals', 'hardwareEndurance')),
          'historical qualification boundary')
    check(sha(FOLDER/'studies/pickup.json') == '7f26860b4ddacccc16a064061ef0c94de4cfefc9d49d516c03b6248099055b77'
          and sha(FOLDER/'studies/return/surface.json') == '8681138bd9553bb45e235982e036680da36b2d0c7c026ccf1fa58f72aa0060a9',
          'donor loss fixtures or historical return')
    return b['zipSha256']


def check_industry(geo, books, ships):
    check(geo['layouts'] == 1008 and geo['histories'] == geo['repeat'] == 2016
          and geo['drone'] + geo['manual'] >= 1000
          and geo['byWorld'] == dict.fromkeys(WORLDS, 144) and geo['faces'] == 16*geo['layouts']
          and geo['cut'] == geo['taken'] + geo['loose'] and
          all(geo[k] > 0 for k in ('occluded', 'blockedFull', 'partial', 'drone', 'manual', 'interruptions')),
          'finite extraction and geometry')
    check(books['seeds'] == books['restored'] == books['extractionHistories'] ==
          books['productionHistories'] == books['economicHistories'] == 1000
          and set(books['worlds']) == WORLDS and sum(books['worlds'].values()) == 1000
          and set(books['products']) == {'truss', 'array', 'pump', 'cell'} and min(books['products'].values()) > 0
          and books['interruptions'] == dict(flight=1000, process=3000, collect=3000, fulfil=1000, deliver=1000)
          and books['partial'] == 250 and books['retries'] == 15000 and books['refusals'] >= 19500,
          'interrupted transfers, processing or economic coverage')
    circuits = ships['circuits']
    check(ships['status'] == 'PASS' and ships['sourceSha256'] == sha(HISTORY/'voyages/fighter.json')
          and len(circuits) == 4 and {r['hull'] for r in circuits} == {'seeker', 'excavator', 'mule', 'harvester'}
          and all(len(r['legs']) == 57 for r in circuits) and ships['dockings'] == 228
          and ships['lanes'] == 168 and ships['maxMissUm'] <= 10, 'industrial flight coverage')


def qualification(digest, extended=False):
    from verify_prospector import verify_prospector
    check((FOLDER/(PACKAGE+'.sha256')).read_text() == f'{digest}  {PACKAGE}\n', 'archive digest')
    check_industry(*(read(FOLDER, stem) for stem in ('prospect-corpus', 'industry', 'industrial-flight')))
    verify_prospector(FOLDER/'voyage', digest)
    verify_voyages(FOLDER/'voyages', digest)
    verify_network(FOLDER/'network', digest)
    for observation in ('candidate-1080', 'studies/shared-1080'):
        high = read(FOLDER, observation)
        check(high['status'] == 'PASS' and high['zipSha256'] == digest and high['offline']
              and high['softwareRequested'] and high['living'] and not high['errors']
              and 'SwiftShader' in high['gpu'] and high['drawingBuffer'] == [1920,1080]
              and high['requestedSeconds'] == 15 and high['first']['quality'] == high['last']['quality'] == 'high'
              and math.isclose(high['fps'], high['frames']/high['seconds'])
              and high['mean60Fps'] == ('PASS' if high['fps'] >= 60 else 'FAIL'), 'HIGH measurement '+observation)
    verify_workloads(read(FOLDER, 'fleet-performance'), digest)
    if extended:
        for stem, script in PROGRAMS.items():
            result = subprocess.check_output(['bun', 'scripts/'+script+'.js'], cwd=ROOT)
            check(result == (FOLDER/(stem+'.json')).read_bytes(), 'divergent '+stem)
    tools = tool_manifest()
    for program in ('qualify_industry.py', 'verify_evidence.py', 'verify_prospector.py',
                    'prospector-replay.js', 'smoke_prospector.py', 'package_offline.py',
                    *(name+'.js' for name in PROGRAMS.values())):
        tools[program] = sha(ROOT / 'scripts' / program)
    return dict(format='free-vector.prospector-qualification.v1', package=PACKAGE, zipSha256=digest,
                runtimeSource=read(FOLDER,'http')['sourceSha256'], chartSha256=sha(ROOT/'src/chart.js'),
                owner='OWNER VALIDATION REQUIRED',
                regression=dict(freeFlightTicks=57600, ascensionLegs=500, syntheticInputs=144),
                hardware=dict(gpu='NOT RUN', peripherals='NOT RUN', endurance='NOT RUN'),
                tools=tools, files=manifest(FOLDER))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    args = parser.parse_args()
    check(args.zip.name == PACKAGE, 'wrong filename')
    baseline()
    print(json.dumps(qualification(verify_archive(args.zip)), indent=2, sort_keys=True))
