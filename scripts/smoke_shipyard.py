# SPDX-License-Identifier: Apache-2.0
"""Exercise a migrated captain with a synthetic standard controller.

Use smoke_career.py --shipyard. Install one pre-existing v1 journal before
opening Independent Pilot. Subsequent input goes exclusively through the
Gamepad API, including focus, confirmations, launch, combat and restoration.
The test never changes the player's state or clock during either flight.
"""
import hashlib
import json
from pathlib import Path
import subprocess

from smoke_explore import capture, require, wait
from smoke_universal import DRIVER


FLEET = ("kestrel", "swift", "atlas", "nomad", "vindicator", "spectre",
         "leviathan", "wraith", "sovereign", "peregrine")
# The inspection canvas draws the model alone over a transparent background.
# Check actual pixel coverage rather than just the selected catalogue row.
PREVIEW = """() => {
  const canvas=document.querySelector('#port-preview');
  if(!canvas) return null;
  const {width:w,height:h}=canvas;
  const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data;
  let count=0;
  for(let i=3;i<pixels.length;i+=4) if(pixels[i]>128)count++;
  return {hull:canvas.dataset.hull,width:w,height:h,opaque:count};
}"""


def fly_shipyard(page, args, report, observe):
    report.update(inputs="Gamepad API samples, normal frame clock and one synthetic v1 log before opening port",
                  physical="NOT RUN", previews={})
    page.on("pageerror", lambda exc: print(exc.stack, flush=True))
    root = Path(__file__).resolve().parents[1]
    source = subprocess.check_output(["bun", "scripts/shipyard-fixture.js"], cwd=root).decode().strip()
    legacy = json.loads(source)

    def digest(value):
        return hashlib.sha256(value.encode()).hexdigest()

    def shot(name):
        capture(page, args.out, report, name + ".jpg")

    def send(**options):
        page.evaluate("arg => padRig.send(arg)", options)

    def pulse(button):
        send(buttons=[button], frames=1)
        send()

    def focus(selector):
        for _ in range(40):
            direction = page.evaluate("selector => padRig.path(selector)", selector)
            if not direction:
                return
            pulse(direction)
        raise ValueError(f"Controller could not reach {selector}")

    def use(selector):
        focus(selector)
        pulse(0)

    def tab(name):
        for _ in range(8):
            if page.evaluate("document.querySelector('#port [aria-current=page]')?.dataset.tab") == name:
                return
            pulse(5)
        raise ValueError("Shoulder could not open " + name)

    def log():
        return page.evaluate("localStorage.getItem('fv.independent.v3')")

    def captain(name, revision):
        wait(page, "flightReport().screen==='port' && !document.getElementById('port').inert "
                   f"&& flightReport().player?.rev==={revision}")
        p = page.evaluate("flightReport().player")
        journal = json.loads(log())
        require(p == journal["player"] and p["version"] == 3, "Dock and log differ at " + name)
        report["checkpoints"][name] = {k: p[k] for k in
            ("rev", "station", "credits", "vessel", "hull", "hp", "equipment", "ammo", "hangar", "locker", "recovered")}
        print(name, revision, p["hull"], p["credits"], flush=True)
        return p

    def confirm(selector, cancel=False, disconnect=False):
        before = log()
        focus(selector)
        send(buttons=[0], frames=5)
        require(page.evaluate("document.querySelector('dialog#pilot-confirm[open] #pilot-cancel') === document.activeElement") and log() == before,
                "Held order did not stop at safe default for " + selector)
        send()
        if cancel:
            pulse(1)
            require(log() == before, "Cancellation mutated " + selector)
        else:
            focus("#pilot-accept")
            if disconnect:
                send(connected=False)
                send(buttons=[0], frames=5)
                require(log() == before and page.evaluate("!!document.querySelector('#pilot-confirm[open]')"),
                        "Held confirm settled an order during reconnect")
                send()
            send(buttons=[0], frames=5)
            send()
        wait(page, "!document.querySelector('dialog[open]')")

    def select(field, value):
        for _ in range(8):
            if page.input_value(field) == value:
                return
            focus(field)
            pulse(14)
        raise ValueError("Cannot select " + value)

    def open_game():
        wait(page, "!!window.flightReport && flightReport().screen==='home' && document.hasFocus()")
        page.evaluate(DRIVER)
        send(frames=3)

    def exported():
        with page.expect_download() as dl:
            use("#port-export")
        return Path(dl.value.path()).read_bytes()

    # Bootstrap the pre-upgrade localStorage just once. The application
    # must validate the source journal and publish its own migration.
    open_game()
    page.evaluate("source=>localStorage.setItem('fv.independent.v1',source)", source)
    use("#settings")
    use('[data-tab="display"]')
    select("#opt-quality", args.quality)
    pulse(1)
    use("#career")
    start = captain("migrated", 21)
    for key, value in legacy["player"].items():
        if key == "ammo":
            require(start[key] == value + [0]*6, "New magazines did not start empty")
        elif key in ("produced", "consumed"):
            require(value.items() <= start[key].items(), "Historical totals changed")
        elif key == "markets":
            for k, m in value.items():
                require(start[key][k]["credits"] == m["credits"] and m["stock"].items() <= start[key][k]["stock"].items(),
                        "Historical market changed")
        elif key != "version":
            require(start[key] == value, "Migration changed " + key)
    require(start["credits"] == 37180 and start["station"] == "ruin" and not start["mission"],
            "Wrong synthetic starting career")
    report["source"] = dict(sha256=digest(source), revisions=start["rev"], stats=start["stats"],
                            kind="Synthetic v1 log earned over seven Bun flights")
    before = log()
    migrated = json.loads(before)
    migration = report["migration"] = migrated["migration"]
    require(migrated["id"] == legacy["id"] and migrated["entries"] == legacy["entries"] and
            migration["through"] == len(legacy["entries"]) and migration["sourceSha256"] == digest(source) and
            migration["operation"] == "fleet:v1-to-v2" and migrated["expansion"]["through"] == start["rev"] and
            migrated["expansion"]["sourceSha256"] == digest(source) and migrated["expansion"]["stateSha256"] == digest(
                json.dumps(migrated["player"], separators=(",", ":"), ensure_ascii=False)),
            "Invalid migration receipt or changed journal prefix")
    tab("shipyard")
    for hull in FLEET:
        use("#port-inspect-" + hull)
        send(frames=4)
        preview = page.evaluate(PREVIEW)
        require(preview and preview["hull"] == hull and preview["opaque"] > 500, "Missing model " + hull)
        report["previews"][hull] = preview
        shot(hull)
    first = page.evaluate("document.querySelector('#port-preview').toDataURL()")
    send(frames=10)
    second = page.evaluate("document.querySelector('#port-preview').toDataURL()")
    require(first != second and log() == before, "Frozen inspection or catalogue changed log")
    report["turntable"] = [digest(first), digest(second)]
    confirm("#port-buyShip-peregrine", cancel=True)
    confirm("#port-buyShip-peregrine", disconnect=True)
    bought = captain("purchased", 22)
    parked = {k: start[k] for k in ("vessel", "station", "hull", "hp", "equipment", "ammo")}
    require(bought["hangar"] == [parked] and bought["hull"] == "peregrine" and
            bought["vessel"] != start["vessel"] and bought["equipment"] == [] and
            bought["credits"] == 14180 and
            bought["markets"]["ruin"]["credits"] - start["markets"]["ruin"]["credits"] == 23000,
            "Vessel, equipment or purchase credit mismatch")

    use("#port-inspect-kestrel")
    shot("hangar")
    confirm("#port-switch-kestrel")
    returning = captain("boarded", 23)
    require(returning["vessel"] == start["vessel"] and returning["equipment"] == start["equipment"] and
            returning["ammo"] == start["ammo"] and returning["credits"] == bought["credits"],
            "Switching lost a magazine or vessel identity")
    use("#port-inspect-peregrine")
    confirm("#port-switch-peregrine")
    back = captain("returned", 24)
    require(back["vessel"] == bought["vessel"] and back["hangar"] == [parked], "Switch duplicated property")
    tab("outfit")
    # Echo Prism is local and within budget. Tier alone must bar this fit.
    before = log()
    use("#port-item-nova")
    denial = page.inner_text("#port-denial")
    require(page.is_disabled("#port-equip-nova") and "tier 3" in denial.lower() and log() == before,
            "Incompatible equipment enabled or changed career")
    report["rejection"] = dict(reason=denial, unchanged=True)
    shot("incompatible")
    use("#port-item-flare")
    confirm("#port-equip-flare")
    fitted = captain("fitted", 25)
    require(fitted["credits"] == 10580 and fitted["equipment"] == ["flare"] and fitted["ammo"][9] == 48,
            "Unexpected outfitting settlement")
    shot("lumen")
    confirm("#port-sellKit-flare", cancel=True)
    confirm("#port-store-flare")
    stored = captain("stored", 26)
    require(stored["locker"] == [dict(id="flare", station="ruin", ammo=48)] and not stored["equipment"]
            and not any(stored["ammo"]), "Local locker mismatch")
    confirm("#port-retrieve-flare")
    ready = captain("ready", 27)
    require(ready["equipment"] == fitted["equipment"] and ready["ammo"] == fitted["ammo"] and
            ready["credits"] == fitted["credits"] and not ready["locker"], "Retrieve altered the loaded ship")

    tab("overview")
    select("#port-destination", "pad")
    require(page.input_value("#port-density") == "frontier", "Expected the ordinary Frontier sky")
    focus("#port-depart")
    page.evaluate(observe)
    send(buttons=[0], frames=2)
    send(frames=2)
    send(buttons=[2, 6], throttle=1)
    wait(page, "flightReport().combat?.ammo[9]<48 || flightReport().screen!=='flying'")
    state = page.evaluate("flightReport()")
    require(state["mode"] == "career" and state["screen"] == "flying" and state["ruleset"] == 9 and
            state["player"] == ready and state["combat"]["airframe"] == "ship:v2:peregrine" and
            state["combat"]["secondary"] == 9 and state["combat"]["energy"] < 110 and
            state["combat"]["ammo"][9] < 48 and state["boosting"], "Missing upgraded launch and fire")
    report["engagement"] = dict(tick=state["tick"], secondary=9, energy=state["combat"]["energy"],
                                ammo=state["combat"]["ammo"][9], density=state["combat"]["density"])
    print("Combat", report["engagement"], flush=True)
    shot("flight")
    wait(page, "flightReport().career.events.some(e=>e.id.endsWith('/prism-case')) || "
               "flightReport().screen!=='flying'", 120)
    state = page.evaluate("flightReport()")
    require(state["screen"] == "flying" and state["player"] == ready and not state["career"]["action"],
            "Cache paid before docking")
    report["cache"] = dict(tick=state["tick"], pos=state["pos"], events=state["career"]["events"])
    print("Recovered prism case", state["tick"], flush=True)
    shot("recovery")
    # Continue the flight on unlimited Pulse, holding the bottom face
    # button through settlement to test fire-to-confirm isolation.
    send(buttons=[0, 6], throttle=1)
    wait(page, "flightReport().screen!=='flying'", 600)
    docked = captain("arrived", 28)
    send(buttons=[0], frames=6)
    require(page.evaluate("flightReport().player") == docked and
            page.evaluate("document.querySelector('#port [aria-current=page]').dataset.tab") == "overview",
            "Held fire activated a service")
    send()
    trace = page.evaluate("courierTrace")
    report["trace"] = {k: trace[k] for k in ("start", "end", "samples", "discontinuities", "maxStep", "maxTicks")}
    leg = report["dockAction"] = page.evaluate("flightReport().career.action")
    ids = [e["id"] for e in leg["events"]]
    require(not trace["discontinuities"] and trace["samples"] > 24 and
            trace["start"]["pos"][2] > 12000 and trace["end"]["status"] == "won" and
            -10720 < trace["end"]["pos"][2] <= -10700 and leg["ticks"] == trace["end"]["tick"] and
            docked["station"] == leg["to"] == "pad" and not leg["proof"] and leg["kills"] > 0 and
            len(set(ids)) == len(ids) and sum(i.endswith("/prism-case") for i in ids) == 1 and
            docked["recovered"] == ["prism"] and docked["hangar"] == [parked] and
            docked["credits"] - ready["credits"] == ready["markets"]["pad"]["credits"] -
            docked["markets"]["pad"]["credits"] > 0, "Continuous flight, cache or bounty failure")
    shot("arrival")
    tab("outfit")
    use("#port-item-prism")
    confirm("#port-equip-prism")
    unlocked = captain("claimed", 29)
    require(not unlocked["recovered"] and unlocked["credits"] == docked["credits"] and
            unlocked["ammo"][8] == 64 and unlocked["equipment"] == ["flare", "prism"], "Rare kit accounting")
    use("#port-item-screen")
    confirm("#port-equip-screen")
    final = captain("upgraded", 30)
    require(final["credits"] == docked["credits"] - 850 and final["equipment"] == ["flare", "prism", "screen"],
            "Shield purchase did not settle")
    shot("shield")
    tab("log")
    original = exported()
    require(original == log().encode(), "Download differs from journal")
    restored = json.loads(original)
    receipts = restored["entries"]
    require(receipts[:21] == legacy["entries"] and len(receipts) == 30 and
            restored["migration"] == migration and
            all(r["id"] == f"{legacy['id']}/{n}" for n, r in enumerate(receipts, 1)) and
            sum(r["delta"] for r in receipts[21:]) == final["credits"] - start["credits"],
            "Journal prefix, transaction identities or balance changed")
    report["orders"] = [dict(id=r["id"], action=r["action"]["type"], delta=r["delta"]) for r in receipts[21:]]
    confirm("#port-backup")
    confirm("#port-reset")
    fresh = captain("reset", 0)
    require(fresh["hull"] == "kestrel" and fresh["credits"] == 2500 and not fresh["hangar"],
            "New captain inherited property")
    tab("log")
    confirm("#port-recover")
    require(captain("restored", 30) == final, "Local restore changed captain")
    page.reload()
    open_game()
    use("#career")
    require(captain("reloaded", 30) == final, "Reload changed captain")
    tab("log")
    require(exported() == original == log().encode() and
            page.evaluate("localStorage.getItem('fv.independent.v1')") == source, "Changed source or export")
    report["logbook"] = dict(identicalRestore=True, preservedSource=True, sha256=digest(log()))
    shot("logbook")

    tab("overview")
    use("#port-depart")
    wait(page, "flightReport().screen==='flying' && flightReport().tick>=20")
    state = page.evaluate("flightReport()")
    require(state["player"] == final and state["career"]["hull"] == "peregrine" and
            state["shield"] == 125 and state["combat"]["fitted"] == [9, 8], "Restored loadout missing in flight")
    report["continued"] = dict(tick=state["tick"], shield=state["shield"], fitted=state["combat"]["fitted"])
    shot("continued")
