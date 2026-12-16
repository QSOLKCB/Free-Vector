#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Serial exact-ZIP benchmark and offline report verifier. See docs/OBSERVATORY-HARDWARE.md."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from functools import partial
from pathlib import Path
import re
import shutil
import signal
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import monotonic

from observatory_contract import (ARCHIVE, BASELINE, ENDURANCE, RELEASE, ROOT, TIERS, WORKLOADS, aggregates,
                                  case, check_host, check_job, differences, edition, encode, load, require,
                                  schedule, sha, verify_trial, write)
from observatory_probe import host_identity
from package_offline import build, verify_archive

SCRIPT = ROOT / "scripts"
SCHEMA = "free-vector.observatory.run.v1"


def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT, text=True).strip()


def runtime():
    paths = sorted([ROOT / "index.html", ROOT / "style.css", *ROOT.glob("src/*.js"),
                    *ROOT.glob("vendor/three/*.js")])
    manifest = "".join(f"{sha(path)}  {path.relative_to(ROOT).as_posix()}\n" for path in paths)
    return hashlib.sha256(manifest.encode()).hexdigest()


def source(zipfile, development):
    digest = verify_archive(zipfile)
    with TemporaryDirectory() as folder:
        require(sha(build(Path(folder))) == digest, "Different ZIP from current Bun build")
    changes = git("status", "--porcelain", "--untracked-files=all", "--", "index.html", "style.css", "src",
                  "vendor", "package.json", "scripts/package_offline.py", "OFFLINE-GAMES-NOTICE.txt")
    require(development or not changes, "Commit runtime and packager first or label a development probe")
    return dict(commit=git("rev-parse", "HEAD"), tree=git("rev-parse", "HEAD^{tree}"),
                zipSha256=digest, runtimeSource=runtime(), development=development)


def manifest(folder):
    require(not any(p.is_symlink() for p in folder.rglob("*")), "Unexpected link in evidence")
    return "".join(f"{sha(p)}  {p.relative_to(folder).as_posix()}\n" for p in sorted(folder.rglob("*"))
                   if p.is_file() and p != folder / "SHA256SUMS").encode()


def dashboard_data(reports):
    return encode(list(reports.values())).decode().strip().replace("<", "\\u003c")


def dashboard(reports):
    html = (SCRIPT / "observatory-dashboard.html").read_text(encoding="utf-8")
    marker = 'id="records" type="application/json">[]</script>'
    require(html.count(marker) == 1, "Missing unique dashboard data block")
    # Recreate the legacy template exactly when verifying either sealed archive.
    if "comparison" in reports and edition(reports["comparison"]["source"]) is ARCHIVE:
        html = html.replace("'Reference ", "'FV-008 ")
    data = dashboard_data(reports)
    return html.replace(marker, marker.replace("[]", data)).encode()


def result_path(index):
    return f"trials/{index:04}.json"


def reports(folder, run):
    host, source_info = run["host"], run["source"]
    check_host(host)
    require(run["schema"] == SCHEMA and 0 < len(run["jobs"]) <= 3000, "Unexpected schedule")
    records = {}
    protocol = edition(source_info)
    for group in protocol.filenames:
        records[group] = dict(schema=f"free-vector.observatory.{group}.v1",
                              host=host, source=source_info, rows=[],
                              target="60 mean RAF FPS per workload, 1920x1080 High reference",
                              physical="NOT RUN" if host["mode"] != "dedicated" else "Individual trials only",
                              driverAllocations="UNAVAILABLE", controllerQualification="Separate physical record")
    records["comparison"]["baseline"] = protocol.reference
    seen = set()
    device = None
    for i, job in enumerate(run["jobs"]):
        check_job(job, host, protocol)
        key = encode(job)
        require(key not in seen, "Duplicate scheduled trial")
        seen.add(key)
        relative = result_path(i)
        path = folder / relative
        row = dict(**job, mode=host["mode"], status="NOT RUN", metrics=None, path=None,
                   reason="Scheduled trial has no records")
        if not path.exists():
            require(not run["complete"], "Missing trial file")
        else:
            raw = load(path)
            observation = verify_trial(job, raw, host, source_info)
            if "renderer" in observation:
                device = device or observation["renderer"]
                require(observation["renderer"] == device, "Renderer changed between trials")
            row.update(observation, path=relative, sha256=sha(path))
        records[job["group"]]["rows"].append(row)
    # Every omitted slot is explicit, including physical-only endurance for software runs.
    make = partial(case, build=protocol.builds[1])
    defaults = [make("hardware", name, quality=tier) for tier in TIERS for name in WORKLOADS]
    defaults += [make("comparison", "living", detail="legacy", build=b) for b in protocol.builds]
    defaults += [make("comparison", "atmosphere", detail=d) for d in ("minimal", "full")]
    defaults += [make("endurance", name) for name in ENDURANCE]
    for entry in defaults:
        rows = records[entry["group"]]["rows"]
        keys = ("id", "quality", "build") if entry["group"] == "hardware" else ("id", "detail", "build")
        if not any(all(row[k] == entry[k] for k in keys) for row in rows):
            mode = "dedicated" if entry["group"] == "endurance" else host["mode"]
            rows.append(dict(**entry, mode=mode, status="NOT RUN", metrics=None, path=None,
                             reason="Requires dedicated GPU" if mode != host["mode"] else "Outside this schedule"))
    for record in records.values():
        record["aggregate"] = aggregates(record["rows"])
    comparison = records["comparison"]
    comparison["pairs"] = differences(comparison["rows"], protocol)
    return records


def seal(folder, run, *, quiet=False):
    write(folder / "run.json", run)
    records = reports(folder, run)
    filenames = edition(run["source"]).filenames
    for key, record in records.items():
        write(folder / filenames[key], record)
    (folder / "dashboard.html").write_bytes(dashboard(records))
    (folder / "SHA256SUMS").write_bytes(manifest(folder))
    if not quiet:
        print("SHA256SUMS", sha(folder / "SHA256SUMS"), flush=True)


def verify(folder, zipfile, digest=None, *, pinned=None, historical=False):
    hashes = folder / "SHA256SUMS"
    if digest:
        require(sha(hashes) == digest, "External manifest checksum mismatch")
    require(hashes.read_bytes() == manifest(folder), "Evidence checksum mismatch")
    run = load(folder / "run.json")
    info = run["source"]
    if pinned is not None:
        require(digest and pinned == info and info["development"] is False,
                "Archived source or trusted manifest mismatch")
    else:
        require(not historical and re.fullmatch("[a-f0-9]{40}", info["commit"])
                and git("rev-parse", info["commit"] + "^{tree}") == info["tree"], "Source tree mismatch")
    require(verify_archive(zipfile) == info["zipSha256"]
            and (historical or runtime() == info["runtimeSource"]), "ZIP or runtime fingerprint mismatch")
    records = reports(folder, run)
    filenames = edition(run["source"]).filenames
    for key, record in records.items():
        require((folder / filenames[key]).read_bytes() == encode(record), "Report differs from trial receipts")
    html = (folder / "dashboard.html").read_bytes()
    if pinned is not None:
        block = 'id="records" type="application/json">' + dashboard_data(records) + '</script>'
        require(html.count(block.encode()) == 1, "Archived dashboard data differs from reports")
    else:
        require(html == dashboard(records), "Dashboard differs from reports")
    require(run["complete"] and all(load(folder / result_path(i))["capture"] == "PASS"
            for i in range(len(run["jobs"]))), "Unfinished laboratory session, see individual receipts")
    return run


def watch(folder, run, options, index):
    job = run["jobs"][index]
    output = folder / result_path(index)
    protocol = edition(run["source"])
    reference = job["build"] == protocol.builds[0]
    digest = (protocol.reference if reference else run["source"])["zipSha256"]
    path = options.baseline if reference else options.zip
    require(sha(path) == digest and sha(options.chromium) == run["host"]["executableSha256"],
            "Browser or archive changed during trial sequence")
    request = dict(zip=str(path.resolve()), chromium=str(options.chromium.resolve()), digest=digest,
                   output=str(output.resolve()), job=job, host=run["host"])
    initial = dict(job=job, hostSha256=hashlib.sha256(encode(run["host"])).hexdigest(),
                   zipSha256=digest, capture="INCOMPLETE", reason="Interrupted before first checkpoint")
    write(output, initial)
    child = subprocess.Popen([sys.executable, str(SCRIPT / "observatory_probe.py")],
                             stdin=subprocess.PIPE, start_new_session=True)
    cause = None
    started = monotonic()
    try:
        child.stdin.write(encode(request))
        child.stdin.close()
        modified, last = output.stat().st_mtime_ns, started
        while True:
            try:
                if child.wait(timeout=5):
                    cause = f"Browser driver exited {child.returncode}"
                break
            except subprocess.TimeoutExpired:
                current = output.stat().st_mtime_ns
                if current != modified:
                    modified, last = current, monotonic()
                if monotonic() - last > 180 or monotonic() - started > job["seconds"] + job["warmup"] + 240:
                    cause = "Watchdog stopped an unresponsive or overlong trial"
                    break
    finally:
        if child.poll() is None:
            os.killpg(child.pid, signal.SIGKILL)
            child.wait()
    result = load(output)
    try:
        require(not cause, cause)
        summary = verify_trial(job, result, run["host"], run["source"])
        require(result["capture"] == "PASS", result["reason"])
    except (ValueError, KeyError, TypeError) as exc:
        result.update(capture="INCOMPLETE", reason=str(exc) or type(exc).__name__)
        write(output, result)
        raise
    print(f'  {summary["status"]} · {summary["metrics"]["fps"]:.3f} FPS · '
          f'{summary["ticks"]} ticks · {summary["frames"]} intervals', flush=True)


def start(options):
    protocol = edition({"zipSha256": sha(options.zip)})
    jobs = schedule(options, protocol)
    host = host_identity(options)
    check_host(host)
    for job in jobs:
        check_job(job, host, protocol)
    if any(job["build"] == protocol.builds[0] for job in jobs):
        require(options.baseline and verify_archive(options.baseline) == protocol.reference["zipSha256"],
                "Provide exact reference offline archive and sidecar with --baseline")
    run = dict(schema=SCHEMA, source=source(options.zip, options.development), host=host,
               jobs=jobs, complete=False, started=datetime.now(timezone.utc).isoformat())
    folder = options.out
    folder.mkdir(parents=True, exist_ok=False)
    (folder / "trials").mkdir()
    write(folder / "run.json", run)
    try:
        for index, job in enumerate(jobs):
            print(f'[{index+1}/{len(jobs)}] {job["build"]} {job["id"]} {job["quality"]} '
                  f'{job["detail"]} · {job["seconds"]}s · trial {job["trial"]}', flush=True)
            watch(folder, run, options, index)
        require(host_identity(options) == host, "Installed hardware, browser or tool identity changed")
        run["complete"] = True
    finally:
        run["ended"] = datetime.now(timezone.utc).isoformat()
        seal(folder, run)


def combine(options):
    sources = [(verify(path, options.zip), path) for path in options.inputs]
    sources.sort(key=lambda pair: pair[0]["started"])
    first = sources[0][0]
    output = options.folder
    output.mkdir(parents=True, exist_ok=False)
    (output / "trials").mkdir()
    run = dict(first, jobs=[], sessions=[], ended=sources[-1][0]["ended"])
    last = first["started"]
    for origin, path in sources:
        require(origin["source"] == first["source"] and origin["host"] == first["host"]
                and origin["started"] >= last, "Different environment, package or overlapping sessions")
        last = origin["ended"]
        run["sessions"].append(dict(started=origin["started"], ended=last, manifest=sha(path / "SHA256SUMS")))
        for i, job in enumerate(origin["jobs"]):
            shutil.copyfile(path / result_path(i), output / result_path(len(run["jobs"])))
            run["jobs"].append(job)
    seal(output, run)


def selection(raw, choices):
    items = raw.split(",")
    if not set(items) <= set(choices) or len(items) != len(set(items)):
        raise argparse.ArgumentTypeError("Use distinct IDs from " + ",".join(choices))
    return items


def cli():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    run = commands.add_parser("run")
    run.add_argument("zip", type=Path)
    run.add_argument("--out", type=Path, required=True)
    run.add_argument("--chromium", type=Path, required=True)
    run.add_argument("--mode", choices=("dedicated", "swiftshader"), required=True)
    run.add_argument("--expect-gpu", default="")
    run.add_argument("--baseline", type=Path)
    run.add_argument("--suite", choices=("matrix", "reference", "overhead", "compare", "software",
                                         "endurance", "full"), default="matrix")
    run.add_argument("--repetitions", type=int, default=3)
    run.add_argument("--detail", choices=("minimal", "full"), default="full")
    run.add_argument("--seconds", type=float, default=15)
    run.add_argument("--warmup", type=float, default=2)
    run.add_argument("--probe-other-tiers", type=float)
    run.add_argument("--workloads", type=lambda raw: selection(raw, WORKLOADS), default=WORKLOADS)
    run.add_argument("--qualities", type=lambda raw: selection(raw, TIERS), default=list(TIERS))
    run.add_argument("--development", action="store_true", help="Label an uncommitted diagnostic run")
    for name in ("verify", "combine"):
        action = commands.add_parser(name)
        action.add_argument("folder", type=Path)
        action.add_argument("--zip", type=Path, required=True)
        if name == "verify":
            action.add_argument("--manifest-sha256")
        else:
            action.add_argument("inputs", type=Path, nargs="+")
    args = parser.parse_args()
    if args.command == "run":
        require(1 <= args.repetitions <= 30 and 1 <= args.seconds <= 3600 and 0 <= args.warmup <= 30,
                "Use 1–30 repetitions, 1–3600 s measurement and 0–30 s warm-up")
        require(args.probe_other_tiers is None or 1 <= args.probe_other_tiers < 15, "Probe must be 1–14 s")
        require(args.suite != "software" or args.mode == "swiftshader", "Software suite requires SwiftShader")
        if args.suite == "full":
            require(args.repetitions >= 3 and args.workloads == WORKLOADS and args.qualities == list(TIERS)
                    and args.detail == "full" and not args.probe_other_tiers
                    and args.seconds == 15 and args.warmup == 2 and not args.development,
                    "Full suite requires all profiles, 3+ repetitions, committed source and fixed 2+15 s protocol")
        start(args)
    elif args.command == "combine":
        combine(args)
    else:
        run = verify(args.folder, args.zip, args.manifest_sha256)
        print(f'Integrity PASS · {len(run["jobs"])} captures · {run["host"]["mode"]} · '
              f'{"development" if run["source"]["development"] else run["source"]["commit"]} · '
              'See separate performance verdicts')


if __name__ == "__main__":
    try:
        cli()
    except (OSError, KeyError, TypeError, ValueError, subprocess.CalledProcessError) as exc:
        raise SystemExit(f"Observatory stopped · {exc}") from exc
