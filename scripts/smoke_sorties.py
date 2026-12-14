#!/usr/bin/env python3
"""Complete combat sorties in the offline game using inputs and read-only telemetry."""
import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from benchmark import LIMIT, read_game
from smoke_explore import capture, require, wait, LOCKED
from playwright.sync_api import sync_playwright

VIEW = {"width": 1024, "height": 576}
# Follow the next gate, then the nearest remaining core. The actual normal
# controls receive every command. No clock or game object is exposed.
PILOT = """() => {
  const canvas=document.pointerLockElement;
  const r=window.sortie={transitions:[],steering:0,peakShots:0,peakKills:0};
  let previous='';
  const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  function observe(){
    const s=window.flightReport(),c=s.combat;
    r.peakShots=Math.max(s.shots,r.peakShots);
    if(c.kills<r.peakKills||c.destroyed>c.total||c.ammo.some(a=>a<0)){
      r.error='Invalid combat state';
      return;
    }
    r.peakKills=c.kills;
    const key=[s.progress,c.destroyed,c.kills,c.pickups.filter(p=>p.taken).length].join('/');
    if(key!==previous){
      r.transitions.push([s.tick,key,s.pos,s.shield]);
      previous=key;
    }
    if(s.screen!=='flying'){
      r.final=s;
      return;
    }
    if(document.pointerLockElement!==canvas){r.error='Lost pointer lock';return}
    const next=s.route[s.progress] || c.objects.filter(t=>t.required&&t.hp>0)
      .sort((a,b)=>dist(a.pos,s.pos)-dist(b.pos,s.pos))[0];
    if(next){
      const [x,y,z,w]=s.q;
      const [a,b,d]=next.pos.map((v,i)=>v-s.pos[i]);
      const u=2*(z*b-y*d),v=2*(x*d-z*a),t=2*(y*a-x*b);
      const right=a+w*u+z*v-y*t,up=b+w*v+x*t-z*u,back=d+w*t+y*u-x*v;
      const dx=Math.round(Math.atan2(right,-back)/.002);
      const dy=Math.round(-Math.atan2(up,Math.hypot(right,back))/.002);
      if(dx||dy){
        r.steering++;
        canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy}));
      }
    }
    requestAnimationFrame(observe);
  }
  observe();
}"""


def exercise(page, args, report):
    def enter(selector):
        page.locator(selector).press("Enter")

    enter("#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", "classic")
    enter("#done")
    for mode in args.modes:
        enter("#expeditions")
        enter("#combat")
        enter("#op-" + mode)
        if mode != "lab":
            page.select_option("#density", "peaceful")
        enter("#launch")
        wait(page, LOCKED + " && flightReport().tick>0")
        initial = page.evaluate("flightReport()")
        require(initial["mode"] == mode and initial["ruleset"] == 3 and
                initial["combat"]["kills"] == initial["shots"] == 0, "Stale sortie")
        page.evaluate(PILOT)
        page.keyboard.down("w")
        page.keyboard.down("Space")
        try:
            wait(page, "sortie.error || sortie.final || flightReport().tick>=95")
            capture(page, args.out, report, mode + ".jpg")
            wait(page, "sortie.error || sortie.final || flightReport().combat.kills>0", seconds=120)
            if mode == "hammer":
                capture(page, args.out, report, "cascade.jpg")
            wait(page, "sortie.error || sortie.final || flightReport().tick>7000", seconds=260)
        finally:
            page.keyboard.up("Space")
            page.keyboard.up("w")
        log = report["flights"][mode] = page.evaluate("sortie")
        require(not log.get("error"), log.get("error"))
        last = log.get("final", page.evaluate("flightReport()"))
        core = last["combat"]
        print(mode, last["status"], last["reason"], last["tick"], last["pos"],
              [t["hp"] for t in core["objects"]], flush=True)
        require(last["status"] == "won" and last["screen"] == "result" and
                core["destroyed"] == core["total"] == 3 and not core["queue"] and
                last["progress"] == (5 if mode == "assault" else 0), "Incomplete " + mode)
        require(log["peakShots"] and log["steering"] and
                all(t["hp"] == 0 and t["deadTick"] for t in core["objects"] if t["required"]),
                "Missing projectile, steering or damage evidence")
        if mode == "hammer":
            require(core["kills"] == 5, "Missing fuel cascade")
        capture(page, args.out, report, mode + "-won.jpg")
        page.get_by_role("button", name="Main menu", exact=True).press("Enter")
        wait(page, "flightReport().screen==='home' && !document.pointerLockElement")


def photograph(page, args, report):
    # A separate pass holds the camera on the first installation. In the
    # timed run the pilot can turn to the second before a screenshot lands.
    page.locator("#expeditions").press("Enter")
    page.locator("#combat").press("Enter")
    page.locator("#op-hammer").press("Enter")
    page.select_option("#density", "peaceful")
    page.locator("#launch").press("Enter")
    wait(page, LOCKED)
    page.evaluate("""() => {
      let armed=false;
      function observe(){
        const s=flightReport(), core=s.combat.objects[0];
        if(!armed&&s.tick>=415){
          window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',bubbles:true,cancelable:true}));
          armed=true;
        }
        if(core.deadTick&&s.tick-core.deadTick>=57){
          for(const type of ['keydown','keyup'])
            window.dispatchEvent(new KeyboardEvent(type,{code:'KeyP',key:'p',bubbles:true,cancelable:true}));
        } else requestAnimationFrame(observe);
      }
      observe();
    }""")
    wait(page, "flightReport().screen==='photo'", seconds=120)
    page.locator("#photo-distance").fill("102")
    page.locator("#photo-fov").fill("36")
    page.locator("#photo-fov").blur()
    for key in ("ArrowDown", "ArrowDown", "h"):
        page.keyboard.press(key)
    wait(page, "flightReport().photo.hidden")
    s = page.evaluate("flightReport()")
    c = s["combat"]
    dead = [t["deadTick"] for t in c["objects"][:3]]
    require(c["kills"] == 3 and c["destroyed"] == 1 and not c["queue"]
            and dead[0] + 27 == dead[1] == dead[2] and s["tick"] >= dead[2] + 27, "Cascade timing")
    capture(page, args.out, report, "detonation.jpg")
    require(page.evaluate("flightReport().tick") == s["tick"], "Shutter advanced simulation")
    report.update(tick=s["tick"], view=s["photo"], deaths=dead, kills=c["kills"])


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("zip", type=Path)
    cli.add_argument("--cascade", action="store_true", help="photograph a separate Hammer flyby")
    cli.add_argument("--out", type=Path, required=True)
    cli.add_argument("--chromium", type=Path, required=True)
    modes = ["hammer", "strike", "assault", "lab"]
    cli.add_argument("--modes", nargs="+", choices=modes, default=modes)
    args = cli.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", flights={}, errors=[], unexpectedRequests=[], offline=True,
                  screenshots={}, viewport=VIEW, renderer="SwiftShader",
                  inputs="W and Space with synthetic relative steering under pointer lock")
    try:
        with args.zip.open("rb") as source:
            payload = source.read(LIMIT + 1)
        require(len(payload) <= LIMIT, "Oversize archive")
        report["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            path = Path(folder) / "index.html"
            path.write_bytes(read_game(payload))
            b = pw.chromium.launch(executable_path=str(args.chromium.resolve()),
                args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
            report["chromium"] = b.version
            p = b.new_page(offline=True, viewport=VIEW)
            p.set_default_timeout(60000)
            p.on("console", lambda m: report["errors"].append(m.text) if m.type == "error" else None)
            p.on("pageerror", lambda e: report["errors"].append(str(e)))
            p.on("websocket", lambda s: report["unexpectedRequests"].append(s.url))

            def check(route):
                if route.request.url == path.as_uri():
                    route.continue_()
                else:
                    report["unexpectedRequests"].append(route.request.url[:100])
                    route.abort()

            p.route("**/*", check)
            p.goto(path.as_uri())
            if args.cascade:
                report["inputs"] = "Pulse and paused photo controls on a straight Hammer pass"
                photograph(p, args, report)
            else:
                exercise(p, args, report)
            b.close()
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc))
    (args.out / ("cascade.json" if args.cascade else "sorties.json")).write_text(json.dumps(report, sort_keys=True, indent=2, allow_nan=False) + "\n")
    print(report["status"], str(report["errors"])[:360])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
