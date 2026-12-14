# SPDX-License-Identifier: Apache-2.0
"""Exercise the real controls editor and flight controls with nonstandard devices."""
from hashlib import sha256
import json
from pathlib import Path

from smoke_explore import capture, require, wait
from smoke_living import enter


RAW = """() => {
  const units=['Orion stick','Independent lever','Rudder pedals'].map((id,index)=>({
    id, index, mapping:'', connected:true, axes:index?[index===1?1:0]:[0,0,0],
    buttons:Array.from({length:index?0:8},()=>({value:0,pressed:false}))
  }));
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>units.map(u=>u.connected?u:null)});
  window.rig=units;
}"""


def fly_rig(page, args, report):
    report.update(inputs='Synthetic raw Gamepad API, real controls panel, pointer, keyboard and browser flight',
                  physical='NOT RUN')
    profile = "localStorage.getItem('fv.005c.controls.v1')"
    page.evaluate(RAW)
    enter(page, "#settings")
    enter(page, "[data-tab=display]")
    page.select_option("#opt-quality", args.quality)
    enter(page, "[data-tab=controllers]")
    wait(page, "document.querySelector('#device-slot').length===3")
    for i, preset in enumerate(("stick", "throttle", "pedals")):
        page.select_option("#device-slot", str(i))
        page.select_option("#device-preset", preset)
        enter(page, "#device-stage")
    page.select_option("#device-slot", "0")
    page.select_option("#device-source", "a0")
    page.select_option("#device-axis", "")
    page.select_option("#device-source", "b7")
    page.select_option("#device-flight", "camera")
    page.select_option("#device-menu", "tabRight")
    capture(page, args.out, report, "buttons.jpg")
    page.select_option("#device-slot", "2")
    page.select_option("#device-source", "a0")
    page.fill("#device-min", "-0.9")
    page.fill("#device-center", "0.1")
    page.fill("#device-dead", "0.1")
    page.fill("#device-curve", "2")
    page.evaluate("rig[2].axes[0]=.595")
    wait(page, "document.querySelector('#device-output').textContent==='0.250'")
    capture(page, args.out, report, "calibration.jpg")
    page.evaluate("rig[2].axes[0]=.1")
    enter(page, "#device-save")
    saved = page.evaluate(profile)
    data = json.loads(saved)
    sticks, lever, pedals = data["devices"]
    require(sticks["buttons"][-1] == dict(index=7, flight="camera", menu="tabRight") and
            lever["axes"][0]["role"] == "lever" and pedals["axes"][0]["curve"] == 2, "Mapping")
    with page.expect_download() as dl:
        enter(page, "#device-export")
    payload = Path(dl.value.path()).read_bytes()
    require(payload == saved.encode(), "Controls export differs")

    def load(raw):
        with page.expect_file_chooser() as chooser:
            enter(page, "#device-import")
        chooser.value.set_files(dict(name="controls.json", mimeType="application/json", buffer=raw))

    load(b'{"version":999,"devices":[]}')
    wait(page, "document.querySelector('#device-status').textContent.includes('Import failed')")
    require(page.evaluate(profile) == saved, "Malformed import changed active profile")
    enter(page, "#device-reset")
    enter(page, "#device-save")
    empty = page.evaluate(profile)
    require(json.loads(empty)["devices"] == [], "Reset failed")
    load(payload)
    wait(page, "document.querySelector('#device-status').textContent.includes('Imported as a draft')")
    require(page.evaluate(profile) == empty, "Profile import skipped staging")
    enter(page, "#device-save")
    page.reload()
    wait(page, "!!window.flightReport && flightReport().screen==='home'")
    page.evaluate(RAW)
    page.evaluate("rig[2].axes[0]=.1")
    require(page.evaluate(profile) == saved, "Reload after profile import")
    report["profile"] = dict(devices=len(data["devices"]), sha256=sha256(payload).hexdigest(),
                             restored=True, malformed="rejected", pedalOutput=.25)
    enter(page, "#career")
    page.select_option("#port-density", "peaceful")
    enter(page, "#port-depart")
    wait(page, "flightReport().tick>25 && flightReport().throttle===0")
    page.evaluate("rig[1].axes[0]=-1;rig[0].buttons[7].pressed=true")
    wait(page, "flightReport().cockpit && flightReport().throttle===1")
    page.evaluate("rig[0].buttons[7].pressed=false;rig[2].axes[0]=.595")
    wait(page, "Math.abs(flightReport().q[1])>.01")
    state = page.evaluate("flightReport()")
    require(state["mode"] == "career" and state["quality"] == args.quality and state["shots"] == 0,
            "Unexpected profile flight")
    report["flight"] = {k: state[k] for k in ("tick", "throttle", "cockpit", "q", "shots")}
    capture(page, args.out, report, "rig-flight.jpg")
    page.evaluate("rig[2].axes[0]=.1;rig[0].connected=false")
    page.evaluate("() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))")
    page.evaluate("rig[0].buttons[0].pressed=true;rig[0].connected=true")
    start = page.evaluate("flightReport().tick")
    wait(page, f"flightReport().tick>{start+35}")
    require(page.evaluate("flightReport().shots===0 && flightReport().status==='flying'"), "Reconnect fired")
    page.evaluate("rig[0].buttons[0].pressed=false")
    page.evaluate("() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))")
    page.evaluate("rig[0].buttons[0].pressed=true")
    wait(page, "flightReport().shots>0")
    report["reconnect"] = dict(heldShots=0, freshShots=page.evaluate("flightReport().shots"))
