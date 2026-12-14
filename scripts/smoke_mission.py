#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Fly the offline ZIP to completion with ordinary controls and a read-only observer."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from time import monotonic

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game

VIEW = {"width": 1280, "height": 720}
# Headless Chromium can cancel Playwright mouse.move with equal and opposite
# recenter events. Send relative motion through the game's normal listener.
# The observer runs each display frame, including during slow screenshots.
PILOT = """() => {
    const canvas = document.getElementById("world");
    const report = window.missionSmoke = {
      initial: window.flightReport(), mouse: [], damage: [], peakShots: 0,
      locked: document.pointerLockElement === canvas,
    };
    let hp = report.initial.targets.map(t => t.hp);
    function observe() {
      const state = window.flightReport();
      const next = state.targets.map(t => t.hp);
      if (next.length !== 5 || next.some((n,i) => n < 0 || n > hp[i])) {
        report.error = "Invalid drone health transition";
        return;
      }
      if (next.some((n,i) => n !== hp[i])) report.damage.push([state.tick, next]);
      hp = next;
      report.peakShots = Math.max(report.peakShots, state.shots);
      if (state.screen !== "flying") {
        report.final = state;
        return;
      }
      if (document.pointerLockElement !== canvas) {
        report.error = "Pointer lock lost during flight";
        return;
      }
      // Express the target offset in cockpit axes using q inverse.
      const [x,y,z,w] = state.q;
      const target = state.targets.find(t => t.hp);
      const [a,b,c] = target.pos.map((n,i) => n-state.pos[i]);
      const u = 2*(z*b-y*c), v = 2*(x*c-z*a), t = 2*(y*a-x*b);
      const right = a+w*u+z*v-y*t;
      const up = b+w*v+x*t-z*u;
      const back = c+w*t+y*u-x*v;
      const sensitivity = 0.002;
      const dx = Math.round(Math.atan2(right,-back)/sensitivity);
      const dy = Math.round(-Math.atan2(up,Math.hypot(right,back))/sensitivity);
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        canvas.dispatchEvent(new MouseEvent("mousemove", {bubbles:true,movementX:dx,movementY:dy}));
        report.mouse.push([state.tick, [dx,dy]]);
      }
      requestAnimationFrame(observe);
    }
    observe();
}"""


def fly(page, out, report):
    def capture(filename):
        data = page.screenshot(type="jpeg", quality=92, timeout=120000)
        (out / filename).write_bytes(data)
        report["screenshots"][filename] = hashlib.sha256(data).hexdigest()

    def wait_until(predicate, seconds=60):
        # Use a direct predicate, keeping the archive's strict CSP intact.
        deadline = monotonic() + seconds
        while monotonic() < deadline:
            if page.evaluate(predicate):
                return
            page.wait_for_timeout(150)
        raise TimeoutError("Timed out waiting for " + predicate)

    page.locator("#training").click()
    page.locator("#launch").click()
    wait_until("document.pointerLockElement === document.getElementById('world')")
    page.evaluate(PILOT)
    page.keyboard.down("w")
    # Let the first drone approach so the camera can see its shield.
    wait_until("flightReport().tick >= 200")
    page.keyboard.down("Space")
    wait_until("missionSmoke.peakShots || missionSmoke.error || missionSmoke.final")
    capture("combat.jpg")
    wait_until("missionSmoke.final || missionSmoke.error", seconds=240)
    page.keyboard.up("Space")
    page.keyboard.up("w")
    report.update(page.evaluate("window.missionSmoke"))
    if report.get("error"):
        raise ValueError(report["error"])
    start, state = report["initial"], report["final"]
    if (start["mode"] != "training" or not report["locked"] or start["shots"]
            or [t["hp"] for t in start["targets"]] != [3]*5):
        raise ValueError("Unexpected launch state")
    if (state["screen"] != "result" or state["status"] != "won"
            or any(t["hp"] for t in state["targets"])):
        raise ValueError("Mission did not settle as a five-drone victory")
    if not report["peakShots"] or not report["mouse"] or state["speed"] <= start["speed"]:
        raise ValueError("Missing fire, steering or throttle evidence")
    page.get_by_role("heading", name="Mission complete").wait_for()
    page.locator("#guide").get_by_text("5 / 5", exact=True).wait_for()
    capture("complete.jpg")


def run(args, uri, report):
    executable = str(args.chromium.resolve()) if args.chromium else (
        shutil.which("chromium") or shutil.which("chromium-browser") or shutil.which("google-chrome"))
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=executable, headless=True,
            args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
        report["chromium"] = browser.version
        page = browser.new_page(viewport=VIEW, device_scale_factor=1, offline=True)
        errors = report["errors"]
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.on("websocket", lambda socket: errors.append("Unexpected WebSocket"))

        def restrict(route):
            if route.request.url == uri:
                route.continue_()
            else:
                report["unexpectedRequests"].append(route.request.url[:120])
                route.abort()

        page.route("**/*", restrict)
        page.goto(uri)
        fly(page, args.out, report)
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--out", type=Path, required=True, help="Screenshot and JSON directory")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", viewport=VIEW, software="SwiftShader", offline=True, errors=[],
                  inputs="Playwright W and Space, pointer lock, synthetic relative MouseEvent deltas",
                  damage=[], mouse=[], screenshots={}, unexpectedRequests=[])
    try:
        with args.zip.open("rb") as source:
            payload = source.read(LIMIT + 1)
        if len(payload) > LIMIT:
            raise ValueError("Oversize game archive")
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
    (args.out / "mission.json").write_text(result + "\n", encoding="utf-8")
    print(result)
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
