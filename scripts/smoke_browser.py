#!/usr/bin/env python3
"""Exercise the double-click distribution in offline Chromium with Playwright."""
import argparse
import hashlib
import json
import shutil
import tempfile
import time
from pathlib import Path

from playwright.sync_api import sync_playwright
from benchmark import LIMIT, read_game


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def exercise(page, report, out):
    def wait(condition, seconds=60):
        until = time.monotonic() + seconds
        while time.monotonic() < until:
            if page.evaluate(condition):
                return
            page.wait_for_timeout(80)
        raise TimeoutError(f"{condition} · {state()}")

    def state():
        return page.evaluate("flightReport()")

    def capture(name):
        data = page.screenshot(type="jpeg", quality=90)
        (out / name).write_bytes(data)
        report["screenshots"][name] = hashlib.sha256(data).hexdigest()

    def screen(name):
        wait(f"flightReport().screen === '{name}'")

    def check(name):
        report["checks"].append(name)
        print("PASS", name, flush=True)

    locked = "document.pointerLockElement === document.getElementById('world')"
    screen("home")
    capture("menu.jpg")
    labels = page.locator("#home nav button:enabled").evaluate_all(
        "buttons => buttons.map(b => b.getAttribute('aria-label'))")
    require(labels == ["Story", "Arcade", "Instant combat", "Free flight", "Expeditions",
                       "Training academy", "Settings"], "Missing title menu entry")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    screen("briefing")
    require(page.locator("#best-score").text_content() == "0", "Stale Arcade score")
    page.keyboard.press("Escape")
    screen("home")
    page.locator("#instant").press("Enter")
    screen("instant")
    require(page.locator("#actions button[id^='quick-']:visible").count() == 8,
            "Missing Instant Combat sortie")
    page.keyboard.press("Escape")
    screen("home")
    check("title keyboard navigation, fresh Arcade record and eight Instant Combat choices")
    page.click("#training")
    page.click("#launch")
    wait(locked)
    wait("flightReport().tick > 18")
    start = state()
    require(start["shots"] == 0 and start["targets"][0]["hp"] == 3, "Capture fired")
    check("real pointer lock on launch without firing")
    capture("chase.jpg")
    page.keyboard.press("v")
    wait("flightReport().cockpit")
    capture("cockpit.jpg")
    page.keyboard.press("m")
    screen("map")
    t = state()["tick"]
    wait("!document.pointerLockElement")
    capture("map.jpg")
    require(t == state()["tick"], "Map did not freeze time")
    page.keyboard.press("Escape")
    screen("pause")
    check("chase, cockpit, map and pause")
    page.set_viewport_size({"width": 840, "height": 480})
    page.get_by_role("button", name="Settings", exact=True).click()
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", "retro")
    page.click('[data-tab="keys"]')
    page.locator(".binding").filter(has_text="Camera").locator("button").click()
    page.keyboard.press("c")
    page.click("#done")
    # Activate repeated lock transitions from the keyboard. Headless CDP can
    # deliver the click position as relative motion after recentering.
    page.locator("#restart").press("Enter")
    wait(locked)
    wait("flightReport().tick > 0")
    page.keyboard.press("c")
    wait("flightReport().cockpit")
    require(state()["quality"] == "retro", "Preset missing")
    check("settings, rebind and preset change")
    # A click between two animation frames must be latched. The first drone
    # can only lose a point if a real pulse has travelled to it.
    # Dispatch the down/up pair in one task on the actual locked canvas.
    # Headless CDP sends spurious recenter deltas on native button events.
    page.evaluate("""() => {
      const el = document.pointerLockElement;
      if (!el) throw Error('Click needs lock');
      for(const type of ['mousedown','mouseup'])
        el.dispatchEvent(new MouseEvent(type, {button:0, bubbles:true}));
    }""")
    wait("flightReport().targets[0].hp < 3", 15)
    require(state()["targets"][0]["hp"] == 2, "Expected a single pulse")
    check("one synthetic mouse tap under real lock damages a target")
    page.keyboard.down("Shift")
    page.keyboard.down("Space")
    wait("flightReport().boosting && flightReport().shots > 0")
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    screen("pause")
    wait("!document.pointerLockElement")
    page.locator("#resume").press("Enter")
    wait(locked)
    t = state()["tick"]
    wait(f"flightReport().tick > {t+148}")
    require(not state()["boosting"] and not state()["shots"], "Focus stuck")
    page.keyboard.up("Shift")
    page.keyboard.up("Space")
    check("blur event clears held inputs on resume")
    # Inspect actual restart transitions after both live flight and failure.
    for i in range(6):
        page.keyboard.press("Escape")
        screen("pause")
        wait("!document.pointerLockElement")
        page.locator("#restart").press("Enter")
        wait("flightReport().tick > 0")
        st = state()
        require(st["screen"] == "flying" and not st["shots"] and st["speed"] == 155
                and st["shield"] == st["fuel"] == 100 and all(t["hp"] == 3 for t in st["targets"])
                and st["q"] == [0, 0, 0, 1], f"Stale state after restart {i}: {st}")
        report["restartResources"].append(st["stats"])
        if i == 0:
            page.keyboard.down("a")
            wait("Math.abs(flightReport().q[2]) > 0.12")
            page.keyboard.up("a")
        if i == 1:
            page.keyboard.down("e")
            wait("Math.abs(flightReport().q[1]) > 0.08")
            page.keyboard.up("e")
    require(all(n["geometries"] < 160 and n["textures"] < 16 for n in report["restartResources"]),
            "Restart resources outside budget")
    check("roll, yaw and six restarts within resource bounds")
    page.keyboard.down("Shift")
    wait("flightReport().speed > 580")
    page.keyboard.down("ArrowDown")
    screen("result")
    page.keyboard.up("ArrowDown")
    page.keyboard.up("Shift")
    report["impact"] = state()
    require(state()["status"] == "lost" and state()["reason"] == "Terrain impact", "Dive survived")
    page.locator("#restart").press("Enter")
    wait("flightReport().tick > 1")
    require(state()["shield"] == 100 and state()["status"] == "flying", "Failure restart")
    check("pitch, high-speed terrain loss and recovery")
    page.keyboard.press("Escape")
    screen("pause")
    page.get_by_role("button", name="Main menu", exact=True).click()
    page.click("#free")
    page.select_option("#density", "peaceful")
    # Simulate browsers that decline the initial lock. Restore native acquisition
    # before the next physical click and ensure that click cannot fire.
    page.evaluate("() => {document.getElementById('world').requestPointerLock=undefined;}")
    page.click("#launch")
    screen("flying")
    require(not page.evaluate(locked), "Expected keyboard fallback")
    page.evaluate("() => {delete document.getElementById('world').requestPointerLock;}")
    page.mouse.move(420, 240)
    page.mouse.down()
    wait(locked)
    t = state()["tick"]
    wait(f"flightReport().tick >= {t+32}")
    require(not state()["shots"] and not state()["targets"], "Acquisition fired or sandbox populated")
    page.mouse.up()
    check("free flight, keyboard fallback and held acquisition click suppressed")
    page.evaluate("document.exitPointerLock()")
    screen("pause")
    check("lock loss pauses")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    result = dict(status="FAIL", checks=[], errors=[], externalRequests=[], screenshots={},
                  offline=True, renderer="SwiftShader", restartResources=[])
    try:
        with args.zip.open("rb") as f:
            payload = f.read(LIMIT + 1)
        require(len(payload) <= LIMIT, "Unexpected ZIP size")
        result["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with tempfile.TemporaryDirectory() as folder, sync_playwright() as p:
            entry = Path(folder) / "index.html"
            entry.write_bytes(read_game(payload))
            url = entry.as_uri()
            browser = p.chromium.launch(headless=True, executable_path=(
                str(args.chromium.resolve()) if args.chromium else (
                    shutil.which("chromium") or shutil.which("google-chrome"))),
                args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
            result["chromium"] = browser.version
            page = browser.new_page(offline=True, viewport={"width": 1280, "height": 720})
            page.set_default_timeout(60000)
            page.on("pageerror", lambda e: result["errors"].append(str(e)))
            page.on("console", lambda m: result["errors"].append(m.text) if m.type == "error" else None)
            page.on("websocket", lambda socket: result["externalRequests"].append(socket.url))

            def restrict(route):
                if route.request.url == url:
                    route.continue_()
                else:
                    result["externalRequests"].append(route.request.url[:160])
                    route.abort()

            page.route("**/*", restrict)
            page.goto(url)
            exercise(page, result, args.out)
            browser.close()
        if not result["errors"] and not result["externalRequests"]:
            result["status"] = "PASS"
    except Exception as exc:
        result["errors"].append(str(exc))
    (args.out / "browser.json").write_text(json.dumps(result, indent=2, sort_keys=True) + "\n")
    print(result["status"], result["errors"])
    return int(result["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
