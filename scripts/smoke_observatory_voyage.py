#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Replay the entire offline matrix with controlled RAF. No performance qualification."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game
from observatory_contract import CAREER, SEED, TAPES, WORKLOADS, encode, input_hash, require, verify_trace, write
from observatory_probe import read_renderer, recover
from smoke_ascension import journal
from smoke_spectacle import DRIVER
from smoke_underworld import FLAGS

VIEW = dict(width=768, height=640)
CYCLE = sum(TAPES[name]["limit"] for name in WORKLOADS)
SEQUENCE = (*WORKLOADS, WORKLOADS[0])
CONFIG = dict(id=WORKLOADS[0], ids=list(WORKLOADS), seed=SEED, quality="retro", audio=True,
              particles=True, seconds=300, warmup=0, detail="full")
# Finish a callback exactly on these event boundaries in addition to every
# mission endpoint. Never advance a simulation object directly.
MARKERS = {"tunnel": {687: "portal"}, "destruction": {858: "destroyed"},
           "carrier": {272: "launch", 1570: "recover"}, "mining": {304: "oreCut"},
           "jump": {1938: "jump", 2118: "arrive"}}
EVENTS = {
    "atmosphere": ("incoming",), "tunnel": ("portal", "checkpoint"),
    "fighter": ("disabled", "salvage"), "fleet": ("launch", "hit", "destroyed"),
    "destruction": ("destroyed", "wreck"), "carrier": ("launch", "return", "recover", "dock"),
    "station": ("arrival", "laneEnter", "laneExit", "won"), "surface-mining": ("oreCut", "oreCollect"),
    "mining": ("oreCut", "oreCollect"), "jump": ("jump", "arrive"),
    "campaign": ("dock", "won"), "transitions": ("won",)
}
COUNTERS = ("calls", "triangles", "geometries", "textures", "activeMaterials", "activeGeometryBytes",
            "activeMapBytes", "heapBytes", "particles", "fragments", "bursts", "voices", "peakVoices",
            "loops", "audioBankBytes", "droppedCues", "audioState", "createBuffer", "deleteBuffer",
            "createTexture", "deleteTexture", "terrainCacheBytes")

# At most eight draws per browser task. Yield regularly to the real audio
# thread, GL driver and browser event loop. Short final callbacks land on
# exact tick boundaries. The initial zero-time frame is an unmeasured anchor.
DRIVE = """ticks=>{
  const api=window.flightObservatory;
  for(let n=ticks;n>0;n-=30){
    observe(Math.min(n,30)*1000/120);
    if(api.status().phase!=='running')throw Error('Recording interrupted: '+api.report().errors);
  }
  return api.status();
}"""
READ = """()=>{
  const api=window.flightObservatory;
  return {plan:api.report().workload, draw:api.live().resources, audio:window.spectacleSound()};
}"""


def subset(source, fields):
    return {key: source[key] for key in fields}


def sample(page, name, tick, total):
    snap = page.evaluate(READ)
    plan = snap["plan"]
    require(plan["id"] == name and plan["tick"] == tick and plan["hash"] == input_hash(name, tick),
            f"Incorrect admission at {name}/{tick}")
    draw = subset(snap["draw"], COUNTERS)
    require(draw["calls"] > 0 and draw["triangles"] > 0 and draw["geometries"] > 0,
            f"Missing rendered scene at {name}/{tick}")
    require(snap["audio"]["backgroundLimit"] == 6, f"Wrong Retro mixer at {name}/{tick}")
    require(draw["audioState"] == "running" and 0 < draw["loops"] <= 21
            and 0 <= draw["voices"] <= draw["peakVoices"] <= 24, f"Audio lifecycle at {name}/{tick}")
    return dict(id=name, missionClass=plan["kind"], tick=tick, recordingTick=total,
                events=plan["events"], hash=plan["hash"], draw=draw, audio=snap["audio"])


def verify_endpoints(data, sequence=SEQUENCE):
    plans = [item["summary"] for item in data["transitions"]] + [data["workload"]]
    require(len(plans) == len(sequence) and plans[0] == plans[-1], "Atmosphere repeat diverged")
    for name, plan in zip(sequence, plans, strict=True):
        require(plan["done"] and plan["id"] == name and plan["tick"] == TAPES[name]["limit"],
                f"Missing terminal tick for {name}")
        for event in EVENTS.get(name, ()):
            require(plan["events"].get(event, 0) > 0, f"Missing {event} during {name}")
        if name in ("station", "transitions"):
            receipt = plan["settlement"]
            expected = ("cinderWest", 4065, 568, 5) if name == "station" else ("outpost", 2897, 500, 4)
            require((receipt["station"], receipt["credits"], receipt["sale"], receipt["rev"]) == expected
                    and receipt["purchase"] == -103 and receipt["arrival"] == 0
                    and receipt["credits"] == receipt["departureCredits"] + receipt["sale"],
                    f"Commercial settlement mismatch for {name}")
        else:
            require(plan["settlement"] is None, f"Unexpected sale during {name}")


def exercise(page, report, cycles=1):
    sequence = (*(WORKLOADS*cycles), WORKLOADS[0])
    config = dict(CONFIG,seconds=300*cycles)
    page.locator("#observatory").press("Enter")
    require(page.evaluate("flightObservatory.workloads().map(w=>w.id)") == list(WORKLOADS),
            "Packaged workload registry changed")
    require(journal(page) is None, "Inherited career")
    report["renderer"] = read_renderer(page)
    require("swiftshader" in report["renderer"].lower(), "Unexpected software renderer")
    page.evaluate("c=>{flightObservatory.start(c); observe(0)}", config)
    total = 0
    for index, name in enumerate(sequence):
        position = 0
        for target in [*MARKERS.get(name, {}), TAPES[name]["limit"]]:
            while position < target:
                count = min(240, target - position)
                status = page.evaluate(DRIVE, count)
                position += count
                total += count
                require(status["ticks"] == total and status["transitionCount"] == index,
                        f"Unexpected clock or plan at {name}/{position}")
            point = sample(page, name, position, total)
            if position in MARKERS.get(name, {}):
                event = MARKERS[name][position]
                require(point["events"].get(event, 0) > 0, f"Missing {event} at {name}/{position}")
                report["markers"].append(dict(event=event, **point))
            else:
                report["checkpoints"].append(point)
        print(name, position, total, flush=True)
    page.evaluate("flightObservatory.stop()")
    data = page.evaluate("flightObservatory.report()")
    verify_trace(data, WORKLOADS)
    verify_endpoints(data, sequence)
    require(data["phase"] == "stopped" and data["status"] == "INCOMPLETE" and not data["errors"],
            "Controlled run must stop explicitly")
    require(CYCLE == 28055 and total == data["ticks"] == CYCLE*cycles+2400 and data["warmupTicks"] == 0
            and data["transitionCount"] == 14*cycles and data["config"]["hz"] == 120
            and data["config"]["audio"] and data["config"]["particles"]
            and data["config"]["quality"] == "retro" and data["renderer"]["buffer"] == [384, 320],
            "Wrong recording configuration or duration")
    require(data["resources"]["samples"] == data["frames"] == len(data["intervalsMs"])
            and data["resources"]["peak"]["peakVoices"] <= 24
            and data["resources"]["peak"]["particles"] <= 32, "Missing samples or unbounded resources")
    # Retain all terminal tapes, the synthetic frame sequence, lifetime peaks
    # and a reduced set of fields every one or three synthetic seconds. Drop
    # artificial timing aggregates entirely. No FPS is reported.
    record = subset(data, ("config", "renderer", "ticks", "frames", "warmupTicks", "phase", "status",
                           "transitionCount", "transitions", "workload", "intervalsMs", "warnings", "errors"))
    record["history"] = [subset(s, ("ticks", "transitionCount", *COUNTERS)) for s in data["history"][::cycles]]
    record["resources"] = {k: subset(data["resources"][k], COUNTERS) for k in ("first", "last", "peak")}
    record["resources"]["samples"] = data["resources"]["samples"]
    report["data"] = record
    before, after = [report["checkpoints"][i]["draw"] for i in (0, -1)]
    report["repeatDelta"] = {k: after[k] - before[k] if type(before[k]) in (int, float)
                            and type(after[k]) in (int, float) else None for k in COUNTERS}
    report["contextLosses"] = page.evaluate("window.__voyageLosses")
    require(report["contextLosses"] == 0 and journal(page) is None, "Context loss or career mutation")
    report["careerAfter"] = recover(page)
    require(report["careerAfter"] == CAREER, "Post-flight export or restoration mismatch")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--chromium", required=True)
    parser.add_argument("--cycles", type=int, default=1, choices=[1,3])
    args = parser.parse_args()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    require(args.zip.stat().st_size <= LIMIT, "Oversized game ZIP")
    payload = args.zip.read_bytes()
    result = dict(schema="free-vector.observatory.voyage.v1", status="fail", performance="NOT RUN",
                  clock="controlled RAF", quality="retro", cycleTicks=CYCLE, viewport=VIEW,
                  zipSha256=sha256(payload).hexdigest(), errors=[], external=[], checkpoints=[], markers=[])
    try:
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            path = Path(folder) / "index.html"
            path.write_bytes(read_game(payload))
            browser = pw.chromium.launch(executable_path=args.chromium, args=FLAGS)
            result["chromium"] = browser.version
            page = browser.new_page(viewport=VIEW, offline=True, service_workers="block", device_scale_factor=1)
            page.set_default_timeout(90000)
            page.on("pageerror", lambda e: result["errors"].append(str(e)[:400]))
            page.on("console", lambda m: result["errors"].append(m.text[:400]) if m.type == "error" else None)
            page.on("websocket", lambda s: result["external"].append(s.url[:120]))
            page.on("crash", lambda _: result["errors"].append("Renderer crashed"))

            def guard(route):
                if route.request.url != path.as_uri():
                    result["external"].append(route.request.url[:120])
                    route.abort()
                else:
                    route.continue_()

            page.route("**/*", guard)
            # The recovery phase reloads the original game under its native clock.
            page.add_init_script("""window.__voyageLosses=0;
              document.addEventListener('webglcontextlost',()=>window.__voyageLosses++,true);
              if(performance.getEntriesByType('navigation')[0]?.type!=='reload'){""" + DRIVER + "}")
            page.goto(path.as_uri())
            exercise(page, result, args.cycles)
            browser.close()
            require(not result["errors"] and not result["external"], "Browser diagnostics")
            require(len(encode(result)) < 500000, "Oversized voyage record")
            result["status"] = "pass"
    except Exception as exc:
        result["errors"].append(str(exc)[:800])
    write(args.out, result)
    print(result["status"], *result["errors"])
    return int(result["status"] != "pass")


if __name__ == "__main__":
    raise SystemExit(main())
