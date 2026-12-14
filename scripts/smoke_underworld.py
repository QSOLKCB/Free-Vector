#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Fly the packaged Underworld offline with controls and the normal RAF clock.

Rift is a peaceful straight pass. Compare two five-second simulation windows at
the same speed and graphics quality. No input or screenshots during measurement.
The separate assault flights fire through an entrance and require a physical exit.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game
from smoke_explore import LOCKED, require, wait
from smoke_living import enter

SCENES = ("industry", "reactor", "guardian", "rift", "glass", "verdant")
FLAGS = ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]

OBSERVE = """scene => {
  const canvas=document.getElementById('world'),gl=canvas.getContext('webgl2');
  const r=window.boreFlight={frames:0,shots:0,alarm:false,maxTicks:0,maxStep:0,peakSpeed:0,
    transitions:[],changes:[],incoming:0,insideShots:0,insideKills:0,
    resources:{},windows:{exterior:[],interior:[]}};
  let last,time,accelerated=false,braked=false;
  // The training pilot observes the public HUD target and issues the same
  // relative mouse and key events as the controls module receives in play.
  function duel(s){
    const key=(code,down)=>canvas.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',
      {code,bubbles:true,cancelable:true}));
    if(s.screen!=='flying'){
      for(const code of ['KeyW','KeyS','Space'])key(code,false);
      return;
    }
    if(document.pointerLockElement!==canvas||last?.tick===s.tick)return;
    if(!accelerated){
      key('KeyW',true);key('Digit3',true);key('Digit3',false);
      accelerated=true;
    }
    const travelled=r.start.pos[2]-s.pos[2];
    if(!braked&&travelled>=880){
      key('KeyW',false);key('KeyS',true);key('Space',true);
      braked=true;
    }
    const p=s.living.mark?.pos;
    if(travelled<950||!p)return;
    const [x,y,z,w]=s.q,[a,b,c]=p.map((n,i)=>n-s.pos[i]);
    const u=2*(z*b-y*c),v=2*(x*c-z*a),t=2*(y*a-x*b);
    const right=a+w*u+z*v-y*t,up=b+w*v+x*t-z*u,back=c+w*t+y*u-x*v;
    const dx=Math.round(Math.atan2(right,-back)/.002);
    const dy=Math.round(-Math.atan2(up,Math.hypot(right,back))/.002);
    if(!dx&&!dy)return;
    canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy}));
    r.mouse??=[];
    r.mouse.push([s.tick,dx,dy]);
  }
  function observe(now){
    const s=window.flightReport();
    if(!last&&s.screen!=='flying')return requestAnimationFrame(observe);
    if(s.mode!=='underworld'||s.ruleset!==6||!s.under){r.error='Expected ruleset 6';return}
    if(document.hidden||gl.isContextLost()){r.error='Interrupted WebGL flight';return}
    const {under,screen,tick,status,reason,pos,speed,shield,combat:c,stats}=s;
    const {inside,node,alarm,region,scenario,objective,assist,log,visits}=under;
    const phase=under.boss?.phase??null;
    r.peakSpeed=Math.max(r.peakSpeed,speed);
    const f={screen,tick,status,reason,pos,speed,shield,kills:c.kills,
      under:{inside,node,alarm,region,scenario,objective,assist,log,visits,phase}};
    r.start??={...f,seed:s.seed,mode:s.mode,quality:s.quality,ruleset:s.ruleset,
      atmosphere:s.atmosphere,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight]};
    r.end=f;
    if(scene==='guardian')duel(s);
    if(last){
      const ticks=tick-last.tick, d=Math.hypot(...pos.map((v,i)=>v-last.pos[i]));
      r.maxTicks=Math.max(ticks,r.maxTicks);
      r.maxStep=Math.max(d,r.maxStep);
      if(ticks<0||ticks>30||d>800*ticks/120+1e-5){
        r.error='Discontinuous movement between frames at '+tick;return;
      }
      if(inside)r.insideKills+=c.kills-last.kills;
      if(scene==='rift'){
        const windowName=inside?'interior':'exterior',start=inside?1656:156;
        if(last.tick>=start&&tick<=start+600){
          if(speed!==155||c.density!=='peaceful'||s.shots||s.cockpit||s.cinematic||
            Math.hypot(pos[0]-r.start.pos[0],pos[1]-r.start.pos[1],
              pos[2]-r.start.pos[2]+155*(tick-r.start.tick)/120)>.001){
            r.error='Unmatched benchmark flight at '+tick;return;
          }
          r.windows[windowName].push([tick,now-time,stats.calls,stats.triangles]);
        }
      }
    }
    if(!last||inside!==last.under.inside)r.transitions.push({inside,tick,pos,speed,visits});
    if(!last||last.under.objective!==objective||last.under.node!==node||
        last.kills!==c.kills||last.under.alarm!==alarm||last.under.phase!==phase)
      r.changes.push({tick,node,objective,alarm,kills:c.kills,phase});
    for(const key of ['calls','triangles','geometries','textures','textureBytes'])
      r.resources[key]=Math.max(r.resources[key]??0,stats[key]);
    r.frames++;
    r.alarm||=!!alarm;
    r.shots=Math.max(r.shots,s.shots);
    if(inside)r.insideShots=Math.max(r.insideShots,s.shots);
    r.incoming=Math.max(r.incoming,c.incoming.length);
    last=f;time=now;
    if(screen==='flying')requestAnimationFrame(observe);
  }
  requestAnimationFrame(observe);
}"""


def until(page, predicate):
    wait(page, f"boreFlight.error || boreFlight.end?.screen==='result' || ({predicate})", seconds=300)
    error = page.evaluate("boreFlight.error || (boreFlight.end?.status==='lost' && boreFlight.end.reason)")
    require(not error, f"Interrupted flight · {error}")
    require(page.evaluate(predicate), f"Flight settled before {predicate}")


def snapshot(page, args, report, name):
    before = page.evaluate("boreFlight.end")
    filename = name + ".jpg"
    image = page.screenshot(type="jpeg", quality=85)
    (args.out / filename).write_bytes(image)
    report["screenshots"][filename] = hashlib.sha256(image).hexdigest()
    after = page.evaluate("boreFlight.end")
    report["snapshots"][filename] = {"before": before, "after": after}
    print(filename, before["tick"], before["under"]["node"], before["kills"], flush=True)
    return before


def benchmark(flight):
    """RAF delivery with observation overhead. Intervals, calls and triangles are raw."""
    summary = {}
    for name, samples in flight["windows"].items():
        require(len(samples) >= 12, f"Insufficient {name} intervals")
        ticks, elapsed, calls, tris = zip(*samples)
        mean = sum(elapsed) / len(elapsed)
        summary[name] = {
            "firstTick": ticks[0], "lastTick": ticks[-1], "intervals": len(elapsed),
            "meanMs": mean, "p95Ms": sorted(elapsed)[math.ceil(.95 * len(elapsed)) - 1],
            "fps": 1000 / mean, "medianCalls": median(calls), "medianTriangles": median(tris),
            "meanAtLeast60FPS": "PASS" if mean <= 1000/60 else "FAIL",
        }
    return summary


def assault(page, args, report, scene):
    page.keyboard.down("w")
    page.keyboard.down("Space")
    until(page, "boreFlight.start.pos[2]-boreFlight.end.pos[2]>=580")
    snapshot(page, args, report, scene+"-approach")
    until(page, "boreFlight.end.under.inside && boreFlight.insideShots")
    snapshot(page, args, report, scene+"-entry")
    until(page, "boreFlight.insideKills>=1")
    if scene == "reactor":
        until(page, "boreFlight.alarm")
        snapshot(page, args, report, "reactor-alarm")
    else:
        snapshot(page, args, report, "industry-fight")
    until(page, "boreFlight.start.pos[2]-boreFlight.end.pos[2]>=7800")
    snapshot(page, args, report, scene+"-outbound")
    until(page, "boreFlight.end.screen==='result'")
    page.keyboard.up("Space")
    page.keyboard.up("w")
    end = snapshot(page, args, report, scene+"-complete")
    require(end["status"] == "won", "Missing mission completion")
    flight = page.evaluate("boreFlight")
    require([t["inside"] for t in flight["transitions"]] == [False, True, False],
            "Expected a single uninterrupted traverse")
    require(end["pos"][2] < flight["start"]["pos"][2] - 8900,
            "Expected a physical northbound exit")


def fly(page, args, report):
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", args.quality)
    enter(page, "#done")
    for scene in args.scenes:
        print("Launching", scene, flush=True)
        enter(page, "#underworld")
        tour = scene in ("rift", "glass", "verdant")
        enter(page, "#deep-free" if tour else "#deep-" + scene)
        if tour:
            page.select_option("#deep-density", "peaceful")
            page.select_option("#deep-region", scene)
        page.select_option("#tunnel-assist", "manual")
        page.evaluate(OBSERVE, scene)
        enter(page, "#deep-launch")
        try:
            until(page, f"boreFlight.start && {LOCKED}")
            if scene in ("industry", "reactor"):
                assault(page, args, report, scene)
            elif scene == "guardian":
                until(page, "boreFlight.end.kills>=2")
                snapshot(page, args, report, "guardian")
                until(page, "boreFlight.end.kills>=4")
                snapshot(page, args, report, "guardian-critical")
                until(page, "boreFlight.end.screen==='result'")
                end = snapshot(page, args, report, "guardian-complete")
                require(end["status"] == "won" and end["kills"] == 5,
                        "Guardian or shield support survived")
            else:
                if scene == "rift":
                    until(page, "boreFlight.end.tick>=2260")
                    report["benchmark"] = benchmark(page.evaluate("boreFlight"))
                else:
                    page.keyboard.down("w")
                    page.keyboard.down("Shift")
                    until(page, "boreFlight.end.under.inside")
                snapshot(page, args, report, scene+"-tunnel")
                if scene == "glass":
                    until(page, "boreFlight.start.pos[2]-boreFlight.end.pos[2]>=9360")
                    emerged = snapshot(page, args, report, "glass-daylight")
                    require(not emerged["under"]["inside"], "Still inside Blackglass")
                if scene != "rift":
                    page.keyboard.up("Shift")
                    page.keyboard.up("w")
                if scene == "verdant":
                    page.keyboard.press("m")
                    until(page, "boreFlight.end.screen==='map'")
                    snapshot(page, args, report, "facility-map")
        finally:
            flight = report["flights"][scene] = page.evaluate("boreFlight")
        require(not flight.get("error"), flight.get("error"))
        first = flight["start"]
        require(first["under"]["scenario"] == ("free" if tour else scene), "Wrong flight")
        require(first["quality"] == args.quality and first["under"]["assist"] == "manual",
                "Unexpected flight configuration")
        if scene == "guardian":
            phases = [item["phase"] for item in flight["changes"]]
            require(list(dict.fromkeys(phases)) == ["shielded", "exposed", "critical", "dead"],
                    "Missing guardian phase")
        if tour:
            travel = [t["inside"] for t in flight["transitions"]]
            expected = [False, True, False] if scene == "glass" else [False, True]
            require(first["under"]["region"] == scene and travel == expected,
                    "Missing regional threshold")
            require(flight["end"]["under"]["visits"] == len(expected)-1,
                    "Portal ledger disagrees with observed travel")
        if flight["end"]["screen"] != "result":
            page.keyboard.press("Escape")
            wait(page, "flightReport().screen==='pause'")
        page.get_by_role("button", name="Main menu", exact=True).press("Enter")
        wait(page, "flightReport().screen==='home' && !document.pointerLockElement")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("zip", type=Path)
    p.add_argument("--chromium", type=Path, required=True)
    p.add_argument("--out", type=Path, required=True)
    p.add_argument("--quality", choices=("retro", "classic", "high", "ultra"), default="classic")
    p.add_argument("--scenes", nargs="+", choices=SCENES, default=SCENES)
    p.add_argument("--hd", action="store_true", help="Render at 1920 × 1080")
    p.add_argument("--hardware", action="store_true", help="Use desktop Chromium without software flags")
    args = p.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    viewport = {"width": 1920, "height": 1080} if args.hd else {"width": 1152, "height": 648}
    report = dict(status="FAIL", offline=True, viewport=viewport, quality=args.quality, errors=[],
                  inputs="Playwright keys, synthetic key and mouse events for Guardian, no state edits or clock control",
                  requestedHardware=args.hardware, unexpectedRequests=[], screenshots={},
                  snapshots={}, flights={}, windowColumns=["tick", "rafMs", "calls", "triangles"])
    try:
        with args.zip.open("rb") as source:
            payload = source.read(LIMIT + 1)
        require(len(payload) <= LIMIT, "Oversize archive")
        report["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            path = Path(folder) / "index.html"
            path.write_bytes(read_game(payload))
            browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()),
                                         headless=not args.hardware, args=[] if args.hardware else FLAGS)
            report["chromium"] = browser.version
            page = browser.new_page(offline=True, viewport=viewport, device_scale_factor=1)
            page.set_default_timeout(120000)
            def page_error(exc):
                print("Browser error", str(exc)[:200], flush=True)
                report["errors"].append(str(exc))

            page.on("pageerror", page_error)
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
            if args.hardware:
                require(not any(sw in report["renderer"].lower() for sw in ("swiftshader", "llvmpipe")),
                        "Software fallback in desktop run")
            fly(page, args, report)
            browser.close()
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc)[:1000])
    result = json.dumps(report, indent=2, sort_keys=True, allow_nan=False)
    (args.out / "underworld.json").write_text(result + "\n", encoding="utf-8")
    print(report["status"], str(report["errors"])[:360])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
