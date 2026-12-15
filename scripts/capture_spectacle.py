#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Pair FV-007 and FV-008 game frames using the same local flight plans."""
from argparse import ArgumentParser
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import json
from pathlib import Path
import shutil
from subprocess import check_output
import tarfile
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright
from smoke_http import ROOT, stage

BASE = "f088f9fd1d4b9cadd5f44cdbd767056d4b641006"
TIERS = ("retro", "classic", "high", "ultra")
SAMPLE = {"sunrise", "mining", "destruction", "jump"}
VIEW = dict(width=1152, height=648)
FLAGS = ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
PAGE = """<!DOCTYPE html><meta charset=utf-8><link rel=icon href="data:,">
<link rel=stylesheet href="style.css"><canvas id=world></canvas><canvas id=hud></canvas>"""


class Local(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def git(*args):
    return check_output(["git", *args], cwd=ROOT)


def digest(data):
    return sha256(data).hexdigest()


def runtime(folder):
    # Same ordered input and encoding as smoke_http.stage, before harness injection.
    paths = [folder / "index.html", folder / "style.css",
             *folder.glob("src/*.js"), *folder.glob("vendor/three/*.js")]
    return digest("".join(
        f"{digest(f.read_bytes())}  {f.relative_to(folder).as_posix()}\n" for f in sorted(paths)
    ).encode())


def snapshot(folder):
    before, after = folder / "before", folder / "after"
    archive = git("archive", "--format=tar", BASE, "index.html", "style.css", "src", "vendor/three")
    with tarfile.open(fileobj=BytesIO(archive)) as files:
        files.extractall(before, filter="data")
    source = stage(after)
    if runtime(after) != source:
        raise ValueError("Source digest differs from smoke_http.stage")
    head = git("rev-parse", "HEAD").decode().strip()
    meta = {
        "before": dict(commit=BASE, tree=git("rev-parse", BASE+"^{tree}").decode().strip(),
                       sourceSha256=runtime(before)),
        "after": dict(commit=head, tree=git("rev-parse", head+"^{tree}").decode().strip(),
                      sourceSha256=source, modified=bool(git("status", "--porcelain", "--",
                          "src", "vendor/three", "index.html", "style.css", "scripts/spectacle-captures.js",
                          "scripts/capture_spectacle.py"))),
    }
    rig = Path(__file__).with_name("spectacle-captures.js").read_bytes()
    plans = (after / "src/showcase.js").read_bytes()
    (before / "src/showcase.js").write_bytes(plans)
    for side in (before, after):
        (side / "scripts").mkdir()
        (side / "scripts/spectacle-captures.js").write_bytes(rig)
        (side / "capture.html").write_text(PAGE, encoding="utf-8")
    return dict(**meta, shared=dict(showcaseSha256=digest(plans), rigSha256=digest(rig),
                                   driverSha256=digest(Path(__file__).read_bytes())))


def open_view(browser, url, errors):
    page = browser.new_page(viewport=VIEW, device_scale_factor=1, service_workers="block")
    page.set_default_timeout(120000)

    def guard(route):
        if route.request.url.startswith(url):
            route.continue_()
        else:
            errors.append("Unexpected request "+route.request.url)
            route.abort()

    page.route("**/*", guard)
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if not r.ok else None)
    page.on("requestfailed", lambda r: errors.append(f"{r.failure} {r.url}"))
    page.goto(url+"capture.html")
    page.evaluate("async()=>{window.rig=await import('./scripts/spectacle-captures.js')}")
    return page


def run(browser, url, args, report):
    report["chromium"] = browser.version
    errors = report["errors"]
    pairs = report["pairs"]
    for side in ("before", "after"):
        page = open_view(browser, url+side+"/", errors)
        if side == "after":
            page.evaluate("rig.enableSpectacle()")
        renderer = page.evaluate("rig.renderer")
        if renderer != report.setdefault("renderer", renderer):
            raise ValueError("Renderer changed between builds")
        shots = sorted(s["name"] for s in page.evaluate("rig.captures"))
        if args.only and not set(args.only).issubset(shots):
            raise ValueError("Unknown exposure")
        for tier in args.tier or TIERS:
            for name in args.only or shots:
                if not args.only and tier != "high" and name not in SAMPLE:
                    continue
                key = f"{tier}/{name}"
                result = page.evaluate("request=>rig.capture(request)", dict(name=name, quality=tier))
                output = f"{key}-{side}.jpg"
                path = args.output / output
                path.parent.mkdir(parents=True, exist_ok=True)
                data = page.screenshot(type="jpeg", quality=76, path=path)
                result.update(file=output, bytes=len(data), sha256=digest(data))
                pose = result.pop("match")
                pair = pairs.setdefault(key, dict(match=pose))
                pair[side] = result
                if pair["match"] != pose:
                    pair["mismatch"] = pose
                    errors.append(f"{key} mismatched flight, event, settings or camera")
                if side == "after":
                    previous = pair["before"]
                    if tier == "high":
                        kinds = result["stats"]["presentation"]["fx"]["kinds"]
                        expected = dict(combat="fighter", destruction="capital",
                                        shield="shield", mining="extract").get(name)
                        if expected and not kinds.get(expected):
                            errors.append(f"{key} missing {expected} effect")
                    if previous["buffer"] != result["buffer"]:
                        errors.append(f"{key} mismatched drawing buffer")
                    # No enhanced sky, active impact or cockpit rails here.
                    # These two Retro frames preserve the original renderer.
                    control = key in {"retro/sunrise", "retro/jump"}
                    pair["identicalJPEG"] = previous["sha256"] == result["sha256"]
                    if pair["identicalJPEG"] != control:
                        errors.append(f"{key} unexpected comparison against FV-007")
                    if tier == "retro":
                        layers = result["stats"]["presentation"]
                        if layers["environment"]["sky"] or layers["post"]["passes"]:
                            errors.append(f"{key} unexpected extra sky or post-processing")
                print(side, key, pose["tick"], result["stats"]["calls"], len(data), flush=True)
        page.close()
    if not args.only and not args.tier and len(pairs) != 34:
        errors.append("Expected 22 High plus four exposures per remaining tier")


def gallery(pairs):
    """Self-contained viewer with relative JPEG paths. Works under file://."""
    labels = {"combat":"Fighter destruction", "destruction":"Battleship destruction",
              "shield":"Shield impact", "capital":"Capital engagement", "aperture":"Gate approach"}
    rows = []
    for key, pair in sorted(pairs.items()):
        tier, name = key.split("/")
        match = pair["match"]
        frames = []
        for side in ("before", "after"):
            shot = pair[side]
            stats = shot["stats"]
            frames.append(dict(path=shot["file"], calls=stats["calls"], triangles=stats["triangles"]))
        rows.append(dict(tier=tier, scene=name, title=labels.get(name, match["title"]),
                         tick=match["tick"], ship=match["ship"], before=frames[0], after=frames[1],
                         unchanged=pair["identicalJPEG"]))
    return """<!DOCTYPE html>
<html lang="en-AU"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Free-Vector • The Spectacle comparison</title>
<style>
:root{color-scheme:dark;background:#06111b;color:#d7ecf4;font:15px system-ui;--ice:#81ece5}
body{max-width:1152px;margin:2vh auto;padding:0 2vw}h1{font-size:clamp(20px,3vw,30px);margin:.3rem 0}
small,output{font:13px monospace;letter-spacing:.04em;color:var(--ice)}
header,nav{display:flex;align-items:center;flex-wrap:wrap;gap:10px;justify-content:space-between}
select,button{font:inherit;border:1px solid #427789;background:#0e2637;padding:.55em;cursor:pointer}
button:hover,select:hover{background:#144055}a{color:var(--ice)}input{flex:1;accent-color:var(--ice)}
figure{margin:.8em 0;position:relative;aspect-ratio:16/9;touch-action:pan-y;cursor:ew-resize}
img{position:absolute;width:100%;height:100%;user-select:none;pointer-events:none}
#before{clip-path:inset(0 calc(100% - var(--split)) 0 0)}
figure:after{content:"";position:absolute;inset:0 auto 0 var(--split);border-left:1px solid white}
footer{margin:1em 0;line-height:1.6;color:#a4c3d1}button:last-child{border-color:#fcaa62}
</style>
<header><div><small>FREE-VECTOR / FV-008</small><h1>The Spectacle</h1></div>
<div><select id="scene" aria-label="Scene"></select> <select id="tier" aria-label="Quality"></select></div></header>
<output id="details"></output>
<figure id="stage"><img id="after" alt="The Spectacle"><img id="before" alt="Corporate Sovereignty"></figure>
<nav><button id="old">FV-007</button><input id="split" aria-label="Visible percentage of FV-007" type="range" value="50">
<button id="new">FV-008</button></nav>
<footer>Move the divider or choose one build to fill the frame. Select High for every location.<br>
<span id="stats"></span><br>Captured in Chromium using SwiftShader.
<a href="captures.json">Flight data and image checksums</a></footer>
<script>
const rows=PAIRS, get=id=>document.getElementById(id);
const stage=get('stage'), split=get('split'), scene=get('scene'), tier=get('tier');
for(const t of ['retro','classic','high','ultra'])if(rows.some(r=>r.tier===t))
  tier.add(new Option(t.toUpperCase(),t));
if(rows.some(r=>r.tier==='high'))tier.value='high';
function position(){stage.style.setProperty('--split',split.value+'%')}
function fill(){
  const keep=scene.value||'sunrise';
  const available=rows.filter(r=>r.tier===tier.value);
  scene.replaceChildren(...available.map(r=>new Option(r.title,r.scene)));
  if(available.some(r=>r.scene===keep))scene.value=keep;
  show();
}
function show(){
  const r=rows.find(r=>r.tier===tier.value&&r.scene===scene.value);
  get('before').src=r.before.path;
  get('after').src=r.after.path;
  get('details').textContent='TICK '+r.tick+'  /  '+r.ship.toUpperCase()+'  /  MATCHED CAMERA'+
    (r.unchanged?'  /  ORIGINAL RETRO FRAME':'');
  const summary=f=>f.calls+' calls, '+f.triangles.toLocaleString('en-AU')+' triangles';
  get('stats').textContent='FV-007 · '+summary(r.before)+'   →   FV-008 · '+summary(r.after);
}
tier.onchange=fill;
scene.onchange=show;
split.oninput=position;
get('old').onclick=()=>{split.value=100;position()};
get('new').onclick=()=>{split.value=0;position()};
stage.onpointerdown=e=>{stage.setPointerCapture(e.pointerId);drag(e)};
stage.onpointermove=e=>{if(stage.hasPointerCapture(e.pointerId))drag(e)};
function drag(e){
  const box=stage.getBoundingClientRect();
  split.value=(e.clientX-box.left)*100/box.width;
  position();
}
fill();position();
</script></html>""".replace("PAIRS", json.dumps(rows, separators=(",", ":")).replace("<", "\\u003c"))


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--only", nargs="+", help="Diagnostic subset of exposure names")
    parser.add_argument("--tier", nargs="+", choices=TIERS, help="Diagnostic subset of profiles")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    executable = str(args.chromium.resolve()) if args.chromium else (
        shutil.which("chromium") or shutil.which("google-chrome"))
    report = dict(status="FAIL", scope="Local source frames with identical showcase runner and capture harness",
                  fullMatrix=not (args.only or args.tier), viewport=VIEW, flags=FLAGS, errors=[], pairs={},
                  method="120 Hz simulation from launch, event feed every tick, one rendered exposure. "
                         "Playwright JPEG quality 76 with game HUD. Draw time includes gl.finish and may "
                         "include first-use compilation. Heap is a browser estimate. Neither is a benchmark.")
    try:
        with TemporaryDirectory() as tmp, sync_playwright() as p:
            report["sources"] = snapshot(Path(tmp))
            handler = partial(Local, directory=tmp)
            with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    browser = p.chromium.launch(executable_path=executable, headless=True, args=FLAGS)
                    run(browser, f"http://127.0.0.1:{server.server_port}/", args, report)
                    browser.close()
                finally:
                    server.shutdown()
                    thread.join()
    except Exception as exc:
        report["errors"].append(str(exc))
    if not report["errors"]:
        viewer = gallery(report["pairs"]).encode()
        (args.output / "index.html").write_bytes(viewer)
        report["viewerSha256"] = digest(viewer)
        report["status"] = "PASS"
    (args.output / "captures.json").write_text(
        json.dumps(report, indent=2, sort_keys=True, allow_nan=False)+"\n", encoding="utf-8")
    print(report["status"], *report["errors"], sep="\n")
    return int(bool(report["errors"]))


if __name__ == "__main__":
    raise SystemExit(main())
