#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Fly a genuine exported pilot through the offline game in two new profiles.

Ordinary requestAnimationFrame and public snapshots only. No clock intervention,
position writes, quest hooks, direct ledger orders or local storage alterations.
The second invocation can compare every input, receipt and checkpoint to a first.
"""
import argparse
from base64 import b64decode
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic

from playwright.sync_api import sync_playwright

from smoke_ascension import extract, journal, start
from smoke_explore import capture, require
from smoke_living import enter
from verify_jump_voyage import SOURCE, SOURCE_SHA, verify_jump_voyage, compare_voyages


# Capture world and HUD layers in the same RAF, before the drawing buffer is
# discarded. This records even the short warp without stopping the simulation.
# The ordinary activation handler launches the ship first. Press the two held
# keys in the same click handler stack, before the very first tick. The gate
# legs take no further input after activation of the plotted assisted route.
OBSERVE = """({selector,name,jump})=>{
  const world=document.getElementById('world'),hud=document.getElementById('hud');
  const checkpoint=localStorage.getItem('fv.independent.v3');
  const tr=window.traverse={name,route:[],inputs:[],samples:0,maxTicks:0,shots:{},done:false};
  const images=window.passageImages={};
  const key=(code,down,tick)=>{
    tr.inputs.push([tick,code,down]);
    world.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
  };
  function shot(label,frame){
    if(images[label])return;
    const c=document.createElement('canvas');
    c.width=innerWidth;c.height=innerHeight;
    const ctx=c.getContext('2d');
    ctx.drawImage(world,0,0,c.width,c.height);
    ctx.drawImage(hud,0,0,c.width,c.height);
    images[label]=c.toDataURL('image/jpeg',.93).split(',')[1];
    tr.shots[label]=frame.tick;
  }
  function observe(){
    try{
      const f=flightReport(), s=jump?(jumpReport()??window.jumpDebrief?.()):f;
      if(!s)throw Error('No passage snapshot at '+f.screen);
      const {tick,status}=s, {pos,q,speed}=jump?s.player:s;
      const phase=jump?s.phase:f.orbit.domain, system=jump?s.system:'reach';
      const point={tick,status,phase,system,pos,q,speed,discoveries:jump?s.discoveries:[]};
      if(!Number.isInteger(tick)||tick>30000)throw Error('Invalid flight duration');
      if(status==='lost')throw Error('Lost ship at '+tick+' '+s.reason);
      if(!tr.samples&&tick!==0)throw Error('Missing departure');
      if(tr.last){
        const dt=tick-tr.last.tick;
        if(dt<0||dt>30)throw Error('Fixed step gap '+dt);
        tr.maxTicks=Math.max(tr.maxTicks,dt);
      }
      tr.samples++;
      if(!tr.last||tick-tr.route.at(-1).tick>=120||tr.last.phase!==phase||
          tr.last.system!==system||point.discoveries.length!==tr.last.discoveries.length||
          status!=='flying')tr.route.push(point);
      tr.last=point;
      if(status!=='flying'){
        if(status!=='won')throw Error('Invalid terminal phase '+status);
        if(!jump){key('KeyW',false,tick);key('ShiftLeft',false,tick);}
        tr.done=true;
        return;
      }
      if(f.screen!=='flying'||localStorage.getItem('fv.independent.v3')!==checkpoint)
        throw Error('Left flight or persisted before docking');
      if(jump){
        if(phase==='departure'&&Math.hypot(...pos.map((n,i)=>n-s.gate.pos[i]))<2200)
          shot(name+'-gate',point);
        if(phase==='transit'&&tick-s.transitTick>=60)shot(name+'-transit',point);
        if(phase==='arrival'&&Math.hypot(...pos)<1900)shot(name+'-arrival',point);
        if(name==='outbound'&&phase==='arrival'&&point.discoveries.length)shot('discovery',point);
      }else if(name==='climb'&&pos[1]>=13700)shot('climb',point);
      else if(name==='descent'){
        if(pos[1]<=7200)shot('descent',point);
        if(pos[1]<=2500)shot('home',point);
      }
      requestAnimationFrame(observe);
    }catch(e){tr.error=String(e);tr.done=true;}
  }
  document.querySelector(selector).addEventListener('click',()=>{
    if(!jump){key('KeyW',true,0);key('ShiftLeft',true,0);}
    observe();
  },{once:true});
}"""


def digest(data):
    return sha256(data).hexdigest()


def until(page, predicate, seconds):
    end = monotonic() + seconds
    while monotonic() < end:
        if page.evaluate(predicate):
            return
        page.wait_for_timeout(200)
    raise TimeoutError(predicate + ' ' + str(page.evaluate(
        '() => [flightReport().screen, document.querySelector("#port-message")?.innerText, window.traverse?.last]')))


class Voyage:
    def __init__(self, page, out, report, raw):
        self.page, self.out, self.report, self.raw = page, out, report, raw
        self.report['freshProfiles'].append(json.loads(journal(page))['id'])
        self.log('open', 'settings', 'display', self.report['quality'], 'done', 'career')
        self.click('tab-log')
        with self.page.expect_file_chooser() as choose:
            self.click('import')
        self.log('restore', digest(raw))
        choose.value.set_files(dict(name='pilot.json', mimeType='application/json', buffer=raw))
        self.confirm()
        self.ready(json.loads(raw)['player']['rev'])
        require(journal(page).encode() == raw, 'Restored save differs from export')
        self.report['imports'].append(digest(raw))

    def log(self, *args):
        self.report['commands'].append(list(args))

    def ready(self, rev):
        until(self.page, "flightReport().screen==='port' && !document.querySelector('#port').inert"
              f" && flightReport().player.rev==={rev}", 90)

    def click(self, name):
        self.log('enter', name)
        enter(self.page, '#port-' + name)

    def confirm(self):
        button = self.page.locator('dialog[open] #pilot-accept')
        button.wait_for(state='visible')
        require(self.page.evaluate("document.activeElement.id==='pilot-cancel'"), 'Unsafe prompt focus')
        self.log('confirm', button.inner_text())
        button.press('Enter')

    def select(self, name, value):
        self.log('select', name, value)
        control = self.page.locator('#port-' + name)
        control.select_option(value)
        require(control.input_value() == value, 'Selection failed ' + name)

    def shot(self, name):
        capture(self.page, self.out, self.report, name + '.jpg')

    def use(self, name, confirm=False):
        self.click(name)
        if confirm:
            self.confirm()
        return self.record()

    def record(self, save=None):
        old = json.loads(self.raw)
        self.ready(old['player']['rev'] + 1)
        self.raw = journal(self.page).encode()
        log = json.loads(self.raw)
        entry, p = log['entries'][-1], log['player']
        require(log['id'] == old['id'] and log['entries'][:-1] == old['entries']
                and p == self.page.evaluate('flightReport().player')
                and p['vessel'] == old['player']['vessel']
                and p['credits'] == old['player']['credits'] + entry['delta'],
                'Unexpected journal change')
        j = p.get('jump', {})
        market = j.get('markets', {}).get(j.get('system')) or p['markets'][p['station']]
        row = dict(entry=entry, revision=p['rev'], credits=p['credits'], system=j.get('system', 'reach'),
                   station=p['station'], berth=p.get('berth'), vessel=p['vessel'], cargo=p['cargo'],
                   alloys=market['stock']['alloys'], treasury=market['credits'],
                   discoveries=j.get('discoveries', []), contract=j.get('contract'),
                   transit=j.get('transit', []), sha256=digest(self.raw))
        self.report['receipts'].append(row)
        if save:
            self.save(save)
        print(p['rev'], row['system'], entry['text'], p['credits'], flush=True)
        return p

    def save(self, name):
        (self.out / (name + '.json')).write_bytes(self.raw)
        self.report['journals'][name] = digest(self.raw)

    def export(self, name):
        self.click('tab-log')
        with self.page.expect_download() as file:
            self.click('export')
        saved = Path(file.value.path()).read_bytes()
        require(self.raw == saved == journal(self.page).encode(), 'Download differs from checkpoint')
        self.save(name)
        self.log('download', digest(saved))
        return saved

    def fly(self, name, to, jump=False):
        site = None
        if jump:
            self.click('jump-route')
            if name == 'outbound':
                target = self.page.locator('#port-jump-target')
                require(target.is_disabled() and target.input_value() == to, 'Courier did not lock route')
                self.log('locked', 'jump-target', to)
            else:
                self.select('jump-target', to)
            if name == 'return':
                self.select('jump-site', 'direct')
            else:
                site = self.page.locator('#port-jump-site').input_value()
                require(site and site != 'direct', 'No survey plotted')
                self.select('jump-site', site)
            self.select('jump-assist', 'yes')
            self.select('jump-density', 'peaceful')
            self.shot(name + '-atlas')
            launch = 'jump-launch'
        else:
            self.click('tab-overview')
            self.select('destination', to)
            self.select('density', 'peaceful')
            launch = 'depart'
        self.page.evaluate(OBSERVE, dict(selector='#port-' + launch, name=name, jump=jump))
        self.click(launch)
        try:
            until(self.page, 'window.traverse.done', 900)
        finally:
            leg = self.report['legs'][name] = self.page.evaluate('window.traverse')
            leg.update(to=to, site=site, assisted=jump)
        require(not leg.get('error') and leg['done'] and leg['last']['status'] == 'won',
                str(leg.get('error') or leg.get('last')))
        self.log('flight', name, to, site, leg['inputs'])
        for shot, payload in self.page.evaluate('window.passageImages').items():
            jpg = b64decode(payload, validate=True)
            self.report['screenshots'][shot + '.jpg'] = digest(jpg)
            (self.out / (shot + '.jpg')).write_bytes(jpg)
        return self.record(name if name in ('climb', 'return') else None)


def voyage(args, report):
    raw = SOURCE.read_bytes()
    report['source'] = digest(raw)
    require(report['source'] == SOURCE_SHA, 'Unexpected historical export')
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        path = Path(tmp) / 'index.html'
        report['zipSha256'] = extract(args.zip, path)
        with start(pw, path.as_uri(), args, report) as page:
            pilot = Voyage(page, args.out, report, raw)
            pilot.fly('climb', 'cinderEast')
            pilot.click('tab-market')
            pilot.use('buy-alloys')
            pilot.shot('bought')
            pilot.click('tab-jump')
            pilot.use('jump-charter', confirm=True)
            pilot.click('jump-jobs')
            pilot.use('jump-book-courier', confirm=True)
            pilot.fly('outbound', 'lyra', jump=True)
            pilot.click('jump-market')
            pilot.use('jump-sell-alloys')
            pilot.shot('sold')
            abroad = pilot.export('abroad')
        with start(pw, path.as_uri(), args, report) as page:
            pilot = Voyage(page, args.out, report, abroad)
            pilot.click('tab-jump')
            pilot.shot('restored')
            pilot.fly('return', 'reach', jump=True)
            pilot.fly('descent', 'pad')
            pilot.export('home')
    require(not report['errors'] and not report['unexpectedRequests'], 'Offline browser failure')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('zip', type=Path)
    p.add_argument('--out', type=Path, required=True)
    p.add_argument('--chromium', type=Path, required=True)
    p.add_argument('--quality', choices=['retro', 'classic', 'high', 'ultra'], default='retro')
    p.add_argument('--compare', type=Path, help='Separate recorded run of this exact package')
    args = p.parse_args()
    args.hardware = False
    args.out.mkdir(exist_ok=True, parents=True)
    path = args.out / 'voyage.json'
    if args.compare and args.compare.resolve() == args.out.resolve():
        p.error('Repeat observations need a new folder')
    report = dict(status='FAIL', offline=True, errors=[], unexpectedRequests=[], legs={}, receipts=[],
                  viewport=dict(width=1280, height=720), quality=args.quality, screenshots={},
                  commands=[], freshProfiles=[], journals={}, imports=[],
                  controls='Real DOM menus, synthetic key events, neutral assisted jumps',
                  scope='Two fresh offline profiles per run. Recorded RAF samples, no clock override or simulation state injection. Physical hardware NOT RUN.')
    def save():
        path.write_text(json.dumps(report, indent=2, allow_nan=False) + '\n')
    try:
        voyage(args, report)
        report['status'] = 'PASS'
        save()
        verify_jump_voyage(args.out, report['zipSha256'])
        if args.compare:
            compare_voyages(args.compare, args.out)
    except Exception as exc:
        report['status'] = 'FAIL'
        report['errors'].append(f'{type(exc).__name__} {str(exc)[:1200]}')
    save()
    print(report['status'], report['errors'][:2])
    return int(report['status'] != 'PASS')


if __name__ == '__main__':
    raise SystemExit(main())
