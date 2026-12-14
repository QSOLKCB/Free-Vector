"""Link the reviewed ZIP to the recorded flights, captures, audio and replay."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from package_offline import ROOT, build, verify_archive

PREVIOUS = ROOT / "evidence" / "fv-002"
EVIDENCE = ROOT / "evidence" / "fv-003"


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify(path, extended=False):
    digest = verify_archive(path)
    sidecar = (EVIDENCE / (path.name + ".sha256")).read_text()
    require(sidecar == f"{digest}  {path.name}\n", "Reviewed package mismatch")
    with TemporaryDirectory() as folder:
        require(sha(build(Path(folder))) == digest, "Source does not reproduce ZIP")
    reports = {}
    for name in ("browser", "mission", "regions", "expedition", "benchmark", "combat-benchmark", "warzone-benchmark", "cascade",
                 "audio", "armoury", "sorties", "hostile"):
        r = reports[name] = json.loads((EVIDENCE / f"{name}.json").read_bytes())
        require(r["status"] == "PASS" and not r["errors"], name)
        if name == "audio":
            require(r["sourceSha256"] == sha(ROOT / "src/audio.js"), "Audio source changed")
        else:
            require(r["zipSha256"] == digest, f"{name} used a different package")
    for name, expected, requests in (
        ("armoury", {name + ".jpg" for name in (
            "cinematic", "destruction", "fusion", "hunter", "ion", "photo", "pickup", "plasma",
            "pulse", "shockwave", "singularity")}, "unexpectedRequests"),
        ("sorties", {"cascade.jpg"} | {mode + suffix + ".jpg"
            for mode in ("hammer", "strike", "assault", "lab") for suffix in ("", "-won")},
            "unexpectedRequests"),
        ("cascade", {"detonation.jpg"}, "unexpectedRequests"),
        ("hostile", {"dogfight.jpg", "ground.jpg", "cargo.jpg", "warzone.jpg"}, "unexpectedRequests"),
        ("browser", {"menu.jpg", "chase.jpg", "cockpit.jpg", "map.jpg"}, "externalRequests"),
        ("mission", {"combat.jpg", "complete.jpg"}, "unexpectedRequests"),
        ("regions", {"ash.jpg", "glass.jpg", "iron.jpg", "rift.jpg", "verdant.jpg",
                     "impact-loss.jpg"}, "unexpectedRequests"),
        ("expedition", {"waypoint.jpg", "impact-scan.jpg", "impact-complete.jpg",
                        "rift-run.jpg", "rift-complete.jpg"}, "unexpectedRequests"),
    ):
        r = reports[name]
        require(r["offline"] and not r[requests] and set(r["screenshots"]) == expected, name)
        for filename in expected:
            require(sha(EVIDENCE / filename) == r["screenshots"][filename], filename)
    win = reports["mission"]["final"]
    require(win["status"] == "won" and [t["hp"] for t in win["targets"]] == [0]*5, "Training")
    loss = reports["browser"]["impact"]
    require(loss["status"] == "lost" and loss["reason"] == "Terrain impact", "Loss")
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
    patrols = json.loads((EVIDENCE / "patrols.json").read_bytes())
    require(patrols["status"] == "PASS" and patrols["seeds"] == 1000 and len(patrols["cases"]) == 15
            and all(patrols["seen"][k] for k in ("cargo", "interceptor", "scout", "heavy", "guardian")),
            "Spawn corpus")
    endurance = json.loads((EVIDENCE / "endurance.json").read_bytes())
    require(endurance["status"] == "PASS" and endurance["ticks"] == 72000 and
            endurance["starts"] > 1 and endurance["events"]["incoming"] and
            endurance["peak"]["ships"] <= 12 and endurance["peak"]["incoming"] <= 32,
            "Warzone endurance")
    if extended:
        require(subprocess.check_output(["bun", "scripts/combat-endurance.js"], cwd=ROOT) ==
                (EVIDENCE / "endurance.json").read_bytes(), "Combat endurance differs")
        require(subprocess.check_output(["bun", "scripts/patrol-corpus.js"], cwd=ROOT) ==
                (EVIDENCE / "patrols.json").read_bytes(), "Live patrol corpus differs")
    for script, expected in (("src/replay.js", EVIDENCE.parent / "replay.json"),
                             ("scripts/expedition-replay.js", PREVIOUS / "replay.json"),
                             ("scripts/combat-replay.js", EVIDENCE / "replay.json"),
                             ("scripts/sortie-corpus.js", EVIDENCE / "approaches.json"),
                             ("scripts/world-corpus.js", EVIDENCE / "geography.json")):
        require(subprocess.check_output(["bun", script], cwd=ROOT) == expected.read_bytes(),
                f"{script} differs from {expected.name}")

    baseline = json.loads((EVIDENCE / "baseline.json").read_bytes())
    previous = json.loads((EVIDENCE / "baseline-benchmark.json").read_bytes())
    require(baseline["decision"] == previous["status"] == "PASS" and
            baseline["zipSha256"] == previous["zipSha256"] and
            baseline["candidate"] == "a10e9758c630ce00649b1caca5a9337961f107d4" and
            baseline["tree"] == "75feccbd6dd0b8b011121c749f11f7306cae6db3" and
            baseline["merge"] == "f104b57f3f3e0be3e9145b2e8605d76c63700bc0" and
            (PREVIOUS / (baseline["archive"] + ".sha256")).read_text().split()[0]
            == baseline["zipSha256"], "Terraformer baseline changed")
    for key in ("viewport", "drawingBuffer", "gpu", "chromium", "requestedSeconds", "softwareRequested"):
        require(previous[key] == reports["benchmark"][key] == reports["combat-benchmark"][key], key)
    require(reports["benchmark"]["first"]["mode"] == previous["first"]["mode"] == "free" and
            reports["combat-benchmark"]["pulse"]["damageSamples"], "Benchmarks")
    zone = reports["warzone-benchmark"]
    require(zone["warzone"] and zone["gpu"] == previous["gpu"] and
            all(0 < zone[k]["traffic"]["active"] <= 12 for k in ("first", "last")), "Live workload")
    obs = json.loads((EVIDENCE / "observatory.json").read_bytes())
    require(obs["status"] == "PASS" and obs["baseline"] == "35c69cddd05e2dec0b7e6686991c66b824e6058f" and
            [r["widthKm"] for r in obs["commonRoute"]] == [18, 64, 128] and
            [r["widthKm"] for r in obs["endurance"]] == [64, 128], "World comparison")
    for flight in obs["endurance"]:
        counts = flight["teardown"]
        require(flight["ticks"] == 144000 and flight["maxSpeed"] == 620 and
                counts["created"] == counts["released"] > 0, "Endurance or disposal")
    for name, expected in obs["sourceSha256"].items():
        require(sha(ROOT / name) == expected, f"Benchmark source changed in {name}")
    http = json.loads((EVIDENCE / "http.json").read_bytes())
    runtime = sorted([ROOT / "index.html", ROOT / "style.css", *ROOT.glob("src/*.js"),
                      *ROOT.glob("vendor/three/*.js")])
    manifest = "".join(f"{sha(p)}  {p.relative_to(ROOT).as_posix()}\n" for p in runtime)
    require(http["status"] == "PASS" and not http["errors"] and not http["externalRequests"]
            and http["final"]["speed"] == 220 and
            hashlib.sha256(manifest.encode()).hexdigest() == http["sourceSha256"], "HTTP lab")
    return digest


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("zip", type=Path)
    p.add_argument("--extended", action="store_true", help="also regenerate patrols and combat endurance")
    p.add_argument("--receipt", type=Path, help="write a detached receipt from a clean Git checkout")
    args = p.parse_args()
    if args.receipt:
        require(not git("status", "--porcelain"), "Receipt requires clean checkout")
        commit, tree = git("log", "-1", "--format=%H %T").split()
    digest = verify(args.zip, args.extended)
    if args.receipt:
        require(not git("status", "--porcelain") and git("rev-parse", "HEAD") == commit,
                "Checkout changed during verification")
        result = dict(format="free-vector.review.v3", commit=commit, tree=tree,
                      archive=args.zip.name, zipSha256=digest, owner="OWNER VALIDATION REQUIRED",
                      evidence={f.name: sha(f) for f in sorted(EVIDENCE.iterdir()) if f.is_file()})
        with args.receipt.open("x", encoding="utf-8") as f:
            f.write(json.dumps(result, indent=2, sort_keys=True) + "\n")
    print("PASS  evidence, replay and rebuild match", digest)


if __name__ == "__main__":
    main()
