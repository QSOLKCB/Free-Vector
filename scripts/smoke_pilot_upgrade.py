# SPDX-License-Identifier: Apache-2.0
"""Reopen an unmodified v0.5.1–v0.5.4 booking after replacing the game in place."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from benchmark import read_game
from smoke_explore import capture, require, wait, LOCKED
from smoke_living import enter
from smoke_underworld import FLAGS


def check(page, path, args, report):
    previous = args.previous.read_bytes()
    report["previous"] = sha256(previous).hexdigest()
    yard = "132ad85645f4434a83be875e73f768b55c9456441d83cf638a3964b357745a51"
    require(report["previous"] in (yard, "a21c2ac0761e35620e70b053055db7873905c4c940aa4edcec3ada497d0000f3",
                                   "8ccfc3cc5f0577daabd2e3b2a43c262b771c5a2a1343d7caa1e2336625053c0e",
                                   "4b54df304c6760a50256689e054882784a2c7d468c86f4f0329846493dbddac0"),
            "Use the merged v0.5.1–v0.5.4 portable build")
    path.write_bytes(read_game(previous))
    page.goto(path.as_uri())
    enter(page, "#career")
    enter(page, "#port-tab-market")
    enter(page, "#port-buy-machinery")
    wait(page, "flightReport().player?.rev===1")
    enter(page, "#port-tab-contracts")
    enter(page, "#port-accept-0")
    wait(page, "flightReport().player?.rev===2")
    captain = page.evaluate("flightReport().player")
    require(captain["mission"]["to"] == "outpost", "Unexpected courier route")
    slot = f"localStorage.getItem('fv.independent.v{captain['version']}')"
    before = page.evaluate(slot)
    report["priorLogSha256"] = sha256(before.encode()).hexdigest()

    current = args.current.read_bytes()
    report["zipSha256"] = sha256(current).hexdigest()
    path.write_bytes(read_game(current))
    page.reload()
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", "retro")
    enter(page, "#done")
    report["quality"] = "retro"
    enter(page, "#career")
    page.locator(".pd-world[data-world=pad]").wait_for(state="visible")
    next_slot = "localStorage.getItem('fv.independent.v3')"
    after = page.evaluate(next_slot)
    prior, current = json.loads(before), json.loads(after)
    ship = page.evaluate("flightReport().player")
    legacy = captain["version"] == 1
    require(legacy == (report["previous"] != yard), "Unexpected previous journal version")
    require(page.evaluate(slot) == before and current["entries"] == prior["entries"] and
            current["id"] == prior["id"] and ship == current["player"] and ship["version"] == 3 and
            ship["world"] == "cinder" and ship["ammo"] == captain["ammo"] + ([0]*6 if legacy else []) and
            not ship["hangar"] and not ship["locker"] and
            all(ship[k] == v for k, v in captain.items() if k not in ("version", "ammo", "markets", "produced", "consumed")),
            "Updated build changed an existing log or booking")
    for name in ("produced", "consumed"):
        require(captain[name].items() <= ship[name].items(), "Historical totals changed")
    for key, market in captain["markets"].items():
        require(market["credits"] == ship["markets"][key]["credits"] and
                market["stock"].items() <= ship["markets"][key]["stock"].items(), "Historical market changed")
    report["migration"] = current["expansion"]
    require(report["migration"]["sourceSha256"] == report["priorLogSha256"] and
            report["migration"]["through"] == 2, "Wrong migration prefix")
    enter(page, "#port-tab-log")
    with page.expect_download() as download:
        enter(page, "#port-original")
    require(download.value.path().read_bytes() == before.encode(), "Export altered the legacy journal")
    report["originalDownload"] = True
    enter(page, "#port-tab-overview")
    enter(page, "#port-depart")
    wait(page, LOCKED + " && flightReport().planet==='pad' && flightReport().worldId==='cinder'")
    page.keyboard.press("v")
    wait(page, "flightReport().cockpit && flightReport().tick>60")
    capture(page, args.out, report, "cockpit.jpg")
    page.keyboard.press("m")
    wait(page, "flightReport().screen==='map'")
    capture(page, args.out, report, "chart.jpg")
    require(page.evaluate(slot) == before and page.evaluate(next_slot) == after, "Launching changed the checkpoint")
    report["unchangedBooking"] = True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("previous", type=Path)
    parser.add_argument("current", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", errors=[], unexpectedRequests=[], offline=True, screenshots={})
    try:
        with TemporaryDirectory() as temp, sync_playwright() as pw:
            path = Path(temp) / "index.html"
            browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()), args=FLAGS)
            report["chromium"] = browser.version
            page = browser.new_page(offline=True, viewport={"width": 1280, "height": 720})
            page.set_default_timeout(90000)
            page.on("pageerror", lambda exc: report["errors"].append(str(exc)))
            page.on("console", lambda msg: report["errors"].append(msg.text) if msg.type == "error" else None)

            def guard(route):
                if route.request.url == path.as_uri():
                    route.continue_()
                else:
                    report["unexpectedRequests"].append(route.request.url[:120])
                    route.abort()

            page.route("**/*", guard)
            check(page, path, args, report)
            browser.close()
            if not report["errors"] and not report["unexpectedRequests"]:
                report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc)[:500])
    (args.out / "upgrade.json").write_text(json.dumps(report, indent=2, sort_keys=True) + "\n")
    print(report["status"], report["errors"])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
