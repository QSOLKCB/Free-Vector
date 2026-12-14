# SPDX-License-Identifier: Apache-2.0
"""Optional single-contact patrol for the offline career browser harness."""
import math

from smoke_explore import capture, require, wait
from smoke_living import enter


def fly_patrol(page, args, report):
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", args.quality)
    enter(page, "#done")
    enter(page, "#career")
    enter(page, "#port-tab-contracts")
    enter(page, "#port-accept-3")
    wait(page, "flightReport().player?.mission?.kind==='patrol'")
    booked = page.evaluate("flightReport().player")
    job = report["job"] = booked["mission"]
    require(booked["stats"]["missions"] == 0 and job["to"] == "yard",
            "Expected fresh Courier Deck contract to Transfer Yard")
    page.select_option("#port-density", "peaceful")
    enter(page, "#port-depart")
    wait(page, "flightReport().screen==='flying'")

    # The ship launches on the booked heading. The incoming contact
    # approaches head on. Keep the original heading and use Pulse Cannon.
    page.keyboard.down("Space")
    try:
        wait(page, "flightReport().shots>0 || flightReport().career?.proof")
        engaged = page.evaluate("flightReport()")
        report["contact"] = {k: engaged[k] for k in ("tick", "pos", "shots", "shield")}
        capture(page, args.out, report, "patrol.jpg")
        wait(page, "flightReport().career?.proof || flightReport().screen!=='flying'", 90)
    finally:
        page.keyboard.up("Space")
    after = page.evaluate("flightReport()")
    require(after["screen"] == "flying" and after["combat"]["airKills"] == 1 and
            after["career"]["proof"] == job["id"] and not after["career"]["action"] and
            after["player"] == booked, "Expected one kill with payment still pending")
    report["intercept"] = {k: after[k] for k in ("tick", "pos", "shield")}
    page.keyboard.down("w")
    try:
        wait(page, "flightReport().screen!=='flying'", 180)
    finally:
        page.keyboard.up("w")
    wait(page, "flightReport().player.stats.missions===1", 20)
    final = page.evaluate("flightReport()")
    arrived = final["player"]
    report["dockAction"] = final["career"]["action"]
    report["arrival"] = {k: final[k] for k in ("tick", "pos", "shield")}
    require(final["screen"] == "port" and math.dist(final["pos"], [11400, 2270, -14130]) < 3 and
            arrived["station"] == job["to"] and arrived["stats"]["kills"] == 1 and
            arrived["stats"]["missions"] == 1 and arrived["credits"] == booked["credits"] + job["reward"]
            and not arrived["mission"], "Expected one payment at Transfer Yard")
    capture(page, args.out, report, "patrol-paid.jpg")
