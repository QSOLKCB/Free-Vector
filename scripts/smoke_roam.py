# SPDX-License-Identifier: Apache-2.0
"""Enter the default Frontier sky and change the navigation target in flight."""
from smoke_explore import capture, require, wait, LOCKED
from smoke_living import enter


def roam(page, args, report):
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", args.quality)
    enter(page, "#done")
    enter(page, "#career")
    page.locator("#port-depart").wait_for(state="visible")
    require(page.input_value("#port-density") == "frontier", "Frontier default")
    initial = page.evaluate("flightReport().player")
    enter(page, "#port-depart")
    wait(page, LOCKED)
    for key in ("Space", "w", "Shift"):
        page.keyboard.down(key)
    try:
        wait(page, "flightReport().career.events.some(e=>e.kind==='bounty') || flightReport().screen!=='flying'", 90)
        r = page.evaluate("flightReport()")
        require(r["screen"] == "flying" and r["player"] == initial and not r["career"]["mission"] and
                r["combat"]["density"] == "frontier" and r["combat"]["airKills"] > 0 and
                r["career"]["pending"] >= 450, "Unbooked engagement did not earn a bounty")
        report["pending"] = {"tick": r["tick"], "credits": r["career"]["pending"],
                             "first": r["career"]["events"][0], "incomeSoFar": r["player"]["stats"]["earned"]}
        capture(page, args.out, report, "roam.jpg")
        page.keyboard.press("n")
        target = page.evaluate("flightReport().career.to")
        require(target == "yard", "Expected the next navigation marker")
        report["selected"] = target
        wait(page, "flightReport().screen==='port' && flightReport().player.rev===1", 240)
    finally:
        for key in ("Shift", "w", "Space"):
            page.keyboard.up(key)
    state = page.evaluate("flightReport()")
    pilot, action = state["player"], state["career"]["action"]
    report["action"] = action
    events = action["events"]
    ids = {e["id"] for e in events}
    amount = sum({"bounty": 450, "salvage": 320}[e["kind"]] for e in events)
    require(len(events) == len(ids) and report["pending"]["first"] in events and
            action["to"] == pilot["station"] == "outpost" and not action["proof"] and
            pilot["credits"] - initial["credits"] == amount and
            initial["markets"]["outpost"]["credits"] - pilot["markets"]["outpost"]["credits"] == amount and
            pilot["stats"]["missions"] == 0 and pilot["stats"]["bounties"] == action["kills"] > 0,
            "Wrong payment for physical arrival")
    report["paid"] = amount
    capture(page, args.out, report, "roam-paid.jpg")
