# SPDX-License-Identifier: Apache-2.0
"""Offline Observatory contracts. Verify from raw intervals without Chromium or Playwright."""
from functools import lru_cache, partial
from typing import NamedTuple
import hashlib
import json
import math
from pathlib import Path
import statistics

ROOT = Path(__file__).resolve().parents[1]
BASELINE = {
    "commit": "2617af28484f8a6a73a80a2b8b9ed545a4e366e3",
    "tree": "30921f11210af6b6bb630f29c49df51186254a66",
    "zipSha256": "41cc029f30d21e6e6cf303d09be28939528616d7b55d7156da2eaa8f5141d4a7",
}
FREE_VECTOR = {
    "commit": "2c226188683303fa7d86080ca02f98daf197af2c",
    "tree": "da6140f86050fb8b841da8fa79d35d38532e934a",
    "zipSha256": "9863a4d55ecc1c6776da606fe411aa5778a28fb415c0720146b076f210608dfe",
}
OBSERVATORY = {
    "commit": "76b28a68b0c6bb62738dfc26a977b7717ff7b161",
    "tree": "5c2c3716eab14a6c41c7c22cfc60788336797c58",
    "zipSha256": "8c31ae5ffaa435d0aee188bea00bb603fadcba733eeb6dcb3267345fa071ac05",
}
SPECTACLE = {
    "commit": "17d2a3658069683da57e60bcd12f479d9563dda2",
    "tree": "dab52b0613a34706dccff5061fa84109ba594eac",
    "zipSha256": "62cb9cf131a4b6d1a629c5c2fd2aaac4af94f8e713bcb94b5f2a04251db35ae3",
}
SEED = 49619
WORKLOADS = ("atmosphere", "terrain", "speed", "tunnel", "fighter", "fleet", "destruction",
             "carrier", "station", "surface-mining", "mining", "jump", "campaign", "transitions")
TIERS = dict(retro=320, classic=720, high=1080, ultra=1800)
ENDURANCE = {
    "stream": (1200, ["terrain"]),
    "commerce": (1800, ["station", "transitions", "jump", "mining"]),
    "battle": (1800, ["fleet", "carrier", "destruction"]),
    "soak": (3600, list(WORKLOADS)),
}
ARCHIVED_REPORTS = dict(hardware="FV-009-Hardware-Report.json", comparison="FV-009-Performance-Comparison.json",
                        endurance="FV-009-Endurance-Report.json")
GENERATION_I_REPORTS = {key: name.replace("FV-009", "FV-010") for key, name in ARCHIVED_REPORTS.items()}
MERCHANT_REPORTS = {key: name.replace("FV-009", "FV-011") for key, name in ARCHIVED_REPORTS.items()}
REPORTS = {key: name.replace("FV-009", "FV-012") for key, name in ARCHIVED_REPORTS.items()}
UNKNOWN = "UNAVAILABLE"
SIZE = [1920, 1080]
SOFTWARE = ("swiftshader", "llvmpipe", "lavapipe", "softpipe", "software", "basic render", "warp")
CAREER = "df8bff56a0bdafe219c64df0894c0a2e490424d0eda5a04f4ec3ed6133a8a68c"


class Edition(NamedTuple):
    builds: tuple
    reference: dict
    filenames: dict


ARCHIVE = Edition(("FV-008", "FV-009"), SPECTACLE, ARCHIVED_REPORTS)
GENERATION_I = Edition(("FV-009", "FV-010"), OBSERVATORY, GENERATION_I_REPORTS)
MERCHANT = Edition(("FV-010", "FV-011"), FREE_VECTOR, MERCHANT_REPORTS)
RELEASE = Edition(("FV-011", "FV-012"), BASELINE, REPORTS)
MERCHANT_PREFLIGHT = "ae8887c198bfa894282b577a1e810a38a18e99b28381d9314bf96657dcb276ed"
FIRST_ZIP = "509efc6f63088f729ef2f56ab5433fa805d4985770ced94d62fd9fa053701edf"


def edition(source):
    # Select the historical labels only from the *candidate* package.
    # A trial name, reference ZIP or editable dashboard field cannot opt in.
    if source["zipSha256"] in (FIRST_ZIP, OBSERVATORY["zipSha256"]):
        return ARCHIVE
    if source["zipSha256"] == FREE_VECTOR["zipSha256"]:
        return GENERATION_I
    for receipt in (ROOT/'qualification').glob('*/audit.json'):
        if json.loads(receipt.read_bytes())['zipSha256'] == source['zipSha256']:
            label = 'FV-' + receipt.parent.name
            return Edition(('FV-010', label), FREE_VECTOR,
                           {k: v.replace("FV-009", label) for k, v in ARCHIVED_REPORTS.items()})
    return MERCHANT if source["zipSha256"] in (BASELINE["zipSha256"], MERCHANT_PREFLIGHT) else RELEASE


def require(value, message):
    if not value:
        raise ValueError(message)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def encode(value):
    return (json.dumps(value, sort_keys=True, allow_nan=False, separators=(",", ":")) + "\n").encode()


def write(path, value):
    tmp = path.with_name(path.name + ".tmp")
    tmp.write_bytes(encode(value))
    tmp.replace(path)


def load(path):
    data = json.loads(path.read_bytes())
    require(encode(data) == path.read_bytes(), f"Unexpected JSON encoding or duplicate keys in {path.name}")
    return data


def case(suite, name, trial=1, quality="high", detail="full", build=RELEASE.builds[1], seconds=15, warmup=2):
    ids = [name]
    if suite == "endurance":
        seconds, ids = ENDURANCE[name]
    return dict(group=suite, id=name, quality=quality, detail=detail, build=build,
                seconds=seconds, warmup=warmup, trial=trial, ids=ids, seed=SEED)


archived_case = partial(case, build=ARCHIVE.builds[1])
generation_i_case = partial(case, build=GENERATION_I.builds[1])


def schedule(options, protocol=RELEASE):
    make = partial(case, build=protocol.builds[1])
    jobs = []
    suite = options.suite
    if suite in ("reference", "compare", "full", "software", "overhead"):
        for n in range(1, options.repetitions + 1):
            # Alternate order so the second member of a pair does not always
            # benefit from driver caches or suffer a higher thermal load.
            if suite != "overhead":
                for build in (protocol.builds if n % 2 else reversed(protocol.builds)):
                    jobs.append(make("comparison", "living", n, detail="legacy", build=build))
            if suite != "reference":
                for detail in (["minimal", "full"] if n % 2 else ["full", "minimal"]):
                    jobs.append(make("comparison", "atmosphere", n, detail=detail))
    if suite in ("matrix", "full", "software"):
        for n in range(1, (1 if suite == "software" else options.repetitions) + 1):
            for tier in options.qualities:
                for name in options.workloads:
                    probe = options.probe_other_tiers if tier != "high" else None
                    jobs.append(make("hardware", name, n, tier, options.detail,
                                     seconds=probe or options.seconds, warmup=0 if probe else options.warmup))
    if suite in ("endurance", "full"):
        jobs.extend(make("endurance", name) for name in ENDURANCE)
    return jobs


def config(job):
    return dict(id=job["ids"][0], ids=job["ids"], seed=SEED, quality=job["quality"],
                seconds=job["seconds"], warmup=job["warmup"], detail=job["detail"],
                audio=True, particles=True)


def check_host(host):
    require(host["mode"] in ("swiftshader", "dedicated"), "Unknown renderer mode")
    if host["mode"] == "dedicated":
        name = host["expectGpu"].strip().lower()
        require(len(name) >= 4 and any(ch.isdigit() for ch in name), "Expected GPU model required")
        matches = [g for g in host["gpu"] if name in g["name"].lower()]
        require(len(matches) == 1 and matches[0]["driver"] not in ("", UNKNOWN)
                and matches[0]["vramMiB"] > 0, "No unique matching physical GPU + driver from nvidia-smi")
    else:
        require(not host["expectGpu"], "Software run cannot claim a physical GPU")


def check_renderer(host, device):
    check_host(host)
    name = device.lower()
    if host["mode"] == "swiftshader":
        require("swiftshader" in name, "SwiftShader requested but not observed")
    else:
        require(not any(m in name for m in SOFTWARE), "Software fallback in dedicated run")
        model = next(g["name"] for g in host["gpu"] if host["expectGpu"].lower() in g["name"].lower())
        require("nvidia" in name and model.lower().removeprefix("nvidia ") in name,
                "WebGL differs from physical GPU identity")


def dimensions(tier):
    ratio = min(1, TIERS[tier] / SIZE[1])
    return [math.floor(n * ratio) for n in SIZE]


def check_job(job, host, protocol=RELEASE):
    make = partial(case, build=protocol.builds[1])
    name = job["id"]
    require(type(job["trial"]) is int and job["trial"] >= 1, "Invalid trial")
    if job["group"] == "hardware":
        require(name in WORKLOADS and job["quality"] in TIERS and job["detail"] in ("full", "minimal")
                and 1 <= job["seconds"] <= 3600 and 0 <= job["warmup"] <= 30, "Invalid workload")
        expected = make("hardware", name, job["trial"], job["quality"], job["detail"],
                        seconds=job["seconds"], warmup=job["warmup"])
    elif job["group"] == "comparison":
        legacy = name == "living" and job["detail"] == "legacy" and job["build"] in protocol.builds
        require(legacy or (name == "atmosphere" and job["detail"] in ("full", "minimal")
                           and job["build"] == protocol.builds[1]), "Invalid reference")
        expected = make("comparison", name, job["trial"], detail=job["detail"], build=job["build"])
    else:
        require(host["mode"] == "dedicated" and name in ENDURANCE, "Hardware endurance only")
        expected = make("endurance", name)
    require(job == expected, "Changed trial parameters")


def interval_total(intervals):
    """Reproduce the sealed v1 reports' mixed integer and float reduction."""
    # Python's sum changed across supported interpreters. The original reports
    # used Neumaier compensation for floating intervals only. Whole milliseconds
    # encoded as JSON integers were added directly, retaining prior compensation.
    # A plain left fold changes trial 0021. Compensating integers changes 0062.
    total = 0
    correction = 0.0
    for value in intervals:
        updated = total + value
        if type(value) is float:
            if abs(total) >= abs(value):
                correction += (total - updated) + value
            else:
                correction += (value - updated) + total
        total = updated
    return total + correction if correction else total


def _measure(intervals, ticks):
    """Validate once and use the same binary64 total for elapsed time and rates."""
    require(0 < len(intervals) <= 1_000_000 and all(type(t) in (float, int) and math.isfinite(t)
            and t > 0 for t in intervals), "Invalid intervals")
    count = len(intervals)
    require(type(ticks) is int and 0 < ticks <= 30 * count, "No tick progress or catch-up overflow")
    times = sorted(intervals)
    total = interval_total(intervals)

    def low(fraction):
        n = math.ceil(count * fraction / 100)
        return n * 1000 / interval_total(times[-n:])

    return total, dict(fps=count * 1000 / total, ticksPerSecond=ticks * 1000 / total,
                       meanMs=total / count, maxMs=times[-1], low1Fps=low(1), low01Fps=low(.1),
                       **{f"p{p}Ms": times[math.ceil(count * p / 100) - 1] for p in (50, 95, 99)})


def metrics(intervals, ticks):
    return _measure(intervals, ticks)[1]


def close(a, b):
    return math.isclose(a, b, abs_tol=1e-6, rel_tol=1e-10)


def verify_legacy(data, host, expected):
    require(data["status"] == "PASS" and data["zipSha256"] == expected["zipSha256"]
            and data["softwareRequested"] == (host["mode"] == "swiftshader")
            and data["chromium"] == host["browser"] and data["cpu"] == host["cpu"]
            and data["os"] == host["kernel"] and data["offline"] and data["living"]
            and data["requestedSeconds"] == 15 and data["warmupMs"] == 2000
            and data["viewport"] == dict(width=1920, height=1080)
            and data["drawingBuffer"] == SIZE, "Historical protocol changed")
    for state in (data["first"], data["last"]):
        require(state["screen"] == "flying" and state["mode"] == "living" and state["region"] == "rift"
                and state["speed"] == 155 and state["ruleset"] == 5 and state["seed"] == SEED
                and state["quality"] == "high" and not state["cockpit"] and state["traffic"]["density"] == "frontier"
                and state["stats"]["terrain"]["chunks"] == 169, "Different historical workload")
    require(data["ticks"] == data["last"]["tick"] - data["first"]["tick"], "Historical tick mismatch")
    return dict(device=data["gpu"], buffer=data["drawingBuffer"], viewport=SIZE, dpr=1)


# Preserve the authored JS object order for the command fingerprint. Trial
# JSON is canonicalised by key, so it cannot independently supply this order.
TAPES = json.loads(Path(__file__).with_name("observatory_traces.json").read_text(encoding="utf-8"))


@lru_cache(maxsize=512)
def input_hash(name, count):
    def fold(data, h=0x811C9DC5):
        for byte in data:
            h = ((h ^ byte) * 0x01000193) & 0xFFFFFFFF
        return h

    tick, value = 0, 0x811C9DC5
    for run in TAPES[name]["trace"]:
        command = fold(json.dumps(run["input"], separators=(",", ":")).encode())
        while tick < min(run["until"], count):
            value = fold(tick.to_bytes(4, "little") + command.to_bytes(4, "little"), value)
            tick += 1
        if tick == count:
            break
    return f"{value:08x}"


def verify_trace(data, ids):
    transitions = data["transitions"]
    require(len(transitions) == data["transitionCount"] <= 4096, "Transition history mismatch")
    total = 0
    for index, plan in enumerate([t["summary"] for t in transitions] + [data["workload"]]):
        name = ids[index % len(ids)]
        ticks, tape = plan["tick"], TAPES[name]
        require(plan["id"] == name and plan["version"] == 1 and plan["seed"] == SEED
                and plan["trace"] == tape["trace"] and plan["ruleset"] is not None
                and type(ticks) is int and 0 < ticks <= tape["limit"]
                and plan["hash"] == input_hash(name, ticks) and plan["status"] != "lost"
                and plan["done"] == (ticks == tape["limit"]), "Invalid input history")
        if index < len(transitions):
            require(plan["done"] and transitions[index]["id"] == ids[(index + 1) % len(ids)],
                    "Skipped or early workload transition")
        total += ticks
    require(total == data["ticks"] + data["warmupTicks"], "Unaccounted ticks")


def check_effects(settings):
    tier = settings["quality"]
    effective = settings["effective"]
    level = list(TIERS).index(tier)
    expected = dict(quality=tier, level=level, height=TIERS[tier], resolution=100, size=1, exposure=1,
                    effects=True, detail=level > 0, lights=True, particles=True, weather=level > 0,
                    bloom=level >= 2, grade=level >= 2, shadows=False, fov=62, adaptiveResolution=False)
    require(settings["hz"] == 120 and settings["audioRequested"] and effective["sound"]["master"] > 0
            and all(effective[key] == value for key, value in expected.items()),
            "Effective profile or simulation frequency changed")


def verify_trial(job, result, host, source):
    """An early stop is never promoted to a completed trial by a high FPS value."""
    protocol = edition(source)
    check_job(job, host, protocol)
    legacy = job["detail"] == "legacy"
    package = protocol.reference if job["build"] == protocol.builds[0] else source
    require(result["job"] == job and result["zipSha256"] == package["zipSha256"]
            and result["hostSha256"] == hashlib.sha256(encode(host)).hexdigest(),
            "Package, workload or host binding mismatch")
    if result["capture"] == "INCOMPLETE":
        require(result["reason"], "Missing interruption reason")
        return dict(status="INCOMPLETE", reason=result["reason"], metrics=None)
    require(result["capture"] == "PASS" and not result["errors"], "Unsuccessful capture")
    data = result["data"]
    require(not data["errors"], "Trial has errors")
    intervals = data["intervalsMs"]
    measured, values = _measure(intervals, data["ticks"])
    require(data["frames"] == len(intervals) and measured + 1e-6 >= job["seconds"] * 1000
            and result["wallMs"] + 100 >= measured + job["warmup"] * 1000,
            "Early termination or incorrect frame count")
    verdict = "PASS" if values["fps"] >= 60 else "FAIL"
    if legacy:
        renderer = verify_legacy(data, host, package)
        require(all(close(data[k], values[k]) for k in ("fps", "ticksPerSecond"))
                and close(data["seconds"] * 1000, measured) and data["mean60Fps"] == verdict,
                "Legacy statistics mismatch")
    else:
        renderer = data["renderer"]
        require(data["schema"] == "free-vector.observatory.telemetry.v1"
                and data["phase"] == "complete" and data["status"] == verdict and not renderer["masked"]
                and result["chromium"] == host["browser"] and all(data["config"][k] == v
                for k, v in config(job).items()), "Invalid renderer, phase or configuration")
        require(renderer["viewport"] == SIZE and renderer["dpr"] == 1
                and renderer["buffer"] == dimensions(job["quality"]), "Resolution mismatch")
        require(all(close(data["metrics"][k], v) for k, v in values.items())
                and close(measured, data["elapsedMs"]) and data["warmupMs"] + 1e-6 >= job["warmup"] * 1000
                and data["catchUps"] == sum(t > 250 for t in intervals), "Telemetry mismatch")
        require(not result["contextLosses"] and renderer["device"] == result["device"],
                "Context loss or device change")
        # The first, superseded, FV-009 diagnostic did not observe the mixer.
        # Only its archived package may lack this field.
        if result["zipSha256"] != FIRST_ZIP:
            require(result.get("backgroundLimit") == dict(retro=6, classic=10, high=13, ultra=16)[job["quality"]],
                    "Mixer differs from recorded quality")
        check_effects(data["config"])
        verify_trace(data, job["ids"])
        if job["group"] == "endurance":
            require(result["careerAfter"] == CAREER and result["measurementWallMs"] >= job["seconds"] * 1000
                    and len(result["samples"]) >= 2 and data["transitionCount"] >= len(job["ids"]),
                    "Endurance run did not complete or restore career")
    check_renderer(host, renderer["device"])
    probe = job["seconds"] < 15 or job["warmup"] < 2
    return dict(status="INCOMPLETE" if probe else verdict,
                reason="Short diagnostic probe, excluded from acceptance" if probe else
                ("Mean below 60 FPS" if verdict == "FAIL" else ""),
                metrics=values, renderer=renderer["device"], rendererInfo=renderer,
                frames=data["frames"], ticks=data["ticks"], resources=data.get("resources"),
                elapsedMs=measured, wallMs=result["wallMs"], simulationSeconds=data["ticks"] / 120,
                catchUps=sum(t > 250 for t in intervals), transitionCount=data.get("transitionCount"),
                p99Above33Ms=values["p99Ms"] > 1000 / 30, completed=not probe,
                scriptsCompleted=None if legacy else data["transitionCount"] + int(data["workload"]["done"]))


def aggregates(rows):
    groups = {}
    for row in rows:
        if row["status"] not in ("PASS", "FAIL"):
            continue
        key = (row["id"], row["quality"], row["build"], row["detail"], row["seconds"], row["warmup"])
        groups.setdefault(key, []).append(row["metrics"]["fps"])
    return [dict(id=k[0], quality=k[1], build=k[2], detail=k[3], seconds=k[4], warmup=k[5],
                 repetitions=len(v), individualFps=v, meanFps=statistics.mean(v),
                 medianFps=statistics.median(v), minFps=min(v), maxFps=max(v),
                 stdevFps=statistics.stdev(v) if len(v) > 1 else None)
            for k, v in sorted(groups.items())]


def differences(rows, protocol=RELEASE):
    matched = []
    for name, field, before, after in [("living", "build", *protocol.builds),
                                       ("atmosphere", "detail", "minimal", "full")]:
        group = [row for row in rows if row["id"] == name]
        for trial in sorted({row["trial"] for row in group}):
            pair = {r[field]: r for r in group if r["trial"] == trial and r["status"] in ("PASS", "FAIL")}
            if before not in pair or after not in pair:
                continue
            a, b = pair[before], pair[after]
            require(a["rendererInfo"] == b["rendererInfo"], "Renderer changed within pair")
            matched.append(dict(id=name, trial=trial, before=before, after=after,
                                deltaMeanMs=b["metrics"]["meanMs"] - a["metrics"]["meanMs"],
                                deltaFps=b["metrics"]["fps"] - a["metrics"]["fps"]))
    return matched
