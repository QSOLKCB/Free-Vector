#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Record one human-operated input rig in an isolated, visible offline game."""
import argparse
from datetime import datetime, timezone
import hashlib
from pathlib import Path
from tempfile import TemporaryDirectory

from observatory import manifest, source
from observatory_contract import require, sha, write
from observatory_probe import host_identity, read_renderer

RIGS = ("keyboard-mouse", "gamepad", "stick", "throttle", "pedals", "mixed")
CHECKS = {
    "calibration": "Settings → Controllers. Test range, rest, inversion, dead zones and remapping.",
    "steering": "Free Flight. Check small movements, both extremes, centring and drift.",
    "throttle": "Exercise idle, midpoint and full travel. Check rate vs absolute lever.",
    "precision": "Fleet Academy. Turn a heavy ship, then use precision approach and braking.",
    "guidance": "Try guided slip recovery at rest, then deliberate manual takeover and retry.",
    "gate": "Use Atlas and an eligible vessel to approach and cross a physical jump gate.",
    "pause": "Pause while steering, release, resume. Look for stuck or repeated actions.",
    "focus": "Switch windows holding a command. Check safe focus return and neutral re-arm.",
    "reconnect": "Disconnect, wait, reconnect held, centre, release, then make a new input.",
    "campaign": "Navigate Independent Pilot → Campaign, inspect a briefing, cancel safely.",
}
# Collect counts and device topology only. No character codes or raw key log.
LISTEN = """() => {
    // The event listeners keep this object across prompts, but each check
    // starts empty. Previous movement cannot substantiate a later PASS.
    const inputs = window.__fvPhysical = {};
    window.__fvBeginCheck = () => {
        Object.assign(inputs,{events:{}, devices:{}, changes:[]});
    };
    window.__fvBeginCheck();
    const count = key => inputs.events[key]=(inputs.events[key]||0)+1;
    for (const key of ['keydown','keyup','mousemove','mousedown','blur','focus',
                       'gamepadconnected','gamepaddisconnected']) {
        addEventListener(key,e=>{
            if(!e.isTrusted)return;
            count(key);
            if (e.gamepad && inputs.changes.length<80) inputs.changes.push({
                event:key,slot:e.gamepad.index,model:e.gamepad.id,elapsedMs:performance.now()
            });
        },true);
    }
    setInterval(()=>{
        for(const pad of navigator.getGamepads?.()??[]){
            if(!pad?.connected)continue;
            const key=pad.index+' '+pad.id;
            if(!inputs.devices[key] && Object.keys(inputs.devices).length>=16)continue;
            const dev=inputs.devices[key]??={mapping:pad.mapping,buttons:pad.buttons.length,
                axes:pad.axes.map(v=>({min:v,max:v})),samples:0,pressedSamples:0};
            dev.samples++;
            if(pad.buttons.some(b=>b.pressed))dev.pressedSamples++;
            pad.axes.forEach((v,i)=>{
                if(dev.axes[i]){dev.axes[i].min=Math.min(dev.axes[i].min,v);
                               dev.axes[i].max=Math.max(dev.axes[i].max,v);}
            });
        }
    },50);
}"""


def supports(rig, observed):
    events = observed["events"]
    keyboard = events.get("keydown", 0) and events.get("mousemove", 0)
    devices = list(observed["devices"].values())
    active = [d for d in devices if d["pressedSamples"] or any(a["max"] - a["min"] > .05 for a in d["axes"])]
    if rig == "keyboard-mouse":
        return bool(keyboard)
    if rig == "mixed":
        return len(active) > 1 or bool(active and keyboard)
    if rig == "gamepad":
        return any(d["mapping"] == "standard" for d in active)
    return bool(active)


def confirmed(rig, check, observed):
    if not supports(rig, observed):
        return False
    if check == "focus":
        return bool(observed["events"].get("focus") and observed["events"].get("blur"))
    if check == "reconnect" and rig != "keyboard-mouse":
        removed = set()
        for change in observed["changes"]:
            if change["event"] == "gamepaddisconnected":
                removed.add(change["model"])
            elif change["event"] == "gamepadconnected" and change["model"] in removed:
                return True
        return False
    return True


def session(args):
    from benchmark import read_game
    from playwright.sync_api import sync_playwright
    require(args.chromium.is_file(), "Provide an installed desktop Chromium browser")
    record = dict(schema="free-vector.observatory.controls.v2", source=source(args.zip, False),
                  rig=args.rig, model=args.model, host=host_identity(args),
                  method="Human observations in a fresh desktop browser. No injected controls.",
                  started=datetime.now(timezone.utc).isoformat(), status="INCOMPLETE",
                  checks={name: dict(status="NOT RUN") for name in CHECKS}, errors=[])
    args.out.mkdir(parents=True, exist_ok=False)
    output = args.out / "FV-010-Controller-Report.json"
    write(output, record)
    try:
        with TemporaryDirectory() as directory, sync_playwright() as pw:
            path = Path(directory) / "index.html"
            payload = args.zip.read_bytes()
            require(hashlib.sha256(payload).hexdigest() == record["source"]["zipSha256"], "ZIP changed")
            path.write_bytes(read_game(payload))
            browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()), headless=False)
            page = browser.new_page(offline=True, no_viewport=True, service_workers="block")
            page.on("pageerror", lambda error: record["errors"].append(str(error)[:400]))
            page.route("**/*", lambda route: route.continue_() if route.request.url == path.as_uri()
                       else route.abort())
            page.goto(path.as_uri())
            page.evaluate(LISTEN)
            record["renderer"] = read_renderer(page)
            for key, prompt in CHECKS.items():
                page.evaluate("window.__fvBeginCheck()")
                print(prompt)
                answer = input("After trying it, enter p for pass, f for fail, u for unavailable or Enter to skip > ")
                status = {"p": "PASS", "f": "FAIL", "u": "UNAVAILABLE"}.get(answer.lower(), "NOT RUN")
                observed = page.evaluate("window.__fvPhysical")
                if status == "PASS" and not confirmed(args.rig, key, observed):
                    print("No matching activity during this check. Keeping it incomplete.")
                    status = "INCOMPLETE"
                note = input("Observation, calibration values or reason > ")[:600]
                record["checks"][key] = dict(status=status, observation=note, observed=observed,
                                             recorded=datetime.now(timezone.utc).isoformat())
                write(output, record)
            browser.close()
        results = {row["status"] for row in record["checks"].values()}
        record["status"] = ("FAIL" if record["errors"] or "FAIL" in results
                            else "PASS" if results == {"PASS"} else "INCOMPLETE")
    finally:
        record["ended"] = datetime.now(timezone.utc).isoformat()
        write(output, record)
        (args.out / "SHA256SUMS").write_bytes(manifest(args.out))
        print(record["status"], sha(output), output.name)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--rig", required=True, choices=RIGS)
    parser.add_argument("--model", required=True, help="Model, OS driver and connection. Omit serial numbers.")
    parser.set_defaults(mode="physical-input", expect_gpu="")
    session(parser.parse_args())
