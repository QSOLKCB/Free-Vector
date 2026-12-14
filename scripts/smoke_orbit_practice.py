#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Exercise both Ascension practice legs and the tactical map in an offline browser."""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from smoke_ascension import extract
from smoke_explore import capture, require, wait
from smoke_living import enter
from smoke_underworld import FLAGS

# A read-only observer. Flight input goes through Playwright keyboard events.
# Skip the gap around the map and pause screen when recording RAF intervals.
OBSERVER = """() => {
  const trace=window.practiceTrace={phases:[],windows:{},frames:0,boosted:false,
    interruptions:0,maxTickDelta:0,peakSpeed:0,careerWritesObserved:false};
  let previous,prevTime;
  function inspect(now){
    const s=flightReport();
    if(s.screen==='flying'||(trace.frames&&s.screen==='result')){
      const {tick,pos,speed,boosting,orbit,stats,career}=s;
      const domain=orbit.domain;
      const fix={tick,pos,speed,domain,dock:career.dock.port};
      trace.first??=fix;
      trace.last=fix;
      trace.frames++;
      trace.boosted||=boosting;
      trace.peakSpeed=Math.max(trace.peakSpeed,speed);
      trace.careerWritesObserved||=Object.keys(localStorage).some(k=>k.startsWith('fv.independent'));
      if(trace.phases.at(-1)?.domain!==domain)trace.phases.push(fix);
      const w=trace.windows[domain]??={intervals:[],maxCalls:0,maxTriangles:0,
        maxTextures:0,maxGeometries:0,peakTerrainBytes:0};
      if(previous){
        const dt=tick-previous.tick;
        const move=Math.hypot(...pos.map((n,i)=>n-previous.pos[i]));
        trace.maxTickDelta=Math.max(trace.maxTickDelta,dt);
        if(dt<0||move>800*dt/120+.0001)trace.interruptions++;
        if(s.screen==='flying'&&domain===previous.domain)w.intervals.push(now-prevTime);
      }
      w.maxCalls=Math.max(w.maxCalls,stats.calls);
      w.maxTriangles=Math.max(w.maxTriangles,stats.triangles);
      w.maxTextures=Math.max(w.maxTextures,stats.textures);
      w.maxGeometries=Math.max(w.maxGeometries,stats.geometries);
      w.peakTerrainBytes=Math.max(w.peakTerrainBytes,stats.terrain.geometryBytes);
      previous=fix;
      prevTime=now;
      if(s.screen==='result'){
        Object.assign(trace,{done:true,status:s.status,reason:s.reason,
          practice:orbit.practice,density:s.combat.density,quality:s.quality,world:s.worldId,
          action:career.action,log:s.ascensionLog});
        return;
      }
    }else previous=null;
    requestAnimationFrame(inspect);
  }
  requestAnimationFrame(inspect);
}"""


def career_keys(page):
    return page.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('fv.independent'))")


def thrust(page):
    wait(page, "flightReport().screen==='flying'")
    page.keyboard.down("w")
    page.keyboard.down("Shift")


def release(page):
    page.keyboard.up("Shift")
    page.keyboard.up("w")


def flight(page, args, report, ascent):
    key = "ascent" if ascent else "descent"
    page.evaluate(OBSERVER)
    enter(page, "#ascend" if ascent else "#practise-return")
    thrust(page)
    if ascent:
        wait(page, "practiceTrace.done||practiceTrace.last?.pos[1]>16100", 360)
        require(not page.evaluate("practiceTrace.done"), "Unexpected finish before map")
        page.keyboard.press("m")
        wait(page, "flightReport().screen==='map'&&!document.pointerLockElement")
        release(page)
        snapshot = report["map"] = page.evaluate("""() => {
          const {tick,pos,orbit,career}=flightReport();
          return {tick,pos,domain:orbit.domain,station:orbit.station.name,target:career.dock.port};
        }""")
        capture(page, args.out, report, "orbital-map.jpg")
        require(snapshot["domain"] == "orbit" and snapshot["target"] == "orbit" and
                snapshot["tick"] == page.evaluate("flightReport().tick"), "Map moved or wrong domain")
        print("map", snapshot, flush=True)
        page.keyboard.press("m")
        wait(page, "flightReport().screen==='pause'")
        require(page.evaluate("flightReport().tick") == snapshot["tick"], "Map advanced flight")
        enter(page, "#resume")
        thrust(page)
    wait(page, "practiceTrace.done", 360)
    release(page)
    leg = report[key] = page.evaluate("practiceTrace")
    print(key, leg["last"], leg["reason"], flush=True)
    for window in leg["windows"].values():
        data = sorted(window["intervals"])
        if data:
            window.update(meanMs=sum(data) / len(data), p95Ms=data[(95 * len(data) - 1) // 100])
    require(leg["status"] == "won" and leg["practice"] and leg["quality"] == "retro"
            and leg["world"] == "cinder" and leg["density"] == "peaceful", "Unexpected practice result")
    require(leg["last"]["dock"] == ("orbit" if ascent else "pad")
            and bool(leg["action"].get("outpost")) == ascent and leg["action"]["ticks"] == leg["last"]["tick"],
            "Wrong approach or missing arrival receipt")
    expected = ["surface", "cloud", "above", "upper", "near", "orbit"]
    require([p["domain"] for p in leg["phases"]] == (expected if ascent else expected[::-1]),
            "Missed a flight layer")
    require(leg["boosted"] and not leg["interruptions"] and leg["maxTickDelta"] <= 30,
            "Continuity or boost check failed")
    leg["careerKeys"] = career_keys(page)
    require(not leg["careerWritesObserved"] and not leg["careerKeys"], "Practice wrote career storage")


def run(args, report):
    with TemporaryDirectory() as directory, sync_playwright() as pw:
        game = Path(directory) / "index.html"
        report["zipSha256"] = extract(args.zip, game)
        url = game.as_uri()
        browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()), args=FLAGS)
        report["chromium"] = browser.version
        page = browser.new_page(offline=True, viewport=report["viewport"], device_scale_factor=1)
        page.set_default_timeout(90000)
        page.on("pageerror", lambda exc: report["errors"].append(str(exc)))
        page.on("console", lambda m: report["errors"].append(m.text) if m.type == "error" else None)
        page.on("websocket", lambda s: report["unexpectedRequests"].append(s.url[:120]))

        def filter_requests(route):
            if route.request.url == url:
                route.continue_()
            else:
                report["unexpectedRequests"].append(route.request.url[:120])
                route.abort()

        page.route("**/*", filter_requests)
        try:
            page.goto(url)
            wait(page, "!!window.flightReport && flightReport().screen==='home'")
            report["renderer"] = page.evaluate("""() => {
              const gl=document.getElementById('world').getContext('webgl2');
              const ext=gl.getExtension('WEBGL_debug_renderer_info');
              return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
            }""")
            require(not career_keys(page), "Inherited journal")
            enter(page, "#settings")
            page.click('[data-tab="display"]')
            page.select_option("#opt-quality", "retro")
            enter(page, "#done")
            enter(page, "#free")
            page.select_option("#density", "peaceful")
            flight(page, args, report, True)
            flight(page, args, report, False)
            page.reload()
            wait(page, "!!window.flightReport && flightReport().screen==='home'")
            report["careerKeysAfterReload"] = career_keys(page)
            require(not report["careerKeysAfterReload"], "Unexpected persistent career")
        except Exception:
            if not page.is_closed():
                capture(page, args.out, report, "practice-failure.jpg")
            raise
        finally:
            browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", offline=True, quality="retro", viewport={"width": 1280, "height": 720},
                  controls="Automated keyboard W + Shift. M opens map, M returns to pause, Enter resumes.",
                  scope="Normal RAF intervals in ms including browser and observer overhead. Map and pause gaps excluded. "
                        "Fresh profile. No physical controller or dedicated GPU measurement.",
                  screenshots={}, errors=[], unexpectedRequests=[])
    try:
        run(args, report)
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(f"{type(exc).__name__} {exc}"[:1000])
    (args.out / "practice.json").write_text(json.dumps(report, indent=2, sort_keys=True,
                                                      allow_nan=False) + "\n", encoding="utf-8")
    print(report["status"], str(report["errors"])[:350])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
