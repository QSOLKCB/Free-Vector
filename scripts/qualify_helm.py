#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Verify the Helmsman correction against the immutable Prospector review."""
import argparse
import json
import math
from pathlib import Path
import subprocess

from package_offline import ROOT, verify_archive
from qualify_industry import FOLDER as PREVIOUS, WORLDS
from verify_capital import read, manifest, sha, verify_voyages, verify_workloads
from verify_helmsman import verify_helm_before, verify_helmsman
from verify_network import verify_network
from verify_prospector import verify_prospector

FOLDER = ROOT / 'evidence/fv-006d-hf1'
PACKAGE = 'Free-Vector-v0.6.4-HF1-Offline.zip'
MERGE = '403e64b6d8738dcd6ff2009e9713b66efc614868'
HEAVY = dict(shrike=1.62, longhaul=.96, resolute=1.18)
REFERENCE = {'fighter','atmosphere','atlas','leviathan','titan','seeker','excavator','mule','harvester'}
PROGRAMS = {'turns-after': 'helm-turns.js', 'courses-after': 'helm-courses.js', 'slip-sweep': 'slip-sweep.js'}
UPDATED = {'verify_evidence.py','package_offline.py'}


def check(ok, label):
    if not ok:
        raise ValueError('HF1 · '+label)


def original():
    before = read(FOLDER, 'baseline')
    review = read(FOLDER, 'FV-006D-Review')
    check(sha(FOLDER/'FV-006D-Review.json') == before['reviewSha256'] ==
          '49e5100620035b6948dd65f3463c4e673df26607f6f8795a1adaf383c666b5b6'
          and review['extended'] and before['merged'] == MERGE
          and before['candidate'] == review['commit'] and before['tree'] == review['tree']
          and before['zipSha256'] == review['zipSha256']
          and read(FOLDER, 'FV-006D-Merge') == dict(review, commit=MERGE)
          and review['evidence'] == {**manifest(PREVIOUS), 'qualification.json':sha(PREVIOUS/'qualification.json')},
          'merged source, reviewed ZIP or historical evidence changed')
    verify_helm_before(FOLDER/'helm-before', review['zipSha256'])
    return review['zipSha256']


def verify_industry_tools(current):
    # The old receipt pins the old tools. Compare every observation, corpus,
    # and unchanged tool directly. HF1 pins both replacement tools below.
    prior = read(PREVIOUS, 'qualification')
    registered = read(FOLDER,'baseline')['recordedTools']
    check(set(registered) == UPDATED and
          {k:prior['tools'][k] for k in UPDATED} == registered and
          current == dict(prior, tools={**prior['tools'], **{k:sha(ROOT/'scripts'/k) for k in UPDATED}}),
          'Prospector qualification or tool binding')


def turns(old, new):
    devices = dict(keyboard=60,gamepad=60,mouse4=4,mouse10=10,mouse15=15,
                   mouse30=30,mouse60=60,mouse120=120,mouse240=240)
    for run, build in [(old,'PR16'),(new,'HF1')]:
        check(run['baseline']==MERGE and run['build']==build and run['runs']==216
              and run['pollHz']==devices and run['hz']==120 and run['countsPerSecond']==1200
              and set(run['hulls'])==REFERENCE.union(HEAVY), 'turn series')
    for hull in REFERENCE:
        check(old['hulls'][hull]==new['hulls'][hull], 'reference handling '+hull)
    for hull,limit in HEAVY.items():
        a,b = old['hulls'][hull],new['hulls'][hull]
        check(a['mouse30']['left'][1] > a['mouse60']['left'][1] > a['mouse120']['left'][1],
              'original clamp '+hull)
        for device in devices:
            row = b[device]
            check(row['left']==row['right'] and row['peakRadPerSecond']==limit
                  and row==b['mouse120' if device.startswith('mouse') else 'keyboard']
                  and all(0 < t < prev and abs(s-t/120)<.000051
                          for t,prev,s in zip(row['left'],a[device]['left'],row['seconds'],strict=True))
                  and len(row['left'])==2 and row['left'][0]<row['left'][1], hull+' '+device)


def courses(old, new, sweep):
    failures = {(s['test'],s['hull']) for s in old['launches']+old['syntheticApproaches'] if s['outcome']!='won'}
    check(failures=={(name,h) for h in HEAVY for name in
          ('mouse12px','axis4pct','bearing -90','bearing -100','bearing -120')}, 'failure witnesses')
    check(new['baseline']==MERGE and new['hz']==120 and new['build']=='HF1'
          and new['sourceSha256']==sha(PREVIOUS/'voyages/funded.json'), 'flight fixture')
    for key, count in [('launches',24),('syntheticApproaches',42),('probes',30)]:
        fields = lambda r:[(s['hull'],s['test']) for s in r[key]]
        check(fields(old)==fields(new) and len(set(fields(new)))==len(new[key])==count, 'course coverage '+key)
    check(len(new['precision'])==3 and {s['hull'] for s in new['precision']}==HEAVY.keys()
          and all(s['entry']['closing']<=100 for s in new['precision']), 'precision throttle')
    for s in new['launches']+new['syntheticApproaches']+new['precision']:
        e=s['entry']
        check(s['outcome']=='won' and s['ticks']>=120 and e['lipMM']>0
              and 0<=e['drift']<e['closing']<=200, 'slip crossing')
        if s['test']=='overspeed-retry':
            check(s['refused']['closing']>200 and s['refused']['reason']=='speed'
                  and s['refused']['tick']<s['ticks'], 'high speed retry')
    probes = {'unarmed':'clearance','early':'clearance','no-crossing':None,'outbound':'direction',
              'too-fast':'speed','lateral':'angle','outside-lip':'alignment'}
    for s in new['probes']:
        test=s['test']
        if test in probes:
            check(s['outcome']=='flying' and s.get('feedback')==probes[test], 'admission '+test)
        else:
            check(s['outcome']==('lost' if test=='solid-pier' else 'won'), 'contact '+test)
    pay = dict(shrike=11240,longhaul=14840,resolute=12620)
    check(len(new['settlements'])==3 and {s['hull'] for s in new['settlements']}==pay.keys(), 'paid hulls')
    for s in new['settlements']:
        check(s['delta']==pay[s['hull']] and s['escort'] and s['salvage']==s['conflicts']==2
              and s['interrupted']==s['concurrentRetry']==s['reopenedRetry']==s['writes']==1,
              'single settlement '+s['hull'])
    check(sweep['runs']==sweep['entries']==1008 and sweep['minimumClearanceMM']>0
          and sweep['byHull']==dict.fromkeys(HEAVY,336) and sweep['byWorld']==dict.fromkeys(WORLDS,144)
          and sweep['bySpeed']==dict.fromkeys(['0','100','180'],336)
          and sweep['byPitch']==dict.fromkeys(['-20','0','20'],336), 'approach coverage')


def helm_record(digest, extended=False):
    check((FOLDER/(PACKAGE+'.sha256')).read_text()==f'{digest}  {PACKAGE}\n', 'archive checksum')
    check(sha(FOLDER/'courses-before.json')=='ceff86beccacf1f90c6702f793cfb481138c7f849a4e5fcd64a7f6948dc739a1'
          and sha(FOLDER/'turns-before.json')=='84568ab97c0f622c39cce48714143f627a1aed0751bb569741badaef88cc19b1',
          'before evidence')
    turns(read(FOLDER,'turns-before'),read(FOLDER,'turns-after'))
    courses(read(FOLDER,'courses-before'),read(FOLDER,'courses-after'),read(FOLDER,'slip-sweep'))
    verify_helmsman(FOLDER/'helm',digest)
    verify_voyages(FOLDER/'voyages',digest)
    verify_prospector(FOLDER/'voyage',digest)
    verify_network(FOLDER/'network',digest)
    verify_workloads(read(FOLDER,'fleet-performance'),digest)
    high=read(FOLDER,'candidate-1080')
    check(high['status']=='PASS' and high['offline'] and not high['errors'] and high['zipSha256']==digest
          and high['softwareRequested'] and high['living'] and 'SwiftShader' in high['gpu']
          and high['drawingBuffer']==[1920,1080] and high['requestedSeconds']==15
          and high['first']['quality']==high['last']['quality']=='high'
          and math.isclose(high['fps'],high['frames']/high['seconds'])
          and high['mean60Fps']==('PASS' if high['fps']>=60 else 'FAIL'), 'HIGH measurement')
    if extended:
        for stem,program in PROGRAMS.items():
            raw=subprocess.check_output(['bun','scripts/'+program],cwd=ROOT)
            check(raw==(FOLDER/(stem+'.json')).read_bytes(),'divergent '+stem)
    programs = UPDATED.union(PROGRAMS.values(),{'verify_helmsman.py','smoke_helmsman.py','qualify_helm.py'})
    return dict(format='free-vector.helmsman-qualification.v1',package=PACKAGE,zipSha256=digest,
                runtimeSource=read(FOLDER,'http')['sourceSha256'],owner='OWNER VALIDATION REQUIRED',
                hardware=dict(gpu='NOT RUN',peripherals='NOT RUN',endurance='NOT RUN'),
                tools={k:sha(ROOT/'scripts'/k) for k in programs}, files=manifest(FOLDER))


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip',type=Path)
    args=parser.parse_args()
    check(args.zip.name==PACKAGE,'wrong filename')
    original()
    print(json.dumps(helm_record(verify_archive(args.zip)),indent=2,sort_keys=True))
