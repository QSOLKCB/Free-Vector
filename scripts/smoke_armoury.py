#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Photograph all seven projectiles in the offline lab and verify the resulting hits."""

import argparse
import hashlib
import json
import math
import struct
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game

VIEW = {"width": 1120, "height": 630}
NAMES = ("pulse", "ion", "plasma", "fusion", "hunter", "shockwave", "singularity")
LOCKED = "document.pointerLockElement === document.getElementById('world')"
# Only the copied state is read. Never advance the clock or write a game variable.
# On a slow software renderer a projectile can cross hundreds of metres during
# screenshot capture. Use the player's photo key on the first suitable frame.
SHUTTER = """weapon => {
  function watch() {
    const s = flightReport();
    if (!weapon && s.screen === 'photo') return requestAnimationFrame(watch);
    if (s.screen !== 'flying') return;
    const bolt = s.projectiles.find(b => b.weapon === weapon);
    const recent = s.combat.objects[0].deadTick;
    if (weapon ? bolt && Math.hypot(...s.pos.map((v,i)=>v-bolt.pos[i])) >= 75
                : recent !== null && s.tick-recent>=18) {
      for (const type of ['keydown','keyup'])
        window.dispatchEvent(new KeyboardEvent(type, {code:'KeyP',key:'p', bubbles:true,cancelable:true}));
    } else requestAnimationFrame(watch);
  }
  watch();
}"""


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def wait(page, expr, seconds=45):
    deadline = monotonic() + seconds
    while monotonic() < deadline:
        if page.evaluate(expr):
            return
        page.wait_for_timeout(70)
    state = page.evaluate("window.flightReport?.()")
    summary = {k: state[k] for k in ("screen", "tick", "mode", "reason", "shots", "q")} if state else None
    raise TimeoutError(f"{expr} · {summary}")


def digest(state):
    # Cosmetic fields, the current screen and renderer counters can change.
    fields = ("tick", "mode", "seed", "ruleset", "pos", "q", "speed", "boosting",
              "shield", "fuel", "throttle", "projectiles", "combat", "status", "progress",
              "visited", "discovered", "route", "targets", "waypoint")
    snapshot = json.dumps({k: state[k] for k in fields}, sort_keys=True, allow_nan=False)
    return hashlib.sha256(snapshot.encode()).hexdigest()


def choose(page, weapon):
    if weapon == 2:
        # Native CDP mouse events under pointer lock can inject recenter deltas.
        page.evaluate("""document.pointerLockElement.dispatchEvent(
            new WheelEvent('wheel', {deltaY:100,bubbles:true,cancelable:true}))""")
    elif weapon == 5:
        page.keyboard.down("x")
        page.keyboard.press("5")
        page.keyboard.up("x")
    elif weapon != 4:
        page.keyboard.press(str(weapon))
    slot = "secondary" if weapon in (4, 5) else "primary"
    wait(page, f"flightReport().combat.{slot} === {weapon}")
    if weapon == 5:
        wait(page, "flightReport().combat.lock === 1")
    return slot


def fire(page, weapon, slot):
    # Fly through the overdrive pickup before shooting, so the ring does
    # not cover the projectile in the photo.
    wait(page, "flightReport().combat.pickups.some(p=>p.kind==='power' && p.taken)")
    page.evaluate(SHUTTER, weapon)
    if weapon in (1, 4):
        page.evaluate("""button => {
          const el = document.pointerLockElement;
          for (const type of ['mousedown','mouseup'])
            el.dispatchEvent(new MouseEvent(type,{button,bubbles:true,cancelable:true}));
        }""", 0 if weapon == 1 else 2)
    else:
        page.keyboard.press("f" if slot == "secondary" else "Space")
    wait(page, "flightReport().screen === 'photo' && !document.pointerLockElement")


def download_png(page):
    with page.expect_download() as downloaded:
        page.locator("#photo-save").press("Enter")
    image = downloaded.value
    data = image.path().read_bytes()
    size = page.evaluate("() => { const c=document.querySelector('#world'); return [c.width,c.height] }")
    require(data.startswith(b"\x89PNG\r\n\x1a\n") and list(struct.unpack(">II", data[16:24])) == size,
            "Invalid photo export")
    return dict(filename=image.suggested_filename, size=size, sha256=hashlib.sha256(data).hexdigest())


def photograph(page, weapon, capture):
    frozen = page.evaluate("flightReport()")
    before = digest(frozen)
    shots = frozen["projectiles"]
    require(shots and all(p["weapon"] == weapon and p["power"] == 2 for p in shots),
            "Wrong or missing enhanced projectile")
    require(frozen["combat"]["objects"][0]["hp"] == 4, "Damage before arrival")
    # Only operate the public photo controls. Alternate camera side and elevation.
    # Distance at the first exposed frame depends on actual browser throughput.
    # Keep the bolt separate from the large stationary projector at the horizon.
    distance = max(62, round(.70 * math.dist(shots[0]["pos"], frozen["pos"])))
    page.locator("#photo-distance").fill(str(distance))
    page.locator("#photo-fov").fill("52")
    page.locator("#photo-fov").blur()
    tilt = {3:["ArrowUp"], 4:["ArrowDown"], 6:["ArrowUp"]}.get(weapon, [])
    page.evaluate("""keys => {
      for (const code of keys) {
        for (const type of ['keydown','keyup'])
          window.dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true,shiftKey:true}));
      }
    }""", ["ArrowRight" if weapon % 2 else "ArrowLeft"] * 4 + tilt)
    export = {}
    if weapon == 1:
        capture("photo")
        export["download"] = download_png(page)
    page.keyboard.press("h")
    wait(page, "flightReport().photo?.hidden && document.getElementById('photo-tools').hidden")
    capture(NAMES[weapon - 1])
    current = page.evaluate("flightReport()")
    require(before == digest(current), "Photo controls advanced or changed combat")
    photo = current["photo"]
    require(photo["yaw"] != frozen["photo"]["yaw"] and photo["distance"] == distance and photo["fov"] == 52,
            f"Photo controls unavailable · {photo}")
    if weapon == 7:
        page.evaluate(SHUTTER, 0)
    page.keyboard.press("p")
    if weapon == 7:
        wait(page, "flightReport().screen==='photo' && flightReport().combat.destroyed>0")
        page.keyboard.press("h")
        wait(page, "flightReport().photo?.hidden")
        capture("destruction")
        page.keyboard.press("p")
    wait(page, LOCKED + " && flightReport().screen==='flying'")
    return dict(tick=frozen["tick"], frozenStateSha256=before, photo=photo,
                pos=frozen["pos"], projectiles=shots, **export)


def exercise(page, out, report):
    def capture(stem):
        name = stem + ".jpg"
        data = page.screenshot(type="jpeg", quality=92)
        (out / name).write_bytes(data)
        report["screenshots"][name] = hashlib.sha256(data).hexdigest()

    page.locator("#expeditions").press("Enter")
    page.locator("#combat").press("Enter")
    page.locator("#op-lab").press("Enter")
    page.select_option("#range-hp", "4")
    page.locator("#launch").press("Enter")
    wait(page, LOCKED + " && flightReport().tick>0")
    page.keyboard.press("v")
    page.keyboard.press("v")
    wait(page, "flightReport().cinematic && flightReport().tick>=100")
    capture("cinematic")
    wait(page, "flightReport().combat.pickups.some(p=>p.kind==='power' && p.taken)")
    powered = page.evaluate("flightReport()")
    require(powered["combat"]["powerUntil"] > powered["tick"], "Power pickup expired")
    report["pickup"] = dict(tick=powered["tick"], powerUntil=powered["combat"]["powerUntil"],
                            items=[p for p in powered["combat"]["pickups"] if p["taken"]])
    capture("pickup")
    page.keyboard.press("h")
    wait(page, "flightReport().hudHidden && document.getElementById('hud').hidden")
    page.keyboard.press("h")
    wait(page, "!flightReport().hudHidden && !document.getElementById('hud').hidden")
    report["hudToggle"] = "PASS"

    inventory = None
    for weapon, name in enumerate(NAMES, 1):
        page.keyboard.press("Escape")
        wait(page, "flightReport().screen==='pause' && !document.pointerLockElement")
        page.locator("#restart").press("Enter")
        wait(page, LOCKED + " && flightReport().tick>0")
        state = page.evaluate("flightReport()")
        c = state["combat"]
        if inventory is None:
            inventory = c["ammo"]
        require(state["mode"] == "lab" and state["ruleset"] == 3 and not state["shots"]
                and c["objects"][0]["hp"] == 4 and not c["destroyed"] and c["ammo"] == inventory
                and (c["primary"], c["secondary"]) == (1, 4) and not any(p["taken"] for p in c["pickups"]),
                "Stale lab launch or acquisition fired")

        slot = choose(page, weapon)
        armed = page.evaluate("flightReport()")
        require(not armed["shots"] and armed["combat"]["objects"][0]["hp"] == 4, "Selection fired")
        fire(page, weapon, slot)
        exposure = photograph(page, weapon, capture)
        wait(page, "flightReport().combat.objects[0].hp < 4")
        hit = page.evaluate("flightReport()")
        target = hit["combat"]["objects"][0]
        before, after = c["ammo"][weapon], hit["combat"]["ammo"][weapon]
        require((after == before if weapon == 1 else 0 <= after < before), "Invalid ammunition charge")
        require(hit["tick"] > exposure["tick"] and 0 <= target["hp"] < 4, "Expected a later collision")
        if weapon > 2:
            require(target["hp"] == 0 and target["deadTick"] is not None, "Target survived")
        report["weapons"][name] = dict(id=weapon, slot=slot, lock=armed["combat"]["lock"],
                                       ammoBefore=before, ammoAfter=after, exposure=exposure,
                                       observedTick=hit["tick"], target=target, stats=hit["stats"])
        print("PASS", name, slot, "tick", exposure["tick"], "remaining HP", target["hp"], flush=True)


def run(args, uri, report, scenario=exercise):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()), headless=True,
            args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
        report["chromium"] = browser.version
        page = browser.new_page(offline=True, viewport=VIEW, device_scale_factor=1)
        page.set_default_timeout(60000)
        page.on("pageerror", lambda exc: report["errors"].append(str(exc)))
        page.on("console", lambda msg: report["errors"].append(msg.text) if msg.type == "error" else None)
        page.on("websocket", lambda sock: report["unexpectedRequests"].append(sock.url[:120]))

        def guard(route):
            if route.request.url == uri:
                route.continue_()
            else:
                report["unexpectedRequests"].append(route.request.url[:120])
                route.abort()

        page.route("**/*", guard)
        page.goto(uri)
        scenario(page, args.out, report)
        browser.close()


def main(scenario=exercise, title=__doc__, result_name="armoury.json"):
    parser = argparse.ArgumentParser(description=title)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", offline=True, viewport=VIEW, renderer="SwiftShader",
                  inputs="Playwright keys, range sliders, pointer lock, synthetic taps/wheel and photo keys",
                  errors=[], unexpectedRequests=[], screenshots={}, weapons={})
    try:
        with args.zip.open("rb") as source:
            payload = source.read(LIMIT + 1)
        require(len(payload) <= LIMIT, "Oversize ZIP")
        report["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with TemporaryDirectory() as temp:
            index = Path(temp) / "index.html"
            index.write_bytes(read_game(payload))
            run(args, index.as_uri(), report, scenario)
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc))
    result = json.dumps(report, indent=2, sort_keys=True, allow_nan=False)
    (args.out / result_name).write_text(result + "\n", encoding="utf-8")
    print(report["status"], report["errors"][:2])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
