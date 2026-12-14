#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Trade and deliver a real contract from the portable game in offline Chromium.

Use UI controls, a fresh browser context and the game's normal clock. Read the
public snapshots without writing to storage or adjusting game state.
"""
import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game
from smoke_explore import LOCKED, capture, require, wait
from smoke_living import enter
from smoke_logbook import accept_order
from smoke_underworld import FLAGS

# Compare consecutive observed positions with the speed envelope and count
# render samples. A skipped or failed flight must not pass as a dock receipt.
OBSERVE = """() => {
  const r=window.courierTrace={samples:0,maxStep:0,maxTicks:0,discontinuities:0};
  function observe(){
    const {mode,tick,pos,speed,status,screen,career,player}=flightReport();
    if(mode==='career' && (screen==='flying'||r.start)){
      const now={tick,pos,speed,status};
      r.start??=now;
      // Taking a screenshot can occupy the host long enough to miss a
      // survey fly-through. Observe its first visible frame on the page.
      if(career.events?.length&&!r.pending)
        r.pending={tick,pos,events:career.events,credits:career.pending,screen,action:career.action,player};
      if(r.end){
        const ticks=tick-r.end.tick;
        const delta=Math.hypot(...pos.map((x,i)=>x-r.end.pos[i]));
        if(ticks<0||delta>800*ticks/120+0.0001) r.discontinuities++;
        r.maxStep=Math.max(r.maxStep,delta);
        r.maxTicks=Math.max(r.maxTicks,ticks);
      }
      r.end=now;
      r.samples++;
      if(status!=='flying') return;
    }
    requestAnimationFrame(observe);
  }
  requestAnimationFrame(observe);
}"""


def fly(page, args, report):
    def shot(name):
        capture(page, args.out, report, name + ".jpg")

    def captain(name, rev):
        wait(page, "flightReport().screen==='port' && !document.pointerLockElement")
        page.locator("#port-tab-overview").wait_for(state="visible")
        wait(page, f"flightReport().player?.rev==={rev}")
        player = page.evaluate("flightReport().player")
        data = json.dumps(player, sort_keys=True, separators=(",", ":"), allow_nan=False)
        report["checkpoints"][name] = {
            key: player[key] for key in ("rev", "station", "day", "credits", "hull", "cargo", "stats")
        } | {"missionId": (player["mission"] or {}).get("id"),
             "playerSha256": hashlib.sha256(data.encode()).hexdigest()}
        print(name, player["station"], player["credits"], flush=True)
        return player

    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", args.quality)
    enter(page, "#done")
    page.click("#career")
    first = captain("start", 0)
    require(first["station"] == "pad" and not first["mission"], "Unexpected new career")
    shot("courier-deck")
    page.click("#port-tab-market")
    page.click("#port-buy-machinery")
    paid = captain("bought", 1)
    cost = first["credits"] - paid["credits"]
    src, market = first["markets"]["pad"], paid["markets"]["pad"]
    require(cost > 0 and paid["cargo"]["machinery"] == 1 and
            src["stock"]["machinery"] - market["stock"]["machinery"] == 1 and
            market["credits"] - src["credits"] == cost, "Incorrect trade accounts")
    shot("market")
    enter(page, "#port-tab-contracts")
    shot("contracts")
    page.click("#port-accept-0")
    booked = captain("accepted", 2)
    job = report["job"] = booked["mission"]
    after = booked["markets"]["pad"]
    require((job["kind"], job["from"], job["to"]) == ("courier", "pad", "outpost") and
            booked["credits"] == paid["credits"] and booked["cargo"] == paid["cargo"] and
            market["credits"] - after["credits"] == job["reward"] > 0 and
            market["stock"][job["good"]] - after["stock"][job["good"]] == job["qty"] > 0,
            "Courier stock or reward escrow mismatch")

    # Abandon one flight, then complete the same job. Never modify the save.
    page.select_option("#port-density", "peaceful")
    page.click("#port-depart")
    wait(page, LOCKED + " && flightReport().tick>30")
    page.keyboard.press("Escape")
    wait(page, "flightReport().screen==='pause'")
    enter(page, "#return-port")
    require(captain("returned", 2) == booked, "Leaving early altered the captain")
    page.select_option("#port-density", "peaceful")
    page.evaluate(OBSERVE)
    enter(page, "#port-depart")
    wait(page, LOCKED + " && !!courierTrace.start")
    page.keyboard.down("w")
    try:
        wait(page, "courierTrace.end.pos[2]<=-16100 || flightReport().screen!=='flying'", 240)
        s = page.evaluate("flightReport()")
        require(s["screen"] == "flying" and s["mode"] == "career" and s["ruleset"] == 9 and
                s["quality"] == args.quality and s["player"] == booked and
                not s["career"].get("action"), "Wrong flight or early settlement")
        report["approach"] = {k: s[k] for k in ("tick", "pos", "speed", "ruleset", "quality")}
        shot("approach")
        wait(page, "flightReport().screen==='port' && courierTrace.end.status==='won'", 180)
    finally:
        page.keyboard.up("w")
    arrived = captain("delivered", 3)
    trace = report["trace"] = page.evaluate("courierTrace")
    action = report["dockAction"] = page.evaluate("flightReport().career.action")
    require(trace["samples"] > 12 and not trace["discontinuities"] and
            trace["start"]["pos"][2] > -11200 and -17020 < trace["end"]["pos"][2] <= -17000 and
            action["to"] == job["to"] and action["proof"] == job["id"],
            "Missing continuous flight or proof at the Meridian ring")
    require(arrived["station"] == job["to"] and arrived["day"] == booked["day"] + 1 and
            arrived["cargo"] == booked["cargo"] and not arrived["mission"] and
            arrived["credits"] == booked["credits"] + job["reward"] and
            arrived["stats"]["missions"] == 1, "Expected exactly one payment on arrival")
    shot("meridian")

    page.click("#port-tab-market")
    enter(page, "#port-sell-machinery")
    sold = captain("sold", 4)
    dst, final = arrived["markets"]["outpost"], sold["markets"]["outpost"]
    revenue = sold["credits"] - arrived["credits"]
    require(not sold["cargo"].get("machinery") and revenue > cost and
            dst["credits"] - final["credits"] == revenue and
            final["stock"]["machinery"] - dst["stock"]["machinery"] == 1,
            "Expected profitable delivery and exactly one unit unloaded")
    report["tradeProfit"] = revenue - cost
    enter(page, "#port-tab-shipyard")
    page.locator("#port-hull-swift").wait_for(state="visible")
    shot("shipyard")
    page.click("#port-hull-swift")
    accept_order(page, "Trade in")
    traded = captain("tradedIn", 5)
    require(traded["hull"] == "swift" and traded["credits"] == sold["credits"] - 4150 and
            traded["markets"]["outpost"]["credits"] == final["credits"] + 4150 and
            traded["equipment"] == sold["equipment"], "Unexpected hull or trade-in accounts")
    page.click("#port-tab-outfit")
    shot("outfit")
    page.reload()
    enter(page, "#career")
    require(captain("reloaded", 5) == traded, "Reload changed the checkpoint or paid the job again")
    page.click("#port-tab-log")
    shot("log")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--quality", choices=("retro", "classic", "high", "ultra"), default="classic")
    extra = parser.add_mutually_exclusive_group()
    extra.add_argument("--universal", action="store_true", help="Use synthetic controllers throughout a career")
    extra.add_argument("--rig", action="store_true", help="Calibrate a raw three-device rig, reload, and fly")
    extra.add_argument("--shipyard", action="store_true", help="Fly a migrated captain through the Shipyard by controller")
    extra.add_argument("--horizons", action="store_true", help="Trade and continue across three worlds by controller")
    extra.add_argument("--surfaces", action="store_true", help="Descend through each new sky and return to port")
    extra.add_argument("--planets", action="store_true", help="Fly local routes on seven worlds")
    extra.add_argument("--roam", action="store_true", help="Free hunt and dock away from the chosen marker")
    extra.add_argument("--freelance", action="store_true", help="Find and bank a discovery without a contract")
    extra.add_argument("--backup", action="store_true", help="Exercise verified Logbook downloads and imports")
    extra.add_argument("--patrol", action="store_true", help="Fly the patrol scenario in smoke_patrol.py")
    parser.add_argument("--hd", action="store_true", help="Render at 1920 × 1080")
    parser.add_argument("--hardware", action="store_true", help="Desktop Chromium without software flags")
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    viewport = {"width": 1920, "height": 1080} if args.hd else {"width": 1280, "height": 720}
    scenario = next((n for n in ("backup", "patrol", "freelance", "roam", "planets", "universal", "rig", "shipyard", "horizons", "surfaces") if getattr(args, n)), "career")
    report = dict(status="FAIL", offline=True, viewport=viewport, quality=args.quality, errors=[],
                  inputs="Playwright mouse and keys, no state edits or clock control",
                  requestedHardware=args.hardware, unexpectedRequests=[], screenshots={}, checkpoints={})
    try:
        with args.zip.open("rb") as source:
            payload = source.read(LIMIT + 1)
        require(len(payload) <= LIMIT, "Oversize archive")
        report["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            path = Path(folder) / "index.html"
            path.write_bytes(read_game(payload))
            browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()),
                                         headless=not args.hardware, args=[] if args.hardware else FLAGS)
            report["chromium"] = browser.version
            page = browser.new_page(offline=True, viewport=viewport, device_scale_factor=1)
            page.set_default_timeout(90000)
            page.on("pageerror", lambda exc: report["errors"].append(str(exc)))
            page.on("console", lambda msg: report["errors"].append(msg.text) if msg.type == "error" else None)
            page.on("websocket", lambda sock: report["unexpectedRequests"].append(sock.url[:120]))

            def guard(route):
                if route.request.url == path.as_uri():
                    route.continue_()
                else:
                    report["unexpectedRequests"].append(route.request.url[:120])
                    route.abort()

            page.route("**/*", guard)
            page.goto(path.as_uri())
            report["renderer"] = page.evaluate("""() => {
              const gl=document.getElementById('world').getContext('webgl2');
              const info=gl.getExtension('WEBGL_debug_renderer_info');
              return gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
            }""")
            if args.hardware:
                require(not any(sw in report["renderer"].lower() for sw in ("swiftshader", "llvmpipe")),
                        "Software fallback in desktop run")
            try:
                if args.rig:
                    from smoke_rig import fly_rig
                    fly_rig(page, args, report)
                elif args.horizons:
                    from smoke_horizons import fly_horizons
                    fly_horizons(page, args, report, OBSERVE)
                elif args.shipyard:
                    from smoke_shipyard import fly_shipyard
                    fly_shipyard(page, args, report, OBSERVE)
                elif args.universal:
                    from smoke_universal import fly_universal
                    fly_universal(page, args, report, OBSERVE)
                elif args.surfaces:
                    from smoke_planets import photograph_surfaces
                    photograph_surfaces(page, args, report)
                elif args.planets:
                    from smoke_planets import fly_planets
                    fly_planets(page, args, report)
                elif args.roam:
                    from smoke_roam import roam
                    roam(page, args, report)
                elif args.freelance:
                    from smoke_freelance import fly_freelance
                    fly_freelance(page, args, report, OBSERVE)
                elif args.backup:
                    from smoke_logbook import check_backup
                    check_backup(page, report)
                elif args.patrol:
                    from smoke_patrol import fly_patrol
                    fly_patrol(page, args, report)
                else:
                    fly(page, args, report)
            except Exception:
                if not page.is_closed():
                    capture(page, args.out, report, "failure.jpg")
                raise
            browser.close()
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc)[:1000])
    result = json.dumps(report, indent=2, sort_keys=True, allow_nan=False)
    (args.out / f"{scenario}.json").write_text(result + "\n", encoding="utf-8")
    print(report["status"], str(report["errors"])[:360])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
