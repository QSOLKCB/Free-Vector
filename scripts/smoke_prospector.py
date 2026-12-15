#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Fly the portable game from a real Capital Fleet export to two mineral faces.

No sim hooks, position writes, time manipulation or edits to the journal. Use
the browser's real file picker and downloads, a synthetic Gamepad API device
at port and DOM input while flying. Keep the pilot in disposable profiles.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from smoke_ascension import extract, journal, restore, start
from smoke_explore import require, wait
from smoke_living import enter
from smoke_network import Pilot
from smoke_shipyard import PREVIEW
from verify_prospector import SOURCE, SOURCE_SHA, verify_prospector

# The same test pilot completed 97 flights before this exercise. Its v0.6.3
# fixture was funded by accelerated trading and is not a progression benchmark.

# Navigate by the public snapshot with a relative mouse. The engines decelerate
# over many ticks. Aim for the exposed side of the rock, stop short and turn in
# place. Leave Knifepoint via its central gap before banking east for the yard.
PILOT = """({siteId,orbital,quantity}) => {
  const captain=JSON.stringify(flightReport().player),canvas=document.querySelector('#world');
  const tr=window.expedition={route:[],phases:[],samples:0,maxTicks:0,inputs:[],transfers:[],
    premature:false,discontinuities:0,done:false,stage:'approach',siteId,quantity};
  // pointerLockElement can be visible a frame before pointerlockchange.
  // Hold back all commands until the game has observed the acquisition.
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement===canvas)tr.lockTick=flightReport().tick;
  },{once:true});
  const held=new Set();
  function key(code,down){
    if(held.has(code)===down)return;
    if(down)held.add(code);else held.delete(code);
    tr.inputs.push([tr.last.tick,code,down]);
    canvas.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
  }
  const dist=(p,q)=>Math.hypot(...q.map((v,i)=>v-p[i]));
  function aim(s,goal){
    const [x,y,z,w]=s.q;
    const [a,b,c]=goal.map((n,i)=>n-s.pos[i]);
    const u=2*(z*b-y*c),v=2*(x*c-z*a),t=2*(y*a-x*b);
    const right=a+w*u+z*v-y*t, top=b+w*v+x*t-z*u, back=c+w*t+y*u-x*v;
    const yaw=Math.atan2(right,-back),pitch=-Math.atan2(top,Math.hypot(right,back));
    const counts=angle=>Math.max(-160,Math.min(160,Math.round(angle/.002)));
    const dx=counts(yaw),dy=counts(pitch);
    if(dx||dy){
      tr.inputs.push([s.tick,'mouse',dx,dy]);
      canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy}));
    }
    return Math.max(Math.abs(yaw),Math.abs(pitch));
  }
  function fly(s,site){
    const p=s.prospect;
    let goal=s.career.dock.pos, brake=false, work='';
    if(tr.stage==='approach'){
      goal=tr.halt;
      const remaining=dist(s.pos,goal);
      brake=remaining<25+s.speed*.16+s.speed**2/(2*235*tr.brake);
      if(brake||remaining<90)tr.stage='braking';
    }
    if(tr.stage==='braking'){
      brake=true;
      goal=tr.halt;
      if(s.speed<1)tr.stage='working';
    }
    if(tr.stage==='working'){
      goal=site.pos;
      brake=true;
      if(!site.scanned)work='KeyI';
      else if(p.fragment)work='KeyO';
      else if(p.collected<quantity)work='KeyK';
      else tr.stage=orbital?'gap':'dock';
    }
    if(tr.stage==='gap'){
      goal=[14540,22200,-48200];
      if(dist(s.pos,goal)<400)tr.stage='dock';
    }
    if(tr.stage==='dock')goal=s.career.dock.pos;
    const d=dist(s.pos,goal);
    const angle=d<100?0:aim(s,goal);
    const hold=brake||angle>.12;
    key('KeyU',hold);
    key('KeyW',!hold);
    key('ShiftLeft',!hold&&(tr.stage!=='approach'||d>2200));
    for(const cmd of ['KeyI','KeyK','KeyO'])key(cmd,angle<.1&&work===cmd);
  }
  function sample(){
    const s=flightReport();
    if(!tr.first&&s.screen!=='flying')return requestAnimationFrame(sample);
    const {tick,pos,speed,status,career,prospect:p}=s,domain=s.orbit.domain;
    const site=p?.sites.find(d=>d.id===siteId);
    if(!site){tr.error='Missing deposit '+siteId;return;}
    const prev=tr.last;
    const now=tr.last={tick,pos,speed,status,domain,stage:tr.stage,scanned:site.scanned,
      range:dist(pos,site.pos),target:p.target?.id,mode:p.mode,notice:p.status,
      collected:p.collected,remaining:site.remaining,loose:p.fragment?.qty??0,free:p.free};
    if(!tr.first){
      tr.first=now;
      tr.site=site;
      tr.brake=orbital?1:1.16;
      tr.halt=site.pos.map((v,i)=>v+site.normal[i]*490);
      tr.departure=s.waypoint;
      tr.surveyed=p.sites.filter(x=>x.remaining<x.initial).map(x=>[x.id,x.remaining]);
    }
    if(p.drone&&!tr.drone)tr.drone={tick,pos:p.drone.pos,fragment:p.fragment};
    if(p.mode==='cut'&&!tr.tender){
      const tender=s.industryTraffic?.find(t=>t.id==='tender/'+siteId);
      if(tender)tr.tender={tick,pos:tender.pos,target:tender.target};
    }
    tr.samples++;
    if(prev){
      const dt=tick-prev.tick;
      tr.maxTicks=Math.max(tr.maxTicks,dt);
      if(dt<0||dist(prev.pos,pos)>800*dt/120+.0001)tr.discontinuities++;
      if(now.collected!==prev.collected||now.remaining!==prev.remaining||now.scanned!==prev.scanned)
        tr.transfers.push(now);
    }
    if(prev?.domain!==domain)tr.phases.push(domain);
    if(!prev||tick-tr.route.at(-1).tick>=240||prev.domain!==domain||prev.stage!==tr.stage||status!=='flying')
      tr.route.push(now);
    if(status!=='flying'||s.screen!=='flying'){
      for(const code of held)key(code,false);
      Object.assign(tr,{done:true,reason:s.reason,log:s.ascensionLog,action:career.action,
        world:s.worldId,density:s.combat.density,seed:s.seed,quality:s.quality});
      return;
    }
    if(JSON.stringify(s.player)!==captain||career.action)tr.premature=true;
    if(tick>30000){tr.error='Exceeded route limit';return;}
    if(tr.lockTick!==undefined&&prev?.tick!==tick&&document.pointerLockElement===canvas)fly(s,site);
    requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}"""


class Prospector(Pilot):
    def __init__(self, page, args, report, raw):
        super().__init__(page, args, report)
        self.raw = raw

    def record_order(self, save=None):
        old = json.loads(self.raw)
        rev = old['player']['rev'] + 1
        wait(self.page, "flightReport().screen==='port' && !document.querySelector('#port').inert "
             f"&& flightReport().player?.rev==={rev}", 30)
        self.raw = journal(self.page).encode()
        saved = json.loads(self.raw)
        entry, p = saved['entries'][-1], saved['player']
        require(saved['id'] == old['id'] and saved['entries'][:-1] == old['entries']
                and p == self.page.evaluate('flightReport().player')
                and entry['delta'] == p['credits'] - old['player']['credits']
                and p['capital'] == old['player']['capital'], 'Pilot diverged at revision ' + str(rev))
        digest = sha256(self.raw).hexdigest()
        self.report['receipts'].append(dict(entry=entry, sha256=digest, credits=p['credits'],
            station=p['station'], vessel=p['vessel'], hull=p['hull'], industry=p['industry'],
            market=p['markets'][p['station']]['credits']))
        if save:
            (self.out / (save + '.json')).write_bytes(self.raw)
            self.report['journals'][save] = digest
        print(rev, entry['text'], p['credits'], flush=True)
        return p

    def order(self, name, confirm=False):
        (self.confirm if confirm else self.use)('#port-' + name)
        return self.record_order()

    def fit(self, items):
        self.tab('outfit')
        for item in items:
            self.use('#port-item-' + item)
            p = self.order('equip-' + item, confirm=True)
            require(item in p['equipment'], 'Equipment missing ' + item)

    def sail(self, orbital):
        name = 'orbital' if orbital else 'surface'
        destination = 'cinderEast' if orbital else 'pad'
        site = 'rock:v1/cinder/49619/11/-1/-1' if orbital else 'seam:v1/cinder/49619/0'
        quantity = 9 if orbital else 3
        page = self.page
        self.tab('overview')
        self.tab('industry')
        self.use('#port-survey')
        page.select_option('#port-deposit', site)
        self.shot(name + '-plan')
        self.use('#port-plot-deposit')
        page.select_option('#port-destination', destination)
        page.select_option('#port-density', 'peaceful')
        page.evaluate(PILOT, dict(siteId=site, orbital=orbital, quantity=quantity))
        enter(page, '#port-depart')
        try:
            for test, tag in [('expedition.last?.range<3000', 'approach'),
                              ('expedition.last?.mode==="cut"', 'cut'),
                              ('expedition.last?.collected>0', 'loaded')]:
                wait(page, f'expedition.error || expedition.done || {test}', 420)
                state = page.evaluate('expedition.last')
                print(name, tag, state, flush=True)
                if page.evaluate('expedition.error || expedition.done'):
                    break
                self.shot(name + '-' + tag)
            wait(page, 'expedition.error || expedition.done', 240)
        finally:
            leg = self.report['legs'][name] = page.evaluate('expedition')
        require(leg['done'] and leg['last']['status'] == 'won',
                f"Landing failed {name} · {leg.get('error') or leg.get('reason')} {leg['last']}")
        p = self.record_order(name)
        require(p['station'] == destination and p['industry']['spent'][site] == quantity,
                'Unexpected industrial settlement')
        self.shot(name + '-arrival')

    def process(self):
        self.tab('industry')
        self.use('#port-pledges')
        self.order('pledge-1')
        self.use('#port-works')
        for _ in range(3):
            self.order('process-steel')
        self.shot('refinery')
        self.order('shift')
        for _ in range(3):
            self.order('collect-0')
        self.use('#port-pledges')
        self.order('fulfil')
        self.shot('contract')
        self.use('#port-works')
        self.order('process-truss')
        self.order('shift')
        self.order('shift')
        self.order('collect-0')
        self.use('#port-exchange')
        self.order('deliver-truss')
        self.shot('sold')

    def purchase(self):
        self.tab('shipyard')
        self.report['previews'] = {}
        for hull in ('seeker', 'mule', 'harvester', 'excavator'):
            self.use('#port-inspect-' + hull)
            self.send(frames=4)
            self.report['previews'][hull] = self.page.evaluate(PREVIEW)
            self.shot(hull)
        p = self.order('buyShip-excavator', confirm=True)
        require(p['hull'] == 'excavator' and p['hangar'][0]['hull'] == 'kestrel',
                'Original craft missing after ship purchase')
        self.fit(('analyser', 'collector'))
        saved = self.export()
        require(saved == self.raw, 'Export differs from last checkpoint')
        (self.out / 'industrial.json').write_bytes(saved)
        self.report['journals']['industrial'] = sha256(saved).hexdigest()
        return saved


def voyage(args, report):
    raw = SOURCE.read_bytes()
    report['source'] = sha256(raw).hexdigest()
    require(report['source'] == SOURCE_SHA, 'Unexpected Capital Fleet checkpoint')
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        path = Path(folder) / 'index.html'
        report['zipSha256'] = extract(args.zip, path)
        with start(pw, path.as_uri(), args, report) as page:
            restore(page, raw)
            pilot = Prospector(page, args, report, raw)
            pilot.tab('industry')
            pilot.order('industry', confirm=True)
            pilot.fit(('cutter', 'analyser', 'collector'))
            pilot.sail(True)
            pilot.process()
            saved = pilot.purchase()
        with start(pw, path.as_uri(), args, report) as page:
            restore(page, saved)
            report['reopened'] = sha256(journal(page).encode()).hexdigest()
            pilot = Prospector(page, args, report, saved)
            pilot.tab('industry')
            pilot.use('#port-survey')
            page.select_option('#port-deposit', 'rock:v1/cinder/49619/11/-1/-1')
            require('15 / 24' in page.inner_text('#port'), 'Stored belt depletion absent')
            pilot.shot('restored')
            pilot.sail(False)
            require(pilot.export() == pilot.raw, 'Final download differs from checkpoint')
        require(not report['errors'] and not report['unexpectedRequests'], 'Offline browser failure')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--chromium', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--quality', choices=('retro', 'classic', 'high', 'ultra'), default='retro')
    parser.add_argument('--hardware', action='store_true', help='Desktop Chromium without software flags')
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    report = dict(status='FAIL', offline=True, viewport=dict(width=1280, height=720), quality=args.quality,
                  errors=[], unexpectedRequests=[], screenshots={}, journals={}, legs={}, receipts=[],
                  focused=[], reconnectChecks=[], requestedHardware=args.hardware,
                  controls='Synthetic standard Gamepad API, keyboard and relative mouse. Physical devices NOT RUN.',
                  scope='Ordinary RAF, 120 Hz simulation. Capture and instrumentation included. Human gameplay NOT RUN.')
    path = args.out / 'voyage.json'

    def save():
        path.write_text(json.dumps(report, indent=2, allow_nan=False) + '\n', encoding='utf-8')

    try:
        voyage(args, report)
        report['status'] = 'PASS'
        save()
        verify_prospector(args.out, report['zipSha256'])
    except Exception as exc:
        report['status'] = 'FAIL'
        report['errors'].append(f'{type(exc).__name__} {exc}'[:1400])
    save()
    print(report['status'], str(report['errors'])[:800])
    return int(report['status'] != 'PASS')


if __name__ == '__main__':
    raise SystemExit(main())
