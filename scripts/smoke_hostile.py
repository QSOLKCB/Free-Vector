#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Fly an encounter and raid a defended site using only the extracted game's controls."""

import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game
from smoke_explore import capture, require, wait, LOCKED

VIEW = {"width": 1024, "height": 576}


# Start observing before the Enter press. The pilot sees only copies of public
# flight telemetry and sends normal key and pointer events. No clock control.
PILOT = """scene => {
  const r = window.encounter={samples:[],incoming:[],peakShips:0,peakFire:0,peakShots:0,steering:0};
  const canvas=document.getElementById('world');
  const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  function key(code,down){
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
  }
  function turn(s,goal){
    const [x,y,z,w]=s.q;
    const [a,b,d]=goal.map((v,i)=>v-s.pos[i]);
    const u=2*(z*b-y*d),v=2*(x*d-z*a),t=2*(y*a-x*b);
    const right=a+w*u+z*v-y*t,up=b+w*v+x*t-z*u,back=d+w*t+y*u-x*v;
    const dx=Math.round(Math.atan2(right,-back)/.002);
    const dy=Math.round(-Math.atan2(up,Math.hypot(right,back))/.002);
    if(dx||dy){
      r.steering++;
      canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy}));
    }
  }
  const air=scene==='dogfight',ground=scene==='ground',tour=scene==='cargo';
  let firing=false,last='',unlocked=0;
  function observe(){
    const s=window.flightReport(),c=s.combat;
    if(s.screen==='briefing'||s.screen==='photo')return requestAnimationFrame(observe);
    if(s.screen!=='flying'||!c){r.error=s.reason||s.screen;return}
    if(document.pointerLockElement!==canvas){
      if(++unlocked>5){r.error='Lost pointer lock';return}
      return requestAnimationFrame(observe);
    }
    unlocked=0;
    if(s.tick>1600){r.error='Encounter timeout';return}
    const ships=c.objects.filter(t=>t.air&&t.hp>0);
    const nearest=items=>items.slice().sort((a,b)=>distance(a.pos,s.pos)-distance(b.pos,s.pos))[0];
    if(!r.launch){
      r.launch={tick:s.tick,mode:s.mode,density:c.density,ruleset:s.ruleset,seed:s.seed,
                pos:s.pos,region:s.region,hull:c.hull,ships:ships.length,shield:s.shield};
      if(air)r.target=nearest(ships);
      if(ground)r.target=c.objects.find(t=>t.site==='refinery'&&t.role);
      if(tour){
        r.target=nearest(c.freighters);
        key('ShiftLeft',true);
      }
      if((air||ground||tour)&&!r.target){r.error='No subject at launch';return}
    }
    const target=(tour?c.freighters:c.objects).find(t=>t.id===r.target?.id);
    for(const bolt of c.incoming){
      if(!r.incoming.some(t=>t.source===bolt.source))r.incoming.push({tick:s.tick,...bolt});
    }
    r.peakShips=Math.max(r.peakShips,ships.length);
    r.peakFire=Math.max(r.peakFire,c.incoming.length);
    r.peakShots=Math.max(r.peakShots,s.shots);
    const snapshot={tick:s.tick,shield:s.shield,hull:c.hull,pos:s.pos,shots:s.shots,focus:c.focus,
                    airKills:c.airKills,destroyed:c.destroyed,
                    incoming:c.incoming.length,kills:c.kills,state:target?.state,hp:target?.hp,
                    location:target?.pos,gap:target&&Math.round(distance(s.pos,target.pos))};
    const change=[s.shield,c.hull,c.kills,c.focus,target?.state,target?.hp,r.incoming.length].join('/');
    if(change!==last){r.samples.push(snapshot);last=change}
    if(!r.hurt&&s.shield<r.launch.shield)r.hurt=snapshot;
    if(!r.target){
      if(r.peakFire&&s.tick>=225){r.end=snapshot;return}
    }else if(!tour&&(!target||target.hp<=0)){
      if(firing){key('Space',false);firing=false}
      if(c.kills&&r.hurt){r.end=snapshot;return}
    }else{
      if(!target){r.error='Transport left the sector';return}
      if(tour&&r.exposure){r.end=snapshot;return}
      turn(s,target.pos);
      // Wait for the attacker to fire. On the plateau, approach through the
      // supply stream first so the defence is visible in the photograph.
      if(!tour&&!firing&&r.incoming.some(b=>b.source===target.id)&&s.tick>=(ground?685:282)){
        key('Space',true);firing=true;
      }
      if(!r.exposure&&(tour?snapshot.gap<450:s.shots&&snapshot.gap<=(ground?565:380))){
        r.exposure=snapshot;
        if(tour)key('ShiftLeft',false);
        key('KeyP',true);key('KeyP',false);
        firing=false;
      }
    }
    requestAnimationFrame(observe);
  }
  requestAnimationFrame(observe);
}"""


def encounter(page, scene, args, report):
    ground = scene in ("ground", "cargo")
    if ground:
        page.locator("#expeditions").press("Enter")
        page.locator("#combat").press("Enter")
        page.locator("#op-hammer").press("Enter")
    else:
        page.locator("#free").press("Enter")
        page.select_option("#patrols", "classic")
    if scene == "warzone":
        page.select_option("#density", "warzone")
    page.evaluate(PILOT, scene)
    page.locator("#launch").press("Enter")
    try:
        wait(page, "encounter.error || encounter.end || encounter.exposure", seconds=100)
        if page.evaluate("!!encounter.exposure"):
            wait(page, "flightReport().screen==='photo' && !document.pointerLockElement")
            site = scene == "ground"
            page.locator("#photo-distance").fill("100" if site else "60")
            page.locator("#photo-fov").fill("54" if site else "36")
            page.locator("#photo-fov").blur()
            if site:
                # Tilt down to include the installation beneath the sentry.
                page.keyboard.press("Shift+ArrowUp")
                page.keyboard.press("ArrowUp")
                page.keyboard.press("Shift+ArrowRight")
            page.keyboard.press("h")
            wait(page, "flightReport().photo.hidden")
            page.evaluate("encounter.camera = flightReport().photo")
            capture(page, args.out, report, scene + ".jpg")
            page.keyboard.press("p")
            wait(page, "encounter.error || encounter.end", seconds=100)
        elif not page.evaluate("encounter.error"):
            capture(page, args.out, report, scene + ".jpg")
            page.evaluate("""() => {
              const {tick,shield,screen,combat}=flightReport();
              encounter.afterCapture={tick,shield,screen,hull:combat.hull,incoming:combat.incoming.length};
            }""")
    finally:
        log = report["flights"][scene] = page.evaluate("encounter")
        page.keyboard.up("Space")
        page.keyboard.up("Shift")
    require(not log.get("error"), f"{scene} · {log.get('error')}")
    launch, end = log["launch"], log["end"]
    require(launch["mode"] == ("hammer" if ground else "free") and launch["ruleset"] == 3 and
            launch["density"] == ("warzone" if scene == "warzone" else "frontier"), "Launch mismatch")
    if scene == "warzone":
        require(log["peakShips"] > report["flights"]["dogfight"]["peakShips"] and log["peakFire"]
                and log["afterCapture"]["screen"] == "flying",
                "No increase in active hostile traffic")
    elif scene == "cargo":
        require(log["target"]["kind"] == "cargo" and log["target"]["pos"] != end["location"]
                and log["steering"] and log["exposure"]["gap"] < 450
                and not log["peakShots"] and all(s["focus"] != log["target"]["id"] for s in log["samples"]),
                "Civilian did not move or was targeted")
    else:
        target = log["target"]
        require(log.get("exposure") and log["peakShots"] and end["kills"] and not end.get("hp")
                and log["hurt"]["shield"] < launch["shield"] and
                any(b["source"] == target["id"] for b in log["incoming"]), "Missing attack or kill")
        if scene == "dogfight":
            require(target["air"] and end["airKills"] and log["steering"]
                    and target["pos"] != log["exposure"]["location"],
                    "Missing pursuit or aircraft motion")
        else:
            require(target["role"] and target["site"] == "refinery" and end["destroyed"]
                    and end["state"] == "dead", "Wrong defence or missing destruction")
    print("PASS", scene, end["tick"], end["shield"], end["kills"], flush=True)
    wait(page, LOCKED)
    page.keyboard.press("Escape")
    wait(page, "flightReport().screen==='pause'")
    page.get_by_role("button", name="Main menu", exact=True).press("Enter")
    wait(page, "flightReport().screen==='home' && !document.pointerLockElement")


def run(page, args, report):
    page.locator("#settings").press("Enter")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", "classic")
    page.locator("#done").press("Enter")
    for scene in ("dogfight", "ground", "cargo", "warzone"):
        encounter(page, scene, args, report)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", offline=True, viewport=VIEW, renderer="SwiftShader", quality="classic",
                  inputs="Playwright launch and photo controls, synthetic steering and fire under pointer lock",
                  errors=[], unexpectedRequests=[], screenshots={}, flights={})
    try:
        with args.zip.open("rb") as source:
            payload = source.read(LIMIT + 1)
        require(len(payload) <= LIMIT, "Oversize archive")
        report["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            index = Path(folder) / "index.html"
            index.write_bytes(read_game(payload))
            browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()),
                args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
            report["chromium"] = browser.version
            page = browser.new_page(offline=True, viewport=VIEW, device_scale_factor=1)
            page.set_default_timeout(60000)
            page.on("pageerror", lambda exc: report["errors"].append(str(exc)))
            page.on("console", lambda msg: report["errors"].append(msg.text) if msg.type == "error" else None)
            page.on("websocket", lambda sock: report["unexpectedRequests"].append(sock.url[:120]))

            def guard(route):
                if route.request.url == index.as_uri():
                    route.continue_()
                else:
                    report["unexpectedRequests"].append(route.request.url[:120])
                    route.abort()

            page.route("**/*", guard)
            page.goto(index.as_uri())
            run(page, args, report)
            browser.close()
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc))
    result = json.dumps(report, indent=2, sort_keys=True, allow_nan=False)
    (args.out / "hostile.json").write_text(result + "\n", encoding="utf-8")
    print(report["status"], str(report["errors"])[:360])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
