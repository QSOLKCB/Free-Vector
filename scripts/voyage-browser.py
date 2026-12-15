#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Replay the industrial escort through the offline browser's ordinary controls.

Run from the candidate repository root with Bun and Playwright available.
    uv run --offline --no-project python /path/to/voyage-browser.py \
        --chromium /path/to/chrome-headless-shell \
        --zip dist/Free-Vector-v1.2.0-Offline.zip --out voyage-browser.json

The reference journal comes from Bun. Flight timing comes from browser input.
This probe never changes the simulation, storage, receipts or frame clock.
"""
import argparse
from contextlib import contextmanager
from hashlib import sha256
from importlib.metadata import version
import json
from pathlib import Path
import platform
import re
import subprocess
from tempfile import TemporaryDirectory
from time import monotonic
from zipfile import ZipFile

from playwright.sync_api import sync_playwright

SOURCE = "a7bd7d60beab73460d2049fb28c14c87607b2cac"
TREE = "78f0c1f6e91dc5ab9ec666b564aaff7dba781bb8"
ZIP_HASH = "bfe25fb7b1db9893a25c7bada1d9905b14c2762d1a7ed1a2a2992bd979c9ad86"
ROUTE_HASH = "7fca0291a3315d53b79fefcff004aae148bb106e7148e4dedb8ee2fc05a46e34"
SHIPMENT = "merchant:v1/49619/400/cinderEast/cinderWest/truss"
WORKS = "refinery/cinderEast"
FLAGS = ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"]


def digest(data):
    return sha256(data).hexdigest()


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def enter(page, name):
    button = page.locator("#" + name)
    button.wait_for(state="visible")
    button.press("Enter")


def confirm(page, label):
    button = page.locator("dialog#pilot-confirm[open]").get_by_role("button", name=label, exact=True)
    require(button.get_attribute("id") == "pilot-accept", "Unexpected confirmation")
    button.press("Enter")


def journal(page):
    return page.evaluate("localStorage.getItem('fv.independent.v3')").encode()


def export(page):
    enter(page, "port-tab-log")
    with page.expect_download() as download:
        enter(page, "port-export")
    data = Path(download.value.path()).read_bytes()
    require(data == journal(page), "Downloaded bytes differ from persisted journal")
    return data


def wait(page, predicate, timeout=90_000):
    # Poll directly. Chromium's wait_for_function uses eval, forbidden by the offline CSP.
    end = monotonic() + timeout / 1000
    while monotonic() < end:
        if page.evaluate(predicate):
            return
        page.wait_for_timeout(100)
    raise TimeoutError(predicate)


def checkpoint(page, rev):
    wait(page,
        f"flightReport().player?.rev==={rev} && !document.querySelector('#port').inert",
        timeout=360_000 if rev == 402 else 90_000)
    data = json.loads(journal(page))
    require(data["player"] == page.evaluate("flightReport().player"), "Stale live checkpoint")
    require(len(data["entries"]) == rev, "Unexpected journal length")
    return data


@contextmanager
def restored(pw, args, file_url, raw, report):
    browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()), headless=True, args=FLAGS)
    try:
        report["chromium"] = browser.version
        page = browser.new_page(offline=True, viewport=report["viewport"])
        page.set_default_timeout(90_000)
        page.on("pageerror", lambda e: report["errors"].append(str(e)))
        page.on("console", lambda m: report["errors"].append(m.text) if m.type == "error" else None)
        page.on("websocket", lambda ws: report["unexpectedRequests"].append(ws.url))

        def guard(route):
            if route.request.url == file_url:
                route.continue_()
            else:
                report["unexpectedRequests"].append(route.request.url[:200])
                route.abort()

        page.route("**/*", guard)
        page.goto(file_url)
        wait(page, "!!window.flightReport && flightReport().screen==='home'")
        require(page.evaluate("localStorage.getItem('fv.independent.v3')===null"), "Inherited career")
        enter(page, "settings")
        page.click('[data-tab="display"]')
        page.select_option("#opt-quality", "retro")
        enter(page, "done")
        enter(page, "career")
        wait(page, "flightReport().player?.rev===0 && !document.querySelector('#port').inert")
        enter(page, "port-tab-log")
        with page.expect_file_chooser() as chooser:
            enter(page, "port-import")
        chooser.value.set_files(dict(name="pilot.json", mimeType="application/json", buffer=raw))
        confirm(page, "Restore")
        rev = json.loads(raw)["player"]["rev"]
        checkpoint(page, rev)
        saved = export(page)
        require(saved == raw, "Restore/export changed bytes")
        report["cleanRestores"].append(dict(rev=rev, bytes=len(raw), sha256=digest(saved)))
        enter(page, "port-tab-overview")
        print("Restored and re-exported", rev, digest(saved), flush=True)
        yield page
    finally:
        browser.close()


def accounts(page):
    enter(page, "port-tab-enterprise")
    enter(page, "port-ep-accounts")
    text = page.inner_text(".ep")
    require(not re.search(r"[-−]\s*0\s+cr\b", text, re.I), "Negative zero shown")
    lines = text.splitlines()
    expected = {"OPERATING BALANCE": "2,513 cr", "REVENUE": "2,524 cr", "IN ESCROW": "0 cr",
                "RUNNING COSTS": "911 cr", "OPERATING RESULT": "1,613 cr", "ALL COSTS": "3,251 cr",
                "NET AFTER ASSET TRADES": "-727 cr"}
    actual = {k: lines[lines.index(k) + 1] for k in expected}
    require(actual == expected, f"Incorrect account display {actual}")
    return actual


def fly(page, expected, reference, report):
    enter(page, "port-tab-enterprise")
    enter(page, "port-ep-shipping")
    require(SHIPMENT in page.inner_text(".ep"), "Missing packet on Freight panel")
    enter(page, "port-ep-escort")
    page.get_by_role("button", name="Book Emergency escort").press("Enter")
    confirm(page, "Book")
    booked = checkpoint(page, 401)
    report["bookedSha256"] = digest(journal(page))
    require(report["bookedSha256"] == expected[401], "Unexpected booking")
    enter(page, "port-tab-overview")
    require(page.is_disabled("#port-destination") and page.input_value("#port-destination") == "cinderWest",
            "Escort bearing incorrect or unlocked")
    page.select_option("#port-density", "peaceful")
    enter(page, "port-depart")
    page.keyboard.down("w")
    page.keyboard.down("ShiftLeft")
    try:
        wait(page, "flightReport().screen==='flying'")
        landed = checkpoint(page, 402)
    finally:
        page.keyboard.up("ShiftLeft")
        page.keyboard.up("w")

    receipt = report["arrival"] = landed["entries"][-1]
    action = receipt["action"]
    print("Arrival", action["ticks"], receipt["text"], flush=True)
    guard = action["guard"]
    require(guard["shipment"] == SHIPMENT and 0 < guard["entry"][0] < guard["exit"][0] <= 1515
            and action["ticks"] > guard["exit"][0], "Invalid swept guard")
    require(landed["entries"][:-1] == booked["entries"], "Booking history changed")
    packet, = receipt["enterprise"]["shipments"]
    require(packet["id"] == SHIPMENT and packet["delivered"] == 2 and packet["paid"] == 2524
            and packet["stockAfter"] - packet["stockBefore"] == 2, "Incorrect carrier settlement")
    require(receipt["delta"] == 1150 and landed["player"]["credits"] == 236785
            and landed["player"]["enterprise"]["funds"] == 2753, "Payment mismatch")
    before = landed["player"]["enterprise"]["facilities"][WORKS]
    enter(page, "port-tab-enterprise")
    enter(page, "port-ep-overview")
    page.select_option("#port-epFacility", WORKS)
    enter(page, "port-ep-upgrade-storage")
    confirm(page, "Confirm")
    upgraded = checkpoint(page, 403)
    report["upgrade"] = upgraded["entries"][-1]
    after = upgraded["player"]["enterprise"]["facilities"][WORKS]
    require(before["serial"] == after["serial"] and before["storage"] == 16 and after["storage"] == 28,
            "Wrong refinery or upgraded capacity")
    report["serial"] = after["serial"]
    require(upgraded["entries"][:-1] == landed["entries"], "Upgrade changed history")
    require(upgraded["player"] == reference["player"], "Final player differs from reference")
    report["allPlayerFieldsEqual"] = True
    report["playerSha256"] = digest(json.dumps(upgraded["player"], sort_keys=True, separators=(",", ":"),
                                              ensure_ascii=False, allow_nan=False).encode())
    report["accounts"] = accounts(page)
    result = export(page)
    require(json.loads(result) == upgraded, "Inspection altered final journal")
    report["interactiveSha256"] = digest(result)
    return result


def run(args, report):
    report["zipSha256"] = digest(args.zip.read_bytes())
    require(report["zipSha256"] == ZIP_HASH, "Wrong archive")
    if args.digest:
        require(args.digest.read_text().split()[0] == ZIP_HASH, "Incorrect SHA-256 sidecar")
        report["sidecarMatched"] = True
    route = (args.source / "evidence/fv-012/enterprise-voyage.json").read_bytes()
    require(digest(route) == ROUTE_HASH, "Wrong voyage evidence")
    expected = {r["after"]["rev"]: r["sha256"] for r in json.loads(route)["rows"]}
    report["reference"] = {str(r): expected[r] for r in (400, 401, 403)}
    report["bun"] = subprocess.check_output(["bun", "--version"], text=True).strip()

    def pilot(rev):
        raw = subprocess.check_output(["bun", "scripts/enterprise-voyage.js", "--checkpoint", str(rev)], cwd=args.source)
        require(digest(raw) == expected[rev], "Wrong checkpoint " + str(rev))
        return raw

    opening, reference = pilot(400), json.loads(pilot(403))
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        game = Path(tmp) / "index.html"
        with ZipFile(args.zip) as archive:
            game.write_bytes(archive.read("Free-Vector/index.html"))
        report["runtimeSha256"] = digest(game.read_bytes())
        with restored(pw, args, game.as_uri(), opening, report) as page:
            final = fly(page, expected, reference, report)
        with restored(pw, args, game.as_uri(), final, report) as page:
            require(accounts(page) == report["accounts"], "Changed account display after restoration")
            require(journal(page) == final, "Restored career changed on inspection")
            report["exportRestoredByteForByte"] = True
    require(not report["errors"] and not report["unexpectedRequests"], "Unexpected browser diagnostics")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", required=True, type=Path)
    parser.add_argument("--source", type=Path, default=Path("."), help="Candidate source root")
    parser.add_argument("--digest", type=Path, help="Optional offline ZIP SHA-256 sidecar")
    parser.add_argument("--zip", type=Path, default=Path("dist/Free-Vector-v1.2.0-Offline.zip"))
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    report = dict(status="FAIL", sourceCommit=SOURCE, sourceTree=TREE, voyageSha256=ROUTE_HASH,
                  scriptSha256=digest(Path(__file__).read_bytes()), python=platform.python_version(),
                  playwright=version("playwright"), viewport={"width": 864, "height": 486}, offline=True,
                  inputs="Keyboard W + left Shift from launch, Peaceful, no steering. Menus via Playwright.",
                  scope="Software Chromium, Retro, two clean profiles. No hardware or human qualification.",
                  comparison="Compare every player field with the reference. Interactive flight timing can differ.",
                  cleanRestores=[], errors=[], unexpectedRequests=[])
    try:
        run(args, report)
        report["status"] = "PASS"
    except Exception as error:
        report["errors"].append(type(error).__name__ + " " + str(error)[:900])
    args.out.write_text(json.dumps(report, indent=2, sort_keys=True, allow_nan=False) + "\n")
    print(report["status"], report["errors"])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
