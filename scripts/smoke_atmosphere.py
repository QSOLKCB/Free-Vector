#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Fly through the atmosphere and Glasswing Bore in the extracted, offline ZIP."""

import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game
from smoke_explore import LOCKED, PILOT as EXPEDITION_PILOT, capture, require, wait
from smoke_living import enter

VIEW = {"width": 1152, "height": 648}
SCENES = ("crossing", "cloud", "upper", "custom", "cloudbreak", "cavern")

# Observe the normal animation loop before takeoff. Consecutive *rendered*
# frames may be up to 30 simulation ticks apart. Check the travelled distance
# even when capturing images on slow software renderers.
OBSERVE = """() => {
  const r=window.airCheck={bands:[],gates:[],frames:0,maxStep:0,maxTicks:0,
    peakSpeed:0,peakAltitude:0,visible:0,hostiles:0,shots:0,firstAttack:null};
  let previous;
  function sample(){
    const s=window.flightReport();
    if(!previous&&s.screen!=='flying')return requestAnimationFrame(sample);
    const [x,y,z]=s.pos;
    const frame={tick:s.tick,pos:s.pos,speed:s.speed,air:s.atmosphere,progress:s.progress,shield:s.shield};
    r.start??={...frame,mode:s.mode,ruleset:s.ruleset,seed:s.seed,quality:s.quality};
    r.end={...frame,screen:s.screen,status:s.status,reason:s.reason};
    if(!s.atmosphere||s.ruleset!==5){r.error='Atmospheric rules missing';return}
    if(previous){
      const dt=s.tick-previous.tick,step=Math.hypot(...s.pos.map((v,i)=>v-previous.pos[i]));
      if(dt<0||dt>30||step>800*dt/120+1e-5){r.error='Discontinuous flight';return}
      r.maxTicks=Math.max(r.maxTicks,dt);
      r.maxStep=Math.max(r.maxStep,step);
    }
    if(previous?.air.band!==frame.air.band)r.bands.push(frame);
    if(s.progress!==(previous?.progress??0))r.gates.push(frame);
    r.frames++;
    r.peakSpeed=Math.max(r.peakSpeed,s.speed);
    r.peakAltitude=Math.max(r.peakAltitude,y);
    r.shots=Math.max(r.shots,s.shots);
    if(s.combat){
      const foes=s.combat.objects.filter(t=>t.air&&t.hp);
      r.hostiles=Math.max(r.hostiles,foes.length);
      r.visible=Math.max(r.visible,s.stats.combat?.inFrame?.dominion??0);
      const attack=s.combat.incoming.find(b=>!b.ally&&b.target==='player');
      if(attack&&!r.firstAttack)r.firstAttack={tick:s.tick,source:attack.source,pos:attack.pos};
    }
    previous=frame;
    if(s.screen==='flying')requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
}"""


def until(page, predicate):
    wait(page, f"airCheck.error || airCheck.end?.status==='lost' || ({predicate})", seconds=180)
    error = page.evaluate("airCheck.error || (airCheck.end?.status==='lost' && airCheck.end.reason)")
    require(not error, f"Atmospheric flight interrupted · {error}")


def pitch(page, angle):
    # All legs are northbound. Pitch by the measured angular difference via
    # the same relative pointer input used by the in-game control listener.
    tick = page.evaluate("""target => {
      const {q,tick}=flightReport();
      const movementY=Math.round((2*Math.atan2(q[0],q[3])-target)/.002);
      document.getElementById('world').dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementY}));
      return tick;
    }""", angle)
    until(page, f"airCheck.end.tick>{tick} && Math.abs(2*Math.asin(flightReport().q[0])-({angle}))<.004")


def photograph(page, out, report, name):
    # Frame snapshots bracket the capture. Time may pass during compression.
    filename = name + ".jpg"
    before = page.evaluate("airCheck.end")
    capture(page, out, report, filename)
    after = page.evaluate("airCheck.end")
    report["snapshots"][filename] = {"before": before, "after": after}
    print(filename, before["tick"], [round(v) for v in before["pos"]], flush=True)
    return before


def climb(page, out, report):
    page.keyboard.down("w")
    page.keyboard.down("Shift")
    pitch(page, .38)
    start = photograph(page, out, report, "ascent")
    pitch(page, 1.04)
    until(page, "airCheck.end.pos[1]>=2580")
    pitch(page, 0)
    deck = photograph(page, out, report, "cloud")
    require(2300 <= deck["pos"][1] < 3500, "Missed the cloud layer")
    pitch(page, 1.05)
    until(page, "airCheck.end.pos[1]>=5900")
    pitch(page, -.34)
    top = photograph(page, out, report, "upper")
    require(top["pos"][1] >= 5200 and top["air"]["max"] < start["air"]["max"],
            "No high altitude speed reduction")
    pitch(page, -1.02)
    until(page, "airCheck.end.pos[1]<=1800")
    pitch(page, -.08)
    returned = photograph(page, out, report, "return")
    page.keyboard.up("Shift")
    page.keyboard.up("w")
    require(returned["pos"][1] < 2300 and returned["air"]["max"] > top["air"]["max"],
            "Low altitude speed recovery missing")
    flight = page.evaluate("airCheck")
    require(flight["peakSpeed"] > 620 and flight["peakAltitude"] >= 5900, "Incomplete climb")
    bands = [sample["air"]["band"] for sample in flight["bands"]]
    require(bands == ["surface", "cloud", "above", "upper", "above", "cloud", "surface"],
            f"Unexpected layer order {bands}")


def patrol(page, out, report, scene):
    until(page, "airCheck.firstAttack && airCheck.visible")
    page.keyboard.down("Space")
    until(page, "airCheck.shots>0")
    name = {"cloud": "cloud-patrol", "upper": "upper-battle", "custom": "upper-custom"}[scene]
    photograph(page, out, report, name)
    page.keyboard.up("Space")
    flight = page.evaluate("airCheck")
    mode = "instant" if scene == "custom" else "living"
    require(flight["start"]["mode"] == mode and flight["hostiles"] and flight["firstAttack"]["tick"] <= 1200,
            f"Missing opening contact at {scene}")
    band = "upper" if scene == "custom" else scene
    require(flight["start"]["air"]["band"] == band, "Wrong departure altitude")


def cloudbreak(page, out, report):
    page.evaluate(EXPEDITION_PILOT)
    page.keyboard.down("w")
    page.keyboard.down("Shift")
    until(page, "expeditionFlight.error || airCheck.end.progress>=5")
    require(not page.evaluate("expeditionFlight.error"), "Steering lost")
    photograph(page, out, report, "cloudbreak")
    until(page, "expeditionFlight.error || airCheck.end.screen==='result'")
    page.keyboard.up("Shift")
    page.keyboard.up("w")
    end = photograph(page, out, report, "cloudbreak-won")
    flight = page.evaluate("airCheck")
    require(end["status"] == "won" and flight["peakAltitude"] >= 5200, "Missed the high gates")
    require([s["progress"] for s in flight["gates"]] == list(range(1, 10)), "Missed gate")
    require(page.evaluate("!expeditionFlight.error && expeditionFlight.mouse.length>0"),
            "No steering on Cloudbreak")


def bore(page, out, report):
    until(page, "airCheck.end.pos[2]<=2660")
    photograph(page, out, report, "bore-approach")
    until(page, "airCheck.end.pos[2]<=1120")
    entry = photograph(page, out, report, "bore")
    until(page, "airCheck.end.pos[2]<=410")
    vault = photograph(page, out, report, "cavern")
    require(560 < entry["pos"][2] < 1600 and abs(vault["pos"][2]) < 560, "Missing interior captures")
    page.keyboard.down("Shift")
    until(page, "airCheck.end.screen==='result'")
    page.keyboard.up("Shift")
    end = photograph(page, out, report, "bore-won")
    require(end["status"] == "won" and end["pos"][2] <= -2150, "Bore exit not reached")
    gates = page.evaluate("airCheck.gates.map(s=>s.progress)")
    require(gates == list(range(1, 8)), f"Unexpected gate order {gates}")


def run(page, args, report):
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", args.quality)
    enter(page, "#done")
    for scene in args.scenes:
        if scene in ("cavern", "cloudbreak"):
            enter(page, "#expeditions")
            enter(page, "#" + scene)
        elif scene == "custom":
            enter(page, "#instant")
            enter(page, "#quick-custom")
            page.select_option("#airspace", "upper")
            page.select_option("#friends", "0")
        else:
            enter(page, "#free")
            crossing = scene == "crossing"
            page.select_option("#density", "peaceful" if crossing else "frontier")
            page.select_option("#handling", "classic-v1" if crossing else "fv004")
            page.select_option("#airspace", "surface" if crossing else scene)
        page.evaluate(OBSERVE)
        enter(page, "#launch")
        try:
            until(page, f"airCheck.start && {LOCKED}")
            if scene == "crossing":
                climb(page, args.out, report)
            elif scene == "cavern":
                bore(page, args.out, report)
            elif scene == "cloudbreak":
                cloudbreak(page, args.out, report)
            else:
                patrol(page, args.out, report, scene)
        finally:
            flight = report["flights"][scene] = page.evaluate("airCheck")
        require(not flight.get("error"), flight.get("error"))
        if scene not in ("cavern", "cloudbreak"):
            expected = "classic-v1" if scene == "crossing" else "fv004"
            require(flight["start"]["air"]["handling"] == expected, "Incorrect handling")
            page.keyboard.press("Escape")
            wait(page, "flightReport().screen==='pause'")
        page.get_by_role("button", name="Main menu", exact=True).press("Enter")
        wait(page, "flightReport().screen==='home' && !document.pointerLockElement")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--quality", choices=("retro", "classic", "high", "ultra"), default="classic")
    parser.add_argument("--scenes", nargs="+", choices=SCENES, default=SCENES)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", offline=True, viewport=VIEW, quality=args.quality, errors=[],
                  inputs="Playwright keys and synthetic relative mouse movement with pointer lock",
                  unexpectedRequests=[], screenshots={}, snapshots={}, flights={})
    try:
        with args.zip.open("rb") as source:
            payload = source.read(LIMIT + 1)
        require(len(payload) <= LIMIT, "Oversize archive")
        report["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            path = Path(folder) / "index.html"
            path.write_bytes(read_game(payload))
            browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()),
                args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
            report["chromium"] = browser.version
            page = browser.new_page(offline=True, viewport=VIEW, device_scale_factor=1)
            page.set_default_timeout(120000)
            page.on("pageerror", lambda exc: report["errors"].append(str(exc)))
            page.on("console", lambda msg: report["errors"].append(msg.text) if msg.type == "error" else None)
            page.on("websocket", lambda sock: report["unexpectedRequests"].append(sock.url[:120]))

            def guard(route):
                if route.request.url == path.as_uri():
                    route.continue_()
                else:
                    report["unexpectedRequests"].append(route.request.url[:120])
                    route.abort()

            page.route("**/*", guard)
            page.goto(path.as_uri())
            report["renderer"] = page.evaluate("""() => {
              const gl=document.getElementById('world').getContext('webgl2');
              const info=gl.getExtension('WEBGL_debug_renderer_info');
              return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
            }""")
            run(page, args, report)
            browser.close()
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc)[:1000])
    result = json.dumps(report, indent=2, sort_keys=True, allow_nan=False)
    (args.out / "atmosphere.json").write_text(result + "\n", encoding="utf-8")
    print(report["status"], str(report["errors"])[:360])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
