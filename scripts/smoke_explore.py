#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Exercise expedition selection, the interactive chart and ordered objectives in the offline ZIP."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from time import monotonic

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game

VIEW = {"width": 864, "height": 486}
COURSES = {"survey": 5, "circuit": 11, "rift": 9, "impact": 4}
LOCKED = "document.pointerLockElement === document.getElementById('world')"

# Like the training pilot, send relative motion via the ordinary input listener.
# Use only the copied flight report. Do not write game state or advance the clock.
PILOT = """() => {
  const canvas=document.getElementById('world');
  const log=window.expeditionFlight={mouse:[],crossings:[],peakSpeed:0,boosted:false};
  function steer(state){
    const [x,y,z,w]=state.q;
    const goal=state.route[state.progress].pos.slice();
    // Climb early to clear the ridge between the basin and the Ashlands.
    if(state.mode==='survey'&&state.progress===2){
      const [a,b,c]=state.pos;
      const horizontal=Math.hypot(goal[0]-a,goal[2]-c);
      if(horizontal>3500)goal[1]=b+(2100-b)*horizontal/3500;
    }
    const [a,b,c]=goal.map((n,i)=>n-state.pos[i]);
    const u=2*(z*b-y*c),v=2*(x*c-z*a),t=2*(y*a-x*b);
    const right=a+w*u+z*v-y*t;
    const up=b+w*v+x*t-z*u;
    const back=c+w*t+y*u-x*v;
    return [Math.round(Math.atan2(right,-back)/.002),Math.round(-Math.atan2(up,Math.hypot(right,back))/.002)];
  }
  function observe(){
    const state=window.flightReport();
    log.peakSpeed=Math.max(log.peakSpeed,state.speed);
    log.boosted ||= state.boosting;
    if(state.progress!==log.crossings.length){
      if(state.progress!==log.crossings.length+1){
        log.error="Skipped or repeated checkpoint";
        return;
      }
      log.crossings.push({progress:state.progress,tick:state.tick,pos:state.pos,
        speed:state.speed,clearance:state.clearance,region:state.region});
    }
    if(state.screen!=='flying'){
      log.final=state;
      return;
    }
    if(document.pointerLockElement!==canvas){
      log.error="Pointer lock lost";
      return;
    }
    const [dx,dy]=steer(state);
    if(dx||dy){
      log.mouse.push([state.tick,dx,dy]);
      canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy}));
    }
    requestAnimationFrame(observe);
  }
  observe();
}"""


def require(condition, message):
    if not condition:
        raise ValueError(message)


def wait(page, predicate, seconds=60):
    start = monotonic()
    while monotonic() - start < seconds:
        if page.evaluate(predicate):
            return
        page.wait_for_timeout(100)
    raise TimeoutError(f"Waiting for {predicate} · {page.evaluate('flightReport()')}")


def capture(page, out, report, name):
    data = page.screenshot(type="jpeg", quality=92)
    (out / name).write_bytes(data)
    report["screenshots"][name] = hashlib.sha256(data).hexdigest()


def chart(page, out, report):
    """At this viewport the north-up chart is a 403 px square centred at (317,243)."""
    page.keyboard.press("m")
    wait(page, "flightReport().screen==='map' && !document.pointerLockElement")
    start = page.evaluate("flightReport()")
    require(start["waypoint"] is None, "Stale waypoint")
    page.mouse.click(611, 291)  # Verdant Basin row
    page.mouse.click(317, 243)  # Veil Falls at the regional centre
    wait(page, "flightReport().waypoint !== null")
    site = page.evaluate("flightReport().waypoint")
    require(site["name"] == "Veil Falls" and site["pos"][::2] == [-14000, 14000],
            f"Site selection failed {site}")
    capture(page, out, report, "waypoint.jpg")
    # Zoom at the centre from 16,384 m to 8,192 m. Measure the projection
    # independently by selecting open ground 88 px east and 87 px north.
    page.mouse.wheel(0, -100)
    page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))")
    page.mouse.click(405, 156)
    zoom = page.evaluate("flightReport().waypoint")
    require(zoom["name"] == "Pilot mark" and abs(zoom["pos"][0] + 12210) < 65
            and abs(zoom["pos"][2] - 12232) < 65, f"Unexpected zoom {zoom}")
    page.mouse.move(317, 243)
    page.mouse.down()
    page.mouse.move(239, 276, steps=3)
    page.mouse.up()
    require(page.evaluate("flightReport().waypoint") == zoom, "Drag placed a mark")
    page.mouse.click(317, 243)
    pan = page.evaluate("flightReport().waypoint")
    require(pan["name"] == "Pilot mark" and abs(pan["pos"][0] + 12415) < 65
            and abs(pan["pos"][2] - 13329) < 65, f"Unexpected pan {pan}")
    page.mouse.click(610, 117)  # Clear waypoint
    end = page.evaluate("flightReport()")
    require(end["waypoint"] is None, "Waypoint was not cleared")
    for key in ("pos", "tick", "visited", "progress", "discovered", "shield"):
        require(start[key] == end[key], f"Chart changed {key}")
    page.keyboard.press("Escape")
    wait(page, "flightReport().screen==='pause'")
    report["map"] = {"site": site, "zoom": zoom, "pan": pan, "cleared": True, "pausedTick": end["tick"]}
    print("PASS chart site, zoom, pan, clear and paused simulation", flush=True)


def fly(page, mode, args, report):
    log = report["courses"][mode]
    page.evaluate(PILOT)
    page.keyboard.down("w")
    page.keyboard.down("Shift")
    try:
        if mode in ("rift", "impact"):
            wait(page, "expeditionFlight.final || expeditionFlight.error || expeditionFlight.peakSpeed >= 500")
            capture(page, args.out, report, "rift-run.jpg" if mode == "rift" else "impact-scan.jpg")
        wait(page, "expeditionFlight.final || expeditionFlight.error", seconds=360)
        log.update(page.evaluate("expeditionFlight"))
    finally:
        page.keyboard.up("Shift")
        page.keyboard.up("w")
    require("error" not in log, log.get("error"))
    final = log["final"]
    count = COURSES[mode]
    require(final["mode"] == mode and final["status"] == "won" and final["screen"] == "result"
            and final["progress"] == count and len(log["crossings"]) == count,
            f"{mode} did not complete every objective · {final}")
    require(log["mouse"] and log["boosted"] and log["peakSpeed"] == 620,
            "Missing steering or boost evidence")
    if mode in ("impact", "survey"):
        require(all(site["id"] in final["discovered"] for site in final["route"]), "Scan not logged")
    page.get_by_role("heading", name="Mission complete").wait_for()
    page.locator("#guide").get_by_text(f"{count} / {count}", exact=True).wait_for()
    if mode in ("rift", "impact"):
        capture(page, args.out, report, mode + "-complete.jpg")
    print("PASS", mode, "complete", count, "objectives at tick", final["tick"], flush=True)


def exercise(page, args, report):
    page.click("#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", "retro")
    page.click("#done")
    for mode, count in COURSES.items():
        page.click("#expeditions")
        page.click("#course-" + mode)
        page.click("#launch")
        wait(page, LOCKED + " && flightReport().tick>0")
        start = page.evaluate("flightReport()")
        report["courses"][mode] = {"initial": start}
        require(start["mode"] == mode and start["quality"] == "retro" and start["screen"] == "flying"
                and start["ruleset"] == 2 and start["progress"] == 0 and len(start["route"]) == count
                and start["waypoint"] is None and not start["targets"] and not start["shots"],
                f"Invalid launch state for {mode}")
        print("PASS launch", mode, flush=True)
        if mode == "survey":
            chart(page, args.out, report)
            if args.full:
                page.click("#resume")
                wait(page, LOCKED)
        if args.full or mode in ("rift", "impact"):
            fly(page, mode, args, report)
        elif mode != "survey":
            page.keyboard.press("Escape")
            wait(page, "flightReport().screen==='pause'")
        page.get_by_role("button", name="Main menu", exact=True).click()
        wait(page, "flightReport().screen==='home' && !document.pointerLockElement")


def run(args, uri, report):
    executable = str(args.chromium.resolve()) if args.chromium else (
        shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome"))
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=executable, headless=True,
            args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
        report["chromium"] = browser.version
        page = browser.new_page(viewport=VIEW, device_scale_factor=1, offline=True)
        page.set_default_timeout(60000)
        errors = report["errors"]
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.on("websocket", lambda socket: report["unexpectedRequests"].append(socket.url[:120]))

        def restrict(route):
            if route.request.url == uri:
                route.continue_()
            else:
                report["unexpectedRequests"].append(route.request.url[:120])
                route.abort()

        page.route("**/*", restrict)
        page.goto(uri)
        exercise(page, args, report)
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--full", action="store_true", help="Also finish the Surveyor and Industrial Circuit")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", viewport=VIEW, software="SwiftShader", offline=True, errors=[],
                  inputs="Playwright chart, W and Shift, pointer lock, synthetic relative MouseEvent deltas",
                  full=args.full, courses={}, screenshots={}, unexpectedRequests=[])
    try:
        with args.zip.open("rb") as source:
            payload = source.read(LIMIT + 1)
        require(len(payload) <= LIMIT, "Oversize game archive")
        report["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with TemporaryDirectory() as directory:
            index = Path(directory) / "index.html"
            index.write_bytes(read_game(payload))
            run(args, index.as_uri(), report)
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc))
    result = json.dumps(report, indent=2, sort_keys=True, allow_nan=False)
    (args.out / "expedition.json").write_text(result + "\n", encoding="utf-8")
    print(report["status"], report["errors"])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
