"""Link the reviewed ZIP to the recorded flights, captures, audio and replay."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from package_offline import ROOT, build, verify_archive

EVIDENCE = ROOT / "evidence"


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
    for name in ("browser", "mission", "benchmark", "audio"):
        r = reports[name] = json.loads((EVIDENCE / f"{name}.json").read_bytes())
        require(r["status"] == "PASS" and not r["errors"], name)
        if name == "audio":
            require(r["sourceSha256"] == sha(ROOT / "src/audio.js"), "Audio source changed")
        else:
            require(r["zipSha256"] == digest, f"{name} used a different package")
    for name, expected, requests in (
        ("browser", {"menu.jpg", "chase.jpg", "cockpit.jpg", "map.jpg"}, "externalRequests"),
        ("mission", {"combat.jpg", "complete.jpg"}, "unexpectedRequests"),
    ):
        r = reports[name]
        require(r["offline"] and not r[requests] and set(r["screenshots"]) == expected, name)
        for filename in expected:
            require(sha(EVIDENCE / filename) == r["screenshots"][filename], filename)
    win = reports["mission"]["final"]
    require(win["status"] == "won" and [t["hp"] for t in win["targets"]] == [0]*5, "Training")
    loss = reports["browser"]["impact"]
    require(loss["status"] == "lost" and loss["reason"] == "Terrain impact", "Loss")
    replay = subprocess.check_output(["bun", "src/replay.js"], cwd=ROOT)
    require(replay == (EVIDENCE / "replay.json").read_bytes(), "Replay differs")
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
        result = dict(format="free-vector.review.v1", commit=commit, tree=tree,
                      archive=args.zip.name, zipSha256=digest, owner="OWNER VALIDATION REQUIRED",
                      evidence={f.name: sha(f) for f in sorted(EVIDENCE.iterdir()) if f.is_file()})
        with args.receipt.open("x", encoding="utf-8") as f:
            f.write(json.dumps(result, indent=2, sort_keys=True) + "\n")
    print("PASS  evidence, replay and rebuild match", digest)


if __name__ == "__main__":
    main()
