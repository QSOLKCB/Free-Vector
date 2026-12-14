# SPDX-License-Identifier: Apache-2.0
"""Exercise the extracted ZIP using only a synthetic standard Gamepad API device.

Run through smoke_career.py --universal. The driver changes button and axis
samples. The browser and game own focus, event handling, frame and tick clocks,
game state and persistence. Native device exposure still needs a hardware run.
"""
import hashlib
import json

from smoke_explore import capture, require, wait


# The driver's only input surface is getGamepads. Wait for real animation
# frames so both low and high frame-rate sessions can observe a held sample.
DRIVER = """() => {
  const pad={id:'FV-005C synthetic standard',index:0,connected:true,mapping:'standard',
    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
  const frames=async n=>{
    for(let i=0;i<n;++i) await new Promise(resolve=>requestAnimationFrame(resolve));
  };
  let polls=0;
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{
    polls++;
    return [pad.connected ? pad : null];
  }});
  window.padRig={
    async send({buttons=[],frames:count=2,throttle=0,connected=true}) {
      pad.connected=connected;
      pad.axes[3]=-throttle;
      pad.buttons.forEach((b,i)=>{
        b.pressed=buttons.includes(i); b.value=Number(b.pressed); b.touched=b.pressed;
      });
      pad.timestamp=performance.now();
      const before=polls;
      await frames(count);
      if(polls===before) throw Error('Gamepad API not polled');
    },
    // Observe focus order to select the shorter D-pad route. Even a
    // difficult-to-reach control has to be reached by the live menu.
    path(selector){
      const root=document.querySelector('dialog[open]') ??
        document.querySelector('#overlay:not([hidden]), #port:not([hidden]), #home:not([hidden])');
      if(!root) throw Error('No menu for '+selector);
      const controls='button:enabled,select:enabled,input[type=range]:enabled,input[type=checkbox]:enabled,input[type=number]:enabled,.pd-journal';
      const items=[...root.querySelectorAll(controls)].filter(el=>el.getClientRects().length&&!el.closest('[hidden],[inert]'));
      const n=items.length, goal=items.indexOf(root.querySelector(selector));
      if(goal<0) throw Error('Missing or disabled control '+selector);
      const active=items.indexOf(document.activeElement);
      if(active<0) return 13;
      if(active===goal) return 0;
      return (goal-active+n)%n<=n/2?13:12;
    }
  };
}"""


def fly_universal(page, args, report, observe):
    report.update(inputs="Synthetic standard Gamepad API samples, real browser frames, controller-only actions",
                  physical="NOT RUN", transitions={})

    def send(**options):
        page.evaluate("arg => padRig.send(arg)", options)

    def shot(name):
        capture(page, args.out, report, name + ".jpg")

    def pulse(button):
        # One frame prevents vertical auto-repeat on very slow renderers.
        send(buttons=[button], frames=1)
        send()

    def focus(selector):
        for _ in range(32):
            direction = page.evaluate("selector => padRig.path(selector)", selector)
            if not direction:
                return
            pulse(direction)
        raise ValueError(f"Gamepad could not reach {selector}")

    def use(selector):
        focus(selector)
        pulse(0)

    def tab(name):
        for _ in range(7):
            if page.evaluate("document.querySelector('#port [aria-current=page]')?.dataset.tab") == name:
                return
            pulse(5)
        raise ValueError("Shoulder did not select " + name)

    def captain(name, rev):
        wait(page, "flightReport().screen==='port' && !document.getElementById('port').inert "
                   f"&& flightReport().player?.rev==={rev}")
        pilot = page.evaluate("flightReport().player")
        record = {k: pilot[k] for k in ("rev", "station", "credits", "equipment", "hull", "cargo", "day")}
        record["mission"] = (pilot["mission"] or {}).get("id")
        report["checkpoints"][name] = record
        print(name, rev, pilot["credits"], flush=True)
        return pilot

    def confirm(selector, cancel=False, screenshot=False):
        focus(selector)
        send(buttons=[0], frames=8)
        require(page.evaluate("document.querySelector('#pilot-confirm')?.open && "
                              "document.activeElement.id==='pilot-cancel'"),
                "Held press did not stop at safe default for " + selector)
        if screenshot:
            shot("confirm")
        send()
        if cancel:
            pulse(1)
        else:
            use("#pilot-accept")
        wait(page, "!document.querySelector('dialog[open]')")

    def log():
        return page.evaluate("localStorage.getItem('fv.independent.v2')")

    wait(page, "!!window.flightReport && flightReport().screen==='home' && document.hasFocus()")
    page.evaluate(DRIVER)
    send(frames=3)
    use("#settings")
    use('[data-tab="display"]')
    focus("#opt-quality")
    for _ in range(4):
        if page.input_value("#opt-quality") == args.quality:
            break
        pulse(14 if args.quality in ("retro", "classic") else 15)
    require(page.input_value("#opt-quality") == args.quality, "Display select")
    use('[data-tab="controllers"]')
    page.locator("#device-slot").wait_for(state="visible")
    shot("devices")
    pulse(1)
    use("#career")
    start = captain("registered", 0)
    require(start["station"] == "pad" and start["credits"] == 2500, "Fresh pilot")
    tab("intel")
    tab("market")
    focus("#port-qty")
    pulse(15)
    require(page.input_value("#port-qty") == "2", "Quantity select")
    focus("#port-buy-machinery")
    # Disconnect, reconnect with A already down, then wait while holding it.
    # A fresh press must buy exactly once, even across the resulting redraw.
    send(connected=False)
    send(buttons=[0], frames=8)
    require(page.evaluate("flightReport().player") == start, "Reconnect placed an order")
    send()
    send(buttons=[0], frames=8)
    paid = captain("bought", 1)
    send(buttons=[0], frames=28)
    require(page.evaluate("flightReport().player") == paid and paid["cargo"] == {"machinery": 2},
            "Held buy placed multiple orders")
    cost = start["credits"] - paid["credits"]
    require(cost == 206 and paid["markets"]["pad"]["credits"] - start["markets"]["pad"]["credits"] == cost,
            "Station did not receive payment")
    report["transitions"]["heldBuyRevision"] = paid["rev"]
    shot("market")
    send()
    pulse(4)
    use("#port-accept-0")
    booked = captain("booked", 2)
    job = report["job"] = booked["mission"]
    require(job["kind"] == "courier" and job["to"] == "outpost", "Unexpected booking")
    focus("#port-density")
    pulse(14)
    require(page.input_value("#port-density") == "peaceful", "Encounter select")
    focus("#port-depart")
    page.evaluate(observe)
    send(buttons=[0], frames=5)
    wait(page, "flightReport().tick>30 && flightReport().screen==='flying'")
    launch = page.evaluate("flightReport()")
    require(launch["mode"] == "career" and launch["planet"] == "outpost" and
            launch["player"] == booked and launch["shots"] == 0 and launch["quality"] == args.quality,
            "Held launch button fired or changed the captain")
    report["transitions"]["launch"] = {k: launch[k] for k in ("tick", "shots", "planet", "quality")}
    send()
    pulse(8)
    wait(page, "flightReport().screen==='map'")
    tick = page.evaluate("flightReport().tick")
    pulse(5)
    pulse(15)
    pulse(0)
    marker = page.evaluate("flightReport().waypoint")
    require(marker, "Gamepad did not set a waypoint")
    shot("chart")
    pulse(2)
    require(page.evaluate("flightReport().waypoint===null && flightReport().tick") == tick,
            "Map command affected simulation time or did not clear waypoint")
    report["map"] = {"tick": tick, "waypoint": marker}
    pulse(1)
    if page.evaluate("flightReport().screen") == "pause":
        use("#resume")
    wait(page, "flightReport().screen==='flying'")
    send(buttons=[0, 6], throttle=1, frames=3)
    wait(page, "flightReport().boosting && flightReport().shots>0")
    flight = page.evaluate("flightReport()")
    require(flight["player"] == booked and not flight["career"]["action"], "Premature delivery")
    report["flight"] = {k: flight[k] for k in ("tick", "shots", "boosting", "speed", "throttle")}
    shot("flight")
    wait(page, "flightReport().screen==='port' && courierTrace.end.status==='won'", 240)
    arrived = captain("delivered", 3)
    send(buttons=[0], frames=28)
    require(page.evaluate("flightReport().player") == arrived and
            page.evaluate("document.querySelector('#port [aria-current=page]').dataset.tab") == "overview",
            "Held fire changed the port after docking")
    send()
    report["transitions"]["heldArrivalRevision"] = arrived["rev"]
    trace = report["trace"] = page.evaluate("courierTrace")
    action = report["dockAction"] = page.evaluate("flightReport().career.action")
    require(trace["samples"] > 12 and not trace["discontinuities"] and
            trace["start"]["pos"][2] > -11200 and -17020 < trace["end"]["pos"][2] <= -17000 and
            action["to"] == arrived["station"] == job["to"] and action["proof"] == job["id"] and
            arrived["credits"] - booked["credits"] == job["reward"] and arrived["stats"]["missions"] == 1,
            "Unverified arrival or duplicate payment")
    tab("market")
    use("#port-sell-machinery")
    sold = captain("sold", 4)
    require(not sold["cargo"] and sold["credits"] - arrived["credits"] == 990 and
            sold["markets"]["outpost"]["stock"]["machinery"] -
            arrived["markets"]["outpost"]["stock"]["machinery"] == 2, "Sale accounting")
    tab("shipyard")
    confirm("#port-hull-swift", cancel=True, screenshot=True)
    require(page.evaluate("flightReport().player") == sold, "Cancellation changed pilot")
    confirm("#port-hull-swift")
    traded = captain("traded", 5)
    require(traded["hull"] == "swift" and sold["credits"] - traded["credits"] == 4150, "Trade-in")
    tab("outfit")
    confirm("#port-equip-ion")
    equipped = captain("equipped", 6)
    require(equipped["equipment"] == ["fusion", "ion"] and equipped["credits"] == 264,
            "Outfitter transaction")
    tab("log")
    original = log()
    entries = json.loads(original)["entries"]
    require(len(entries) == len({entry["id"] for entry in entries}) == 6 and
            [entry["action"]["type"] for entry in entries] == ["buy", "accept", "flight", "sell", "hull", "equip"],
            "Unexpected transaction identities")
    confirm("#port-backup")
    wait(page, "!!localStorage.getItem('fv.independent.v2.backup')")
    require(log() == original, "Backup mutated active slot")
    confirm("#port-reset")
    fresh = captain("reset", 0)
    require(fresh == start and log() != original, "New pilot did not replace old slot")
    tab("log")
    confirm("#port-recover")
    restored = captain("restored", 6)
    require(restored == equipped and log() == original, "Local copy did not restore exact logbook")
    page.reload()
    wait(page, "!!window.flightReport && flightReport().screen==='home'")
    page.evaluate(DRIVER)
    send(frames=3)
    use("#career")
    require(captain("reloaded", 6) == equipped and log() == original, "Reload altered the career")
    report["logbook"] = {"uniqueReceipts": len(entries), "identicalRestore": True,
                         "sha256": hashlib.sha256(original.encode()).hexdigest()}
    tab("log")
    shot("logbook")
