#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Open the exact offline guide and practise returning to a booked flight."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from benchmark import LIMIT, read_game
from smoke_explore import require
from smoke_underworld import FLAGS
from smoke_universal import DRIVER


def exercise(page, checks):
    def enter(selector):
        page.locator(selector).press("Enter")

    def screen(name):
        page.wait_for_function("name => window.flightReport?.().screen === name", arg=name)

    def topic(name):
        require(page.locator(".pilot-guide [aria-current=page]").get_attribute("data-tab") == "pilot-" + name,
                "Unexpected topic " + name)
        require(page.locator("#pilot-card li").count() == 3, "Missing steps")
        require(page.evaluate("document.querySelector('.panel').scrollWidth <= document.querySelector('.panel').clientWidth"),
                "Guide has horizontal overflow")
        return page.locator("#pilot-card").inner_text()

    def pulse(button):
        page.evaluate("button => padRig.send({buttons:[button],frames:1})", button)
        page.evaluate("padRig.send({})")

    screen("home")
    # At 840 × 480 the large feature cards previously covered 141 CSS pixels
    # of the title menu, intercepting clicks near the edge of Training.
    require(page.evaluate("""() => {
        const nav=document.querySelector('#home nav').getBoundingClientRect();
        const cards=document.querySelector('#home .features').getBoundingClientRect();
        return cards.left >= nav.right || cards.top >= nav.bottom;
    }"""), "Feature cards overlap the title menu")
    checks.append("Compact title screen, unobstructed menu")
    enter("#training")
    require(page.evaluate("document.activeElement.id === 'launch'"), "Training must still offer immediate launch")
    require("Numpad1" in page.inner_text("#guide"), "Training ignores remapping")
    page.keyboard.press("Tab")
    require(page.evaluate("document.activeElement.id === 'first-flight'"), "Guide not reachable after Take off")
    page.keyboard.press("Enter")
    screen("handbook")
    require("Numpad1" in topic("flight"), "Guide ignores remapping")
    for name in ("chart", "trade", "career", "mining", "fleet", "jump", "flight"):
        page.keyboard.press("ArrowRight")
        topic(name)
    page.click("[data-tab=pilot-trade]")
    require("Priority freight" in topic("trade"), "Missing first delivery")
    page.keyboard.press("Escape")
    screen("briefing")
    checks.append("Mouse selection, keyboard cycle, custom bindings and return to Training")

    enter("#launch")
    page.wait_for_function("() => flightReport().screen==='flying' && flightReport().tick>0")
    page.keyboard.press("Escape")
    screen("pause")
    tick = page.evaluate("flightReport().tick")
    enter("#first-flight")
    screen("handbook")
    page.evaluate(DRIVER)
    page.evaluate("padRig.send({frames:3})")
    pulse(5)  # standard right shoulder
    topic("chart")
    pulse(14)  # D-pad left
    topic("flight")
    pulse(1)  # back
    screen("pause")
    require(page.evaluate("flightReport().tick") == tick, "Guide advanced a paused flight")
    require(page.evaluate("localStorage.getItem('fv.independent.v3')===null"), "Guide created a pilot")
    checks.append("Synthetic standard gamepad shoulder, D-pad and Back, paused tick unchanged")

    page.get_by_role("button", name="Main menu", exact=True).press("Enter")
    screen("home")
    enter("#career")
    enter("#port-tab-contracts")
    enter("#port-accept-0")
    page.wait_for_function("() => flightReport().player?.mission?.to==='outpost' && !document.querySelector('#port').inert")
    read = "localStorage.getItem('fv.independent.v3')"
    booked = page.evaluate(read)
    require(booked, "Booking did not persist")
    page.select_option("#port-density", "peaceful")
    enter("#port-depart")
    page.wait_for_function("() => flightReport().screen==='flying' && flightReport().tick>0")
    page.keyboard.press("Escape")
    screen("pause")
    require("contract stays booked" in page.inner_text("#brief"), "Missing checkpoint warning")
    require("Discard" in page.text_content("#return-port"), "Unlabelled discard")
    enter("#first-flight")
    enter("[data-tab=pilot-career]")
    require("Export save" in topic("career"), "Missing backup guidance")
    enter("#guide-back")
    enter("#return-port")
    page.locator("#port-depart").wait_for(state="visible")
    require(page.evaluate(read) == booked and page.evaluate("flightReport().player.mission?.to==='outpost'"),
            "Guide or discard changed the booked checkpoint")
    checks.append("Isolated pilot, explicit discard, booked contract and exact journal retained")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", required=True)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    require(args.zip.stat().st_size <= LIMIT, "Oversized archive")
    data = args.zip.read_bytes()
    result = dict(status="fail", zipSha256=sha256(data).hexdigest(), offline=True, checks=[],
                  errors=[], externalRequests=[], viewport=dict(width=840, height=480),
                  mode="SwiftShader, Retro, isolated settings. UI checks only.", physical="NOT RUN")
    try:
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            path = Path(folder) / "index.html"
            path.write_bytes(read_game(data))
            browser = pw.chromium.launch(executable_path=args.chromium, args=FLAGS)
            result["chromium"] = browser.version
            page = browser.new_page(offline=True, service_workers="block", viewport=result["viewport"])
            page.on("pageerror", lambda e: result["errors"].append(str(e)))
            page.on("request", lambda r: result["externalRequests"].append(r.resource_type)
                    if r.url.startswith(("http:", "https:")) else None)
            page.on("websocket", lambda _: result["externalRequests"].append("websocket"))
            page.add_init_script("""localStorage.setItem('fv.001.preferences',
                JSON.stringify({quality:'retro',keys:{left:'Numpad1'}}))""")
            page.goto(path.as_uri())
            exercise(page, result["checks"])
            browser.close()
            require(not result["externalRequests"] and not result["errors"], "Browser diagnostics")
            result["status"] = "pass"
    except Exception as error:
        result["errors"].append(str(error))
    args.out.parent.mkdir(exist_ok=True, parents=True)
    args.out.write_text(json.dumps(result, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    print(result["status"], *result["errors"])
    return int(result["status"] != "pass")


if __name__ == "__main__":
    raise SystemExit(main())
