# SPDX-License-Identifier: Apache-2.0
"""Check the offline surface → orbital service → surface flight receipts without a browser."""
from hashlib import sha256
import json
import math

BASELINE = "517207eecd25810320f5353fece93a30056d96b0ba5eb3fae243592be9fd3013"
SOURCE_SHA = "df8bff56a0bdafe219c64df0894c0a2e490424d0eda5a04f4ec3ed6133a8a68c"
LAYERS = ["surface", "cloud", "above", "upper", "near", "orbit"]
CAPTURES = {"level", "cloud", "climb", "boundary", "intercept", "outpost", "departure",
            "blue-limb", "return", "cloud-top", "home"}
PAD, RING = [14540, 2270, -10700], [14540, 18500, -20200]
BERTH = {"domain": "orbit", "id": "orbital:v1/cinder"}
DISCOVERY = "space|cinder|survey"


def require(ok, message):
    if not ok:
        raise ValueError(message)


def check_fixes(fixes):
    # Analytic Cinder anchor. The transformation (y + R, x, -z) acts on points.
    # Velocity is the rotated craft's forward direction times its scalar speed.
    require({f["domain"] for f in fixes} == set(LAYERS) and len({tuple(f["origin"]) for f in fixes}) >= 4,
            "Missing survey samples")
    for f in fixes:
        target = f["player"]
        east, up, south = f["pos"]
        x, y, z, w = f["q"]
        speed = f["speed"]
        point = [128000 + up, east, -south]
        velocity = [2 * speed * (x*w - y*z), -2 * speed * (x*z + y*w), speed * (1 - 2*x*x - 2*y*y)]
        q = [a / math.sqrt(2) for a in (w+z, w-z, y-x, -x-y)]
        rebased = [a+b for a, b in zip(f["origin"], target["offset"])]
        require(f["world"] == "cinder" and target["id"] == "airframe:v2/0" and
                math.dist(target["pos"], point) < 1e-7 and math.dist(rebased, point) < 1e-7 and
                math.dist(target["vel"], velocity) < 1e-9 and
                min(math.dist(target["q"], q), math.dist(target["q"], [-k for k in q])) < 1e-12,
                "Survey identity, origin, position, speed or attitude mismatch")


def check_leg(leg, up, quality):
    check_fixes(leg["fixes"])
    phases = LAYERS if up else LAYERS[::-1]
    levels = [2300, 3500, 5200, 12000, 16000]
    start, goal = (PAD, RING) if up else (RING, PAD)
    require(leg["done"] and leg["last"]["status"] == "won" and leg["samples"] > 50 and
            not leg["discontinuities"] and not leg["premature"] and leg["first"]["tick"] <= 30 and
            leg["maxTicks"] <= 30 and leg["quality"] == quality and leg["density"] == "frontier" and
            leg["world"] == "cinder" and leg["seed"] == 49619, "Discontinuous or mismatched flight")
    require([m["domain"] for m in leg["phases"]] == phases, "Missing layer")
    log, action = leg["log"], leg["action"]
    require(log[0]["type"] == "launch" and log[0]["tick"] == 0 and log[0]["pos"] == start and
            log[-1]["type"] == "won" and log[-1]["pos"] == leg["last"]["pos"] and
            math.dist(goal, log[-1]["pos"]) <= (240 if up else 180) and
            log[-1]["tick"] == leg["last"]["tick"] == action["ticks"] and
            action["to"] == "pad" and action.get("outpost") == (BERTH["id"] if up else None) and
            action["type"] == "flight" and not action["lost"], "Departure or arrival mismatch")
    # Sparse samples can refute an impossible speed but cannot prove every in-between movement.
    for a, b in zip(log, log[1:]):
        require(math.dist(a["pos"], b["pos"]) <= 800 * (b["tick"] - a["tick"]) / 120 + .0001,
                "Impossible displacement between recorded events")
    crossings = [e for e in log if e["type"] == "domain"]
    require([(e["from"], e["to"]) for e in crossings] == list(zip(phases, phases[1:])),
            "Missing simulation transition")
    for e, height in zip(crossings, levels if up else levels[::-1]):
        require(0 <= (1 if up else -1) * (e["pos"][1] - height) <= 800 / 120 + .0001,
                "Crossing outside the one-tick envelope")
    # Check event identities separately from the credit sum.
    rewards = {"bounty": 450, "salvage": 320, "survey": 1100}
    subjects = []
    for e in log:
        if e["type"] == "destroy" and e["bounty"]:
            subjects.append(("bounty", e["id"]))
        elif e["type"] == "pickup" and e["wreck"]:
            subjects.append(("salvage", e["wreck"]))
        elif e["type"] == "discover":
            subjects.append(("survey", e["id"]))
    expected = [(kind, f"v1/{1 if up else 2}/{kind}/{key}") for kind, key in subjects]
    actual = [(e["kind"], e["id"]) for e in action["events"]]
    require(sorted(actual) == sorted(expected) and len(set(actual)) == len(actual) and
            sum(kind == "bounty" for kind, _ in subjects) == action["kills"] == leg["last"]["kills"],
            "Reward identities disagree with the observed combat or discoveries")
    if up:
        require(leg["breakaway"]["pos"][1] == 2270 and leg["breakaway"]["pos"][2] <= -11700 and
                any(e["bounty"] and e["pos"][1] < 12000 for e in log) and
                any(e["bounty"] and e["id"].startswith("apex:v1:") and e["pos"][1] >= 16000 for e in log) and
                ("survey", DISCOVERY) in subjects, "Missing atmospheric or orbital objective")
    return sum(rewards[kind] for kind, _ in subjects)


def verify_voyage(folder, digest):
    report = json.loads((folder / "voyage.json").read_bytes())
    require(report["status"] == "PASS" and report["offline"] and report["zipSha256"] == digest and
            not report["errors"] and not report["unexpectedRequests"], "Offline voyage status")
    shots = report["screenshots"]
    require(set(report["milestones"]) == CAPTURES and
            set(shots) == {s + ".jpg" for s in CAPTURES | {"orbital-berth", "home-berth"}} and
            len(set(shots.values())) == len(shots), "Missing or duplicate capture")
    for name, identity in shots.items():
        raw = (folder / name).read_bytes()
        require(raw.startswith(b"\xff\xd8") and sha256(raw).hexdigest() == identity, "Bad JPEG " + name)
    base = report["baseline"]
    source = (folder / ("surface-v3.json" if base["seeded"] else "new-captain.json")).read_bytes()
    before = json.loads(source)
    require(base["zipSha256"] == BASELINE and sha256(source).hexdigest() == base["captainSha256"] and
            (not base["seeded"] or base["captainSha256"] == SOURCE_SHA) and base["captain"] == before["id"]
            and before["player"]["credits"] == 2397 and before["player"]["cargo"] == {"machinery": 1}
            and before["player"]["station"] == "pad" and before["player"]["hull"] == "kestrel",
            "Unexpected historical pilot")
    for name, filename in (("ascent", "orbital-v3.json"), ("descent", "return-v3.json")):
        leg, check = report[name], report["checkpoints"][name]
        raw = (folder / filename).read_bytes()
        after = json.loads(raw)
        a, b = before["player"], after["player"]
        rev = 2 if name == "ascent" else 3
        earned = check_leg(leg, rev == 2, report["quality"])
        require(sha256(raw).hexdigest() == check["sha256"] and before["id"] == after["id"] and
                before["entries"] == after["entries"][:-1] and len(after["entries"]) == b["rev"] == rev and
                after["entries"][-1]["id"] == check["receipt"] == f"{before['id']}/{rev}" and
                after["entries"][-1]["action"] == leg["action"] and
                after["entries"][-1]["delta"] == check["delta"] == earned == b["credits"] - a["credits"],
                "Missing or mismatched journey receipt")
        require(a["markets"]["pad"]["credits"] - b["markets"]["pad"]["credits"] == earned and
                all(p["credits"] + sum(m["credits"] for m in p["markets"].values()) == 25002500
                    for p in (a, b)), "Treasury or pilot balance mismatch")
        require(b["day"] == b["stats"]["flights"] == rev - 1 and b["discoveries"] == [DISCOVERY] and
                b.get("berth") == (BERTH if rev == 2 else None) and
                all(value == b.get(k) for k, value in check.items() if k not in ("receipt", "delta", "sha256")) and
                all(a[k] == b[k] for k in ("station", "hull", "equipment", "vessel", "cargo", "locker",
                                           "hangar", "world")), "Invalid or changed checkpoint")
        before = after
    require(report["checkpoints"]["ascent"]["sha256"] == report["reopened"],
            "Exported orbital berth changed after restoration")


def verify_practice_layers(leg, up):
    """Require every fixed-step transition, even before the first sampled animation frame."""
    layers = LAYERS if up else LAYERS[::-1]
    levels = [2300, 3500, 5200, 12000, 16000]
    start, goal = (PAD, RING) if up else (RING, PAD)
    log, samples = leg["log"], leg["phases"]
    require(log[0]["type"] == "launch" and log[0]["tick"] == 0 and log[0]["pos"] == start and
            log[0]["domain"] == layers[0] and log[-1]["type"] == "won" and
            log[-1]["tick"] == leg["action"]["ticks"] == leg["last"]["tick"] and
            log[-1]["pos"] == leg["last"]["pos"] and math.dist(log[-1]["pos"], goal) <= (240 if up else 180),
            "Practice launch or gate mismatch")
    crossings = [e for e in log if e["type"] == "domain"]
    require([(e["from"], e["to"]) for e in crossings] == list(zip(layers, layers[1:])),
            "Missing or duplicate practice transition")
    for a, b in zip(log, log[1:]):
        require(math.dist(a["pos"], b["pos"]) <= 800 * (b["tick"] - a["tick"]) / 120 + .0001,
                "Practice event exceeds flight envelope")
    for event, level in zip(crossings, levels if up else levels[::-1]):
        require(event["domain"] == event["to"] and
                0 <= (1 if up else -1) * (event["pos"][1] - level) <= 800 / 120 + .0001,
                "Practice transition outside one-tick altitude window")
    # Courier Deck is just 30 metres below cloud. A 30-tick render can
    # legitimately first observe cloud. Only the log can prove the launch.
    first = leg["first"]["tick"]
    require(0 <= first <= 30 and samples[0] == leg["first"], "Late practice observer")
    events = [log[0], *crossings]
    visible = events[sum(e["tick"] <= first for e in crossings):]
    require([p["domain"] for p in samples] == [e["domain"] for e in visible],
            "Practice frames disagree with logged transitions")
    for sample, event in zip(samples, visible):
        dt = sample["tick"] - event["tick"]
        band = LAYERS[sum(sample["pos"][1] >= level for level in levels)]
        require(band == sample["domain"] and 0 <= dt <= 30 and
                math.dist(sample["pos"], event["pos"]) <= 800 * dt / 120 + .0001,
                "Practice sample inconsistent with physics")
