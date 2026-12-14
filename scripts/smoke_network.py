#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Play a four-leg career in the extracted portable game with the network disabled.

The original v0.6.1 export goes through the native file picker. The synthetic
standard controller uses ordinary Gamepad API samples. Commercial orders, lane
entry, flight controls and docking all run through the packaged application.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from smoke_ascension import extract, journal, restore, start
from smoke_explore import capture, require, wait
from smoke_shipyard import PREVIEW
from smoke_universal import DRIVER
from verify_network import SOURCE, verify_network


# A read-only frame observer. Keep a sparse route as well as fixed-tick events.
# Normal RAF intervals include capture costs and the cost of the observer.
OBSERVER = """() => {
  const captain = JSON.stringify(flightReport().player);
  const trace = window.passage = {samples:0,maxTicks:0,maxStep:0,intervals:[],route:[],
    premature:false,discontinuities:0,done:false,peak:{},actors:{},lanes:[],domains:[]};
  let lastTime;
  const peak=(k,v)=>trace.peak[k]=Math.max(v, trace.peak[k]??0);
  function observe(now){
    const s=flightReport();
    if(!trace.first && s.screen!=='flying') return requestAnimationFrame(observe);
    const {pos,tick,speed,career,combat,stats,lane}=s;
    const domain=s.orbit.domain;
    const current={tick,pos,speed,domain,station:career.dock.port,shield:s.shield,
      hp:combat.hull,kills:combat.airKills,status:s.status,lane:lane?.id??null,
      remaining:Math.hypot(...pos.map((x,i)=>x-career.dock.pos[i]))};
    const prev=trace.last;
    trace.first??=current;
    trace.samples++;
    if(prev){
      const dt=tick-prev.tick, step=Math.hypot(...pos.map((x,i)=>x-prev.pos[i]));
      if(dt<0||step>800*dt/120+.0001)trace.discontinuities++;
      trace.maxTicks=Math.max(trace.maxTicks,dt);
      trace.maxStep=Math.max(trace.maxStep,step);
      trace.intervals.push(Math.round((now-lastTime)*100)/100);
    }
    trace.last=current;
    lastTime=now;
    if(prev?.domain!==domain)trace.domains.push(domain);
    if(prev&&prev.lane!==current.lane)trace.lanes.push(current);
    if(!prev||tick-trace.route.at(-1).tick>=120||prev.domain!==domain||
       prev.lane!==current.lane||s.status!=='flying')trace.route.push(current);
    const threats=combat.objects.filter(t=>t.air&&t.hp), allies=combat.allies.filter(t=>t.hp);
    const visible=stats.combat?.inFrame??{};
    for(const t of [...threats,...allies]){
      trace.actors[t.id]??={kind:t.kind,name:t.name,faction:t.faction,first:tick};
    }
    peak('allies',allies.length);peak('hostiles',threats.length);
    peak('visibleAllies',visible.union??0);peak('visibleHostiles',visible.dominion??0);
    peak('visibleCargo',visible.cargo??0);peak('speed',speed);peak('shots',s.shots);
    peak('pulsarBolts',s.projectiles.filter(p=>p.emitter==='pulsar').length);
    peak('drawCalls',stats.calls);peak('triangles',stats.triangles);
    peak('textures',stats.textures);peak('geometries',stats.geometries);
    peak('textureBytes',stats.textureBytes);
    if(stats.network){
      if(!trace.network||stats.network.batches>trace.network.batches)trace.network=stats.network;
      peak('activeAircraft',threats.length+allies.length);
    }
    if(s.status!=='flying'||s.screen!=='flying'){
      Object.assign(trace,{done:true,reason:s.reason,log:s.ascensionLog,action:career.action,
        world:s.worldId,density:combat.density,seed:s.seed,quality:s.quality});
      return;
    }
    if(JSON.stringify(s.player)!==captain||career.action)trace.premature=true;
    requestAnimationFrame(observe);
  }
  requestAnimationFrame(observe);
}"""


class Pilot:
    """Drive menus without assigning focus, changing selects directly or calling game code."""

    def __init__(self, page, args, report):
        self.page, self.out, self.report = page, args.out, report
        page.evaluate(DRIVER)
        self.send(frames=3)

    def shot(self, name):
        capture(self.page, self.out, self.report, name + '.jpg')

    def send(self, **args):
        self.page.evaluate('arg => padRig.send(arg)', args)

    def press(self, button):
        self.send(buttons=[button], frames=1)
        self.send()

    def tab(self, name):
        for _ in range(16):
            if self.page.evaluate("document.querySelector('#port [aria-current=page]')?.dataset.tab") == name:
                return
            self.press(5)
        raise ValueError('Cannot open tab ' + name)

    def focus(self, selector):
        for _ in range(48):
            direction = self.page.evaluate('selector => padRig.path(selector)', selector)
            if not direction:
                self.report['focused'].append(selector)
                return
            self.press(direction)
        raise ValueError('Cannot reach ' + selector)

    def use(self, selector):
        self.focus(selector)
        self.press(0)

    def choose(self, selector, value):
        for _ in range(16):
            if self.page.input_value(selector) == value:
                return
            self.focus(selector)
            self.press(15)
        raise ValueError(f'Cannot select {value} on {selector}')

    def confirm(self, selector):
        before = journal(self.page)
        self.focus(selector)
        self.send(buttons=[0], frames=5)
        require(self.page.evaluate("document.querySelector('dialog[open] #pilot-cancel') === document.activeElement")
                and journal(self.page) == before, 'Held confirmation placed order ' + selector)
        self.send()
        self.focus('#pilot-accept')
        self.send(connected=False)
        self.send(buttons=[0], frames=5)
        require(self.page.evaluate("!!document.querySelector('dialog[open]')") and journal(self.page) == before,
                'Reconnect placed order ' + selector)
        self.report['reconnectChecks'].append(selector)
        self.send()
        self.press(0)

    def record(self, name, previous):
        rev = json.loads(previous)['player']['rev'] + 1
        wait(self.page, "flightReport().screen==='port' && !document.getElementById('port').inert "
             f"&& flightReport().player?.rev==={rev}", 15)
        raw = journal(self.page).encode()
        saved = json.loads(raw)
        require(saved['player'] == self.page.evaluate('flightReport().player') and
                json.loads(previous)['entries'] == saved['entries'][:-1], 'Divergent checkpoint ' + name)
        (self.out / (name + '.json')).write_bytes(raw)
        self.report['journals'][name] = sha256(raw).hexdigest()
        print(name, rev, saved['entries'][-1]['text'], saved['player']['credits'], flush=True)
        return raw

    def export(self):
        self.tab('log')
        with self.page.expect_download() as item:
            self.use('#port-export')
        raw = Path(item.value.path()).read_bytes()
        require(raw == journal(self.page).encode(), 'Export differs from checkpoint')
        return raw

    def leg(self, name, destination, pictures, peaceful=False):
        self.tab('overview')
        self.choose('#port-destination', destination)
        self.choose('#port-density', 'peaceful' if peaceful else 'frontier')
        before = journal(self.page)
        self.focus('#port-depart')
        self.page.evaluate(OBSERVER)
        self.press(0)
        self.send(buttons=[0, 6], throttle=1)
        wait(self.page, '!!passage.first')
        for remaining, shot in pictures:
            wait(self.page, f'passage.done || passage.last.remaining <= {remaining}', 360)
            observation = self.page.evaluate('passage.last')
            require(observation['status'] == 'flying', 'Ended before ' + shot)
            self.report['milestones'][shot] = observation
            print(shot, observation['tick'], observation['domain'], round(observation['remaining']), flush=True)
            self.shot(shot)
        wait(self.page, 'passage.done', 360)
        trace = self.report['legs'][name] = self.page.evaluate('passage')
        require(trace['last']['status'] == 'won', f"Arrival {name} failed. {trace['reason']}")
        intervals = sorted(trace['intervals'])
        trace.update(meanMs=sum(intervals)/len(intervals), p95Ms=intervals[(95*len(intervals)-1)//100])
        # Hold the flight fire button across docking. In menus this button is confirm.
        after = self.record(name, before)
        self.send(buttons=[0], frames=5)
        require(journal(self.page).encode() == after and
                self.page.evaluate("document.querySelector('#port [aria-current=page]')?.dataset.tab==='overview'"),
                'Held trigger placed an order after docking')
        self.report['heldArrivals'].append(name)
        self.send()
        return after


def voyage(args, report):
    root = Path(__file__).resolve().parents[1]
    source = (root / 'evidence/fv-006a/voyage/return-v3.json').read_bytes()
    require(sha256(source).hexdigest() == SOURCE, 'Unexpected Ascension pilot')
    report['source'] = SOURCE
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        path = Path(temp) / 'index.html'
        report['zipSha256'] = extract(args.zip, path)
        with start(pw, path.as_uri(), args, report) as page:
            restore(page, source)
            pad = Pilot(page, args, report)
            pad.confirm('#port-charter')
            charter = pad.record('charter', source)
            pad.tab('market')
            pad.use('#port-buy-machinery')
            pad.record('purchase', charter)
            pad.leg('ascent', 'orbit', [(17950, 'cloud'), (2650, 'picket'), (1450, 'beacon')])
            pad.tab('orbit')
            pad.choose('#port-focus', 'cinderWest')
            pad.shot('network')
            pad.use('#port-bearing')
            west = pad.leg('exchange', 'cinderWest', [(32600, 'entry'), (18500, 'sling'), (1700, 'meridian')])
            pad.tab('market')
            pad.choose('#port-qty', '2')
            pad.use('#port-sell-machinery')
            sold = pad.record('sold', west)
            pad.shot('market')
            pad.choose('#port-qty', '1')
            pad.use('#port-buy-fuel')
            fuel = pad.record('fuel', sold)
            pad.tab('outfit')
            pad.use('#port-item-pulsar')
            pad.shot('outfit')
            pad.confirm('#port-equip-pulsar')
            fitted = pad.record('fitted', fuel)
            pad.tab('contracts')
            pad.shot('contracts')
            pad.use('#port-accept-0')
            job = pad.record('job', fitted)
            require(json.loads(job)['player']['mission']['kind'] == 'courier', 'Freight offer unavailable')
            east = pad.leg('delivery', 'cinderEast', [(5800, 'freight'), (1800, 'yards')])
            pad.shot('paid')
            pad.tab('market')
            pad.use('#port-sell-fuel')
            traded = pad.record('traded', east)
            pad.tab('shipyard')
            report['previews'] = {}
            for hull in ('starhawk', 'pathfinder', 'corsair', 'titan'):
                pad.use('#port-inspect-' + hull)
                pad.send(frames=4)
                report['previews'][hull] = page.evaluate(PREVIEW)
                pad.shot('shipyard' if hull == 'starhawk' else hull)
            saved = pad.export()
            require(saved == traded, 'Inspection changed pilot')
        with start(pw, path.as_uri(), args, report) as page:
            restore(page, saved)
            report['reopened'] = sha256(journal(page).encode()).hexdigest()
            pad = Pilot(page, args, report)
            pad.shot('restored')
            home = pad.leg('return', 'pad', [(27000, 'descent'), (7500, 'reentry'), (1650, 'home')], peaceful=True)
            pad.shot('docked')
            require(pad.export() == home, 'Returned pilot changed')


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
                  errors=[], unexpectedRequests=[], screenshots={}, journals={}, legs={}, milestones={},
                  focused=[], reconnectChecks=[], heldArrivals=[], requestedHardware=args.hardware,
                  controls='Synthetic standard Gamepad API after native file import. Physical devices NOT RUN.',
                  scope='Ordinary RAF, 120 Hz simulation. Capture and instrumentation included. Human gameplay NOT RUN.')
    path = args.out / 'voyage.json'

    def save():
        path.write_text(json.dumps(report, indent=2, allow_nan=False) + '\n', encoding='utf-8')

    try:
        voyage(args, report)
        report['status'] = 'PASS'
        save()
        verify_network(args.out, report['zipSha256'])
    except Exception as exc:
        report['status'] = 'FAIL'
        report['errors'].append(f'{type(exc).__name__} {exc}'[:1200])
    save()
    print(report['status'], str(report['errors'])[:560])
    return int(report['status'] != 'PASS')


if __name__ == '__main__':
    raise SystemExit(main())
