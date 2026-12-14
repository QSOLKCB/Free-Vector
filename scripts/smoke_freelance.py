# SPDX-License-Identifier: Apache-2.0
"""Explore an unbooked route, dock and verify the same find after a reload."""
import hashlib
import json
import math

from smoke_explore import LOCKED, capture, require, wait
from smoke_living import enter

ORIGIN = [14540, 2270, -10700]
SITE = [10691.7, 2270, -9441.4]
DESTINATION = [1270, 2270, -6360]


def summary(player):
    fields = ("credits", "rev", "day", "station", "stats", "rep", "discoveries", "mission")
    data = json.dumps(player, sort_keys=True, separators=(",", ":"), allow_nan=False)
    return {k: player[k] for k in fields} | {"playerSha256": hashlib.sha256(data.encode()).hexdigest()}


def fly_freelance(page, args, report, observe):
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", args.quality)
    enter(page, "#done")
    enter(page, "#career")
    wait(page, "flightReport().player?.rev===0")
    first = page.evaluate("flightReport().player")
    report["start"] = summary(first)
    require(first["station"] == "pad" and not first["mission"] and not first["discoveries"],
            "Expected a fresh pilot with no job or charted sites")
    report["defaultDensity"] = page.input_value("#port-density")
    require(report["defaultDensity"] == "frontier", "Unexpected starting encounter density")
    enter(page, "#port-tab-intel")
    require(page.input_value("#port-source") == "pad", "Expected leads from Courier Deck")
    capture(page, args.out, report, "rumours.jpg")
    enter(page, "#port-tab-overview")
    page.select_option("#port-destination", "reach")
    page.select_option("#port-density", "peaceful")
    page.evaluate(observe)
    enter(page, "#port-depart")
    wait(page, LOCKED + " && !!courierTrace.start")
    report["survey"] = "western-shelf"
    expected = [{"kind": "survey", "id": "v1/0/survey/western-shelf"}]
    page.keyboard.down("w")
    try:
        # Stop short of the actual collection radius for the approach view.
        wait(page, "courierTrace.end.pos[0] < 11500 || flightReport().screen!=='flying'", 240)
        near = page.evaluate("flightReport()")
        require(near["screen"] == "flying" and near["mode"] == "career" and
                near["career"]["to"] == "reach" and near["player"] == first and
                not near["career"]["events"] and math.dist(near["pos"], SITE) > 180,
                "Expected unpaid approach to the Western Shelf")
        report["approach"] = {k: near[k] for k in ("pos", "tick", "ruleset", "quality")}
        capture(page, args.out, report, "survey.jpg")
        wait(page, "courierTrace.pending || flightReport().screen!=='flying'", 90)
        scan = page.evaluate("courierTrace.pending")
        require(scan and scan["screen"] == "flying" and scan["player"] == first and
                scan["events"] == expected and scan["credits"] == 1100 and not scan["action"] and
                math.dist(scan["pos"], SITE) <= 180.001, "Wrong site or early payment")
        report["pending"] = {k: scan[k] for k in ("tick", "pos", "events", "credits")}
        capture(page, args.out, report, "discovered.jpg")
        wait(page, "flightReport().screen!=='flying'", 420)
    finally:
        page.keyboard.up("w")

    wait(page, "flightReport().player?.rev===1 && courierTrace.end.status==='won'")
    end = page.evaluate("flightReport()")
    arrived = end["player"]
    report["arrival"] = {k: end[k] for k in ("tick", "pos", "status")}
    report["arrived"] = summary(arrived)
    trace = report["trace"] = page.evaluate("courierTrace")
    del trace["pending"]
    action = report["dockAction"] = end["career"]["action"]
    require(end["screen"] == "port" and arrived["station"] == "reach" and
            trace["samples"] > 20 and not trace["discontinuities"] and
            math.dist(trace["start"]["pos"], ORIGIN) < 200 and math.dist(end["pos"], DESTINATION) < 3 and
            not action["proof"] and action["events"] == expected, "Missing unbooked arrival at Reach")
    require(arrived["discoveries"] == [report["survey"]] and arrived["stats"]["surveys"] == 1 and
            arrived["stats"]["missions"] == 0 and arrived["credits"] - first["credits"] == 1100 and
            first["markets"]["reach"]["credits"] - arrived["markets"]["reach"]["credits"] == 1100 and
            arrived["rep"]["reach"] - first["rep"]["reach"] == 4, "Discovery payment mismatch")

    page.reload()
    enter(page, "#career")
    wait(page, "flightReport().player?.rev===1")
    restored = page.evaluate("flightReport().player")
    report["reloaded"] = summary(restored)
    require(restored == arrived, "Discovery was lost or paid again after reload")
    enter(page, "#port-tab-log")
    capture(page, args.out, report, "freelance-paid.jpg")
