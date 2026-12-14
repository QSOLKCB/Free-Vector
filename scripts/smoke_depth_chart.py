"""Fly the extracted game in offline Chromium and inspect both map layers."""
import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from benchmark import LIMIT, read_game
from smoke_explore import LOCKED, capture, require, wait
from smoke_living import enter
from smoke_underworld import FLAGS


def exercise(page, out, report):
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", "retro")
    page.click('[data-tab="sound"]')
    require(page.input_value("#opt-radioVol") == page.input_value("#opt-environmentVol") == "80",
            "Unexpected radio or ambience setting")
    enter(page, "#done")
    enter(page, "#underworld")
    enter(page, "#deep-run")
    page.select_option("#tunnel-assist", "guided")
    enter(page, "#deep-launch")
    wait(page, LOCKED, seconds=180)
    page.keyboard.down("Shift")
    wait(page, "flightReport().under.inside", seconds=300)
    page.keyboard.up("Shift")
    page.keyboard.press("m")
    wait(page, "flightReport().screen==='map' && !document.pointerLockElement")
    initial = page.evaluate("flightReport()")
    require(initial["under"]["inside"] and initial["under"]["assist"] == "guided", "Not in guided flight")
    report.update(under=initial["under"], tick=initial["tick"])
    capture(page, out, report, "facility.jpg")

    def click(x, y):
        page.mouse.click(x, y)
        page.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")

    # Fixed 1160 x 760 logical chart. Select the north portal. Lab controls
    # and the surface layer must leave this physical point unchanged.
    click(400, 201)
    pin = page.evaluate("flightReport().waypoint")
    require(pin and pin["node"] == "exit" and pin["facility"] == "verdant", "Wrong exit")
    report["waypoint"] = pin
    click(995, 568)
    click(1020, 615)
    capture(page, out, report, "cut.jpg")
    click(812, 568)
    capture(page, out, report, "surface.jpg")
    require(page.evaluate("flightReport().waypoint") == pin, "Waypoint changed on map switch")
    click(1005, 655)
    click(862, 185)
    final = page.evaluate("flightReport()")
    require(final["waypoint"] is None, "Failed to clear pin")
    for key in ("tick", "pos", "q", "speed", "under", "combat", "living", "projectiles"):
        require(final[key] == initial[key], "Map mutated " + key)
    page.keyboard.press("m")
    wait(page, "flightReport().screen==='pause'")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(errors=[], offline=True, screenshots={}, viewport={"width": 1160, "height": 760})
    with args.zip.open("rb") as source:
        payload = source.read(LIMIT + 1)
    require(len(payload) <= LIMIT, "Oversize ZIP")
    report["zipSha256"] = hashlib.sha256(payload).hexdigest()
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        game = Path(folder) / "index.html"
        game.write_bytes(read_game(payload))
        url = game.as_uri() + "?lab=1"
        browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()), args=FLAGS)
        report["chromium"] = browser.version
        page = browser.new_page(offline=True, viewport=report["viewport"], device_scale_factor=1)
        page.set_default_timeout(120000)
        errors = report["errors"]
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)

        def guard(route):
            if route.request.url == url:
                route.continue_()
            else:
                errors.append(route.request.url[:140])
                route.abort()

        page.route("**/*", guard)
        try:
            page.goto(url)
            exercise(page, args.out, report)
        except Exception as exc:
            errors.append(str(exc))
        browser.close()
    report["status"] = "FAIL" if errors else "PASS"
    result = json.dumps(report, sort_keys=True, indent=2)
    (args.out / "chart.json").write_text(result + "\n", encoding="utf-8")
    print(result)
    return int(bool(errors))


if __name__ == "__main__":
    raise SystemExit(main())
