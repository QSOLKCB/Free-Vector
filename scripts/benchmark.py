#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Measure peaceful flight, Warzone, Frontier or lab RAF intervals in a trusted portable ZIP.

PASS covers completion of the measurement, independent of the observed speed.
RAF measures frame delivery to JavaScript, not GPU time or monitor scanout.
"""

import argparse
import hashlib
from io import BytesIO
import json
import math
from pathlib import Path
import platform
import shutil
from time import monotonic
from tempfile import TemporaryDirectory
from zipfile import ZIP_STORED, ZipFile

from playwright.sync_api import sync_playwright

FILES = ("LICENSE", "START-HERE.txt", "index.html", "vendor/three/LICENSE")
LIMIT = 16 * 1024 * 1024
VIEW = {"width": 1920, "height": 1080}


def read_game(payload):
    # Validate every member before reading any. Only materialise the HTML.
    prefix = "Free-Vector/"
    names = {prefix + name for name in (*FILES, "SHA256SUMS")}
    with ZipFile(BytesIO(payload)) as archive:
        entries = archive.infolist()
        if len(entries) != len(names) or set(archive.namelist()) != names:
            raise ValueError("Unexpected or duplicate ZIP member")
        for item in entries:
            if (item.filename != item.orig_filename or item.compress_type != ZIP_STORED
                    or item.external_attr >> 16 != 0o100644 or item.file_size > LIMIT):
                raise ValueError("Invalid ZIP member")
        files = {name: archive.read(prefix + name) for name in FILES}
        manifest = "".join(f"{hashlib.sha256(files[n]).hexdigest()}  {n}\n" for n in sorted(files))
        if archive.read(prefix + "SHA256SUMS") != manifest.encode():
            raise ValueError("Invalid member hashes")
        return files["index.html"]


def cpu_name():
    try:
        for line in Path("/proc/cpuinfo").read_text().splitlines():
            if line.startswith("model name"):
                return line.split(":", 1)[1].strip()
    except OSError:
        pass
    return platform.processor() or platform.machine()


# An observer on the browser RAF clock. Do not advance the simulation or supply inputs.
OBSERVE = """({duration, combat}) => {
  const read = (state = window.flightReport()) => {
    const {screen, tick, speed, stats, quality, pos, mode, cockpit, seed, ruleset, region} =
      state;
    const c=state.combat;
    const traffic=c?.incoming ? {density:c.density,active:c.objects.filter(t=>t.air&&t.hp).length,
      incoming:c.incoming.length, shield:state.shield,hull:c.hull} : undefined;
    if (c?.allies) {
      traffic.friends=c.allies.filter(t=>t.kind!=='cargo'&&t.hp).length;
      traffic.convoys=c.allies.filter(t=>t.kind==='cargo'&&t.hp&&!t.arrived).length;
      traffic.freight=c.freighters?.length ?? 0;
    }
    return {screen, tick, speed, stats, quality, pos, mode, cockpit, seed, ruleset, region,traffic};
  };
  const gl = document.querySelector('#world').getContext('webgl2');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const result = window.__fvBenchmark = {
    gpu: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    intervals: []
  };
  if (combat) result.samples = [];
  let start, previous;
  function frame(time) {
    if (document.hidden || gl.isContextLost()) {
      result.error = 'Page hidden or WebGL context lost';
      return;
    }
    // Free flight retains the original two snapshots. Only the lab pays
    // the cost of sampling projectile state on every animation frame.
    let state;
    if (combat) {
      state = window.flightReport();
      const {tick, combat:c, projectiles, shots, pos} = state;
      const target = c?.objects[0];
      if (state.screen !== 'flying' || state.status !== 'flying' || state.mode !== 'lab' ||
          state.shield !== 100 || state.speed !== 155 || state.cockpit || state.cinematic ||
          state.quality !== 'high' || c?.rangeHP !== 200 || target?.maxHp !== 200 ||
          c.primary !== 1 || projectiles.length !== shots || shots > 48 ||
          projectiles.some(p => p.weapon !== 1 || !(p.life > 0 && p.life < 144)) ||
          Math.hypot(pos[0], pos[1]-425, pos[2]-3100+155*tick/120) > .001) {
        result.error = 'Unexpected lab flight, input or collision at tick ' + tick;
        return;
      }
      const newest = projectiles.reduce((life,p) => Math.max(life,p.life), 0);
      result.samples.push([tick, shots, newest, target.hp]);
    }
    if (start === undefined) {
      start = time;
      result.first = read(state);
    } else {
      result.intervals.push(time - previous);
    }
    previous = time;
    if (time - start >= duration) result.last = read(state);
    else requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}"""


def observe(args, uri, report):
    executable = str(args.chromium.resolve()) if args.chromium else (
        shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome"))
    flags = ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=executable, headless=args.software,
                                    args=flags if args.software else [])
        report["chromium"] = browser.version
        page = browser.new_page(viewport=VIEW, device_scale_factor=1, offline=True)
        page.set_default_timeout(60000)
        errors = report["errors"]
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("websocket", lambda _: errors.append("Unexpected WebSocket"))

        def restrict(route):
            if route.request.url == uri:
                route.continue_()
            else:
                errors.append("Unexpected request " + route.request.url[:120])
                route.abort()

        page.route("**/*", restrict)
        page.goto(uri)
        if args.combat:
            if page.locator("#instant").count():
                page.locator("#expeditions").click()
            if not page.locator("#combat").count():
                raise ValueError("Combat requires an FV-003 package")
            page.locator("#combat").click()
            page.locator("#op-lab").click()
            page.select_option("#range-hp", "200")
        else:
            page.locator("#free").click()
            if page.locator("#airspace").count():
                report["atmospheric"] = args.living
                if not args.living:
                    page.select_option("#airspace", "archive")
            # Keep the original FV-002 workload when traffic is available.
            if args.warzone:
                if page.locator("#patrols").count():
                    page.select_option("#patrols", "classic")  # Matched FV-003 workload.
                page.select_option("#density", "warzone")
            elif args.living:
                if not page.locator("#patrols").count():
                    raise ValueError("Living world requires an FV-004 package")
                # Use the same unmodified Frontier launch as a new pilot.
            elif page.locator("#density").count():
                page.select_option("#density", "peaceful")
        page.locator("#launch").click()
        if page.evaluate("window.flightReport?.().screen") != "flying":
            raise ValueError("Did not enter flight")
        if args.combat:
            page.keyboard.down("Space")
        page.wait_for_timeout(2000)  # Warm the shader and geometry caches.
        page.evaluate(OBSERVE, {"duration": args.seconds * 1000, "combat": args.combat})
        deadline = monotonic() + args.seconds + 60
        while monotonic() < deadline:
            data = page.evaluate("() => {const r = window.__fvBenchmark; return (r.last || r.error) && r}")
            if data:
                break
            page.wait_for_timeout(200)
        else:
            raise TimeoutError("No benchmark result")
        if args.combat:
            page.keyboard.up("Space")
        browser.close()
    return data


def check_pulses(report, samples):
    # A projectile has 144 ticks of life and is stepped on its launch tick.
    # Count only launches directly evidenced in a frame. Shots near or inside
    # the first projector can hit before any observer sees them in flight.
    start, _, _, hp = samples[0]
    end = samples[-1][0]
    if (len(samples) != report["frames"] + 1 or start != report["first"]["tick"]
            or end != report["last"]["tick"]):
        raise ValueError("Incomplete combat samples")
    launches, damage = [], []
    previous = start
    peak = 0
    for tick, count, newest, health in samples:
        if not (previous <= tick <= previous + 30 and 0 < health <= hp <= 200):
            raise ValueError("Invalid combat ticks or projector health")
        previous = tick
        peak = max(peak, count)
        if count:
            birth = tick + newest - 143
            if birth > start and (not launches or birth > launches[-1]):
                launches.append(birth)
        if health < hp:
            damage.append([tick, health])
            hp = health
    # The fixed step can advance by 30 ticks between frames. Allow for
    # sampling jitter, but reject a stale projectile or a long silent tail.
    events = sorted([start, *launches, *(t for t, _ in damage), end])
    gap = max(b - a for a, b in zip(events, events[1:]))
    report["pulse"] = dict(rangeHP=200, peakShots=peak, observedLaunchTicks=launches,
                           firstHP=samples[0][3], damageSamples=damage, maxGapTicks=gap)
    if len(launches) < 2 or not damage or gap > 60:
        raise ValueError("Insufficient evidence of sustained Pulse fire and damage")


def summarize(report, data):
    if data.get("error"):
        raise ValueError(data["error"])
    report["intervalsMs"] = data.pop("intervals")
    intervals = sorted(report["intervalsMs"])
    samples = data.pop("samples", None)
    combat = report.get("combat", False)
    warzone = report.get("warzone", False)
    living = report.get("living", False)
    expected_mode = "living" if living else "lab" if combat else "free"
    expected_rules = 5 if report.get("atmospheric") else 4 if living else 3 if combat or warzone else 2
    report.update(data)
    renderer = report["gpu"].lower()
    if report["softwareRequested"]:
        if "swiftshader" not in renderer:
            raise ValueError("Requested SwiftShader renderer was not observed")
    elif any(name in renderer for name in ("swiftshader", "llvmpipe", "lavapipe", "software", "softpipe")):
        raise ValueError("Detected a software fallback during the hardware trial")
    if report.get("expectGpu") and report["expectGpu"].lower() not in renderer:
        raise ValueError("Requested GPU was not observed")
    if data["drawingBuffer"] != [VIEW["width"], VIEW["height"]]:
        raise ValueError("Benchmark resolution changed")
    for state in (data["first"], data["last"]):
        if (state["screen"] != "flying" or state["mode"] != expected_mode or state["speed"] != 155
                or state["quality"] != "high" or state["cockpit"]):
            raise ValueError("High quality chase-camera flight at 155 m/s was not sustained")
        if any(state["stats"][key] < 0 for key in ("calls", "textures", "geometries")):
            raise ValueError("Invalid renderer statistics")
        if living or combat or state.get("ruleset") is not None:
            if living and (state["traffic"]["density"] != "frontier"
                           or "inFrame" not in state["stats"]["combat"]):
                raise ValueError("Missing Frontier traffic measurements")
            if warzone and (state["traffic"]["density"] != "warzone" or
                            not 0 < state["traffic"]["active"] <= 12):
                raise ValueError("Missing Warzone patrols")
            if state["ruleset"] != expected_rules or state["seed"] != 49619 or state["region"] != "rift":
                raise ValueError("Expected the Great Rift departure on seed 49619")
            stats = state["stats"]
            if (stats["triangles"] <= 0 or stats["textureBytes"] <= 0
                    or stats["terrain"]["chunks"] != 169):
                raise ValueError("Missing High renderer counters")
    report["ticks"] = data["last"]["tick"] - data["first"]["tick"]
    if report["ticks"] <= 0 or not intervals or intervals[0] <= 0:
        raise ValueError("No progress or invalid frame timestamps")
    count = len(intervals)
    elapsed = sum(intervals) / 1000
    if elapsed + 1e-6 < report["requestedSeconds"]:
        raise ValueError("Short measurement")
    # Nearest rank, so small samples never imply unobserved tail frames.
    report.update(seconds=elapsed, frames=count, fps=count / elapsed,
                  ticksPerSecond=report["ticks"] / elapsed,
                  frameMs={f"p{n}": intervals[math.ceil(count * n / 100) - 1] for n in (50, 95, 99)},
                  maxFrameMs=intervals[-1])
    if combat:
        check_pulses(report, samples)
    # Streaming deltas use the original two observation points.
    first = data["first"]["stats"].get("terrain")
    last = data["last"]["stats"].get("terrain")
    if first and last:
        keys = ("builds", "disposed", "buildMs")
        delta = {k: last[k] - first[k] for k in keys}
        if any(v < 0 for v in delta.values()):
            raise ValueError("Streaming counters reset during capture")
        report["streamingDelta"] = delta


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--software", action="store_true", help="opt in to headless SwiftShader")
    parser.add_argument("--expect-gpu", help="require this case-insensitive WebGL renderer substring")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--living", action="store_true", help="fly the current default Frontier route")
    mode.add_argument("--warzone", action="store_true", help="track FV-003 Warzone patrols")
    mode.add_argument("--combat", action="store_true", help="hold Pulse in the FV-003 lab at 200 HP")
    parser.add_argument("--seconds", type=float, default=15)
    parser.add_argument("--output", type=Path, help="also save JSON to this path")
    args = parser.parse_args()
    if not math.isfinite(args.seconds) or args.seconds <= 0:
        parser.error("seconds must be finite and positive")
    if args.output and (args.output.resolve() == args.zip.resolve() or
                        args.output.exists() and args.zip.exists() and args.output.samefile(args.zip)):
        parser.error("output must differ from the game archive")
    report = dict(scope="RAF capture only", status="FAIL", owner="OWNER VALIDATION REQUIRED",
                  cpu=cpu_name(), os=platform.platform(), viewport=VIEW, errors=[],
                  requestedSeconds=args.seconds, softwareRequested=args.software,
                  combat=args.combat, warzone=args.warzone, living=args.living, expectGpu=args.expect_gpu,
                  warmupMs=2000, offline=True, mean60Fps="NOT RUN")
    try:
        with args.zip.open("rb") as f:
            payload = f.read(LIMIT + 1)
        if len(payload) > LIMIT:
            raise ValueError("Oversize archive")
        report["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with TemporaryDirectory() as directory:
            page = Path(directory) / "index.html"
            page.write_bytes(read_game(payload))
            summarize(report, observe(args, page.as_uri(), report))
        if not report["errors"]:
            report["status"] = "PASS"
            report["mean60Fps"] = "PASS" if report["fps"] >= 60 else "FAIL"
    except Exception as exc:
        report["errors"].append(str(exc))
    result = json.dumps(report, sort_keys=True, indent=2, allow_nan=False)
    if args.output:
        args.output.write_text(result + "\n", encoding="utf-8")
    print(result)
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
