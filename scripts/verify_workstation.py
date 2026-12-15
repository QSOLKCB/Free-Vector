#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Check the dedicated owner schedule on top of ordinary Observatory integrity verification."""
import argparse
from datetime import datetime
from pathlib import Path

from observatory import source, verify
from observatory_contract import (ENDURANCE, REPORTS, SIZE, TIERS, WORKLOADS, check_host, load, require,
                                  encode, schedule, sha)


def owner_schedule():
    return schedule(argparse.Namespace(suite="full", qualities=list(TIERS), repetitions=3,
                                       detail="full", seconds=15, warmup=2,
                                       workloads=WORKLOADS, probe_other_tiers=None))


def check_scope(run, expected, model):
    host = run["host"]
    check_host(host)
    require(expected["development"] is False and run["source"] == expected,
            "Run does not match the reviewed checkout and ZIP")
    require(host["mode"] == "dedicated" and host["expectGpu"] == model
            and host["viewport"] == SIZE and host["dpr"] == 1 and host["adaptive"] is False,
            "Wrong renderer request, GPU model or display configuration")
    jobs = owner_schedule()
    require(run["complete"] is True and run["jobs"] == jobs, "Missing or changed owner schedule")
    elapsed = (datetime.fromisoformat(run["ended"]) - datetime.fromisoformat(run["started"])).total_seconds()
    require(elapsed >= sum(j["warmup"] + j["seconds"] for j in jobs),
            "Wall time shorter than requested serial work")
    return elapsed


def verdicts(matrix, endurance):
    """Fail a workload if *any* of its three reference repetitions misses the target."""
    results = {}
    for name in WORKLOADS:
        rows = [r for r in matrix if r["id"] == name and r["quality"] == "high"]
        require([r["trial"] for r in rows] == [1, 2, 3]
                and all(r["status"] in ("PASS", "FAIL") for r in rows), "Missing High reference trial")
        results[name] = dict(mean60Fps="PASS" if all(r["status"] == "PASS" for r in rows) else "FAIL",
                             individualFps=[r["metrics"]["fps"] for r in rows],
                             worstP99Ms=max(r["metrics"]["p99Ms"] for r in rows))
    require([r["id"] for r in endurance] == list(ENDURANCE)
            and all(r["status"] in ("PASS", "FAIL") and r["completed"] is True
                    and r["elapsedMs"] >= ENDURANCE[r["id"]][0] * 1000 for r in endurance),
            "Missing or incomplete endurance results")
    return dict(high=results, endurance={r["id"]: dict(mean60Fps=r["status"], elapsedMs=r["elapsedMs"],
                                                      simulationSeconds=r["simulationSeconds"]) for r in endurance})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("measurements", type=Path)
    parser.add_argument("--zip", type=Path, required=True)
    parser.add_argument("--expect-gpu", default="RTX 5060 Ti")
    parser.add_argument("--manifest-sha256")
    parser.add_argument("--out", type=Path, help="Write a new summary outside the sealed directory")
    args = parser.parse_args()
    folder = args.measurements.resolve()
    # Recheck every record, interval, input trace, observed renderer, archive and career recovery.
    run = verify(folder, args.zip, args.manifest_sha256)
    wall = check_scope(run, source(args.zip, False), args.expect_gpu)
    scores = verdicts(load(folder / REPORTS["hardware"])["rows"], load(folder / REPORTS["endurance"])["rows"])
    result = dict(schema="free-vector.workstation.v1", source=run["source"], host=run["host"],
                  manifestSha256=sha(folder/"SHA256SUMS"), wallSeconds=wall, trials=len(run["jobs"]),
                  integrity="PASS", controls="Separate human review", **scores)
    if args.out:
        require(folder not in args.out.resolve().parents, "Keep summaries outside the sealed measurements")
        with args.out.open("xb") as output:
            output.write(encode(result))
    print(f"Integrity PASS · {len(run['jobs'])} verified captures · {result['manifestSha256']}")
    for group in ("high", "endurance"):
        for name, outcome in result[group].items():
            print(group, name, outcome["mean60Fps"], outcome)


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, TypeError, ValueError) as exc:
        raise SystemExit(f"Workstation verification stopped · {exc}") from exc
