#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Transfer public pilot fixtures between disposable disconnected Chromium profiles."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from smoke_ascension import export, extract, start
from smoke_explore import require, wait
from smoke_living import enter
from smoke_logbook import accept_order

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "evidence/fv-007"
ENDINGS = ("mutual", "office", "bond")
SELECTION = ("legacy-prefix", "tests/fixtures/shipyard-v2.json", "evidence/fv-006a/voyage/surface-v3.json",
             "evidence/fv-006d/voyage/orbital.json", "evidence/fv-006e/jump/abroad.json")


def digest(data):
    return sha256(data).hexdigest()


def fixtures():
    migration = (ARCHIVE / "foundation/journals.json").read_bytes()
    endings = (ARCHIVE / "playthroughs/index.json").read_bytes()
    require(digest(migration) == "077af798d26a72ebd4b903eb1fccdf37f1d5f1ea11edb42a9d40504d24bf35cd",
            "Unrecognised migration index")
    require(digest(endings) == "b3a0e2bb6249eabe6d90020238a88c9de2a7c1629229faed3cebccc5706848c4",
            "Unrecognised campaign index")
    panel = {row["name"]: row for row in json.loads(migration)["rows"]}
    for name in SELECTION:
        # The v1 captain is the verified original prefix of the v2 fixture.
        if name == "legacy-prefix":
            data = subprocess.check_output(["bun", "scripts/shipyard-fixture.js"], cwd=ROOT).rstrip(b"\n")
        elif name == SELECTION[1]:
            data = (ROOT / name).read_bytes().rstrip(b"\n")
        else:
            data = (ROOT / name).read_bytes()
        require(digest(data) == panel[name]["source"], "Different fixture " + name)
        yield name, data, panel[name]["restored"]
    for name in ENDINGS:
        data = (ARCHIVE / f"playthroughs/{name}-pilot.json").read_bytes()
        expected = json.loads(endings)["endings"][name]["completedSha256"]
        require(digest(data) == expected, "Different ending " + name)
        yield name, data, expected


def import_file(page, data):
    enter(page, "#port-tab-log")
    with page.expect_file_chooser() as chooser:
        enter(page, "#port-import")
    chooser.value.set_files(dict(name="public-pilot.json", mimeType="application/json", buffer=data))
    accept_order(page, "Restore")


def load(page, data, reset):
    # Different endings share the same captain and diverge at a hearing.
    # Reset only this disposable test slot, through the normal confirmation.
    if reset:
        enter(page, "#port-tab-log")
        enter(page, "#port-reset")
        accept_order(page, "New pilot")
        wait(page, "flightReport().player.rev===0 && !document.querySelector('#port').inert")
    import_file(page, data)
    rev = json.loads(data)["player"]["rev"]
    wait(page, f"flightReport().player.rev==={rev} && !document.querySelector('#port').inert")
    # A captain in Lyra has Atlas and Logbook but no home Concourse.
    return export(page)


def first_profile(page, samples, report):
    files = {}
    for name, source, expected in samples:
        report["checking"] = name
        print("Exporting", name, flush=True)
        portable = load(page, source, bool(files))
        require(digest(portable) == expected, f"Unrecognised canonical export for {name}")
        old, saved = json.loads(source), json.loads(portable)
        require(saved["format"] == "fv.independent.v3" and saved["id"] == old["id"]
                and saved["entries"] == old["entries"], "Historical receipts changed")
        if old["format"] != saved["format"]:
            require(saved["expansion"]["sourceSha256"] == digest(source), "Missing cutover")
            with page.expect_download() as dl:
                enter(page, "#port-original")
            require(Path(dl.value.path()).read_bytes() == source, "Historical export changed")
        else:
            require(source == portable, "Native v3 export changed")
        files[name] = portable
    return files


def second_profile(page, samples, files, report):
    for name, source, expected in samples:
        report["checking"] = name
        print("Restoring", name, flush=True)
        portable = files[name]
        second = load(page, portable, bool(report["transfers"]))
        require(second == portable and digest(second) == expected, "Second download differs")
        player = json.loads(portable)["player"]
        require(page.evaluate("flightReport().player") == player, "Port state differs from download")
        if name == "mutual":
            import_file(page, files["office"])
            wait(page, "document.querySelector('#port-message').innerText.includes('conflicts')")
            require(export(page) == portable, "A conflicting ending replaced this captain")
            report["rejected"].append("conflicting ending")
        if name == "legacy-prefix":
            bad = json.loads(portable)
            bad["player"]["credits"] += 1
            import_file(page, json.dumps(bad, separators=(",", ":"), ensure_ascii=False).encode())
            wait(page, "document.querySelector('#port-message').innerText.includes('verification failed')")
            require(export(page) == portable, "Tampered balance replaced this captain")
            report["rejected"].append("inflated balance")
        case = player.get("sovereignty", {})
        if name in ENDINGS:
            require(case.get("ending") == name and len(case["receipts"]) == len(case["evidence"]) == 18
                    and len(case["decisions"]) == 6, "Incomplete ending")
        else:
            require("sovereignty" not in player, "Campaign was activated by import")
        report["transfers"].append(dict(
            fixture=name, sourceFormat=json.loads(source)["format"], inputSha256=digest(source),
            exportSha256=digest(portable), secondSha256=digest(second), revision=player["rev"],
            credits=player["credits"], vessel=player["vessel"], station=player["station"],
            system=player.get("jump", {}).get("system", "reach"), ending=case.get("ending"),
            charters=[k for k in ("network", "capital", "industry", "jump", "sovereignty") if k in player]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    output = args.out
    output.parent.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", viewport=dict(width=1440, height=900), offline=True, quality="retro",
                  errors=[], unexpectedRequests=[], screenshots={}, transfers=[], rejected=[],
                  scope="Two fresh Chromium profiles. Confirmed reset between public fixtures. Native file picker and downloads. Synthetic input.")
    try:
        samples = list(fixtures())
        with TemporaryDirectory() as tmp, sync_playwright() as pw:
            args.hardware, args.quality, args.out = False, report["quality"], Path(tmp)
            path = Path(tmp) / "index.html"
            report["zipSha256"] = extract(args.zip, path)
            report["runtimeSha256"] = digest(path.read_bytes())
            with start(pw, path.as_uri(), args, report) as page:
                files = first_profile(page, samples, report)
            with start(pw, path.as_uri(), args, report) as page:
                second_profile(page, samples, files, report)
        require(not report["errors"] and not report["unexpectedRequests"], "Browser or offline guard failed")
        del report["checking"]
        report["status"] = "PASS"
    except Exception as error:
        report["errors"].append(f"{type(error).__name__} {str(error)[:1200]}")
    output.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")
    print(report["status"], len(report["transfers"]), "verified transfers", report["errors"][:2])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
