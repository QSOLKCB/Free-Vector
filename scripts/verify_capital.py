#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Check the physical observations separately from the durable journal."""
import hashlib
import json
import math
from pathlib import Path
import subprocess
import sys

from verify_network import verify_network

ROOT = Path(__file__).resolve().parents[1]


def require(ok, what):
    if not ok:
        raise ValueError("Capital Fleet • " + what)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check_crossing(trip, heavy):
    # Independent oracle for the two Cinder station-keeping frames. Derive
    # centre, sign and radius without trusting the observed admission flag.
    initial, final = trip['initial'], trip['final']
    events = final['log']
    home, radius, z, depth, speed = (('slip/cinderEast', 275, -54200, 72, 100) if heavy
                                     else ('watch/ark', 65, -54550, 55, 130))
    gate = [26840, 23500, z]
    start, end = events[0], events[-2]
    require(start['type'] == 'launch' and start['tick'] == 0 and start['source'] == home and
            start['pos'] == [gate[0], gate[1], z + depth] and start['vel'] == [0, 0, -speed] and
            start['id'] == end['id'] == initial['id'] == final['player'], "vessel at launch")
    require(end['type'] == 'dock' and sum(e['type'] == 'dock' for e in events) == 1 and
            initial['home'] == end['dock'] == final['home'] == home and end['hp'] > 0 and
            end['gate'] == initial['gate'] == gate and end['radius'] == radius and
            math.isclose(end['craftRadius'], 78.64351530800235 if heavy else 9.3) and
            events[-1]['type'] == 'won' and events[-1]['pos'] == end['pos'] and
            end['tick'] == final['tick'] == events[-1]['tick'], "service identity")
    a, b, velocity = end['previous'], end['pos'], end['vel']
    require(a[2] < z <= b[2] and velocity[2] > 0 and
            all(math.isclose((q-p)*120, v, abs_tol=1e-7) for p, q, v in zip(a, b, velocity, strict=True)),
            "inbound 120 Hz displacement")
    t = (z-a[2])/(b[2]-a[2])
    radial = math.hypot(*(a[i]+t*(b[i]-a[i])-gate[i] for i in range(2)))
    require(radial + end['craftRadius'] < radius, "aperture clearance")
    require(any(s['pos'][2] < z-600 for s in trip['samples']) and
            any(s['assist'] == 'dock' for s in trip['samples']), "outbound and return")


def check_sortie(trip, heavy):
    first, end = trip['initial'], trip['final']
    log = end['log']
    require(trip['finished'] and not trip.get('premature') and not trip.get('failed') and
            first['world'] == end['world'] == 'cinder' and first['difficulty'] == 'cadet' and
            first['scenario'] == end['scenario'] == 'assault' and end['status'] == 'won' and
            first['hull'] == ('shrike' if heavy else 'fighter') and
            first['upgrades'] == (['turret'] if heavy else []) and
            end['wing'] == 'follow' and end['launches'] >= 1 and end['combatStats']['fired'] > 0 and
            all(a['tick'] <= b['tick'] for a, b in zip(log, log[1:])), "sortie")
    require([c['code'] for c in trip['commands']] == ['KeyG','KeyJ','Space','KeyR','KeyZ','KeyL'] and
            [e['order'] for e in log if e['type']=='command'] ==
            ['wing','assistFleet','subsystem','salvage','dock'], "pilot orders")
    me = first['id']

    def event(kind, **props):
        for e in log:
            if e['type'] == kind and all(e.get(k) == v for k,v in props.items()):
                return e
        raise ValueError(f"Missing {kind} {props}")

    event('launch', source='watch/ark', wingman=True)
    event('fire', id=me, mount='bow' if heavy else 'pulse')
    if heavy:
        event('fire', id=me, weapon='Turret')
    incoming = event('hit', id=me)
    require(incoming['absorb'] > 0 and 0 <= incoming['sector'] < (6 if heavy else 1) and
            len(trip['samples'][0]['shields']) == (6 if heavy else 1), "shield absorption")
    strike = event('hit', source=me, id='raider0')
    target = event('command', order='subsystem', target='raider1', subsystem='engine')
    disable = event('disabled', source=me, id='raider1', system='engine')
    slow = event('impaired', id='raider1')
    require(strike['tick'] < target['tick'] <= disable['tick'] < slow['tick'] and
            slow['limit'] == slow['normalLimit']/5 > 0 and
            any(s['drive'] == 0 and s['enemySpeed'] < slow['speed'] for s in trip['samples']),
            "engine loss and observed deceleration")
    require(len(set(end['salvage'])) == len(end['salvage']) > 0 and
            [e['id'] for e in log if e['type']=='salvage'] == end['salvage'] and
            any(w.endswith('/raider1') for w in end['salvage']), "unique wrecks")
    for identity in end['salvage']:
        source = identity.split('/')[-1]
        loss = event('destroyed', id=source)
        wreck = event('wreck', id=identity, source=source)
        salvage = event('salvage', id=identity, source=source)
        require(loss['tick'] == wreck['tick'] <= salvage['tick'] < end['tick'] and
                wreck['pos'] == salvage['pos'], "physical salvage " + identity)
    check_crossing(trip, heavy)


def verify_voyages(folder, digest):
    from verify_fleet_ledger import verify_ledger
    r = json.loads((folder/'voyages.json').read_bytes())
    require(r['status']=='PASS' and r['offline'] and r['zipSha256']==digest and
            not r['unexpectedRequests'] and not r['errors'], "ZIP voyage")
    journals = {'historical','funded','boarded','fitted','wing-paid','captain-paid','fighter'}
    require(set(r['journals']) == journals and r['restored']==r['journals']['captain-paid'] and
            all(sha(folder/(name+'.json'))==r['journals'][name] for name in journals), "journal hashes")
    require((folder/'historical.json').read_bytes() == (ROOT/'evidence/fv-006b/voyage/traded.json').read_bytes()
            and (folder/'funded.json').read_bytes() ==
            subprocess.check_output(['bun','scripts/capital-fixture.js'], cwd=ROOT), "source and funding")
    shots = {'shipyard','outfitter','restored','returned','academy','battle','tactics'}
    shots.update(f"{ship}-{phase}" for ship in ('wing','captain') for phase in ('launch','attack','approach','paid'))
    require(set(r['screenshots'])=={s+'.jpg' for s in shots} and
            all(sha(folder/k)==v for k,v in r['screenshots'].items()), "live captures")
    academy = r['academy']
    require(academy['unchanged']==r['journals']['fighter'] and academy['career'] is None and
            academy['scenario']=='battle' and academy['hulls'].count('ark')==2 and
            academy['tick']>=academy['paused']+120 and academy['statistics']['fired']>0 and
            academy['launches']>0, "academy isolation")
    for key in ('wing','captain'):
        check_sortie(r['voyages'][key], key=='captain')
    verify_ledger(folder, r)


def read(folder, name):
    return json.loads((folder / (name + '.json')).read_bytes())


def verify_carrier(folder):
    donor = read(folder, 'carrier-reference')
    require(sha(folder/'carrier-reference.json') == 'b44d6d4123b4e5787b3c8cfd90275b0108e96c834ebaac614b93f20c382a9c50'
            and donor['commit'] == 'eeaffa40ff2243c8350b72304ec45f6e3d502802' and
            donor['counts'] == {'inv016': {'tests':4, 'forward_inverse_cases':1944, 'analytic_derivative_cases':45},
                                'inv017': {'tests':4, 'finite_histories':4681}}, "reference domain")
    c = read(folder, 'carrier')
    frames, plane, complement = c['frames'], c['aperture'], c['complement']
    require(frames['forwardInverse']==1944 and frames['analyticDerivatives']==45 and
            0 <= frames['maximum']['positionM'] <= 1e-7 and 0 <= frames['maximum']['velocityMps'] <= 1e-9 and
            plane['admitted']==plane['refused']==512 and plane['deniedWhileMoving']==2048, "frame domain")
    require(complement['shortHistories']==4681 and complement['seededHistories']==1024 and
            complement['accepted']>0 and complement['refused']>0 and len(c['sorties'])==6,
            "serial histories")
    for sortie in c['sorties']:
        ids = [s for group in ('available','airborne','recovery','destroyed') for s in sortie['final'][group]]
        require(sorted(ids)==[f'watch/ark/fighter/{i}' for i in range(1,5)], "non-disjoint complement")
    require(sha(folder/'early-diversion.json')=='0cb571831b3ac954031029418a472917136b2b27089990e20a82643141de9d94'
            and read(folder,'early-diversion')['tick']==65 and
            any(s['fault']=='early diversion' and s['ticks']==1357 for s in c['sorties']), "diversion regression")


def verify_corpora(folder):
    verify_carrier(folder)
    geometry = read(folder,'geometry')
    require(set(geometry['models'])=={'shrike','longhaul','resolute','ironclad','vanguard','dreadstar','ark','berth'}
            and all(0 <= row['largestFaceErrorMicrometres'] <= 11 for row in geometry['models'].values()) and
            geometry['quarterTurnSweeps']==dict(seed=442384,contact=489,clear=535,bothOrders=True) and
            [(r['id'],r['centralPasses'],r['railContacts']) for r in geometry['corridors']]==
            [('ark',28,28),('berth',6,6)], "geometry")
    g = read(folder,'turret')
    require(g['trials']==1024==sum(g['damage']['sectors'].values())==g['damage']['driftedImpacts']
            ==g['damage']['duplicatesRefused']==g['tracking']['admitted']==g['tracking']['wallRefusals']
            ==g['tracking']['destroyedRefusals'] and g['counterexample']['world']=='vesper'
            and g['counterexample']['patch']!=g['counterexample']['survey'], "turrets and sectors")
    accounts = read(folder,'capital-ledger')
    require(accounts['status']=='PASS' and accounts['histories']==accounts['restores']==1000 and
            accounts['orders']==accounts['retries']==8000 and accounts['interruptions']==2000 and
            accounts['fixture']['sha256']==sha(folder/'voyages/funded.json'), "ledger corpus")
    fleet = read(folder,'fleet')
    totals = fleet['totals']
    require(fleet['status']=='PASS' and totals['scenarios']==1000 and totals['contactHits']>0 and
            len({(r['world'],r['hull']) for r in fleet['dockings'] if r['clearanceMM']>0})==21 and
            fleet['endurance']['ticks']==72000 and fleet['endurance']['npcKills']>0 and
            len(read(folder,'cost')['runs'])==8, "encounters and endurance")


def verify_cost(folder, digest):
    pilot = read(folder,'candidate-1080')
    earlier = read(folder.parent/'fv-006b','candidate-1080')
    require(pilot['zipSha256']==digest and pilot['softwareRequested'] and pilot['living'] and
            pilot['status']=='PASS' and pilot['offline'] and 'SwiftShader' in pilot['gpu'] and
            pilot['first']['quality']==pilot['last']['quality']=='high' and
            pilot['requestedSeconds']==15 and not pilot['errors'] and pilot['drawingBuffer']==[1920,1080]
            and all(pilot['first'][k]==earlier['first'][k] for k in ('seed','ruleset','region','mode','speed'))
            and pilot['mean60Fps']==('PASS' if pilot['fps']>=60 else 'FAIL')
            and math.isclose(pilot['fps'],pilot['frames']/pilot['seconds']), "1080p measurement")
    cold = read(folder,'fleet-cold')
    require(cold['zipSha256']==digest and cold['academyBefore']==cold['academyAfter'] and
            cold['observed60Fps']=='FAIL' and cold['fps']<60, "shared cold observation")
    for name in ('fleet-shared','fleet-performance'):
        verify_workloads(read(folder,name), digest)


def verify_workloads(obs, digest):
    require(obs['status']=='PASS' and obs['zipSha256']==digest and obs['hardware']=='NOT RUN' and
            obs['offline'] and not obs['errors'] and 'SwiftShader' in obs['renderer'] and
            [w['scenario'] for w in obs['workloads']]==
            ['intercept','corvette','broadside','recovery','duel','battle','battle'], "Academy samples")
    for row in obs['workloads']:
        intervals = row['intervalMs']
        require(row['first']['buffer']==[568,320] and row['first']['difficulty']=='cadet' and
                row['first']['quality']==obs['quality']=='retro' and
                (row['last']['launches']>0 if row['scenario']=='recovery' else
                 row['last']['fired']>row['first']['fired']) and
                len(intervals)==row['frames']>=8 and min(intervals)>0 and
                row['last']['tick']>=row['first']['tick']+row['tickSpan'] and
                math.isclose(row['fps'],len(intervals)*1000/sum(intervals)) and
                row['observed60Fps']==('PASS' if row['fps']>=60 else 'FAIL') and
                row['after']['fleetClosed'] and all(row['before'][k]==row['after'][k]
                for k in ('textures','geometries')), "sample or disposal " + row['workload'])


def manifest(folder):
    return {p.relative_to(folder).as_posix():sha(p) for p in sorted(folder.rglob('*'))
            if p.is_file() and p != folder/'qualification.json'}


def verify_capital(folder, digest, extended):
    record = read(folder,'qualification')
    require(record['tools']==tool_manifest(), "changed qualification program")
    require(record['package']=='Free-Vector-v0.6.3-Offline.zip' and record['zipSha256']==digest
            and record['runtimeSource']==read(folder,'http')['sourceSha256'] and
            record['owner']=='OWNER VALIDATION REQUIRED' and record['files']==manifest(folder),
            "candidate binding")
    require(record['regression']==dict(freeFlightTicks=57600,ascensionLegs=500,syntheticInputs=144)
            and record['hardware']==dict(gpu='NOT RUN',peripherals='NOT RUN',endurance='NOT RUN'),
            "coverage scope")
    verify_voyages(folder/'voyages', digest)
    verify_network(folder/'network', digest)
    verify_corpora(folder)
    verify_cost(folder, digest)
    if extended:
        programs = {'fleet':'capital-corpus','geometry':'capital-geometry','turret':'turret-corpus',
                    'carrier':'carrier-corpus','capital-ledger':'capital-ledger'}
        for name, script in programs.items():
            require(subprocess.check_output(['bun','scripts/'+script+'.js'],cwd=ROOT)==
                    (folder/(name+'.json')).read_bytes(), "deterministic replay "+name)
        for name in ('survey','inventory','income','rigid'):
            path = folder/'studies'/name
            cmd = [sys.executable, path.with_suffix('.py')] if name=='rigid' else ['bun',path.with_suffix('.js')]
            require(subprocess.check_output(cmd,cwd=ROOT)==path.with_suffix('.json').read_bytes(),
                    "baseline study "+name)


def tool_manifest():
    programs = ['smoke_capital.py','verify_capital.py','verify_fleet_ledger.py','benchmark_capital.py',
                'carrier-reference.py','smoke_network.py','smoke_browser.py','smoke_orbital_sidebar.py',
                'smoke_http.py','smoke_audio.py','smoke_depth_audio.py','benchmark.py','observatory.js',
                'capital-corpus.js','capital-geometry.js','turret-corpus.js','carrier-corpus.js',
                'capital-ledger.js','capital-fixture.js']
    return {name:sha(ROOT/'scripts'/name) for name in programs}


if __name__ == '__main__':
    import argparse
    from package_offline import verify_archive
    parser = argparse.ArgumentParser(description="Emit a manifest after checking newly captured evidence.")
    parser.add_argument('zip',type=Path)
    args = parser.parse_args()
    folder = ROOT/'evidence/fv-006c'
    digest = verify_archive(args.zip)
    require(args.zip.name=='Free-Vector-v0.6.3-Offline.zip' and
            (folder/(args.zip.name+'.sha256')).read_text()==f'{digest}  {args.zip.name}\n', 'reviewed ZIP')
    verify_voyages(folder/'voyages',digest)
    verify_network(folder/'network',digest)
    verify_corpora(folder)
    verify_cost(folder,digest)
    print(json.dumps(dict(format='free-vector.capital-qualification.v1',package=args.zip.name,
                          zipSha256=digest,runtimeSource=read(folder,'http')['sourceSha256'],
                          regression=dict(freeFlightTicks=57600,ascensionLegs=500,syntheticInputs=144),
                          hardware=dict(gpu='NOT RUN',peripherals='NOT RUN',endurance='NOT RUN'),
                          owner='OWNER VALIDATION REQUIRED',tools=tool_manifest(),files=manifest(folder)),
                     indent=2,sort_keys=True))
