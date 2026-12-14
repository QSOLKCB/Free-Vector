#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Fly two physical legs in the offline ZIP. No position, clock or save edits.

Uses a real download from the accepted Alien Horizons ZIP. Pass --baseline
to create another synthetic captain with an independently generated ID.
"""
import argparse
from contextlib import contextmanager
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game
from smoke_explore import capture, require, wait
from smoke_living import enter
from smoke_logbook import accept_order
from smoke_underworld import FLAGS
from verify_voyage import BASELINE, SOURCE_SHA, verify_voyage

SOURCE = Path(__file__).resolve().parents[1] / "evidence/fv-006a/voyage/surface-v3.json"


def extract(archive, path):
    with archive.open("rb") as src:
        payload = src.read(LIMIT + 1)
    require(len(payload) <= LIMIT, "Oversized game ZIP")
    path.write_bytes(read_game(payload))
    return sha256(payload).hexdigest()


def journal(page):
    return page.evaluate("localStorage.getItem('fv.independent.v3')")


def export(page):
    enter(page, "#port-tab-log")
    with page.expect_download() as dl:
        enter(page, "#port-export")
    data = Path(dl.value.path()).read_bytes()
    require(data == journal(page).encode(), "Downloaded journal differs from active save")
    return data


@contextmanager
def start(pw, url, args, report):
    # Launch a new browser process and empty profile on every opening.
    browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()),
                                 headless=not args.hardware, args=[] if args.hardware else FLAGS)
    report["chromium"] = browser.version
    page = browser.new_page(offline=True, viewport=report["viewport"], device_scale_factor=1)
    page.set_default_timeout(90000)
    page.on("pageerror", lambda exc: report["errors"].append(str(exc)))
    page.on("console", lambda m: report["errors"].append(m.text) if m.type == "error" else None)
    page.on("websocket", lambda s: report["unexpectedRequests"].append(s.url[:120]))

    def guard(route):
        if route.request.url == url:
            route.continue_()
        else:
            report["unexpectedRequests"].append(route.request.url[:120])
            route.abort()

    page.route("**/*", guard)
    try:
        page.goto(url)
        require(journal(page) is None, "Inherited storage")
        wait(page, "!!window.flightReport && flightReport().screen==='home'")
        report["renderer"] = page.evaluate("""() => {
          const gl=document.getElementById('world').getContext('webgl2');
          const ext=gl.getExtension('WEBGL_debug_renderer_info');
          return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
        }""")
        if args.hardware:
            require(not any(sw in report["renderer"].lower() for sw in ("swiftshader", "llvmpipe")),
                    "Software fallback in desktop run")
        enter(page, "#settings")
        page.click('[data-tab="display"]')
        page.select_option("#opt-quality", args.quality)
        enter(page, "#done")
        enter(page, "#career")
        wait(page, "flightReport().player?.rev===0 && !document.querySelector('#port').inert")
        yield page
    except Exception:
        if not page.is_closed():
            capture(page, args.out, report, "failure.jpg")
        raise
    finally:
        browser.close()


def restore(page, data):
    enter(page, "#port-tab-log")
    with page.expect_file_chooser() as chooser:
        enter(page, "#port-import")
    chooser.value.set_files(dict(name="captain.json", mimeType="application/json", buffer=data))
    accept_order(page, "Restore")
    rev = json.loads(data)["player"]["rev"]
    wait(page, f"flightReport().player.rev==={rev} && !document.querySelector('#port').inert")
    require(export(page) == data, "Canonical journal changed after restoration")
    enter(page, "#port-tab-overview")


def legacy(pw, args, report, folder):
    if not args.baseline:
        data = SOURCE.read_bytes()
        require(sha256(data).hexdigest() == SOURCE_SHA, "Unexpected historical export")
        if SOURCE != (args.out / SOURCE.name).resolve():
            (args.out / SOURCE.name).write_bytes(data)
        return data
    legacy_path = folder / "original.html"
    require(extract(args.baseline, legacy_path) == BASELINE, "Unexpected v0.6.0 baseline")
    with start(pw, legacy_path.as_uri(), args, report) as page:
        enter(page, "#port-tab-market")
        enter(page, "#port-buy-machinery")
        wait(page, "flightReport().player.rev===1")
        data = export(page)
        (args.out / "new-captain.json").write_bytes(data)
        return data


# Use only public, cloned snapshots. Sample every rendered frame, while the
# normal game clock and 120 Hz simulation run. The observer never ticks either.
# After the first level kilometre, N selects the outpost. Aim at the chosen
# aperture using the default 0.002 radian mouse scale and bounded movements.
OBSERVER = """upward => {
  const canvas=document.getElementById('world');
  const trace=window.ascentTrace={samples:0, discontinuities:0, premature:false, peakMps:0,
    maxTicks:0,maxStep:0,fixes:[],inputs:[],phases:[],kills:[],windows:{},done:false};
  const keys=new Set(), captain=JSON.stringify(flightReport().player);
  let prev,previousTime,turn=false;
  function key(code,down){
    if(keys.has(code)===down)return;
    if(down)keys.add(code);else keys.delete(code);
    trace.inputs.push([trace.last.tick,code,down]);
    canvas.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
  }
  function steer(s){
    const [x,y,z,w]=s.q;
    const goal=s.career.dock.pos;
    const [a,b,c]=goal.map((n,i)=>n-s.pos[i]);
    const u=2*(z*b-y*c),v=2*(x*c-z*a),t=2*(y*a-x*b);
    const right=a+w*u+z*v-y*t;
    const top=b+w*v+x*t-z*u;
    const back=c+w*t+y*u-x*v;
    const counts=angle=>Math.max(-130,Math.min(130,Math.round(angle/.002)));
    const dx=counts(Math.atan2(right,-back)),dy=counts(-Math.atan2(top,Math.hypot(right,back)));
    if((dx||dy)&&Math.hypot(a,b,c)>350){
      trace.inputs.push([s.tick,'mouse',dx,dy]);
      canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy}));
    }
  }
  function frame(time){
    const s=flightReport();
    if(s.mode!=='career'||!trace.first&&s.screen!=='flying')return requestAnimationFrame(frame);
    const {tick,pos,speed,q,shield,shots,status,combat,orbit,career,stats}=s;
    const domain=orbit?.domain;
    if(!domain){trace.error='Missing domain';return;}
    const now={tick,pos,speed,q,domain,shield,hull:combat.hull,shots,kills:combat.airKills,
      station:career.dock.port,pending:career.pending,status};
    const {world,origin,player,camera}=s.survey;
    if(prev?.domain!==domain||origin.some((x,i)=>x!==trace.fixes.at(-1).origin[i])){
      trace.fixes.push({tick,domain,world,origin,player,camera,pos,q,speed});
    }
    trace.first??=now;
    trace.last=now;
    trace.samples++;
    trace.peakMps=Math.max(speed,trace.peakMps);
    if(prev){
      const ticks=tick-prev.tick;
      const delta=Math.hypot(...pos.map((x,i)=>x-prev.pos[i]));
      if(ticks<0||delta>800*ticks/120+.0001)trace.discontinuities++;
      trace.maxTicks=Math.max(trace.maxTicks,ticks);
      trace.maxStep=Math.max(trace.maxStep,delta);
      if(prev.kills!==now.kills)trace.kills.push(now);
      if(prev.domain===domain){
        const m=trace.windows[domain];
        m.intervals.push(time-previousTime);
        m.peakHostiles=Math.max(m.peakHostiles,combat.objects.filter(t=>t.air&&t.hp).length);
        m.peakAllies=Math.max(m.peakAllies,combat.allies.filter(t=>t.hp).length);
        m.maxDrawCalls=Math.max(m.maxDrawCalls,stats.calls);
        m.maxTriangles=Math.max(m.maxTriangles,stats.triangles);
        m.maxTextures=Math.max(m.maxTextures,stats.textures);
        m.maxGeometries=Math.max(m.maxGeometries,stats.geometries);
        m.lastTick=tick;
      }
    }
    if(prev?.domain!==domain){
      trace.phases.push(now);
      trace.windows[domain]??={firstTick:tick,lastTick:tick,intervals:[],peakHostiles:0,peakAllies:0,
        maxDrawCalls:0,maxTriangles:0,maxTextures:0,maxGeometries:0,entryStats:stats};
    }
    if(status!=='flying'||s.screen!=='flying'){
      for(const code of keys)key(code,false);
      trace.done=true;
      return;
    }
    if(JSON.stringify(s.player)!==captain||career.action)trace.premature=true;
    if(document.pointerLockElement===canvas&&prev?.tick!==tick){
      key('KeyW',true);
      key('Space',true);
      if(upward&&!turn&&pos[2]<=-11700){
        trace.breakaway=now;
        turn=true;
        for(let i=0;i<career.gates.length&&flightReport().career.dock.port!=='orbit';i++){
          key('KeyN',true);key('KeyN',false);
        }
        if(flightReport().career.dock.port!=='orbit'){trace.error='No orbital marker';return;}
      }
      if(!upward||turn){
        key('ShiftLeft',true);
        steer(flightReport());
      }
    }
    prev=now;previousTime=time;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}"""


def flight(page, args, report, raw, upward):
    name = "ascent" if upward else "descent"
    before = json.loads(raw)
    old = before["player"]
    page.select_option("#port-destination", "outpost" if upward else "pad")
    page.select_option("#port-density", "frontier")
    page.evaluate(OBSERVER, upward)
    enter(page, "#port-depart")
    wait(page, "ascentTrace.first || ascentTrace.error", 90)
    # Keep the milestones well apart. Capturing can consume several RAFs.
    pictures = [(2270, "level"), (2580, "cloud"), (6500, "climb"),
                (12300, "boundary"), (15800, "intercept"), (17200, "outpost")] if upward else [
                    (18400, "departure"), (14900, "blue-limb"), (10900, "return"),
                    (5300, "cloud-top"), (3360, "home")]
    for altitude, title in pictures:
        sign = ">=" if upward else "<="
        wait(page, f"ascentTrace.error || ascentTrace.done || ascentTrace.last.pos[1]{sign}{altitude}", 300)
        current = page.evaluate("ascentTrace.last")
        print(title, current, flush=True)
        if page.evaluate("ascentTrace.error || ascentTrace.done"):
            break
        report["milestones"][title] = current
        capture(page, args.out, report, title + ".jpg")
    wait(page, "ascentTrace.done || ascentTrace.error", 180)
    trace = report[name] = page.evaluate("ascentTrace")
    data = page.evaluate("""() => {
        const s=flightReport();
        return {log:s.ascensionLog,action:s.career?.action,reason:s.reason,seed:s.seed,quality:s.quality,
          density:s.combat?.density,world:s.worldId, screen:s.screen};
      }""")
    trace.update(data)
    for window in trace["windows"].values():
        samples = sorted(window["intervals"])
        if samples:
            window.update(meanMs=sum(samples)/len(samples), p95Ms=samples[(95*len(samples)-1)//100])
    require(not trace.get("error") and trace["done"] and trace["last"]["status"] == "won",
            "Did not dock on " + name + " · " + str(trace.get("error") or trace.get("reason")))
    require(trace["samples"] > 50 and not trace["discontinuities"] and not trace["premature"]
            and trace["first"]["tick"] <= 30 and trace["maxTicks"] <= 30
            and trace["quality"] == args.quality and trace["density"] == "frontier"
            and trace["world"] == "cinder" and trace["seed"] == 49619,
            "Discontinuous flight, changed conditions or early settlement")
    require(trace["action"]["ticks"] == trace["last"]["tick"] and trace["action"]["kills"] == trace["last"]["kills"],
            "Arrival receipt disagrees with flight")
    wait(page, "flightReport().screen==='port' && !document.pointerLockElement")
    wait(page, f"flightReport().player?.rev==={old['rev']+1} && !document.querySelector('#port').inert")
    capture(page, args.out, report, "orbital-berth.jpg" if upward else "home-berth.jpg")
    out = export(page)
    saved = json.loads(out)
    entry, pilot = saved["entries"][-1], saved["player"]
    require(before["entries"] == saved["entries"][:-1] and before["id"] == saved["id"]
            and entry["id"] == f"{saved['id']}/{pilot['rev']}" and entry["action"] == trace["action"]
            and entry["delta"] == pilot["credits"] - old["credits"]
            and old["day"] + 1 == pilot["day"] and old["stats"]["flights"] + 1 == pilot["stats"]["flights"]
            and all(pilot[k] == old[k] for k in ("hull", "equipment", "vessel", "cargo", "locker", "hangar", "world")),
            "Stored captain or flight settlement mismatch")
    report["checkpoints"][name] = dict(receipt=entry["id"], delta=entry["delta"], sha256=sha256(out).hexdigest(),
                                       **{k: pilot.get(k) for k in ("rev", "day", "credits", "station", "berth",
                                          "vessel", "cargo", "discoveries", "hp", "ammo", "stats")})
    if upward:
        require(trace["breakaway"]["pos"][1] == 2270 and trace["breakaway"]["pos"][2] <= -11700,
                "Did not fly a level departure")
        require(pilot["berth"]["domain"] == "orbit" and pilot["berth"]["id"] == trace["action"]["outpost"],
                "Orbital dock missing")
        require(any(s["pos"][1] < 12000 for s in trace["kills"])
                and any(s["pos"][1] >= 16000 for s in trace["kills"]), "Expected a kill in both air and orbit")
        require(len(pilot["discoveries"]) > len(old["discoveries"]), "No permanent orbital discovery")
    else:
        require(pilot["station"] == "pad" and not pilot.get("berth") and
                set(old["discoveries"]).issubset(pilot["discoveries"]) and
                len(pilot["discoveries"]) == len(set(pilot["discoveries"])), "Invalid surface recovery")
    (args.out / ("orbital-v3.json" if upward else "return-v3.json")).write_bytes(out)
    return out


def run(args, report):
    with TemporaryDirectory() as directory, sync_playwright() as pw:
        folder = Path(directory)
        path = folder / "index.html"
        report["zipSha256"] = extract(args.zip, path)
        raw = legacy(pw, args, report, folder)
        player = json.loads(raw)["player"]
        require(player["seed"] == 49619 and player["station"] == "pad"
                and player["hull"] == "kestrel" and player["cargo"] == {"machinery": 1}
                and player["credits"] == 2397 and player["rev"] == 1, "Wrong baseline pilot")
        report["baseline"] = dict(zipSha256=BASELINE, captainSha256=sha256(raw).hexdigest(),
                                  captain=json.loads(raw)["id"], seeded=args.baseline is None)
        with start(pw, path.as_uri(), args, report) as page:
            restore(page, raw)
            orbital = flight(page, args, report, raw, True)
        with start(pw, path.as_uri(), args, report) as page:
            restore(page, orbital)
            report["reopened"] = sha256(journal(page).encode()).hexdigest()
            flight(page, args, report, orbital, False)


def horizon(args, report):
    """An independent, non-settling flight for the high-detail horizon capture."""
    orbital = args.horizon.read_bytes()
    report.update(sourceSha256=sha256(orbital).hexdigest(), scope="Separate peaceful departure, HUD hidden")
    with TemporaryDirectory() as directory, sync_playwright() as pw:
        path = Path(directory) / "index.html"
        report["zipSha256"] = extract(args.zip, path)
        with start(pw, path.as_uri(), args, report) as page:
            restore(page, orbital)
            page.select_option("#port-destination", "pad")
            page.select_option("#port-density", "peaceful")
            enter(page, "#port-depart")
            wait(page, "flightReport().screen==='flying' && document.pointerLockElement")
            page.keyboard.press("h")
            page.evaluate("""() => {
              let count=0;
              function pitch(){
                document.getElementById('world').dispatchEvent(
                  new MouseEvent('mousemove',{bubbles:true,movementX:0,movementY:-102}));
                if(++count<4)requestAnimationFrame(pitch);
              }
              pitch();
            }""")
            wait(page, "flightReport().tick>300")
            report["pose"] = page.evaluate("""() => {
              const {tick,pos,q,hudHidden,orbit,screen}=flightReport();
              return {tick,pos,q,hudHidden,domain:orbit.domain,screen};
            }""")
            pose = report["pose"]
            require(pose["hudHidden"] and pose["domain"] == "orbit" and pose["screen"] == "flying",
                    "Horizon capture failed")
            capture(page, args.out, report, "limb.jpg")
            require(journal(page).encode() == orbital, "Horizon capture changed the save")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--baseline", type=Path, help="Generate a fresh pilot in this exact v0.6.0 ZIP")
    parser.add_argument("--quality", choices=("retro", "classic", "high", "ultra"), default="retro")
    parser.add_argument("--horizon", type=Path, help="Separate horizon flight from an orbital-v3.json export")
    parser.add_argument("--hardware", action="store_true", help="Desktop Chromium without software flags")
    parser.add_argument("--hd", action="store_true", help="Use a 1920×1080 viewport")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", offline=True,
                  viewport={"width": 1920, "height": 1080} if args.hd else {"width": 1280, "height": 720},
                  quality=args.quality, errors=[], screenshots={}, unexpectedRequests=[], checkpoints={},
                  requestedHardware=args.hardware, milestones={}, clocks="normal browser RAF and fixed simulation",
                  inputs="Synthetic keyboard and relative mouse, native file import and export, no game-state writes",
                  scope="RAF includes captures and harness overhead. Physical controls and enjoyment not assessed.")
    destination = args.out / ("limb.json" if args.horizon else "voyage.json")

    def save():
        destination.write_text(json.dumps(report, indent=2, sort_keys=True, allow_nan=False) + "\n", encoding="utf-8")

    try:
        if args.horizon:
            horizon(args, report)
        else:
            run(args, report)
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
            save()
            if not args.horizon:
                verify_voyage(args.out, report["zipSha256"])
    except Exception as exc:
        report["status"] = "FAIL"
        report["errors"].append(f"{type(exc).__name__} {exc}"[:1000])
    save()
    print(report["status"], str(report["errors"])[:360])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
