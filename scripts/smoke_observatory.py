#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Offline UI and recovery checks. One-second probes are never qualification samples."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from benchmark import LIMIT, read_game
from observatory_contract import CAREER, TIERS, WORKLOADS, require
from observatory_probe import read_renderer
from smoke_ascension import SOURCE, journal
from smoke_explore import wait as wait_until
from smoke_underworld import FLAGS


def exercise(page, folder, report):
    def press(selector):
        page.locator(selector).press("Enter")

    def wait(expr):
        wait_until(page, expr, 120)

    def capture(name):
        image = page.screenshot(path=folder / name)
        report["screenshots"][name] = sha256(image).hexdigest()

    def storage():
        return page.evaluate("JSON.stringify(Object.entries(localStorage).sort())")

    def stored():
        require(storage() == original, "Observatory changed browser storage")
        require(sha256(journal(page).encode()).hexdigest() == CAREER, "Unexpected captain change")

    def enter():
        press("#observatory")
        wait("!!window.flightObservatory && !!document.querySelector('#obs-workload')")
        require(page.input_value("#obs-quality") == "classic", "Display preference changed")

    def begin():
        press("#obs-run")
        wait("document.querySelector('.ob-running')?.hidden===false")

    def status():
        return page.evaluate("window.flightObservatory.status()")

    report["renderer"] = read_renderer(page)
    require("swiftshader" in report["renderer"].lower(), "Unexpected test renderer")
    # Only a temporary, fresh offline profile receives the historical fixture.
    # Reload must see the saved preferences even after deliberate context loss.
    require(journal(page) is None, "Inherited logbook")
    fixture = SOURCE.read_text(encoding="utf-8")
    require(sha256(fixture.encode()).hexdigest() == CAREER, "Career fixture changed")
    page.evaluate("""raw=>{
      localStorage.setItem('fv.independent.v3',raw);
      localStorage.setItem('fv.001.preferences',JSON.stringify({
        quality:'classic',seed:87319,master:29,resolution:80,particles:false
      }));
    }""", fixture)
    original = storage()
    page.reload()
    wait("window.flightReport?.().screen==='home'")
    require(page.evaluate("flightReport().quality==='classic' && flightReport().seed===87319"),
            "Test preferences missing")
    enter()
    ids = page.locator("#obs-workload option").evaluate_all("els=>els.map(e=>e.value)")
    require(ids == list(WORKLOADS), "Incomplete selection")
    report["workloadIds"] = ids
    page.select_option("#obs-workload", "fleet")
    page.select_option("#obs-seconds", "1")
    page.select_option("#obs-mode", "compare")
    require(page.is_disabled("#obs-quality"), "Tier selector active during comparison")
    # The previous mixer silently kept the saved Classic budget for all tiers.
    # Observe one live frame per tier, independently of the telemetry export.
    page.evaluate("""()=>{
        const seen=window.recordingLimits={};
        function readTier(){
            const api=window.flightObservatory;
            if(['warmup','running'].includes(api.status().phase)){
                const quality=api.report().config.quality;
                seen[quality] ??= window.spectacleSound().backgroundLimit;
            }
            if(Object.keys(seen).length<4)requestAnimationFrame(readTier);
        }
        requestAnimationFrame(readTier);
    }""")
    begin()
    wait("document.querySelectorAll('#obs-records button').length===4 || "
         "document.querySelector('#obs-error').textContent!==''")
    require(not page.inner_text("#obs-error"), "Failed quality round")
    report["mixerLimits"] = page.evaluate("window.recordingLimits")
    report["restoredLimit"] = page.evaluate("window.spectacleSound().backgroundLimit")
    require(report["mixerLimits"] == dict(retro=6, classic=10, high=13, ultra=16)
            and report["restoredLimit"] == 10, "Mismatched recorded or restored audio tier")
    require("No recommendation" in page.inner_text("#obs-annotation"), "Short run recommendation")
    require(page.locator(".ob-data .ob-line[d^=M]").count() == 2, "Empty recorder plots")
    # Reopen the first row to exercise history navigation. Export must still
    # include the latest full run and all four summaries.
    page.locator("#obs-records button").last.press("Enter")
    require("retro" in page.locator('.ob-data [data-obs="title"]').inner_text().lower(),
            "History selection did not restore the first tier")
    page.locator("#observatory-ui").evaluate("node=>node.scrollTop=0")
    capture("comparison.png")
    with page.expect_download() as download:
        press("#obs-export")
    raw = Path(download.value.path()).read_bytes()
    data = json.loads(raw)
    rows, latest = data["rows"], data["latest"]
    require(data["schema"] == "free-vector.observatory.session.v1" and len(rows) == 4,
            "Session export shape")
    tiers = [r["quality"] for r in rows]
    require(tiers == list(TIERS), "Tier order or count")
    for row in rows:
        require(row["id"] == "fleet" and row["phase"] == "complete" and row["seconds"] == 1
                and row["frames"] > 0 and row["ticks"] > 0 and row["errors"] == []
                and row["config"]["seed"] == 49619 and row["config"]["particles"],
                "Incomplete run in download")
    recording = page.evaluate("window.flightObservatory.report()")
    require(latest == recording and latest["workload"]["id"] == "fleet"
            and latest["frames"] == len(latest["intervalsMs"]), "Not the latest full trace")
    (folder / "session.json").write_bytes(raw)
    report.update(exported=True, exportSha256=sha256(raw).hexdigest(), tiers=tiers)
    stored()

    # Longer requested durations let a slow software device reach Stop without
    # racing the natural end of a probe. Neither interruption counts as a run.
    page.select_option("#obs-mode", "single")
    page.select_option("#obs-quality", "retro")
    page.select_option("#obs-workload", "jump")
    page.select_option("#obs-seconds", "60")
    page.uncheck("#obs-audio")
    page.uncheck("#obs-particles")
    begin()
    # The counters can run several frames ahead of a throttled visual refresh.
    wait("window.flightObservatory.status().frames>=4 && "
         "document.querySelectorAll('.ob-scope .ob-line[d^=M]').length===2")
    capture("live.png")
    press("#obs-stop")
    observed = status()
    require(observed["phase"] == "stopped" and observed["status"] == "INCOMPLETE",
            "Stopped recording counted as complete")
    settings = page.evaluate("window.flightObservatory.report().config")
    require(settings["quality"] == "retro" and not settings["audio"] and not settings["particles"],
            "Explicit overrides lost")
    report["stopped"] = True
    stored()

    page.select_option("#obs-detail", "minimal")
    page.select_option("#obs-workload", "transitions")
    begin()
    wait("window.flightObservatory.status().frames>0")
    require(page.is_hidden(".ob-scope"), "Counters visible in minimal mode")
    page.evaluate("""()=>{
      Object.defineProperty(document,'hidden',{value:true,configurable:true});
      try { document.dispatchEvent(new Event('visibilitychange')); }
      finally { delete document.hidden;document.dispatchEvent(new Event('visibilitychange')); }
    }""")
    hidden = status()
    require(hidden["phase"] == "failed" and hidden["status"] == "INCOMPLETE",
            "Hidden run counted as complete")
    report["visibility"] = "synthetic visibilitychange"
    wait("document.querySelector('.ob-bench')?.hidden===false")
    press("#obs-back")
    wait("flightReport().screen==='home'")
    stored()
    enter()
    require(page.is_disabled("#obs-export") and not page.locator("#obs-records button").count(),
            "Stale records after restart")
    report["restarted"] = True
    page.select_option("#obs-quality", "retro")
    page.select_option("#obs-workload", "mining")
    page.select_option("#obs-seconds", "60")
    begin()
    wait("window.flightObservatory.status().frames>0")
    supported = page.evaluate("""()=>{
      const gl=document.querySelector('#world').getContext('webgl2');
      const ext=gl.getExtension('WEBGL_lose_context');
      ext?.loseContext();
      return !!ext;
    }""")
    if supported:
        wait("document.querySelector('#display-recovery')?.hidden===false")
        require(status()["status"] == "INCOMPLETE", "Context loss counted as complete")
        capture("recovery.png")
        stored()
        with page.expect_event("load"):
            press("#display-reload")
        wait("window.flightReport?.().screen==='home'")
        require(page.evaluate("!document.querySelector('#world').getContext('webgl2').isContextLost()"),
                "No usable WebGL context after restart")
        report["contextLoss"] = "WEBGL_lose_context and reload"
    else:
        report["contextLoss"] = "UNAVAILABLE"
    stored()
    report.update(unchangedCareerSha256=CAREER, preferencesUnchanged=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    require(args.zip.stat().st_size <= LIMIT, "Oversized archive")
    payload = args.zip.read_bytes()
    report = dict(status="fail", zipSha256=sha256(payload).hexdigest(), screenshots={},
                  viewport=dict(width=1280, height=800), errors=[], external=[],
                  purpose="UI probes only. Excluded from performance qualification.")
    try:
        with TemporaryDirectory() as directory, sync_playwright() as pw:
            path = Path(directory) / "index.html"
            path.write_bytes(read_game(payload))
            browser = pw.chromium.launch(executable_path=args.chromium, args=FLAGS)
            report["chromium"] = browser.version
            page = browser.new_page(offline=True, service_workers="block", viewport=report["viewport"],
                                    device_scale_factor=1)
            page.set_default_timeout(120000)
            page.on("pageerror", lambda e: report["errors"].append(str(e)))
            page.on("console", lambda m: report["errors"].append(m.text) if m.type == "error" else None)
            page.on("websocket", lambda s: report["external"].append(s.url[:120]))
            page.on("crash", lambda _: report["errors"].append("Renderer crashed"))

            def guard(route):
                if route.request.url != path.as_uri():
                    report["external"].append(route.request.url[:120])
                    route.abort()
                else:
                    route.continue_()

            page.route("**/*", guard)
            page.goto(path.as_uri())
            exercise(page, args.out, report)
            browser.close()
            require(not report["errors"] and not report["external"], "Browser diagnostics")
            report["status"] = "pass"
    except Exception as error:
        report["errors"].append(str(error))
    (args.out / "report.json").write_text(
        json.dumps(report, allow_nan=False, sort_keys=True, indent=2) + "\n", encoding="utf-8")
    print(report["status"], *report["errors"])
    return int(report["status"] != "pass")


if __name__ == "__main__":
    raise SystemExit(main())
