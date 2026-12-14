"""Link the reviewed ZIP to the recorded flights, captures, audio and replay."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from package_offline import ROOT, build, verify_archive

EVIDENCE = ROOT / "evidence" / "fv-002"


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify(path):
    digest = verify_archive(path)
    sidecar = (EVIDENCE / (path.name + ".sha256")).read_text()
    require(sidecar == f"{digest}  {path.name}\n", "Reviewed package mismatch")
    with TemporaryDirectory() as folder:
        require(sha(build(Path(folder))) == digest, "Source does not reproduce ZIP")
    reports = {}
    for name in ("browser", "mission", "regions", "expedition", "benchmark", "audio"):
        r = reports[name] = json.loads((EVIDENCE / f"{name}.json").read_bytes())
        require(r["status"] == "PASS" and not r["errors"], name)
        if name == "audio":
            require(r["sourceSha256"] == sha(ROOT / "src/audio.js"), "Audio source changed")
        else:
            require(r["zipSha256"] == digest, f"{name} used a different package")
    for name, expected, requests in (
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
    for script, expected in (("src/replay.js", EVIDENCE.parent / "replay.json"),
                             ("scripts/expedition-replay.js", EVIDENCE / "replay.json"),
                             ("scripts/world-corpus.js", EVIDENCE / "geography.json")):
        require(subprocess.check_output(["bun", script], cwd=ROOT) == expected.read_bytes(),
                f"{script} differs from {expected.name}")

    baseline = json.loads((EVIDENCE / "baseline.json").read_bytes())
    previous = json.loads((EVIDENCE / "baseline-benchmark.json").read_bytes())
    require(baseline["decision"] == previous["status"] == "PASS" and
            baseline["zipSha256"] == previous["zipSha256"] and
            (EVIDENCE.parent / (baseline["archive"] + ".sha256")).read_text().split()[0]
            == baseline["zipSha256"], "First Flight baseline changed")
    obs = json.loads((EVIDENCE / "observatory.json").read_bytes())
    require(obs["status"] == "PASS" and obs["baseline"] == baseline["merge"] and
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
    p.add_argument("--receipt", type=Path, help="write a detached receipt from a clean Git checkout")
    args = p.parse_args()
    if args.receipt:
        require(not git("status", "--porcelain"), "Receipt requires clean checkout")
        commit, tree = git("log", "-1", "--format=%H %T").split()
    digest = verify(args.zip)
    if args.receipt:
        require(not git("status", "--porcelain") and git("rev-parse", "HEAD") == commit,
                "Checkout changed during verification")
        result = dict(format="free-vector.review.v2", commit=commit, tree=tree,
                      archive=args.zip.name, zipSha256=digest, owner="OWNER VALIDATION REQUIRED",
                      evidence={f.name: sha(f) for f in sorted(EVIDENCE.iterdir()) if f.is_file()})
        with args.receipt.open("x", encoding="utf-8") as f:
            f.write(json.dumps(result, indent=2, sort_keys=True) + "\n")
    print("PASS  evidence, replay and rebuild match", digest)


if __name__ == "__main__":
    main()
