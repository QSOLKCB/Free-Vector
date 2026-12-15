"""Link the reviewed ZIP to the career, flights and replay of each generation."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
from itertools import combinations
import json
import math
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from package_offline import ROOT, build, verify_archive
from qualify_jump import (FOLDER as JUMP, accepted_helm, jump_record,
                          verify_helm_tools)
from qualify_sovereignty import (FOLDER as CAMPAIGN,
                                 accepted_jump, campaign_record, fingerprint, verify_jump_tools)
from qualify_spectacle import (FOLDER as SPECTACLE,
                               accepted_campaign, spectacle_record, verify_campaign_tools)
from qualify_observatory import (FOLDER as OBSERVATORY,
                                 accepted_spectacle, observatory_record, verify_spectacle_tools)

from qualify_release import (FOLDER as RELEASE, accepted_observatory, release_record,
                             verify_observatory_tools, verify_release_tools)
from qualify_merchant import (FOLDER as MERCHANT, accepted_release, merchant_record,
                              verify_merchant_tools)
from qualify_enterprise import (FOLDER as ENTERPRISE, HISTORY, PACKAGE, REVIEW, accepted_merchant,
                                enterprise_record)

PREVIOUS = ROOT / "evidence" / "fv-002"
ARMOURY = ROOT / "evidence" / "fv-003"
EVIDENCE = ROOT / "evidence" / "fv-004"
UNDER = ROOT / "evidence" / "fv-005"
PILOT = ROOT / "evidence" / "fv-005b"
UNIVERSAL = ROOT / "evidence" / "fv-005c"
SHIPYARD = ROOT / "evidence" / "fv-005d"
HORIZONS = ROOT / "evidence" / "fv-006"
NETWORK = ROOT / "evidence" / "fv-006b"
CAPITAL = ROOT / "evidence" / "fv-006c"
PROSPECTOR = ROOT / "evidence" / "fv-006d"
HELM = ROOT / "evidence" / "fv-006d-hf1"
ASCENSION = ROOT / "evidence" / "fv-006a"
SKIES = ROOT / "evidence" / "planetary-skies"
FRONTIER = ROOT / "evidence" / "fv-004b"
HISTORICAL_BENCHMARKS = {"warzone-benchmark", "combat-benchmark"}
# Keep historical capture verification separate from the candidate reports.
# All four of these workloads also fly the current ZIP in the CI browser jobs.
ARCHIVED = {"armoury", "sorties", "cascade", "expedition"}


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def evidence_manifest(folder):
    return {f.relative_to(folder).as_posix(): sha(f) for f in sorted(folder.rglob("*")) if f.is_file()}


def verify_baseline():
    # The detached receipt predates owner playtesting. The decision lives in baseline.json.
    base = json.loads((PILOT / "baseline.json").read_bytes())
    path = PILOT / "FV-005-Review.json"
    require(sha(path) == base["receiptSha256"] ==
            "09c121654ef59dc4b66bbeb3414ef286a5e8c18f1449877f198d7a6f4344c541", "FV-005 review receipt")
    review = json.loads(path.read_bytes())
    require(base["decision"] == "PASS" and
            base["merge"] == "13cd20cbc84bc8e9a272564cfdde15f4ecc885cd" and
            base["candidate"] == review["commit"] and base["tree"] == review["tree"] and
            base["zipSha256"] == review["zipSha256"] and
            base["ownerResults"]["testsPassed"] == 247 and base["ownerResults"]["failures"] == 0,
            "FV-005 approved identity")
    require(review["evidence"] == evidence_manifest(UNDER), "FV-005 historical evidence changed")
    require((UNDER / (review["archive"] + ".sha256")).read_text() ==
            f'{review["zipSha256"]}  {review["archive"]}\n', "FV-005 checksum")
    return review["zipSha256"]


def verify_pilot_history():
    # Pin the pre-update capture set without changing the original review decision.
    path = SKIES / "FV-005B-Review.json"
    require(sha(path) == "4ebd430a09fc62818ba122a5e06e7127002e726f0f5439c959dfea421fdde1d9",
            "Original Independent Pilot review receipt")
    review = json.loads(path.read_bytes())
    require(review["evidence"] == evidence_manifest(PILOT), "FV-005B historical evidence changed")
    require((PILOT / (review["archive"] + ".sha256")).read_text() ==
            f'{review["zipSha256"]}  {review["archive"]}\n', "FV-005B checksum")
    return review["zipSha256"]


def pilot_capture(digest, run, shots, folder=None):
    if folder is None:
        folder = SHIPYARD / run
    r = json.loads((folder / f"{run}.json").read_bytes())
    require(r["status"] == "PASS" and r["offline"] and r["zipSha256"] == digest and
            not r["errors"] and not r["unexpectedRequests"], "Offline Independent Pilot " + run)
    require(set(r["screenshots"]) == {name + ".jpg" for name in shots}, run + " captures")
    for name, expected in r["screenshots"].items():
        require(sha(folder / name) == expected, name)
    return r


def verify_planets(digest):
    ports = {"pad", "outpost", "yard", "reach", "pool", "magma", "ruin"}
    r = pilot_capture(digest, "planets", ports | {"concourse"}, SHIPYARD)
    require(set(r["worlds"]) == ports and len(set(r["screenshots"].values())) == len(ports) + 1,
            "Missing planet or repeated capture")
    for port, flight in r["worlds"].items():
        require(flight["planet"] == port and flight["from"] in ports - {port} and flight["tick"] > 0,
                "Unexpected destination for " + port)
        for field in ("sky", "terrain"):
            rgb = flight[field]
            require(len(rgb) == 3 and all(0 <= channel <= 255 for channel in rgb), port + " " + field)
    # Compare every pair in this exact set of captured images. The bound
    # catches a reused colour treatment. It is no test of human preference.
    for field in ("sky", "terrain"):
        differences = [math.dist(a[field], b[field]) for a, b in combinations(r["worlds"].values(), 2)]
        require(min(differences) > 10, f"Indistinct {field} captures")
    require(r["reroute"]["planet"] == "outpost" and r["reroute"]["to"] == "yard",
            "Changing a bearing changed the planet")
    require(r["legacy"]["mode"] == "free" and r["legacy"]["planet"] is None,
            "Career sky leaked into Free Flight")


def verify_pilot(digest):
    r = pilot_capture(digest, "career", {"courier-deck", "market", "contracts", "approach",
                                         "meridian", "shipyard", "outfit", "log"})
    points, job, action = r["checkpoints"], r["job"], r["dockAction"]
    stages = ("start", "bought", "accepted", "delivered", "sold", "tradedIn")
    start, paid, booked, docked, sold, traded = (points[k] for k in stages)
    require([points[k]["rev"] for k in stages] == list(range(len(stages))) and
            points["returned"] == booked and points["reloaded"] == traded, "Abandoned or reloaded career")
    require(sold["hull"] == "kestrel" and traded["hull"] == "swift" and
            sold["credits"] - traded["credits"] == 4150 and traded["credits"] >= 0, "Shipyard trade-in")
    require(job["kind"] == "courier" and job["from"] == start["station"] == booked["station"] == "pad" and
            job["to"] == action["to"] == docked["station"] == "outpost" and
            job["id"] and action["proof"] == booked["missionId"] == job["id"] and not docked["missionId"] and
            docked["day"] == booked["day"] + 1 and docked["stats"]["missions"] == sold["stats"]["missions"] == 1 and
            docked["credits"] - booked["credits"] == job["reward"] > 0, "Courier settlement")
    require(start["credits"] > paid["credits"] == booked["credits"] and
            paid["cargo"] == booked["cargo"] == docked["cargo"] and paid["cargo"]["machinery"] == 1 and
            not sold["cargo"].get("machinery") and
            sold["credits"] - start["credits"] - job["reward"] == r["tradeProfit"] > 0, "Career trade")
    trace, approach = r["trace"], r["approach"]
    require(approach["ruleset"] == 8 and trace["samples"] > 12 and trace["discontinuities"] == 0 and
            action["type"] == "flight" and action["lost"] is False and
            trace["start"]["tick"] < approach["tick"] < trace["end"]["tick"] == action["ticks"] and
            trace["start"]["pos"][2] > -11200 and -17020 < trace["end"]["pos"][2] <= -17000 and
            trace["end"]["status"] == "won", "Continuous Meridian flight")

    patrol = pilot_capture(digest, "patrol", {"patrol", "patrol-paid"})
    job, action, arrival = patrol["job"], patrol["dockAction"], patrol["arrival"]
    require(job["kind"] == "patrol" and job["from"] == "pad" and job["to"] == action["to"] == "yard" and
            job["id"] and action["proof"] == job["id"] and job["reward"] > 0 and
            action["type"] == "flight" and action["lost"] is False and action["kills"] == 1 and
            0 < patrol["contact"]["tick"] <= patrol["intercept"]["tick"] < arrival["tick"] == action["ticks"] and
            math.dist(arrival["pos"], [11400, 2270, -14130]) < 3, "Patrol intercept and Transfer Yard arrival")

    backup = pilot_capture(digest, "backup", set())["backup"]
    require(backup["closedDialogIgnored"] and backup["identicalRestore"] and backup["tamperedBalance"] == "rejected"
            and backup["reset"] and backup["revisions"] == 1 and len(backup["sha256"]) == 64,
            "Pilot backup and restore")

    freelance = pilot_capture(digest, "freelance", {"rumours", "survey", "discovered", "freelance-paid"})
    old, new, pending = (freelance[k] for k in ("start", "arrived", "pending"))
    expected = [{"id": "v1/0/survey/western-shelf", "kind": "survey"}]
    require(freelance["defaultDensity"] == "frontier" and old["station"] == "pad" and
            new["station"] == "reach" and not old["mission"] and not new["mission"] and
            old["rev"] == 0 and new["rev"] == 1 and new["stats"]["missions"] == 0 and
            new["credits"] - old["credits"] == pending["credits"] == 1100 and
            new["rep"]["reach"] - old["rep"]["reach"] == 4 and
            pending["events"] == freelance["dockAction"]["events"] == expected and
            new["discoveries"] == ["western-shelf"] and new == freelance["reloaded"] and
            freelance["approach"]["tick"] < pending["tick"] < freelance["arrival"]["tick"] and
            not freelance["trace"]["discontinuities"], "Unbooked survey and persistence")
    reference = (PILOT / "free-flight.json").read_bytes()
    require(sha(PILOT / "free-flight.json") == "9c695480521b5960f926480408ff1ca505ce389548604090414cccfac77cc85b" and
            subprocess.check_output(["bun", "scripts/free-flight-contract.js"], cwd=ROOT) == reference,
            "FV-005 Free Flight differs")

    roam = pilot_capture(digest, "roam", {"roam", "roam-paid"})
    order = roam["action"]
    events = order["events"]
    require(roam["selected"] == "yard" and order["to"] == "outpost" and
            order["proof"] is None and roam["pending"]["incomeSoFar"] == 0 and
            roam["pending"]["first"] in events and len({e["id"] for e in events}) == len(events) and
            sum(e["kind"] == "bounty" for e in events) == order["kills"] > 0 and
            roam["paid"] == sum({"bounty": 450, "salvage": 320}[e["kind"]] for e in events),
            "Open hunt settlement or change of course")
    require(subprocess.check_output(["bun", "scripts/logbook-endurance.js"], cwd=ROOT) ==
            (PILOT / "logbook.json").read_bytes(), "Logbook boundary changed")
    voyage = (PILOT / "voyage.json").read_bytes()
    require(subprocess.check_output(["bun", "scripts/career-voyage.js"], cwd=ROOT) == voyage,
            "Independent career voyage differs")
    path = PILOT / "economy.json"
    eco = json.loads(path.read_bytes())
    require(eco["format"] == "free-vector.economy.v1" and eco["status"] == "PASS" and not eco["failures"] and
            eco["seeds"] >= 1000 and eco["enduranceDays"] >= 1000 and len(eco["sha256"]) == 64 and
            all(eco[k] > 0 for k in ("transactions", "refusals", "contracts", "prices", "dispatches", "deliveries")),
            "Economy coverage")
    require(subprocess.check_output(["bun", "scripts/economy-corpus.js"], cwd=ROOT) == path.read_bytes(),
            "Economy corpus differs")


def verify_atmosphere(historic, extended):
    baseline = json.loads((FRONTIER / "baseline.json").read_bytes())
    require(baseline["decision"] == "ACCEPTED BASELINE" and
            baseline["merge"] == "22f44d5f0c05e579b1d35471a111dd627fc08370" and
            baseline["candidate"] == "7ec5a5eedd639ead623382733ac6b34a839824f9" and
            baseline["tree"] == "ad68dbb1a54594ac18542e778c0ce4d5e3d7a584" and
            baseline["zipSha256"] == historic == "07f2ccd21ed29418e1682e0b87ad9d36498daf8e6ecb90efb890a795678963d6",
            "FV-004 authorised baseline")
    v = json.loads((FRONTIER / "vertical.json").read_bytes())
    require(v["status"] == "PASS" and v["baseline"] == baseline["merge"] and
            v["endurance"]["ticks"] == 72000 and v["endurance"]["roundTrips"] > 0 and
            v["endurance"]["bands"]["upper"]["fireAtPilot"] > 0, "Vertical endurance")
    for name in ("reference", "referenceCloud", "referenceUpper", "surface", "cloud", "upper"):
        r = v[name]
        require(r["routes"] == r["nearByTen"] == r["attacked"] == 15 and r["playerAirHits"] and
                r["forward"]["latestFirst"] <= 1200 and
                r["forward"]["longest"] <= v["accepted"]["forward"]["longest"], name)
    if extended:
        require(subprocess.check_output(["bun", "scripts/vertical-observatory.js"], cwd=ROOT) ==
                (FRONTIER / "vertical.json").read_bytes(), "Vertical encounters differ")
    velocity = json.loads((FRONTIER / "velocity.json").read_bytes())
    require(velocity["status"] == "PASS" and velocity["speeds"] == 1471 and velocity["max"] == 800 and
            velocity["hullSweeps"] and velocity["playerShots"] and velocity["hostileShots"], "Speed corpus")


def verify_crossings(report):
    flights = report["flights"]
    climb = flights["crossing"]
    require(climb["peakSpeed"] > 620 and climb["peakAltitude"] >= 5900 and
            [p["air"]["band"] for p in climb["bands"]] ==
            ["surface", "cloud", "above", "upper", "above", "cloud", "surface"], "Cloud crossing")
    for key, n in (("cloudbreak", 9), ("cavern", 7)):
        r = flights[key]
        require(r["end"]["status"] == "won" and
                [g["progress"] for g in r["gates"]] == list(range(1, n+1)), key)
    for key in ("cloud", "upper", "custom"):
        r = flights[key]
        require(r["shots"] and r["hostiles"] and 0 < r["firstAttack"]["tick"] <= 1200 and
                r["start"]["air"]["band"] == ("cloud" if key == "cloud" else "upper"), key)
    for r in flights.values():
        require(r["start"]["ruleset"] == 5 and r["maxTicks"] <= 30 and r["maxStep"] <= 200.00001
                and not r.get("error"), "Atmospheric continuity")


def verify_clearance(flights):
    # Check armed identities independently of the mission denominator.
    minimum = {"stage2": (2, 3), "stage3": (3, 0), "stage5": (3, 0),
               "ground": (2, 3), "guardian": (3, 0), "story": (3, 1)}
    for scene, (air, posts) in minimum.items():
        run = flights[scene]
        end = run["end"]
        roster = end["defenders"]
        ids = {t["id"] for t in roster}
        require(run["launch"]["ruleset"] == 5 and end["status"] == "won" and
                not end["pending"] and ids == set(end["observed"]) and
                end["destroyed"] == end["total"] == len(ids) == len(roster) and
                sum(t["air"] for t in roster) >= air and
                sum(bool(t.get("role")) for t in roster) >= posts and
                all(t["required"] and t["state"] == "dead" and t["hp"] == 0 and
                    0 < t["deadTick"] <= end["tick"] - 85 for t in roster),
                "Surviving or unaccounted defender in " + scene)


def verify_underworld(current, historic, extended):
    def report(name):
        return json.loads((UNDER / (name + ".json")).read_bytes())

    base = report("baseline")
    require(base["decision"] == "PASS" and
            base["merge"] == "5a186c54e6371411f45827d7203e647fa2a36512" and
            base["candidate"] == "18717b990624b81e87e6b25f9cc4c46a0ff8a522" and
            base["tree"] == "70d0823299795093e9a173a3ca2b41aa2e719ee5" and
            base["zipSha256"] == historic ==
            "604fc7268dbd562b01f7a8faf6bef8f32a8d04c316fa47e90f8d9ace41d16dee", "FV-004B identity")
    for key in ("free", "living", "warzone", "lab"):
        name = key + "-gpu.json"
        file = UNDER / "fv-004b-hardware" / name
        require(sha(file) == base["hardware"][name], name)
        data = json.loads(file.read_bytes())
        require(data["zipSha256"] == historic and data["mean60Fps"] ==
                ("PASS" if key in ("warzone", "lab") else "FAIL"), name)
    geo = report("depths")
    require(geo["status"] == "PASS" and not geo["failures"] and geo["layouts"] == 5000
            and geo["comparisons"] >= 1000 and geo["blockedControls"] >= 1000
            and geo["traversals"] >= 1000 and len(geo["portals"]) == 11
            and all(p["inbound"] and p["outbound"] for p in geo["portals"].values()), "Physical portals")
    endurance = report("deep-endurance")
    require(endurance["status"] == "PASS" and endurance["restart"]["cycles"] >= 1000
            and endurance["orbit"]["ticks"] >= 108000 and len(endurance["flights"]) == 5,
            "Underground endurance")
    replay = report("deep-replay")
    flights = replay["flights"]
    require(replay["schedules"] == [24, 165] and len(flights) ==
            len({r["trace"]["options"]["scenario"] for r in flights}) == 19, "Underworld roster")
    for r in flights:
        result = r["result"]
        ledger = result["ledger"]
        require(r["trace"]["ruleset"] == 6 and result["status"] == "won"
                and ledger and len(set(ledger)) == len(ledger), "Individual objective identity")
    if extended:
        require(subprocess.check_output(["bun", "scripts/turning-clearance.js"], cwd=ROOT) ==
                (UNDER / "turns.json").read_bytes(), "Different turning distances")
        for name in ("depths", "depth-turns", "deep-endurance", "deep-replay"):
            require(subprocess.check_output(["bun", f"scripts/{name}.js"], cwd=ROOT) ==
                    (UNDER / f"{name}.json").read_bytes(), f"Different {name} receipt")

    audio = json.loads((PROSPECTOR / "depth-audio.json").read_bytes())
    require(audio["status"] == "PASS" and audio["transitions"] >= 1000 and not audio["errors"]
            and audio["sourceSha256"] == sha(ROOT / "src/audio.js"), "Interior acoustics")
    browser = report("underworld")
    require(browser["status"] == "PASS" and browser["offline"] and browser["zipSha256"] == current
            and not browser["errors"] and not browser["unexpectedRequests"], "Packaged underground flight")
    required = {"industry-entry.jpg", "industry-fight.jpg", "industry-complete.jpg", "reactor-alarm.jpg",
                "reactor-complete.jpg", "guardian-critical.jpg", "glass-daylight.jpg", "rift-tunnel.jpg",
                "verdant-tunnel.jpg", "facility-map.jpg"}
    require(required.issubset(browser["screenshots"]), "Missing flight captures")
    for file, digest in browser["screenshots"].items():
        require(sha(UNDER / file) == digest, file)
    chart = report("chart/chart")
    require(chart["status"] == "PASS" and not chart["errors"] and chart["offline"]
            and chart["zipSha256"] == current and chart["waypoint"]["node"] == "exit"
            and set(chart["screenshots"]) == {"cut.jpg", "surface.jpg", "facility.jpg"}, "Facility chart")
    for file, digest in chart["screenshots"].items():
        require(sha(UNDER / "chart" / file) == digest, file)
    for name in ("industry", "reactor", "guardian", "rift", "glass", "verdant"):
        flight = browser["flights"][name]
        require(flight["end"]["under"]["region"] and flight["frames"] > 0, name)
        if name in ("industry", "reactor"):
            require([t["inside"] for t in flight["transitions"]] == [False, True, False]
                    and flight["insideShots"] and flight["insideKills"] and
                    flight["end"]["status"] == "won", name)
        if name == "reactor":
            require(flight["alarm"], "Reactor siren")
        if name == "guardian":
            require(flight["end"]["status"] == "won" and flight["end"]["kills"] == 5, name)


def verify_skies_history():
    receipt = UNIVERSAL / "Planetary-Skies-Review.json"
    base = json.loads((UNIVERSAL / "baseline.json").read_bytes())
    review = json.loads(receipt.read_bytes())
    require(sha(receipt) == base["receiptSha256"] ==
            "4ed0a5c83271c87c026d9629fc30248bb85b9a166b3d42e50c99b169af7b93e9" and
            base["decision"] == "PASS" and base["merge"] == "c24029942900484a24a5c437843668a4a60e87b0" and
            base["candidate"] == review["commit"] == "eed0b4873fd808f3cc22c5ad566abfa17f112cac" and
            base["tree"] == review["tree"] == "185d48fdeb30a9e333c031a5de15be4480bf6e86" and
            base["zipSha256"] == review["zipSha256"] and review["extended"], "Independent Pilot acceptance")
    require(review["evidence"] == evidence_manifest(SKIES), "Planetary skies evidence changed")
    return review["zipSha256"]


def verify_controllers(current):
    gamepad = pilot_capture(current, "universal", {"devices", "market", "flight", "chart", "confirm", "logbook"})
    c = gamepad["checkpoints"]
    stages = ("registered", "bought", "booked", "delivered", "sold", "traded", "equipped")
    require([c[s]["rev"] for s in stages] == list(range(7)) and
            [c[s]["credits"] for s in stages] == [2500, 2294, 2294, 4174, 5164, 1014, 264] and
            c["reset"] == c["registered"] and
            c["equipped"] == c["restored"] == c["reloaded"] and c["restored"]["hull"] == "swift" and
            c["equipped"]["equipment"] == ["fusion", "ion"] and gamepad["logbook"]["uniqueReceipts"] == 6 and
            gamepad["logbook"]["identicalRestore"], "Controller transactions or backup")
    t, trace, dock = gamepad["transitions"], gamepad["trace"], gamepad["dockAction"]
    require(gamepad["physical"] == "NOT RUN" and t["heldBuyRevision"] == 1 and t["heldArrivalRevision"] == 3 and
            t["launch"]["shots"] == 0 and gamepad["map"]["waypoint"] and
            gamepad["flight"]["shots"] > 0 and gamepad["flight"]["boosting"] and
            trace["samples"] > 12 and trace["discontinuities"] == 0 and
            trace["end"]["tick"] == dock["ticks"] and trace["end"]["status"] == "won" and
            dock["proof"] == c["booked"]["mission"] == gamepad["job"]["id"] and
            dock["to"] == c["delivered"]["station"] == "outpost", "Controller flight or gate")
    rig = pilot_capture(current, "rig", {"buttons", "calibration", "rig-flight"})
    p = rig["profile"]
    require(rig["physical"] == "NOT RUN" and p["malformed"] == "rejected" and p["restored"] and
            p["devices"] == 3 and p["pedalOutput"] == .25 and rig["flight"]["cockpit"] and
            abs(rig["flight"]["q"][1]) > .01 and rig["flight"]["throttle"] == 1 and
            rig["reconnect"]["heldShots"] == 0 < rig["reconnect"]["freshShots"], "Rig input profile")
    before = json.loads((UNIVERSAL / "transition-before.json").read_bytes())
    after = json.loads((UNIVERSAL / "transition-after.json").read_bytes())
    require(before == dict(tapBetweenTicks=False, wasFiring=True, pauseOnAttach=True, replacementHeldFire=True)
            and after == dict(tapBetweenTicks=True, wasFiring=True, pauseOnAttach=False, replacementHeldFire=False),
            "Transition counterexamples")
    for script, name in (("input-transition", "transition-after"), ("input-equivalence", "input-history")):
        require(subprocess.check_output(["bun", f"scripts/{script}.js"], cwd=ROOT) ==
                (UNIVERSAL / f"{name}.json").read_bytes(), "Controller qualification differs " + name)


def verify_universal_history():
    receipt = SHIPYARD / "FV-005C-Review.json"
    base = json.loads((SHIPYARD / "baseline.json").read_bytes())
    review = json.loads(receipt.read_bytes())
    require(sha(receipt) == base["receiptSha256"] ==
            "84815145beff26ad6c97b20bccfeeb867d0a1f114ee9a32701388bafe6fad715" and
            base["decision"] == "PASS" and base["merge"] == "e688138aaec0067c8d4545cde40063645b95e86e" and
            base["candidate"] == review["commit"] == "5a7e8a1dc2722511bd4f5090e2c51d3cc6348ce4" and
            base["tree"] == review["tree"] == "fe900271ef2a751e57fd9567870d0b310217bee5" and
            base["zipSha256"] == review["zipSha256"] ==
            "a21c2ac0761e35620e70b053055db7873905c4c940aa4edcec3ada497d0000f3" and review["extended"],
            "Universal Pilot acceptance")
    require(review["evidence"] == evidence_manifest(UNIVERSAL), "Universal Pilot evidence changed")
    return review["zipSha256"]


def verify_shipyard_history():
    receipt = HORIZONS / "FV-005D-Review.json"
    base = json.loads((HORIZONS / "baseline.json").read_bytes())
    review = json.loads(receipt.read_bytes())
    require(sha(receipt) == base["receiptSha256"] ==
            "c1d8efc4f3ccbb37c634106404725a8e61e06894eccc88f36167ac5b491649d2" and
            base["decision"] == "PASS" and base["merge"] == "b544a6d6b2c5185b31b6b35fd7a4d416741cd772" and
            base["candidate"] == review["commit"] == "91ad98aceefb3e6382f213c797debb77fdd29695" and
            base["tree"] == review["tree"] == "f7ae7f56cd87636b66a705aaa7809baa3f5f586b" and
            base["zipSha256"] == review["zipSha256"] ==
            "132ad85645f4434a83be875e73f768b55c9456441d83cf638a3964b357745a51" and review["extended"],
            "Shipyard acceptance")
    require(review["evidence"] == evidence_manifest(SHIPYARD), "Shipyard evidence changed")
    return review["zipSha256"]


def verify_shipyard(current, extended):
    qualification = json.loads((SHIPYARD / "qualification.json").read_bytes())
    reference = qualification["reference"]
    require(qualification["status"] == "PASS" and qualification["zipSha256"] == current and
            qualification["bun"]["failed"] == 0 and qualification["bun"]["passed"] >= 326 and
            reference["source"] == "e688138aaec0067c8d4545cde40063645b95e86e" and
            reference["sha256"] == sha(PILOT / "free-flight.json") and reference["identical"] and
            reference["inputHash"] == sha(UNIVERSAL / "input-history.json"), "Shipyard regression record")
    hulls = set("kestrel swift atlas peregrine nomad vindicator spectre leviathan wraith sovereign".split())
    captures = set("hangar incompatible lumen flight recovery arrival shield logbook continued".split())
    trial = pilot_capture(current, "shipyard", hulls | captures)
    c = trial["checkpoints"]
    require(set(trial["previews"]) == hulls and len(set(trial["turntable"])) == 2 and
            trial["migration"]["sourceSha256"] == trial["source"]["sha256"] and
            trial["migration"]["through"] == 21 and trial["rejection"]["unchanged"] and
            [c[k]["credits"] for k in ("migrated", "purchased", "fitted")] == [37180, 14180, 10580] and
            c["restored"] == c["reloaded"] == c["upgraded"] and c["upgraded"]["hull"] == "peregrine" and
            c["upgraded"]["equipment"] == ["flare", "prism", "screen"] and
            len(trial["orders"]) == len({r["id"] for r in trial["orders"]}) == 9 and
            trial["logbook"]["identicalRestore"] and trial["logbook"]["preservedSource"] and
            not trial["trace"]["discontinuities"] and trial["dockAction"]["kills"] > 0 and
            trial["continued"]["tick"] > 0 and trial["continued"]["shield"] == 125 and
            trial["continued"]["fitted"] == [9, 8] and trial["physical"] == "NOT RUN" and
            trial["engagement"]["secondary"] == 9 and trial["engagement"]["ammo"] < 48 and
            any(e["id"].endswith("/prism-case") for e in trial["dockAction"]["events"]),
            "Shipyard controller flight, settlement and restoration")
    names = {"prism-fan", "lumen-thread", "flux-breaker", "chorus-swarm", "nova-bloom", "echo-prism"}
    lab = pilot_capture(current, "shipyard-range", names, SHIPYARD / "range")
    require(set(lab["weapons"]) == names and {w["id"] for w in lab["weapons"].values()} == set(range(8, 14))
            and all(w["projectorHP"][0] < 200 and w["observedTick"] > w["tick"] for w in lab["weapons"].values()),
            "Shipyard range")
    corpus = json.loads((SHIPYARD / "corpus.json").read_bytes())
    require(corpus["status"] == "PASS" and corpus["completed"] >= 1000 and corpus["matrix"] == 260 and
            not corpus["failures"] and corpus["sealed"] >= 1000, "Fleet corpus")
    fleet = json.loads((SHIPYARD / "fleet-flight.json").read_bytes())
    flights = fleet["patrols"]
    returns = fleet["recoveries"]
    require({f["hull"] for f in flights} == hulls and all(f["altitude"] > 5200 and f["kills"] > 0 for f in flights)
            and len({f["id"] for f in returns}) == 10 and {f["hull"] for f in returns if f["branch"]} == hulls
            and all(f["found"] < f["docked"] for f in returns) and not fleet["counterexample"]["settled"],
            "Fleet flight or recovery")
    if extended:
        for script, receipt in (("shipyard-corpus", "corpus"), ("fleet-flight", "fleet-flight"),
                                ("fleet-progression", "progression"), ("fleet-endurance", "fleet-endurance")):
            require(subprocess.check_output(["bun", f"scripts/{script}.js"], cwd=ROOT) ==
                    (SHIPYARD / f"{receipt}.json").read_bytes(), "Different fleet receipt " + receipt)
        fixture = subprocess.check_output(["bun", "scripts/shipyard-fixture.js"], cwd=ROOT).rstrip()
        require(hashlib.sha256(fixture).hexdigest() == trial["source"]["sha256"], "v1 fixture differs")


def verify_horizons(digest, previous, extended):
    worlds = {"cinder", "iskra", "vesper", "aurelia", "pelagos", "brimstone", "noctis"}

    def read(stem):
        return json.loads((HORIZONS / (stem + ".json")).read_bytes())

    q = read("qualification")
    require(q["status"] == "PASS" and q["zipSha256"] == digest and q["bun"]["passed"] >= 364 and
            q["bun"]["failed"] == 0 and q["pythonPassed"] == 2 and q["reference"]["identical"] and
            q["reference"]["sha256"] == sha(PILOT / "free-flight.json") and
            q["reference"]["inputHash"] == sha(UNIVERSAL / "input-history.json"), "Alien Horizons qualification")
    for index, old in enumerate(previous, 1):
        upgrade = pilot_capture(digest, "upgrade", {"chart", "cockpit"}, HORIZONS / f"upgrade{index}")
        change = upgrade["migration"]
        require(upgrade["originalDownload"] and upgrade["unchangedBooking"] and upgrade["previous"] == old and
                change["source"] == ("fv.independent.v2" if index == 4 else "fv.independent.v1") and
                change["sourceSha256"] == upgrade["priorLogSha256"] and change["through"] == 2 and
                len(change["stateSha256"]) == 64, f"v0.5.{index} → Alien Horizons")

    geography, ledger, flight = read("geography"), read("ledger"), read("flight")
    require(geography["status"] == "PASS" and geography["cases"] >= 1000 and geography["rayComparisons"] >= 1000
            and {w["generation"] for w in geography["worlds"]} == {"surface:v1/"+k for k in worlds}
            and len({w["profile"]["terrainSha256"] for w in geography["worlds"]}) == 7, "Planet diversity")
    require(ledger["status"] == "PASS" and ledger["seeds"] >= 1000 and ledger["transfers"] >= 1000
            and not ledger["failures"] and ledger["refusals"] >= 1000, "Galactic accounting")
    require(flight["hz"] == 120 and set(flight["worlds"]) == worlds, "Local flight coverage")
    for key, planet in flight["worlds"].items():
        lanes = planet["lanes"]
        require(len(lanes) == (42 if key == "cinder" else 60) and
                len({tuple(leg[:3]) for leg in lanes}) == len(lanes) and
                all(leg[3] > 0 and leg[4] > 0 and leg[6] <= 180 for leg in lanes), key + " gate coverage")
        if key == "cinder":
            continue
        require(len(set(planet["discovered"])) == 8 and all(s.startswith(key+"-") for s in planet["discovered"])
                and len({e["hull"] for e in planet["tunnels"]}) == 10 and
                len({e["hull"] for e in planet["patrols"] if e["upper"]}) == 10 and
                all(e["bounties"] and e["hits"] and e["threats"] for e in planet["patrols"]), key + " activities")

    descents = pilot_capture(digest, "surfaces", worlds - {"cinder"}, HORIZONS / "surfaces")
    require(set(descents["descents"]) == worlds - {"cinder"} and
            all(r["pos"][1] < 2260 and r["clearance"] > 0 and r["quality"] == "classic"
                for r in descents["descents"].values()), "Remote surface approaches")
    survey = pilot_capture(digest, "planets", worlds | {"concourse"}, HORIZONS)
    require(set(survey["worlds"]) == worlds and survey["legacy"] == {"mode": "free", "planet": None} and
            survey["reroute"]["worldId"] == "cinder", "Seven playable planetary routes")
    for key, r in survey["worlds"].items():
        require(r["to"] == ("outpost" if key == "cinder" else key+"2") and r["ticks"] > r["tick"] > 0 and
                r["clearance"] > 0 and len(r["frameMs"]) == 15 and r["resources"]["calls"] > 0, key+" approach")
    trial = pilot_capture(digest, "horizons", set("engagement system transfer frost trade specialist suns continued".split()),
                          HORIZONS / "horizons")
    c, legs = trial["checkpoints"], trial["legs"]
    require(trial["physical"] == "NOT RUN" and trial["restore"]["freshContext"] and trial["restore"]["sameBytes"]
            and trial["restore"]["continued"] >= 40 and c["aurelia2"] == c["restored"]
            and c["restored"]["equipment"] == ["flare","radiator"] and "iskra-relay" in c["iskra2"]["discoveries"]
            and len({e["id"] for e in trial["orders"]}) == 8 and c["restored"]["rev"] == 33 and
            c["restored"]["hangar"] == c["migrated"]["hangar"] and c["restored"]["locker"] == c["migrated"]["locker"]
            and c["restored"]["vessel"] == c["migrated"]["vessel"], "Multiplanet restore and ownership")
    trade = trial["trade"]
    require(set(legs) == {"cinder","iskra","aurelia"} and all(not l["discontinuities"] for l in legs.values())
            and legs["cinder"]["action"]["kills"] > 0 and
            any("/wreck:" in e["id"] for e in legs["cinder"]["action"]["events"]) and
            trade["revenue"]-trade["cost"]-trial["transfers"]["iskra"]["fare"] == trade["profitAfterFare"] > 0,
            "Salvage and net cargo income")
    fixture = (ROOT / "tests/fixtures/shipyard-v2.json").read_bytes()
    require(hashlib.sha256(fixture.rstrip()).hexdigest() == trial["migration"]["sourceSha256"], "Migration source")
    if extended:
        old = subprocess.check_output(["bun", "scripts/shipyard-fixture.js"], cwd=ROOT)
        require(subprocess.check_output(["bun", "scripts/horizons-fixture.js"], cwd=ROOT, input=old) == fixture,
                "Shipyard history reproduction")
        for program, name in (("tests/galactic-ledger.js","ledger"), ("scripts/horizons-flight.js","flight")):
            require(subprocess.check_output(["bun", program], cwd=ROOT) == (HORIZONS / f"{name}.json").read_bytes(),
                    "Divergent " + name)
        fresh = json.loads(subprocess.check_output(["bun", "scripts/verify_worlds.js"], cwd=ROOT))
        # Timings and process high-water memory are observations, never replay identities.
        for run in (fresh, geography):
            for field in ("elapsedMs", "maxRssKiB"):
                run.pop(field)
            for w in run["worlds"]:
                for field in ("atlasAndExcavationMs", "twoTileMs"):
                    w.pop(field)
        require(fresh == geography, "Different terrain, reachability or collision results")


def verify_ascension(digest, extended):
    from verify_voyage import verify_voyage, verify_practice_layers

    def data(name):
        return json.loads((ASCENSION / (name + ".json")).read_bytes())

    base, review = data("baseline"), data("FV-006-Review")
    require(sha(ASCENSION / "FV-006-Review.json") == base["receiptSha256"] ==
            "343ed1a2bb49fad17df058c7847b9eacebbb8bec4d3accb7224d5fadc362b3c8" and
            base["decision"] == "PASS" and base["merge"] == "24bbe6eee4270f3273a7ad2bcedcfe8df39251d5" and
            base["candidate"] == review["commit"] == "51e9333978a649acaa238aad6286a06a65cf643a" and
            base["tree"] == review["tree"] == "8f47878be174f6e03dc0852be53d13be3fb4e227" and
            base["zipSha256"] == review["zipSha256"] ==
            "517207eecd25810320f5353fece93a30056d96b0ba5eb3fae243592be9fd3013" and review["extended"],
            "Alien Horizons acceptance")
    require(review["evidence"] == evidence_manifest(HORIZONS), "Alien Horizons evidence changed")
    rational, donor = data("frames-exact"), data("frames-donor")
    require(donor["comparedPinnedReference"] and rational["status"] == "PASS" and
            donor["commit"] == rational["commit"] == "a7f19e1f9f1abea05912727d055a8cd84cb60abb" and
            donor["forwardAndInverse"] == rational["forwardAndInverse"] == 1944 and
            donor["constantVelocity"] == rational["constantVelocity"] == 27, "Exact frame controls")

    def frame_budget(r):
        require(r["status"] == "PASS" and r["roundTrips"] == 65536 and
                r["cases"] == r["realCommandSteps"] == r["transverseHits"] == r["clearMisses"] ==
                r["rebases"] == r["wrongTransformRejected"] == 1024, "Frame corpus")
        for name, value in r["peak"].items():
            limit = (1e-12 if name in ("attitude", "realAttitude", "repeatedOrientation") else
                     1e-10 if name == "angular" else 1e-9 if "velocity" in name.lower() else
                     1e-8 if name == "solidHit" else 1e-7)
            require(0 <= value <= limit, "Coordinate tolerance " + name)
    frame_budget(data("frames"))
    flight = data("flights")
    require(flight["status"] == "PASS" and (flight["worlds"], flight["ports"], flight["hulls"]) == (7, 25, 10)
            and flight["directDockings"] == len(flight["routes"]) * 2 == 500 and
            flight["boundary"]["cases"] == flight["boundary"]["unchangedCaptainChecks"] == 1064 and
            flight["boundary"]["crossings"] == 3192 and len(flight["plates"]) == 16 and
            len(flight["detours"]) == 7 and flight["sustained"]["finalTick"] == 293720 and
            sum(r["matches"] for r in flight["controls"]["results"]) == 96, "Ascension routes")
    berth = data("berth")
    require(berth["scenarios"] == berth["interruptions"] == 1000 and
            berth["flights"] == berth["services"] == berth["restores"] == 2000 and
            berth["refusals"] == 8000 and not berth["failures"], "Berth settlement")
    routes = data("patrol")["routes"]
    require(len(routes) == 16 and len({r["world"] for r in routes}) == 7 and
            all(r["firstOrbitalShot"] and r["firstOrbitalKill"] and r["firstOrbitalWreck"] and
                r["loggedWrecks"] for r in routes), "Populated service approaches")
    summary = data("qualification")
    require(summary["zipSha256"] == digest and summary["bun"]["passed"] > 388 and
            summary["bun"]["failed"] == 0 and summary["pythonPassed"] == 4 and
            summary["reference"] == base["regression"]["reference"] and
            summary["owner"] == "OWNER VALIDATION REQUIRED", "Ascension qualification")
    controls = pilot_capture(digest, "universal", {"devices", "market", "flight", "chart", "confirm", "logbook"},
                             ASCENSION / "universal")
    require(controls["physical"] == "NOT RUN" and controls["logbook"]["identicalRestore"] and
            controls["checkpoints"]["reloaded"] == controls["checkpoints"]["equipped"] and
            controls["transitions"]["heldArrivalRevision"] == 3, "Controller save and neutral arrival")
    verify_voyage(ASCENSION / "voyage", digest)
    limb = data("limb")
    require(limb["status"] == "PASS" and limb["zipSha256"] == digest and limb["offline"] and
            limb["sourceSha256"] == sha(ASCENSION / "limb-pilot.json") and
            limb["screenshots"]["limb.jpg"] == sha(ASCENSION / "limb.jpg") and
            limb["pose"]["domain"] == "orbit", "Orbital launch view")
    practice = data("practice/practice")
    require(practice["status"] == "PASS" and practice["zipSha256"] == digest and practice["offline"]
            and not practice["errors"] and not practice["unexpectedRequests"] and
            practice["map"]["domain"] == "orbit" and not practice["careerKeysAfterReload"] and
            set(practice["screenshots"]) == {"orbital-map.jpg"}, "Practice")
    for leg, destination in (("ascent", "Beacon Nine"), ("descent", "Courier Deck")):
        run = practice[leg]
        verify_practice_layers(run, leg == "ascent")
        require(run["status"] == "won" and run["reason"] == "Docked at " + destination and
                run["practice"] and not run["careerWritesObserved"] and not run["careerKeys"], "Training " + leg)
    for name, expected in practice["screenshots"].items():
        require(sha(ASCENSION / "practice" / name) == expected, name)
    for stem, archive in (("baseline-1080", base["zipSha256"]), ("candidate-1080", digest)):
        perf = data(stem)
        require(perf["zipSha256"] == archive and perf["softwareRequested"] and perf["living"] and
                perf["requestedSeconds"] == 15 and not perf["errors"] and perf["mean60Fps"] == "FAIL", stem)
    if extended:
        import sys
        exact = subprocess.check_output([sys.executable, "scripts/frames-exact.py"], cwd=ROOT)
        require(json.loads(exact) == rational, "Exact probe replay")
        # libm differences may change a last place without violating the predeclared budgets.
        frame_budget(json.loads(subprocess.check_output(["bun", "scripts/frames-check.js"], cwd=ROOT)))
        for program, name in (("berth-check", "berth"), ("orbital-patrol", "patrol"), ("ascension-flight", "flights")):
            require(subprocess.check_output(["bun", f"scripts/{program}.js"], cwd=ROOT) ==
                    (ASCENSION / f"{name}.json").read_bytes(), "Divergent " + name)
    return review["zipSha256"]


def verify_sidebar(original, digest, current=NETWORK):
    """Compare real clicks from the same restored berth on both sides of the fix."""
    source = sha(ASCENSION / "voyage/orbital-v3.json")
    before = json.loads((NETWORK / "sidebar-before/sidebar.json").read_bytes())
    after = json.loads((current / "sidebar/sidebar.json").read_bytes())
    require(before["status"] == "FAIL" and len(before["errors"]) == 2 and
            after["status"] == "PASS" and not after["errors"], "Sidebar regression outcomes")
    for report, folder, archive, suffix in ((before, "sidebar-before", original, "-failure.jpg"),
                                             (after, "sidebar", digest, ".jpg")):
        require(report["zipSha256"] == archive and report["source"] == source and
                report["offline"] and not report["unexpectedRequests"] and
                set(report["cases"]) == {"network", "ascension"} and
                set(report["screenshots"]) == {case + suffix for case in report["cases"]}, folder)
        for name, expected in report["screenshots"].items():
            require(sha((current if report is after else NETWORK) / folder / name) == expected, folder + "/" + name)
    for case, target, steps in (("network", "cinderWest", "open ark clear lens descent relay"),
                                ("ascension", "orbit", "open relay survey clear salvage cache descent relay")):
        old, new = before["cases"][case], after["cases"][case]
        rows, failure = new["actions"], old["actions"]
        actions = steps.split()
        require(old["journalSha256"] == new["journalSha256"] and
                [r["action"] for r in rows] == actions and
                [r["action"] for r in failure] == actions[:actions.index("clear")] and
                failure[-2]["to"] == target and failure[-1]["to"] == failure[-1]["dock"] == "pad" and
                failure[-1]["waypoint"] is None, "Original sidebar diversion " + case)
        for trace in (rows, failure):
            require(len({(r["tick"], r["pending"]) for r in trace}) == 1, "Map changed flight " + case)
        gates = {"open": "pad" if case == "ascension" else target, "descent": "pad", "relay": "orbit"}
        for row in rows:
            key, mark = row["action"], row["waypoint"]
            require(row["to"] == row["dock"] == gates.get(key, target), "Sidebar destination " + key)
            if key in gates or key == "clear":
                require(mark is None, "Uncleared waypoint")
            else:
                require(mark["discovery"] == "space|cinder|" + key and len(mark["pos"]) == 3,
                        "Missing orbital discovery " + key)


def verify_orbital_network(digest, extended):
    from verify_network import verify_network

    def read(name):
        return json.loads((NETWORK / (name + ".json")).read_bytes())

    baseline, review = read("baseline"), read("FV-006A-Review")
    require(sha(NETWORK / "FV-006A-Review.json") ==
            "1c32d39dcfaf3f6b259b75f843d44953c1911a5eed435fbac473dd372c401d13" and
            baseline["decision"] == "PASS" and baseline["merged"] ==
            "47903953f4081ddc3dc2eb53b131996f71b88d13" and
            baseline["candidate"] == review["commit"] and baseline["tree"] == review["tree"] and
            baseline["zipSha256"] == review["zipSha256"] and
            review["evidence"] == evidence_manifest(ASCENSION), "Ascension baseline or evidence changed")
    # The original receipt was generated outside its tree. Check it even on a shallow clone.
    history = NETWORK.parent / "fv-006b-5358eb1"
    prior = read("FV-006B-5358eb1-Review")
    require(sha(NETWORK / "FV-006B-5358eb1-Review.json") ==
            "50ce73ed1751ac89bb74466f630b3eb7c0d75c65000fa23a9ef1f5b37f35b2a9" and
            prior["commit"] == "5358eb11e0b99514c77262d1b71fc266a0e2faec" and prior["extended"] and
            prior["evidence"] == evidence_manifest(history) and prior["zipSha256"] != digest,
            "Original Orbital Network receipt or evidence changed")
    verify_network(history / "voyage", prior["zipSha256"])
    verify_sidebar(prior["zipSha256"], digest)
    record, voyage = read("qualification"), read("voyage/voyage")
    require(record["package"] == "Free-Vector-v0.6.2-Offline.zip" and
            record["zipSha256"] == digest and record["owner"] == "OWNER VALIDATION REQUIRED" and
            record["voyage"]["sha256"] == sha(NETWORK / "voyage/voyage.json") and
            record["checkedOutputs"]["free-flight-contract"] == sha(PILOT / "free-flight.json") and
            record["checkedOutputs"]["input-equivalence"] == sha(UNIVERSAL / "input-history.json") and
            record["checkedOutputs"]["ascension-flight"] == sha(ASCENSION / "flights.json"),
            "Commercial package or reference trace changed")
    trip = record["voyage"]
    source = record["runtimeSource"]
    # This is the corrected FV-006B chart, also present at the accepted
    # FV-006C tree. The active source and both live clicks are bound separately.
    require(source["chartSha256"] == "1eda3d3d35f9ebb7a7d79f5887975bccf62c5945fb38f26971c2ee72d0dec71b" and
            source["manifestSha256"] == read("http")["sourceSha256"] and
            record["protected"] == {"freeFlightTicks": 57600, "ascensionLegs": 500, "syntheticInputs": 144},
            "Reviewed runtime or protected coverage")
    require(trip["status"] == voyage["status"] and
            trip["ticks"] == sum(leg["last"]["tick"] for leg in voyage["legs"].values()) and
            trip["framesObserved"] == sum(leg["samples"] for leg in voyage["legs"].values()) and
            trip["screenshots"] == len(voyage["screenshots"]) and
            trip["journals"] == len(voyage["journals"]) and
            trip["externalRequests"] == len(voyage["unexpectedRequests"]) and
            all(record["runtime"][k] == voyage[k] for k in ("chromium", "renderer")),
            "Commercial voyage summary")
    for name in ("browser", "sidebar/sidebar", "sidebar-before/sidebar", "http", "audio", "depth-audio",
                 "survey-cost", "traffic-cost", "observatory", "candidate-1080", "ascension-solo", "network-solo"):
        require(record["observations"][name] == sha(NETWORK / (name + ".json")), name)
    for name in ("lanes", "explore", "ledger", "orbital-fleet", "survey", "traffic"):
        require(record["newReceipts"][name] == sha(NETWORK / (name + ".json")) ==
                prior["evidence"][name + ".json"], name)
    for name, archive in (("candidate-1080", digest), ("ascension-solo", review["zipSha256"]),
                          ("network-solo", digest)):
        perf = read(name)
        require(perf["zipSha256"] == archive and perf["softwareRequested"] and perf["living"] and
                perf["status"] == "PASS" and perf["offline"] and "SwiftShader" in perf["gpu"] and
                perf["first"]["quality"] == perf["last"]["quality"] == "high" and
                perf["requestedSeconds"] == 15 and not perf["errors"] and
                perf["drawingBuffer"] == [1920, 1080] and perf["mean60Fps"] == "FAIL", name)
    left, right = read("ascension-solo"), read("network-solo")
    require(all(left[k] == right[k] for k in ("gpu", "cpu", "chromium", "viewport", "warmupMs")) and
            all(left["first"][k] == right["first"][k] for k in ("seed", "ruleset", "region", "mode", "speed")),
            "Unmatched software benchmark settings")
    verify_network(NETWORK / "voyage", digest)
    for name in voyage["journals"]:
        original = json.loads((history / "voyage" / (name + ".json")).read_bytes())
        require(read("voyage/" + name)["player"] == original["player"], "Changed captain at " + name)
    survey, runs, led = read("survey"), read("lanes"), read("ledger")
    require(survey["result"] == "PASS" and len(survey["hulls"]) == 14 and
            survey["layouts"] == survey["travel"] == survey["hullImpacts"] ==
            survey["shotImpacts"] == 1008 and survey["interrupted"] == 168 and
            survey["retainedVesper"]["decision"][1] < 12000, "Physical survey")
    require(runs["status"] == "PASS" and runs["control"]["matches"] == 24 and
            runs["dockings"] == 784 and runs["laneTrips"] == 588 and
            len({(r["world"], r["hull"]) for r in runs["runs"]}) == 98 and
            runs["ticks"] == sum(leg["ticks"] for r in runs["runs"] for leg in r["legs"]),
            "Lane trace and normalized commands")
    require(led["status"] == "PASS" and led["histories"] == 1000 and
            led["orders"] == led["retries"] > 12000 and led["refusals"] > 16000 and
            led["interruptions"] == led["restores"] == 2000, "Orbital settlement")
    require(read("orbital-fleet")["status"] == read("explore")["status"] == "PASS" and
            len(read("explore")["legs"]) == 42 and read("traffic")["patrol"]["ticks"] == 72000,
            "Fleet, discoveries and patrol")
    if extended:
        for program, name in (("orbital-ledger", "ledger"), ("network-explore", "explore"),
                              ("orbital-fleet", "orbital-fleet"), ("network-traffic", "traffic"),
                              ("network-flight", "lanes")):
            require(subprocess.check_output(["bun", "scripts/" + program + ".js"], cwd=ROOT) ==
                    (NETWORK / (name + ".json")).read_bytes(), "Divergent network " + name)
        with TemporaryDirectory() as tmp:
            path = Path(tmp) / "survey.json"
            subprocess.run(["bun", "scripts/orbital-survey.js", "--metrics", path], cwd=ROOT, check=True)
            require(json.loads(path.read_bytes()) == survey, "Divergent orbital geometry")
    return review["zipSha256"]


def verify_browser(folder, expected_zip):
    r = json.loads((folder / "browser.json").read_bytes())
    require(r["status"] == "PASS" and r["zipSha256"] == expected_zip and r["offline"] is True and
            r["errors"] == r["externalRequests"] == [] and
            set(r["screenshots"]) == {"menu.jpg", "chase.jpg", "cockpit.jpg", "map.jpg"}, folder.name)
    for name, expected in r["screenshots"].items():
        require(sha(folder / name) == expected, name)
    require(r["impact"]["status"] == "lost" and r["impact"]["reason"] == "Terrain impact", "Loss")


def verify(path, extended=False):
    digest = verify_archive(path)
    sidecar = (ENTERPRISE / (path.name + ".sha256")).read_text()
    require(path.name == PACKAGE and
            sidecar == f"{digest}  {path.name}\n", "Reviewed package mismatch")
    with TemporaryDirectory() as folder:
        require(sha(build(Path(folder))) == digest, "Source does not reproduce ZIP")
    current = verify_shipyard_history()
    underworld = verify_baseline()
    pilot = verify_pilot_history()
    skies = verify_skies_history()
    verify_controllers(current)
    universal = verify_universal_history()
    for index, old in enumerate((pilot, skies, universal), 1):
        upgrade = pilot_capture(current, "upgrade", {"chart", "cockpit"}, SHIPYARD / f"upgrade{index}")
        require(upgrade["unchangedBooking"] and upgrade["originalDownload"] and upgrade["previous"] == old and
                upgrade["migration"]["sourceSha256"] == upgrade["priorLogSha256"] and
                upgrade["migration"]["through"] == 2 and len(upgrade["migration"]["stateSha256"]) == 64,
                f"Original v0.5.{index} logbook failed to reopen")
    verify_planets(current)
    # Pin both pre-merge and post-merge reviews. FV-006B-R1 still verifies
    # its original historical candidate, all screen captures and every replay.
    base = json.loads((CAPITAL / "baseline.json").read_bytes())
    reviewed = json.loads((CAPITAL / "FV-006B-Review.json").read_bytes())
    merged = json.loads((CAPITAL / "FV-006B-Merge.json").read_bytes())
    network_zip = reviewed["zipSha256"]
    require(sha(CAPITAL / "FV-006B-Review.json") == base["reviewSha256"] ==
            "598767f6d530449c4888715c0e9648afde1cf492a8458c8fe85425a996fc09ee" and
            base["decision"] == "PASS" and base["merged"] == "dd44c938d60f884b22478517175094e128464929" and
            base["candidate"] == reviewed["commit"] and base["tree"] == reviewed["tree"] and
            base["zipSha256"] == network_zip and network_zip != digest and reviewed["extended"] and
            merged == dict(reviewed, commit=base["merged"]) and
            reviewed["evidence"] == evidence_manifest(NETWORK), "Orbital Network baseline")
    from qualify_industry import baseline as accepted_fleet, qualification
    from qualify_helm import original, verify_industry_tools, helm_record
    merchant_zip = accepted_merchant()
    require(digest != merchant_zip, "Unchanged Merchant Network package")
    release_zip = accepted_release()
    require(digest != release_zip, "Unchanged Generation I package")
    observatory_zip = accepted_observatory()
    require(digest != observatory_zip, "Unchanged Flight Observatory package")
    spectacle_zip = accepted_spectacle()
    require(digest != spectacle_zip, "Unchanged Spectacle package")
    campaign_zip = accepted_campaign()
    require(digest != campaign_zip, "Unchanged Corporate Sovereignty package")
    jump_zip = accepted_jump()
    require(digest != jump_zip, "Unchanged Jump Gate package")
    helm_zip = accepted_helm()
    require(digest != helm_zip, "Unchanged Helmsman package")
    previous_zip = original()
    require(digest != previous_zip, "Unchanged Prospector package")
    capital_zip = accepted_fleet()
    require(digest != capital_zip, "Unchanged Capital Fleet package")
    old_zip = json.loads((NETWORK / "FV-006B-5358eb1-Review.json").read_bytes())["zipSha256"]
    verify_sidebar(old_zip, capital_zip, CAPITAL)
    verify_sidebar(old_zip, previous_zip, PROSPECTOR)
    verify_sidebar(old_zip, helm_zip, HELM)
    verify_sidebar(old_zip, jump_zip, JUMP)
    verify_sidebar(old_zip, campaign_zip, CAMPAIGN)
    verify_sidebar(old_zip, spectacle_zip, SPECTACLE)
    verify_sidebar(old_zip, observatory_zip, OBSERVATORY)
    verify_sidebar(old_zip, release_zip, RELEASE)
    verify_sidebar(old_zip, merchant_zip, MERCHANT)
    verify_sidebar(old_zip, digest, ENTERPRISE)
    from verify_capital import verify_capital
    # These groups read immutable evidence and launch independent Bun
    # processes. Join every group before publishing the detached receipt.
    with ThreadPoolExecutor(max_workers=3) as workers:
        network = workers.submit(verify_orbital_network, network_zip, extended)
        capital = workers.submit(verify_capital, CAPITAL, capital_zip, extended)
        industry = workers.submit(qualification, previous_zip, extended)
        helm = workers.submit(helm_record, helm_zip, extended)
        jump = workers.submit(jump_record, jump_zip, extended)
        campaign = workers.submit(campaign_record, campaign_zip, extended)
        spectacle = workers.submit(spectacle_record, spectacle_zip, extended, historical=True)
        observatory = workers.submit(observatory_record, observatory_zip, extended, historical=True)
        release = workers.submit(release_record, None, extended)
        merchant = workers.submit(merchant_record, None, extended)
        enterprise = workers.submit(enterprise_record, path, extended)
        pilot_check = workers.submit(verify_pilot, current)
        yard = workers.submit(verify_shipyard, current, extended)
        ascension = network.result()
        alien = verify_ascension(ascension, extended)
        verify_horizons(alien, (pilot, skies, universal, current), extended)
        capital.result()
        verify_industry_tools(industry.result())
        verify_helm_tools(helm.result())
        verify_jump_tools(jump.result(), spectacle=True, merchant=True)
        verify_campaign_tools(campaign.result())
        verify_spectacle_tools(spectacle.result())
        verify_observatory_tools(observatory.result())
        verify_release_tools(release.result())
        verify_merchant_tools(merchant.result())
        require(enterprise.result() == json.loads((ENTERPRISE / "qualification.json").read_bytes()),
                "Industrial Empire qualification or tool binding")
        pilot_check.result()
        yard.result()
    newest = digest
    digest = (FRONTIER / "Free-Vector-v0.4.1-Offline.zip.sha256").read_text().split()[0]
    verify_underworld(underworld, digest, extended)
    baseline = json.loads((EVIDENCE / "baseline.json").read_text())
    require(baseline["decision"] == "PASS" and
            baseline["merge"] == "0b96c0a112db8f55fdaa215fb9d7328e5bf30981" and
            baseline["candidate"] == "ec99ace31182b4263597c371c42d4b558334f8b3" and
            baseline["tree"] == "1edbd9bbf67d26b03d237f83a9cce0734aa20d17" and
            baseline["zipSha256"] == (ARMOURY / "Free-Vector-v0.3.0-Offline.zip.sha256").read_text().split()[0],
            "FV-003 reviewed baseline")
    historic = (EVIDENCE / "Free-Vector-v0.4.0-Offline.zip.sha256").read_text().split()[0]
    verify_atmosphere(historic, extended)
    for folder, expected_zip in ((UNDER, underworld), (PILOT, pilot), (SKIES, skies), (UNIVERSAL, universal),
                                 (SHIPYARD, current), (HORIZONS, alien), (ASCENSION, ascension),
                                 (NETWORK, network_zip), (CAPITAL, capital_zip), (PROSPECTOR, previous_zip),
                                 (HELM, helm_zip), (JUMP, jump_zip), (CAMPAIGN, campaign_zip),
                                 (SPECTACLE, spectacle_zip), (OBSERVATORY, observatory_zip),
                                 (RELEASE, release_zip), (MERCHANT, merchant_zip)):
        verify_browser(folder, expected_zip)
    verify_browser(ENTERPRISE, newest)
    reports = {}
    for name in ("mission", "regions", "expedition", "benchmark", "combat-benchmark", "warzone-benchmark", "cascade",
                 "audio", "armoury", "sorties", "hostile", "frontier-benchmark", "living", "atmosphere"):
        folder = ARMOURY if name in ARCHIVED else EVIDENCE if name in HISTORICAL_BENCHMARKS else FRONTIER
        if name == "audio":
            folder = PROSPECTOR
        r = reports[name] = json.loads((folder / f"{name}.json").read_bytes())
        require(r["status"] == "PASS" and not r["errors"], name)
        if name == "audio":
            profile = r["combat"]["profiles"]
            require(r["sourceSha256"] == sha(ROOT / "src/audio.js") and
                    all(len(set(profile[k] + profile[k + "Shipyard"])) == 13 for k in ("hit", "fire")),
                    "Audio source or extended profiles")
        else:
            expected_zip = {ARMOURY: baseline["zipSha256"], EVIDENCE: historic, FRONTIER: digest}[folder]
            require(r["zipSha256"] == expected_zip, f"{name} used a different package")
    for name, expected, requests in (
        ("atmosphere", {key + ".jpg" for key in (
            "ascent", "cloud", "upper", "return", "cloud-patrol", "upper-battle", "upper-custom",
            "cloudbreak", "cloudbreak-won", "bore-approach", "bore", "cavern", "bore-won")},
            "unexpectedRequests"),
        ("living", {"living-" + key + ".jpg" for key in (
            "title", "dogfight", "fleet", "convoy", "custom", "custom-settings", "living",
            "ground", "ground-won", "guardian", "guardian-won", "stage1", "stage2", "stage2-won",
            "stage3", "stage3-won", "stage4", "stage5", "stage5-won", "story", "story-won")},
            "unexpectedRequests"),
        ("armoury", {name + ".jpg" for name in (
            "cinematic", "destruction", "fusion", "hunter", "ion", "photo", "pickup", "plasma",
            "pulse", "shockwave", "singularity")}, "unexpectedRequests"),
        ("sorties", {"cascade.jpg"} | {mode + suffix + ".jpg"
            for mode in ("hammer", "strike", "assault", "lab") for suffix in ("", "-won")},
            "unexpectedRequests"),
        ("cascade", {"detonation.jpg"}, "unexpectedRequests"),
        ("hostile", {"dogfight.jpg", "ground.jpg", "cargo.jpg", "warzone.jpg"}, "unexpectedRequests"),
        ("mission", {"combat.jpg", "complete.jpg"}, "unexpectedRequests"),
        ("regions", {"ash.jpg", "glass.jpg", "iron.jpg", "rift.jpg", "verdant.jpg",
                     "impact-loss.jpg"}, "unexpectedRequests"),
        ("expedition", {"waypoint.jpg", "impact-scan.jpg", "impact-complete.jpg",
                        "rift-run.jpg", "rift-complete.jpg"}, "unexpectedRequests"),
    ):
        r = reports[name]
        require(r["offline"] and not r[requests] and set(r["screenshots"]) == expected, name)
        folder = ARMOURY if name in ARCHIVED else EVIDENCE if name in HISTORICAL_BENCHMARKS else FRONTIER
        for filename in expected:
            require(sha(folder / filename) == r["screenshots"][filename], filename)
    verify_crossings(reports["atmosphere"])
    flights = reports["living"]["flights"]
    verify_clearance(flights)
    score = 0
    for stage in range(1, 6):
        run = flights["stage" + str(stage)]
        require(run["launch"]["stage"] == stage and run["launch"]["score"] == score and
                run["end"]["status"] == "won" and run["end"]["score"] > score, "Arcade progression")
        score = run["end"]["score"]
    require(reports["living"]["localBest"] == score, "Arcade record")
    for scenario in ("story", "convoy"):
        run = flights[scenario]
        require(run["end"]["status"] == "won" and run["firstAtCargo"] and
                run["end"]["arrivals"] == 1 and run["end"]["cargo"]["hp"] > 0, scenario)
    require(flights["dogfight"]["firstAtPlayer"]["tick"] <= 1200 and
            flights["dogfight"]["end"]["status"] == flights["custom"]["end"]["status"] == "won" and
            flights["fleet"]["firstUnion"] and flights["fleet"]["peak"]["visibleUnion"] and
            flights["living"]["peak"]["visibleDominion"], "Packaged encounters")
    pacing = json.loads((EVIDENCE / "pacing.json").read_bytes())
    require(pacing["status"] == "PASS" and pacing["scenarios"]["seeds"] >= 1000 and
            pacing["scenarios"]["restarts"] >= 1000 and pacing["battle"]["ticks"] >= 72000 and
            pacing["instant"]["fire"]["first"] <= 1200 and
            pacing["baseline"]["flight"] == pacing["living"]["flight"], "Pacing and flight equivalence")
    win = reports["mission"]["final"]
    require(win["status"] == "won" and [t["hp"] for t in win["targets"]] == [0]*5, "Training")
    regions = reports["regions"]
    require(regions["history"]["ruleset"] == 1 and regions["impact"]["speed"] == 620
            and regions["impact"]["status"] == "lost", "Range or boost crash")
    for area in ("ash", "glass", "iron", "rift", "verdant"):
        start = regions["departures"][area]
        require(start["region"] == area and start["visited"] == [area], area)
    for mode, count in (("rift", 9), ("survey", 5), ("impact", 4), ("circuit", 11)):
        course = reports["expedition"]["courses"][mode]
        final = course["final"]
        require(final["mode"] == mode and final["status"] == "won" and
                final["progress"] == len(course["crossings"]) == count, mode)
    armoury = reports["armoury"]
    require(armoury["hudToggle"] == "PASS" and armoury["pickup"]["items"], "Pickup or HUD")
    weapons = "pulse ion plasma fusion hunter shockwave singularity".split()
    for number, name in enumerate(weapons, 1):
        w = armoury["weapons"][name]
        exposure = w["exposure"]
        require(w["id"] == number and exposure["projectiles"] and
                all(p["weapon"] == number for p in exposure["projectiles"]) and
                0 <= w["target"]["hp"] < w["target"]["maxHp"] and
                (w["ammoBefore"] == w["ammoAfter"] if number == 1 else
                 0 <= w["ammoAfter"] < w["ammoBefore"]) and
                len(exposure["frozenStateSha256"]) == 64, name)
    require(armoury["weapons"]["hunter"]["lock"] == 1 and
            armoury["weapons"]["fusion"]["slot"] == "secondary" and
            armoury["weapons"]["pulse"]["exposure"]["download"]["size"] == [1120, 630],
            "Acquisition, secondary or PNG")
    for mode in ("hammer", "strike", "assault", "lab"):
        final = reports["sorties"]["flights"][mode]["final"]
        c = final["combat"]
        require(final["mode"] == mode and final["ruleset"] == 3 and final["status"] == "won" and
                c["destroyed"] == c["total"] == 3 and not c["queue"] and
                final["progress"] == (5 if mode == "assault" else 0) and
                all(t["hp"] == 0 and t["deadTick"] for t in c["objects"] if t["required"]), mode)
    require(reports["sorties"]["flights"]["hammer"]["final"]["combat"]["kills"] == 5, "Cascade")
    flyby = reports["cascade"]
    first, left, right = flyby["deaths"]
    require(first + 27 == left == right and right + 27 <= flyby["tick"] and flyby["kills"] == 3,
            "Fuel cell detonation order")
    traffic = reports["hostile"]["flights"]
    for scenario in ("dogfight", "ground"):
        r = traffic[scenario]
        require(r["peakShots"] and r["end"]["kills"] and not r["end"]["hp"] and
                r["hurt"]["shield"] < r["launch"]["shield"] and
                any(b["source"] == r["target"]["id"] for b in r["incoming"]), scenario)
    require(traffic["dogfight"]["launch"]["mode"] == "free" and
            traffic["dogfight"]["end"]["airKills"] and traffic["ground"]["end"]["destroyed"] and
            traffic["cargo"]["target"]["kind"] == "cargo" and not traffic["cargo"]["peakShots"] and
            traffic["warzone"]["peakShips"] > traffic["dogfight"]["peakShips"], "Patrols and freight")
    patrols = json.loads((ARMOURY / "patrols.json").read_bytes())
    require(patrols["status"] == "PASS" and patrols["seeds"] == 1000 and len(patrols["cases"]) == 15
            and all(patrols["seen"][k] for k in ("cargo", "interceptor", "scout", "heavy", "guardian")),
            "Spawn corpus")
    endurance = json.loads((ARMOURY / "endurance.json").read_bytes())
    require(endurance["status"] == "PASS" and endurance["ticks"] == 72000 and
            endurance["starts"] > 1 and endurance["events"]["incoming"] and
            endurance["peak"]["ships"] <= 12 and endurance["peak"]["incoming"] <= 32,
            "Warzone endurance")
    if extended:
        require(subprocess.check_output(["bun", "scripts/living-observatory.js"], cwd=ROOT) ==
                (EVIDENCE / "pacing.json").read_bytes(), "Living World corpus differs")
        require(subprocess.check_output(["bun", "scripts/combat-endurance.js"], cwd=ROOT) ==
                (ARMOURY / "endurance.json").read_bytes(), "Combat endurance differs")
        require(subprocess.check_output(["bun", "scripts/patrol-corpus.js"], cwd=ROOT) ==
                (ARMOURY / "patrols.json").read_bytes(), "Live patrol corpus differs")
    for script, expected in (("src/replay.js", EVIDENCE.parent / "replay.json"),
                             ("scripts/atmosphere-replay.js", FRONTIER / "replay.json"),
                             ("scripts/clearance-replay.js", FRONTIER / "clearance.json"),
                             ("scripts/velocity-corpus.js", FRONTIER / "velocity.json"),
                             ("scripts/expedition-replay.js", PREVIOUS / "replay.json"),
                             ("scripts/living-replay.js", EVIDENCE / "replay.json"),
                             ("scripts/combat-replay.js", ARMOURY / "replay.json"),
                             ("scripts/sortie-corpus.js", ARMOURY / "approaches.json"),
                             ("scripts/world-corpus.js", ARMOURY / "geography.json")):
        require(subprocess.check_output(["bun", script], cwd=ROOT) == expected.read_bytes(),
                f"{script} differs from {expected.name}")

    previous = json.loads((EVIDENCE / "baseline-benchmark.json").read_bytes())
    require(previous["status"] == "PASS" and previous["zipSha256"] == baseline["zipSha256"],
            "Wrong performance baseline")
    for name, expected in (("repeat-003", baseline["zipSha256"]), ("repeat-004", historic)):
        run = json.loads((EVIDENCE / f"{name}.json").read_bytes())
        require(run["status"] == "PASS" and run["zipSha256"] == expected and
                run["first"]["ruleset"] == 2 and run["gpu"] == previous["gpu"] and
                run["requestedSeconds"] == previous["requestedSeconds"], name)
    frontier = reports["frontier-benchmark"]
    require(frontier["living"] and frontier["atmospheric"] and frontier["first"]["ruleset"] == 5 and
            frontier["gpu"] == previous["gpu"] and frontier["first"]["traffic"]["active"], "New workload")
    for key in ("viewport", "drawingBuffer", "gpu", "chromium", "requestedSeconds", "softwareRequested"):
        require(previous[key] == reports["benchmark"][key] == reports["combat-benchmark"][key], key)
    require(reports["benchmark"]["first"]["mode"] == previous["first"]["mode"] == "free" and
            reports["combat-benchmark"]["pulse"]["damageSamples"], "Benchmarks")
    zone = reports["warzone-benchmark"]
    require(zone["warzone"] and zone["gpu"] == previous["gpu"] and
            all(0 < zone[k]["traffic"]["active"] <= 12 for k in ("first", "last")), "Live workload")
    old = json.loads((UNDER / "observatory.json").read_bytes())
    obs = json.loads((PROSPECTOR / "observatory.json").read_bytes())
    for run in (old, obs):
        require(run["status"] == "PASS" and run["baseline"] == "35c69cddd05e2dec0b7e6686991c66b824e6058f" and
                [r["widthKm"] for r in run["commonRoute"]] == [18, 64, 128] and
                [r["widthKm"] for r in run["endurance"]] == [64, 128], "World comparison")
        for flight in run["endurance"]:
            counts = flight["teardown"]
            require(flight["ticks"] == 144000 and flight["maxSpeed"] == 620 and
                    counts["created"] == counts["released"] > 0, "Endurance or disposal")
    require(old["sourceSha256"].keys() == obs["sourceSha256"].keys(), "Observatory source coverage")
    for name, expected in obs["sourceSha256"].items():
        require(sha(ROOT / name) == expected, f"Benchmark source changed in {name}")
    http = json.loads((ENTERPRISE / "http.json").read_bytes())
    runtime = sorted([ROOT / "index.html", ROOT / "style.css", *ROOT.glob("src/*.js"),
                      *ROOT.glob("vendor/three/*.js")])
    manifest = "".join(f"{sha(p)}  {p.relative_to(ROOT).as_posix()}\n" for p in runtime)
    require(http["status"] == "PASS" and not http["errors"] and not http["externalRequests"]
            and http["final"]["speed"] == 220 and
            hashlib.sha256(manifest.encode()).hexdigest() == http["sourceSha256"], "HTTP lab")
    return newest


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("zip", type=Path)
    p.add_argument("--extended", action="store_true", help="also regenerate all encounter corpora and endurance tests")
    p.add_argument("--receipt", type=Path, help="write a detached receipt from a clean Git checkout")
    args = p.parse_args()
    if args.receipt:
        require(not git("status", "--porcelain"), "Receipt requires clean checkout")
        commit, tree = git("log", "-1", "--format=%H %T").split()
    digest = verify(args.zip, args.extended)
    if args.receipt:
        require(not git("status", "--porcelain") and git("rev-parse", "HEAD") == commit,
                "Checkout changed during verification")
        result = dict(format="free-vector.review.v22", commit=commit, tree=tree, extended=args.extended,
                      archive=args.zip.name, zipSha256=digest, owner="OWNER VALIDATION REQUIRED",
                      baselineReviewSha256=REVIEW, historySha256=HISTORY,
                      evidenceSha256=fingerprint(p for p in ENTERPRISE.rglob("*") if p.is_file()),
                      evidence=evidence_manifest(ENTERPRISE))
        with args.receipt.open("x", encoding="utf-8") as f:
            f.write(json.dumps(result, indent=2, sort_keys=True) + "\n")
    print("PASS  evidence, replay and rebuild match", digest)


if __name__ == "__main__":
    main()
