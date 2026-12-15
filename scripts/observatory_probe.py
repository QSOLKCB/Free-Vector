# SPDX-License-Identifier: Apache-2.0
"""One isolated Observatory browser trial. Called by observatory.py under a parent watchdog."""
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import platform
import re
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import monotonic

from observatory_contract import (CAREER, ROOT, UNKNOWN, check_renderer, config, encode,
                                  require, sha, write)


def command(*args):
    try:
        return subprocess.check_output(args, text=True, stderr=subprocess.DEVNULL,
                                       timeout=5).strip() or UNKNOWN
    except (OSError, subprocess.SubprocessError):
        return UNKNOWN


def display():
    lines = command("xrandr", "--current").splitlines()
    return [line.strip() for line in lines if " connected " in line or "*" in line] or UNKNOWN


def gpu_query(samples=False):
    fields = ("name,utilization.gpu,memory.used,memory.free,temperature.gpu" if samples
              else "name,driver_version,memory.total")
    response = command("nvidia-smi", "--query-gpu=" + fields, "--format=csv,noheader,nounits")
    if response == UNKNOWN:
        return []
    keys = ("name", "utilizationPercent", "usedMiB", "freeMiB", "temperatureC") if samples else (
        "name", "driver", "vramMiB")
    rows = []
    for row in response.splitlines():
        fields = [x.strip() for x in row.split(",")]
        if len(fields) == len(keys):
            rows.append({k: (v if k in ("name", "driver") else int(v) if v.isdigit() else None)
                         for k, v in zip(keys, fields)})
    return rows


def host_identity(options):
    try:
        os_name = platform.freedesktop_os_release()["PRETTY_NAME"]
    except (KeyError, OSError, AttributeError):
        os_name = platform.platform()
    try:
        cpu = next(line.split(":", 1)[1].strip() for line in Path("/proc/cpuinfo").read_text().splitlines()
                   if line.startswith("model name"))
    except (StopIteration, OSError):
        cpu = platform.processor() or platform.machine()
    try:
        ram = os.sysconf("SC_PHYS_PAGES") * os.sysconf("SC_PAGE_SIZE")
    except (AttributeError, OSError, ValueError):
        ram = None
    executable = options.chromium.resolve()
    version = command(str(executable), "--version")
    match = re.search(r"\d+\.\d+\.\d+\.\d+", version)
    require(match, "Cannot identify installed Chromium version")
    return dict(os=os_name, kernel=platform.platform(), cpu=cpu, ramBytes=ram, threads=os.cpu_count(),
                browser=match.group(), executable=executable.name, browserVersion=version,
                executableSha256=sha(executable), mode=options.mode, expectGpu=options.expect_gpu,
                gpu=gpu_query(), display=display(), viewport=[1920, 1080], dpr=1, adaptive=False,
                python=platform.python_version(), uv=command("uv", "--version"), bun=command("bun", "--version"),
                playwright=importlib.metadata.version("playwright"))


def resources(browser_session, page_session, start):
    # Sum of per-process RSS double-counts shared pages. Retain the individual
    # measurements and kinds rather than labelling the total as unique usage.
    processes, heap = [], None
    try:
        heap = page_session.send("Runtime.getHeapUsage")
        for proc in browser_session.send("SystemInfo.getProcessInfo")["processInfo"]:
            try:
                status = Path(f'/proc/{proc["id"]}/status').read_text()
                rss = int(re.search(r"VmRSS:\s+(\d+)", status)[1]) * 1024
            except (OSError, TypeError):
                rss = None
            processes.append(dict(type=proc["type"], rssBytes=rss, cpuSeconds=proc["cpuTime"]))
    except Exception:
        pass  # Missing CDP fields must never become zero-size measurements.
    return dict(wallMs=(monotonic() - start) * 1000, jsHeap=heap, processes=processes,
                deviceSamples=gpu_query(True))


def read_renderer(page):
    return page.evaluate("""() => {
        const gl=document.querySelector('#world').getContext('webgl2')
        const ext=gl?.getExtension('WEBGL_debug_renderer_info')
        return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'UNAVAILABLE'
    }""")


def recover(page):
    # The original campaign-independent UI receipt exercises a real download
    # and subsequent import in the same browser after the measured interval.
    from smoke_ascension import SOURCE, enter, journal, restore, wait
    require(journal(page) is None, "Laboratory wrote a career")
    data = SOURCE.read_bytes()
    require(hashlib.sha256(data).hexdigest() == CAREER, "Career fixture changed")
    page.reload()
    enter(page, "#career")
    wait(page, "flightReport().player?.rev===0 && !document.querySelector('#port').inert")
    restore(page, data)  # Compares the browser download byte for byte.
    return hashlib.sha256(journal(page).encode()).hexdigest()


def observe(options, result, progress):
    from playwright.sync_api import sync_playwright
    from benchmark import VIEW, read_game
    job, host = result["job"], options["host"]
    software = host["mode"] == "swiftshader"
    flags = ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"] if software else []
    errors, warnings = result["errors"], result["warnings"]

    def log(bucket, item):
        if len(bucket) < 80:
            bucket.append(str(item)[:480])

    with TemporaryDirectory() as directory, sync_playwright() as pw:
        path = Path(directory) / "index.html"
        payload = Path(options["zip"]).read_bytes()
        require(hashlib.sha256(payload).hexdigest() == result["zipSha256"], "Package changed")
        path.write_bytes(read_game(payload))
        browser = pw.chromium.launch(executable_path=options["chromium"], headless=software, args=flags)
        result["chromium"] = browser.version
        require(browser.version == host["browser"], "Browser version changed")
        page = browser.new_page(viewport=VIEW, device_scale_factor=1, offline=True, service_workers="block")
        page.set_default_timeout(60000)
        page.on("pageerror", lambda e: log(errors, e))
        page.on("crash", lambda _: log(errors, "Renderer crashed"))
        page.on("websocket", lambda _: log(errors, "Unexpected WebSocket"))
        page.on("console", lambda msg: log(errors if msg.type == "error" else warnings, msg.text)
                if msg.type in ("warning", "error") else None)

        def restrict(route):
            if route.request.url == path.as_uri():
                route.continue_()
            else:
                log(errors, "Unexpected request " + route.request.url[:120])
                route.abort()

        page.route("**/*", restrict)
        page.add_init_script("""window.__fvLost=0
            document.addEventListener('webglcontextlost',()=>window.__fvLost++,true)""")
        start = monotonic()
        page.goto(path.as_uri())
        page.locator("#observatory").press("Enter")
        require(page.evaluate("!!window.flightObservatory"), "Missing laboratory API")
        result["menuMs"] = (monotonic() - start) * 1000
        result["device"] = read_renderer(page)
        check_renderer(host, result["device"])
        browser_cdp, page_cdp = browser.new_browser_cdp_session(), page.context.new_cdp_session(page)
        samples = result["samples"]
        samples.append(resources(browser_cdp, page_cdp, start))
        begin = monotonic()
        result["backgroundLimit"] = page.evaluate("""cfg=>{
            window.flightObservatory.start(cfg);
            return window.spectacleSound().backgroundLimit;
        }""", config(job))
        result["startMs"] = (monotonic() - begin) * 1000
        sample_at = monotonic() + (30 if job["group"] == "endurance" else 5)
        checkpoint = 0
        while True:
            status = page.evaluate("window.flightObservatory.status()")
            now = monotonic()
            result["measurementWallMs"] = (now - begin) * 1000
            result["progress"] = status
            if now >= checkpoint:
                write(progress, result)
                checkpoint = now + 10
            if status["phase"] in ("failed", "stopped", "complete") or errors:
                break
            if job["detail"] == "full" and now >= sample_at:
                samples.append(resources(browser_cdp, page_cdp, start))
                sample_at = now + (30 if job["group"] == "endurance" else 5)
            page.wait_for_timeout(1000 if job["group"] == "endurance" else 250)
        samples.append(resources(browser_cdp, page_cdp, start))
        report = json.loads(page.evaluate("JSON.stringify(window.flightObservatory.report())"))
        result["data"] = report
        result["contextLosses"] = page.evaluate("window.__fvLost")
        require(not result["contextLosses"], "WebGL context lost")
        require(report["phase"] == "complete", f'Failed or interrupted trial {report["errors"]}')
        require(report["renderer"]["device"] == result["device"], "Renderer changed")
        if job["group"] == "endurance":
            result["careerAfter"] = recover(page)
        browser.close()


def run(options):
    job, host = options["job"], options["host"]
    output = Path(options["output"])
    result = dict(job=job, zipSha256=options["digest"], hostSha256=hashlib.sha256(encode(host)).hexdigest(),
                  capture="INCOMPLETE", reason="Interrupted browser trial", samples=[], errors=[], warnings=[])
    start = monotonic()
    write(output, result)
    try:
        if job["detail"] == "legacy":
            # Launch the preserved script verbatim, including its original RAF
            # observer, eligibility assertions and fixed two-second warm-up.
            mode = ["--software"] if host["mode"] == "swiftshader" else ["--expect-gpu", host["expectGpu"]]
            proc = subprocess.run([sys.executable, str(ROOT / "scripts/benchmark.py"), options["zip"],
                                   "--living", "--seconds", "15", "--chromium", options["chromium"], *mode],
                                  stdout=subprocess.PIPE, text=True)
            result["data"] = json.loads(proc.stdout)
            require(not proc.returncode, "Historical capture failed " + str(result["data"]["errors"]))
        else:
            observe(options, result, output)
        require(not result["errors"], "Browser errors " + str(result["errors"][:2]))
        result.update(capture="PASS", reason="")
    except Exception as error:
        result.update(capture="INCOMPLETE", reason=f"{type(error).__name__} {error}"[:600])
    result["wallMs"] = (monotonic() - start) * 1000
    write(output, result)


if __name__ == "__main__":
    run(json.load(sys.stdin))
