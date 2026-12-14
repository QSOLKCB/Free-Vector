#!/usr/bin/env python3
"""Fly the source from a loopback project subdirectory and exercise the tuning lab."""
import argparse
from functools import partial
from hashlib import sha256
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PREFIX = "/Free-Vector/"


def stage(folder):
    # Only the static runtime goes into the serving directory.
    manifest = []
    for path in sorted([ROOT / "index.html", ROOT / "style.css",
                        *ROOT.glob("src/*.js"), *ROOT.glob("vendor/three/*.js")]):
        relative = path.relative_to(ROOT)
        dest = folder / relative
        dest.parent.mkdir(parents=True, exist_ok=True)
        data = path.read_bytes()
        dest.write_bytes(data)
        manifest.append(f"{sha256(data).hexdigest()}  {relative.as_posix()}\n")
    return sha256("".join(manifest).encode()).hexdigest()


def fly(browser, base, report):
    page = browser.new_page(viewport={"width": 880, "height": 500}, service_workers="block")
    page.set_default_timeout(60000)
    errors, external = report["errors"], report["externalRequests"]
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("response", lambda r: errors.append(f"{r.status} {r.url}") if not r.ok else None)
    page.on("requestfailed", lambda r: errors.append(f"{r.failure} {r.url}"))

    def guard(route):
        if route.request.url.startswith(base):
            report["requests"] += 1
            route.continue_()
        else:
            external.append(route.request.url)
            route.abort()

    page.route("**/*", guard)
    page.route_web_socket("**/*", lambda ws: external.append(ws.url))
    page.goto(base + "?lab=1")
    page.click("#settings")
    page.click("#lab")
    speed = page.locator('#flight-lab input[name="max"]')
    if speed.input_value() != "330":
        raise ValueError("Initial lab profile differs from First Flight")
    speed.fill("220")
    page.get_by_role("button", name="Apply", exact=True).click()
    page.click("#done")
    page.click("#free")
    page.select_option("#density", "peaceful")
    page.click("#launch")
    report["initialSpeed"] = page.evaluate("flightReport().speed")
    page.keyboard.down("w")
    page.wait_for_function("flightReport().throttle === 1 && flightReport().speed === 220")
    tick = page.evaluate("flightReport().tick")
    page.wait_for_function("t => flightReport().tick >= t + 120", arg=tick)
    page.keyboard.up("w")
    panel = page.locator("#flight-diagnostics")
    panel.wait_for(state="visible")
    state = page.evaluate("flightReport()")
    report.update(fullThrottleTick=tick, diagnostics=panel.inner_text(),
                  final={k: state[k] for k in ("screen", "mode", "tick", "throttle", "speed", "stats")})
    if (report["initialSpeed"] != 155 or state["mode"] != "free" or state["screen"] != "flying"
            or state["throttle"] != 1 or state["speed"] != 220 or state["boosting"]
            or "triangles" not in report["diagnostics"] or state["stats"]["triangles"] <= 0):
        raise ValueError("Expected sustained flight with lab settings and diagnostics")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    executable = str(args.chromium.resolve()) if args.chromium else (
        shutil.which("chromium") or shutil.which("google-chrome"))
    report = dict(status="FAIL", errors=[], externalRequests=[], requests=0,
                  scope="Loopback HTTP source", path=PREFIX + "?lab=1", renderer="SwiftShader")
    try:
        with TemporaryDirectory() as folder, sync_playwright() as p:
            report["sourceSha256"] = stage(Path(folder) / "Free-Vector")
            handler = partial(SimpleHTTPRequestHandler, directory=folder)
            with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
                thread = Thread(target=server.serve_forever, daemon=True)
                thread.start()
                try:
                    browser = p.chromium.launch(executable_path=executable, headless=True,
                        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"])
                    report["chromium"] = browser.version
                    fly(browser, f"http://127.0.0.1:{server.server_port}{PREFIX}", report)
                    browser.close()
                finally:
                    server.shutdown()
                    thread.join()
        if not report["errors"] and not report["externalRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc))
    output = json.dumps(report, indent=2, sort_keys=True, allow_nan=False)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(output + "\n", encoding="utf-8")
    print(output)
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
