#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Measure free-flight RAF intervals in the offline ZIP. Requires Playwright.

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
OBSERVE = """duration => {
  const read = () => {
    const {screen, tick, speed, stats, quality, pos, mode, cockpit, seed, ruleset, region} =
      window.flightReport();
    return {screen, tick, speed, stats, quality, pos, mode, cockpit, seed, ruleset, region};
  };
  const gl = document.querySelector('#world').getContext('webgl2');
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const result = window.__fvBenchmark = {
    gpu: gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    drawingBuffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    intervals: []
  };
  let start, previous;
  function frame(time) {
    if (document.hidden || gl.isContextLost()) {
      result.error = 'Page hidden or WebGL context lost';
      return;
    }
    if (start === undefined) {
      start = time;
      result.first = read();
    } else {
      result.intervals.push(time - previous);
    }
    previous = time;
    if (time - start >= duration) result.last = read();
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
        page.locator("#free").click()
        page.locator("#launch").click()
        if page.evaluate("window.flightReport?.().screen") != "flying":
            raise ValueError("Did not enter free flight")
        page.wait_for_timeout(2000)  # Warm the shader and geometry caches.
        page.evaluate(OBSERVE, args.seconds * 1000)
        deadline = monotonic() + args.seconds + 60
        while monotonic() < deadline:
            data = page.evaluate("() => {const r = window.__fvBenchmark; return (r.last || r.error) && r}")
            if data:
                break
            page.wait_for_timeout(200)
        else:
            raise TimeoutError("No benchmark result")
        browser.close()
    return data


def summarize(report, data):
    if data.get("error"):
        raise ValueError(data["error"])
    report["intervalsMs"] = data.pop("intervals")
    intervals = sorted(report["intervalsMs"])
    report.update(data)
    if data["drawingBuffer"] != [VIEW["width"], VIEW["height"]]:
        raise ValueError("Benchmark resolution changed")
    for state in (data["first"], data["last"]):
        if (state["screen"] != "flying" or state["mode"] != "free" or state["speed"] != 155
                or state["quality"] != "high" or state["cockpit"]):
            raise ValueError("High quality chase-camera free flight at 155 m/s was not sustained")
        if any(state["stats"][key] < 0 for key in ("calls", "textures", "geometries")):
            raise ValueError("Invalid renderer statistics")
        if state.get("ruleset") is not None:
            if state["ruleset"] != 2 or state["seed"] != 49619 or state["region"] != "rift":
                raise ValueError("Expected the FV-002 Great Rift departure on seed 49619")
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
    report["mean60Fps"] = "PASS" if report["fps"] >= 60 else "FAIL"
    # Keep only two observation points, matching the original browser workload.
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
    parser.add_argument("--seconds", type=float, default=15)
    parser.add_argument("--output", type=Path, help="also save JSON to this path")
    args = parser.parse_args()
    if not math.isfinite(args.seconds) or args.seconds <= 0:
        parser.error("seconds must be finite and positive")
    if args.output and args.output.resolve() == args.zip.resolve():
        parser.error("output must differ from the game archive")
    report = dict(scope="RAF capture only", status="FAIL", owner="OWNER VALIDATION REQUIRED",
                  cpu=cpu_name(), os=platform.platform(), viewport=VIEW, errors=[],
                  requestedSeconds=args.seconds, softwareRequested=args.software,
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
    except Exception as exc:
        report["errors"].append(str(exc))
    result = json.dumps(report, sort_keys=True, indent=2, allow_nan=False)
    if args.output:
        args.output.write_text(result + "\n", encoding="utf-8")
    print(result)
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
