# SPDX-License-Identifier: Apache-2.0
"""Fly the offline three-world acceptance route via smoke_career.py --horizons.

A synthetic, earned v2 career is the only localStorage write outside the
game. Gamepad API samples drive the application, including paid transfers.
A keyboard press opens Chromium's native import picker in a fresh context.
No state edits during play, no simulated clock and no network access.
"""
from hashlib import sha256
import json
from pathlib import Path

from smoke_explore import capture, require, wait
from smoke_living import enter
from smoke_universal import DRIVER


def fly_horizons(page, args, report, observe):
    report.update(inputs="Synthetic Gamepad API, Enter for file picker, v2 fixture before launch",
                  physical="NOT RUN", legs={}, transfers={})
    source = (Path(__file__).resolve().parents[1] / "tests/fixtures/shipyard-v2.json").read_bytes()
    require(sha256(source).hexdigest() == "41e43f1845ea202d420a570fb2c40b0eded7878acca23efd19527da11bad13ac",
            "Unexpected v2 fixture. Reproduce with scripts/horizons-fixture.js on v0.5.4.")
    source = source.decode().strip()
    legacy = json.loads(source)
    old = legacy["player"]

    def shot(name):
        capture(page, args.out, report, name + ".jpg")

    def send(**sample):
        page.evaluate("s => padRig.send(s)", sample)

    def press(button):
        send(buttons=[button], frames=1)
        send()

    def focus(selector):
        for _ in range(40):
            direction = page.evaluate("s => padRig.path(s)", selector)
            if not direction:
                return
            press(direction)
        raise ValueError("Failed to reach " + selector)

    def use(selector):
        focus(selector)
        press(0)

    def select(selector, value):
        for _ in range(8):
            if page.input_value(selector) == value:
                return
            focus(selector)
            press(14)
        raise ValueError("Failed to choose " + value)

    def log():
        return page.evaluate("localStorage.getItem('fv.independent.v3')")

    def captain(name, revision):
        wait(page, "flightReport().screen==='port' && !document.getElementById('port').inert "
                   f"&& flightReport().player?.rev==={revision}")
        p = page.evaluate("flightReport().player")
        journal = json.loads(log())
        require(journal["id"] == legacy["id"] and p == journal["player"] and
                p["version"] == 3 and p["vessel"] == old["vessel"] and
                p["locker"] == old["locker"] and p["hangar"] == old["hangar"],
                "Changed captain, stored property or ship identity at " + name)
        report["checkpoints"][name] = {k: p[k] for k in (
            "world", "station", "credits", "day", "rev", "cargo", "hp", "vessel", "hull",
            "equipment", "ammo", "locker", "hangar", "discoveries", "recovered", "stats")}
        print(name, p["rev"], p["station"], p["credits"], flush=True)
        return p

    def start():
        wait(page, "!!window.flightReport && flightReport().screen==='home' && document.hasFocus()")
        page.evaluate(DRIVER)
        send(frames=3)
        use("#settings")
        use('[data-tab="display"]')
        select("#opt-quality", args.quality)
        press(1)
        use("#career")

    def transfer(before, dest, fare):
        use("#port-tab-system")
        select("#port-world", dest)
        first = dest == "iskra"
        raw = log()
        focus("#port-transfer")
        if first:
            shot("system")
        send(buttons=[0], frames=6)
        require(page.evaluate("document.querySelector('dialog[open] #pilot-cancel')===document.activeElement")
                and log() == raw, "Held button spent credits")
        send()
        if first:
            shot("transfer")
            press(1)
            wait(page, "!document.querySelector('dialog[open]')")
            require(log() == raw, "Cancelled passage changed the captain")
            use("#port-transfer")
            focus("#pilot-accept")
            send(connected=False)
            send(buttons=[0], frames=6)
            require(log() == raw and page.evaluate("!!document.querySelector('dialog[open]')"),
                    "Reconnection confirmed travel")
            send()
        focus("#pilot-accept")
        send(buttons=[0], frames=6)
        after = captain(dest, before["rev"] + 1)
        send()
        origin = before["station"]
        require(after["world"] == dest and after["station"] == dest + "1" and
                before["credits"] - after["credits"] == fare ==
                after["markets"][origin]["credits"] - before["markets"][origin]["credits"] and
                all(before[k] == after[k] for k in ("day", "equipment", "cargo", "hp", "ammo",
                    "discoveries", "rep", "stats", "transit", "recovered")),
                "Carrier duplicated, lost or modified an asset")
        report["transfers"][dest] = dict(fare=fare, origin=origin, revision=after["rev"])
        return after

    def flight(before, destination, picture):
        world = before["world"]
        select("#port-destination", destination)
        require(page.input_value("#port-density") == "frontier", "Frontier should be the initial density")
        focus("#port-depart")
        page.evaluate(observe)
        send(buttons=[0], frames=2)
        send()
        send(buttons=[0, 6], throttle=1)
        wait(page, "flightReport().boosting && flightReport().shots>0")
        wait(page, "flightReport().career?.events.length>0 || flightReport().screen!=='flying'", 180)
        state = page.evaluate("flightReport()")
        require(state["worldId"] == world and state["ruleset"] == 9 and state["screen"] == "flying"
                and state["player"] == before and not state["career"]["action"] and
                state["combat"]["density"] == "frontier" and state["quality"] == args.quality,
                "Premature settlement or unexpected flight")
        shot(picture)
        wait(page, "flightReport().screen!=='flying'", 600)
        send(buttons=[0], frames=4)
        send()
        docked = captain(destination, before["rev"] + 1)
        trace = page.evaluate("courierTrace")
        leg = page.evaluate("flightReport().career.action")
        require(trace["samples"] > 12 and trace["end"]["status"] == "won" and
                trace["end"]["tick"] == leg["ticks"] and trace["discontinuities"] == 0 and
                docked["world"] == world and docked["day"] == before["day"] + 1 and
                docked["station"] == leg["to"] == destination and docked["cargo"] == before["cargo"] and
                docked["stats"]["flights"] == before["stats"]["flights"] + 1,
                "Physical arrival or continuity failure")
        contact = {k: state[k] for k in ("tick", "worldId", "pos", "shots", "clearance", "speed", "region")}
        contact["events"] = state["career"]["events"]
        report["legs"][world] = dict(action=leg, contact=contact,
                                     **{k: v for k, v in trace.items() if k != "pending"})
        return docked

    def export():
        with page.expect_download() as download:
            use("#port-export")
        return Path(download.value.path()).read_bytes()

    page.evaluate("s => localStorage.setItem('fv.independent.v2',s)", source)
    start()
    migrated = captain("migrated", 25)
    opened = json.loads(log())
    require(migrated["world"] == "cinder" and migrated["station"] == "ruin" and
            old["credits"] == migrated["credits"] == 9480 and
            opened["entries"] == legacy["entries"] and
            opened["expansion"]["sourceSha256"] == sha256(source.encode()).hexdigest(),
            "Legacy station, receipt or balances changed")
    report["migration"] = opened["expansion"]
    landed = flight(migrated, "pad", "engagement")
    events = report["legs"]["cinder"]["action"]["events"]
    require(landed["stats"]["kills"] > old["stats"]["kills"] and
            landed["stats"]["salvage"] > old["stats"]["salvage"] and
            any(e["kind"] == "salvage" and "/wreck:" in e["id"] for e in events),
            "Missing combat or salvage settlement")

    use("#port-tab-market")
    select("#port-qty", "5")
    use("#port-buy-machinery")
    loaded = captain("loaded", 27)
    cost = landed["credits"] - loaded["credits"]
    require(cost > 0 and loaded["cargo"] == {"machinery": 5} and
            landed["markets"]["pad"]["stock"]["machinery"] ==
            loaded["markets"]["pad"]["stock"]["machinery"] + 5, "Machine Parts not loaded")
    iskra = transfer(loaded, "iskra", 120)
    report["safety"] = dict(heldReviewStopped=True, cancelledWithoutPayment=True,
                            reconnectStopped=True)
    polar = flight(iskra, "iskra2", "frost")
    require("iskra-relay" in polar["discoveries"] and "iskra-relay" not in iskra["discoveries"],
            "Ice lens station survey did not settle")
    use("#port-tab-market")
    select("#port-qty", "5")
    focus("#port-sell-machinery")
    shot("trade")
    press(0)
    sold = captain("sold", 30)
    receipts = sold["credits"] - polar["credits"]
    profit = receipts - cost - report["transfers"]["iskra"]["fare"]
    require(profit > 0 and not sold["cargo"] and
            sold["markets"]["iskra2"]["stock"]["machinery"] ==
            polar["markets"]["iskra2"]["stock"]["machinery"] + 5, "Expected profitable sale")
    report["trade"] = dict(cost=cost, revenue=receipts, profitAfterFare=profit)
    use("#port-tab-outfit")
    use("#port-item-radiator")
    use("#port-equip-radiator")
    use("#pilot-accept")
    fitted = captain("fitted", 31)
    require(fitted["equipment"] == ["flare", "radiator"] and sold["credits"] - fitted["credits"] == 2200,
            "Specialist fitting failed")
    shot("specialist")
    aurelia = transfer(fitted, "aurelia", 120)
    final = flight(aurelia, "aurelia2", "suns")
    require("aurelia-relay" in final["discoveries"], "Missing second planetary signal")
    use("#port-tab-log")
    raw = export()
    require(raw == log().encode() and page.evaluate("localStorage.getItem('fv.independent.v2')") == source,
            "Export mismatch or original journal changed")
    records = json.loads(raw)["entries"]
    require(records[:25] == legacy["entries"] and len(records) == 33 and
            all(e["id"] == f"{legacy['id']}/{i}" for i, e in enumerate(records, 1)) and
            sum(e["delta"] for e in records[25:]) == final["credits"] - old["credits"],
            "Missing, duplicated or changed historical transaction")
    report["orders"] = [dict(id=r["id"], action=r["action"]["type"], delta=r["delta"]) for r in records[25:]]

    # Leave the game and reopen it with empty offline browser storage.
    # Only the downloaded file can convey progress to this new context.
    url = page.url
    browser = page.context.browser
    page.close()
    with browser.new_context(offline=True, viewport=report["viewport"], device_scale_factor=1) as context:
        page = context.new_page()
        page.on("pageerror", lambda exc: report["errors"].append(str(exc)))
        page.on("console", lambda msg: report["errors"].append(msg.text) if msg.type == "error" else None)
        page.on("websocket", lambda sock: report["unexpectedRequests"].append(sock.url[:120]))

        def offline(route):
            if route.request.url == url:
                route.continue_()
            else:
                report["unexpectedRequests"].append(route.request.url[:120])
                route.abort()

        page.route("**/*", offline)
        page.goto(url)
        require(log() is None, "New context inherited a career")
        start()
        wait(page, "flightReport().player?.rev===0")
        use("#port-tab-log")
        with page.expect_file_chooser() as chooser:
            enter(page, "#port-import")
        chooser.value.set_files(dict(name="voyage.json", mimeType="application/json", buffer=raw))
        wait(page, "!!document.querySelector('dialog[open]')")
        send()
        use("#pilot-accept")
        require(captain("restored", 33) == final, "Restoration lost progress")
        use("#port-tab-log")
        require(export() == raw == log().encode(), "Different journal after restoration")
        use("#port-tab-overview")
        use("#port-depart")
        wait(page, "flightReport().screen==='flying' && flightReport().tick>=40")
        state = page.evaluate("flightReport()")
        require(state["player"] == final and state["worldId"] == "aurelia" and
                state["career"]["from"] == "aurelia2" and state["combat"]["fitted"] == [9],
                "Restored ship, loadout or departure changed")
        report["restore"] = dict(freshContext=True, sameBytes=True, sha256=sha256(raw).hexdigest(),
                                 continued=state["tick"], world=state["worldId"])
        shot("continued")
