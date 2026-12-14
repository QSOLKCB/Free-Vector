#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Two independent live ZIP careers and a non-paying academy exercise.
Only rendered controls, ordinary key events and native file transfers supply
inputs. Read-only observers never set simulation state or time.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from smoke_ascension import start, extract, journal, export, restore, enter, accept_order
from smoke_explore import require, wait, capture

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "evidence/fv-006b/voyage/traded.json"
# An input is sent only after its corresponding observation. Timing jitter
# belongs to this run, and is retained along with every issued command.
PILOT = """() => {
  const v=window.voyage={commands:[],samples:[],initial:null,finished:false,intervals:[]};
  const raw=localStorage.getItem('fv.independent.v3');
  let prev,started=false,locked=false,tractor=false,home=false;
  function key(code,tick,hold=false){
    v.commands.push({code,tick,hold});
    window.dispatchEvent(new KeyboardEvent('keydown',{code}));
    if(!hold)window.dispatchEvent(new KeyboardEvent('keyup',{code}));
  }
  function frame(now){
    const end=fleetDebrief();
    const b=fleetReport();
    if(end&&started){
      window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}));
      v.final=end;v.finished=true;return;
    }
    if(b&&b.screen==='flying'){
      if(localStorage.getItem('fv.independent.v3')!==raw)v.premature=true;
      const t=b.tick,p=b.player,foe=b.ships.find(s=>s.id==='raider1');
      if(prev!==undefined)v.intervals.push(Math.round((now-prev)*100)/100);
      prev=now;
      const sample={tick:t,pos:p.pos,speed:p.speed,hp:p.hp,shields:p.shields,assist:b.assist,
        selected:b.target,subsystem:b.subsystem,drive:foe?.systems.engine?.hp,enemySpeed:foe?.speed,
        actors:b.ships.length,shots:b.shots.length,stats:b.stats};
      if(!started){
        started=true;
        v.initial={id:p.id,hull:p.hull,home:b.home.id,gate:b.gate,upgrades:p.upgrades,seed:b.seed,
          mode:p.mode,world:b.world,scenario:b.scenario,difficulty:b.difficulty};
        key('KeyG',t);key('KeyJ',t);key('Space',t,true);
      }
      if(!locked&&b.target==='raider1'&&foe?.hp>0){
        key('KeyR',t); locked=true;
      }
      if(!tractor&&b.wrecks.some(w=>w.source==='raider1')){
        window.dispatchEvent(new KeyboardEvent('keyup',{code:'Space'}));
        key('KeyZ',t);tractor=true;
      }
      if(!home&&b.salvage.some(w=>w.endsWith('/raider1'))&&t>=1100){
        key('KeyL',t);home=true;
      }
      if(!v.samples.length||t-v.samples.at(-1).tick>=30||sample.drive!==v.samples.at(-1).drive)
        v.samples.push(sample);
      v.latest=sample;
      if(t>10000){v.failed=b.log;return;}
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--chromium', type=Path, required=True)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--quality', choices=['retro', 'classic', 'high', 'ultra'], default='classic')
    parser.add_argument('--hardware', action='store_true')
    a = parser.parse_args()
    a.out.mkdir(parents=True,exist_ok=True)
    r = dict(status='FAIL',offline=True,quality=a.quality,errors=[],unexpectedRequests=[],screenshots={},
             journals={},voyages={},viewport=dict(width=1280,height=720),requestedHardware=a.hardware)
    def shot(name):
        capture(page,a.out,r,name+'.jpg')
        print(name,flush=True)
    def save(name,raw):
        r['journals'][name]=sha256(raw).hexdigest()
        (a.out/(name+'.json')).write_bytes(raw)
    def check_order(selector,confirm,name):
        before=json.loads(journal(page))['player']['rev']
        enter(page,'#port-'+selector)
        accept_order(page,confirm)
        wait(page,f"flightReport().player?.rev==={before+1} && !document.querySelector('#port').inert")
        save(name,journal(page).encode())
    def fly(name):
        before=json.loads(journal(page))['player']['rev']
        page.select_option('#port-duty','assault')
        page.select_option('#port-challenge','cadet')
        page.evaluate(PILOT)
        enter(page,'#port-patrol')
        if name=='wing':
            accept_order(page,'Launch')
        wait(page,"!!voyage.initial || voyage.finished")
        shot(name+'-launch')
        wait(page,"voyage.finished || voyage.failed || voyage.latest?.tick>=300",120)
        shot(name+'-attack')
        wait(page,"voyage.finished || voyage.failed || voyage.latest?.assist==='dock'",180)
        shot(name+'-approach')
        wait(page,"voyage.finished || voyage.failed",240)
        trip=r['voyages'][name]=page.evaluate("voyage")
        final=trip.get('final',{})
        print(name,final.get('reason'),[(e['type'],e['tick']) for e in final.get('log',[])],flush=True)
        require(final.get('status')=='won' and not trip.get('premature'), 'Unsettled flight '+name)
        wait(page,f"flightReport().screen==='port'&&flightReport().player?.rev==={before+1} && !document.querySelector('#port').inert")
        save(name+'-paid',journal(page).encode())
        shot(name+'-paid')
    try:
        with TemporaryDirectory() as tmp, sync_playwright() as pw:
            path=Path(tmp)/'index.html'
            r['zipSha256']=extract(a.zip,path)
            url=path.as_uri()
            with start(pw,url,a,r) as page:
                restore(page,SOURCE.read_bytes())
                save('historical',journal(page).encode())
                enter(page,'#port-tab-fleet')
                fly('wing')
            funded=subprocess.check_output(['bun','scripts/capital-fixture.js'],cwd=ROOT)
            with start(pw,url,a,r) as page:
                restore(page,funded)
                save('funded',funded)
                enter(page,'#port-tab-fleet')
                shot('shipyard')
                check_order('buy-shrike','Buy & board','boarded')
                check_order('capital-turret','Install','fitted')
                shot('outfitter')
                fly('captain')
                saved=export(page)
                require(saved==(a.out/'captain-paid.json').read_bytes(),'Export mismatch')
            with start(pw,url,a,r) as page:
                enter(page,'#port-tab-log')
                with page.expect_file_chooser() as picker:
                    enter(page,'#port-import')
                picker.value.set_files(dict(name='fleet.json',mimeType='application/json',buffer=saved))
                accept_order(page,'Restore')
                wait(page,"!!flightReport().player?.capital?.active && !document.querySelector('#port').inert")
                require(export(page)==saved,'Heavy berth failed to reopen')
                r['restored']=sha256(saved).hexdigest()
                enter(page,'#port-tab-fleet')
                shot('restored')
                check_order('to-fighter','Board Kestrel 07','fighter')
                enter(page,'#port-tab-overview')
                shot('returned')
                prior=journal(page)
                enter(page,'#port-exit')
                enter(page,'#academy')
                shot('academy')
                enter(page,'#academy-battle')
                wait(page,'fleetReport()?.tick>=155')
                shot('battle')
                page.keyboard.press('m')
                wait(page,"flightReport().screen==='map'")
                tick=page.evaluate('fleetReport().tick')
                shot('tactics')
                require(tick==page.evaluate('fleetReport().tick'),'Tactical map advanced time')
                page.keyboard.press("Escape")
                enter(page,'#resume')
                wait(page,'fleetReport().tick>='+str(tick+120))
                r['academy']=page.evaluate('''() => {
                  const b=fleetReport();
                  return {tick:b.tick,scenario:b.scenario,hulls:b.ships.map(s=>s.hull),
                          launches:b.launches,statistics:b.combatStats,career:b.career};
                }''')
                require(prior==journal(page),'Academy changed the journal')
                r['academy'].update(paused=tick,unchanged=sha256(prior.encode()).hexdigest())
            require(not r['unexpectedRequests'] and not r['errors'],'Browser faults')
            r['status']='PASS'
    finally:
        (a.out/'voyages.json').write_text(json.dumps(r,indent=2)+'\n')
        print(r['status'],r['errors'][:3],flush=True)
    from verify_capital import verify_voyages
    verify_voyages(a.out,r['zipSha256'])


if __name__=='__main__':
    main()
