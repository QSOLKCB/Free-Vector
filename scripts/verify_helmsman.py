# SPDX-License-Identifier: Apache-2.0
"""Check the observed Academy trajectories against the Cinder slip."""
from hashlib import sha256
import json
import math
from pathlib import Path

COURSES = {'shrike': ('corvette','mouse',78.64351530800235),
           'longhaul': ('escort','pad',120.70916752674587),
           'resolute': ('broadside','keyboard',152.09931993602078)}


def check(ok, label):
    if not ok:
        raise ValueError('Helmsman · '+label)


GATE = [26840,23500,-54200]
SLIP = 'slip/cinderEast'


def check_flight(flight, hull):
    scenario, device, _ = COURSES[hull]
    check(flight['launch'] == dict(hull=hull,gate=GATE,origin=GATE,home=SLIP,scenario=scenario,
                                   difficulty='peaceful',world='cinder',seed=49619)
          and flight['device'] == device and flight['done'] and 'error' not in flight,
          hull+' exercise')
    commands, rows, final = flight['commands'], flight['samples'], flight['final']
    request, turn, release = (flight[key] for key in ('request','turn','release'))
    check(0 <= flight['lock'] <= turn < release < request < 430
          and 68 <= release-turn <= 98 and 56 <= request-release <= 86,
          hull+' input timing')
    start = {'mouse': [[turn,'mouse',160]], 'keyboard': [[turn,'KeyQ',True],[release,'KeyQ',False]],
             'pad': [[turn,'stick',.8],[release,'stick',0]]}[device]
    after = commands[len(start):]
    trigger = ([[request,'L3',True],[after[1][0],'L3',False]] if device == 'pad'
               else [[request,'KeyL',True],[request,'KeyL',False]])
    check(commands[:len(start)] == start and after[:2] == trigger
          and request <= after[1][0] <= request+30, hull+' deliberate steering and docking control')
    pulses = after[2:]
    if device == 'keyboard':
        check(not pulses, 'unrequested keyboard activity')
    else:
        action, magnitude = ('mouse',12) if device=='mouse' else ('stick',.23)
        check(len(pulses)>=8 and pulses[0][0]>request and pulses[-1][0]>=final['tick']-72 and
              all([k,x]==[action,magnitude*(-1)**i] for i,(_,k,x) in enumerate(pulses)) and
              all(42<=b[0]-a[0]<=72 for a,b in zip(pulses,pulses[1:])), hull+' noise exposure')
    # A single 160-count mouse event formerly turned Shrike by <0.01 rad.
    # Check the real nose rotation before assistance can contribute any slew.
    pose = flight['requestPose']
    x,y,z,w = pose['q']
    angle = math.atan2(-2*(x*z+w*y),1-2*(x*x+y*y))
    check(pose['tick']==request and not pose['cleared'] and pose['assist'] is None
          and (angle<-.10 if device=='keyboard' else angle>.10), hull+' pre-guidance yaw')
    check(rows[0]['tick']<=30 and rows[-1]==flight['latest'] and rows[-1]['tick']==final['tick']
          and rows[-1]['pos']==final['log'][-1]['pos'] and rows[-1]['stage']=='moored',
          hull+' snapshot bounds')
    for s in rows:
        clearance=0 if s['cleared'] else max(0,400-math.dist(GATE,s['pos']))
        check(abs(s['clearance']-clearance)<1e-6, hull+' displayed departure distance')
    for old,new in zip(rows,rows[1:]):
        dt = new['tick'] - old['tick']
        check(0<dt<=54 and math.dist(old['pos'],new['pos'])<=dt*490/120+.0001
              and (not old['cleared'] or new['cleared']), hull+' trajectory discontinuity')
    assisted = [s for s in rows if request < s['tick'] < final['tick']]
    check(assisted and all(s['assist']=='dock' for s in assisted)
          and any(s['clearance']>0 and s['stage']=='clear' for s in assisted)
          and any(s['cleared'] and math.dist(GATE,s['pos'])>=400 for s in assisted)
          and any(s['stage']=='final' and s['inbound'] and s['pos'][2]<GATE[2]-100 for s in assisted),
          hull+' clearance, guidance or final leg')
    check_crossing(flight, hull)


def check_crossing(flight, hull):
    radius = COURSES[hull][2]
    final, request, rows = flight['final'], flight['request'], flight['samples']
    events=final['log']
    check(final['status']=='won' and final['home']==SLIP and 120<=final['tick']<=6000
          and events==flight['log'] and events[0]['type']=='launch' and events[0]['source']==SLIP
          and events[0]['pos']==[26840,23500,-54128] and events[0]['vel']==[0,0,-100]
          and [(e['tick'],e['order']) for e in events if e['type']=='command']==[(request+1,'dock')]
          and sum(e['type']=='dock' for e in events)==1
          and events[-2]['type']=='dock' and events[-1]['type']=='won', hull+' single recovery')
    dock=events[-2]
    a,b,v=dock['previous'],dock['pos'],dock['vel']
    check(dock['dock']==SLIP and dock['tick']==final['tick'] and dock['id']==final['player']
          and dock['gate']==GATE and dock['radius']==275 and dock['craftRadius']==radius
          and a[2]<GATE[2]<=b[2] and b==rows[-1]['pos'] and dock['hp']>0
          and 0<v[2]<=200 and math.hypot(*v[:2])<v[2]
          and all(abs((end-begin)*120-speed)<1e-7 for begin,end,speed in zip(a,b,v,strict=True)),
          hull+' slip velocity or crossing')
    fraction=(GATE[2]-a[2])/(b[2]-a[2])
    check(math.hypot(*(a[i]+(b[i]-a[i])*fraction-GATE[i] for i in (0,1)))+radius<275,
          hull+' slip clearance')


def verify_helmsman(out, digest, report=None):
    folder=Path(out)
    if report is None:
        report=json.loads((folder/'helm.json').read_bytes())
        check(report['status']=='PASS','failed browser run')
    check(report['zipSha256']==digest and report['offline'] and not report['externalRequests']
          and not report['errors'] and report['hardware']=='NOT RUN' and 'SwiftShader' in report['renderer']
          and report['quality']=='retro' and report['viewport']==dict(width=1280,height=720)
          and set(report['flights'])==set(COURSES), 'ZIP, browser, hardware or course coverage')
    shots=report['screenshots']
    check(set(shots)=={h+'-'+stage+'.jpg' for h in COURSES for stage in ('departure','final')}
          and len(set(shots.values()))==len(shots),'HUD captures')
    check_shots(folder, shots)
    for hull,flight in report['flights'].items():
        check_flight(flight,hull)


def check_shots(folder, shots):
    for name, expected in shots.items():
        data=(folder/name).read_bytes()
        check(len(data)>5000 and data.startswith(b'\xff\xd8') and sha256(data).hexdigest()==expected,name)


def verify_helm_before(out, digest):
    """Keep the failing v0.6.4 observations separate from the corrected flights."""
    folder=Path(out)
    raw=(folder/'helm.json').read_bytes()
    check(sha256(raw).hexdigest()=='9238e155ded1522a55b69306f0f5e2f33cfa67503216dda8a54dd6fcf7db8f6d',
          'pre-fix flight bytes')
    before=json.loads(raw)
    check(before['status']=='FAIL' and before['zipSha256']==digest and before['offline']
          and not before['externalRequests'] and before['errors']==[
              'shrike · Guidance disengaged','longhaul · Guidance disengaged'],
          'pre-fix observations')
    check_shots(folder,before['screenshots'])
    flights=before['flights']
    for hull,pulse in [('shrike',[258,'mouse',12]),('longhaul',[282,'stick',.23])]:
        v=flights[hull]
        previous,last=v['samples'][-2:]
        check(v['commands'][-1]==pulse and previous['tick']==pulse[0] and previous['assist']=='dock'
              and last['assist'] is None and last['tick']==pulse[0]+30
              and [e['order'] for e in v['log'] if e['type']=='command']==['dock']
              and all(e['type']!='dock' for e in v['log']), hull+' cancellation witness')
    mouse=flights['shrike']
    check(mouse['commands'][0]==[90,'mouse',160] and
          math.isclose(-2*math.asin(mouse['requestPose']['q'][1]),.97/120),
          'one-tick mouse saturation witness')
    check_crossing(flights['resolute'],'resolute')
