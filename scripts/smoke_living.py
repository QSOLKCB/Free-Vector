#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Fly the portable Living World build offline, using only menu and flight inputs."""

import argparse
import hashlib
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from benchmark import LIMIT, read_game
from smoke_explore import capture, require, wait

VIEW = {"width": 1152, "height": 648}
MODES = ("dogfight", "fleet", "convoy", "custom", "living", "ground", "guardian", "story", "arcade")
# Minimum hostile aircraft and armed posts by sortie. The Guardian may call
# extra guards. Verify every observed identity, including reinforcements.
CLEARANCE = {"stage2": (2, 3), "ground": (2, 3), "stage3": (3, 0),
             "stage5": (3, 0), "guardian": (3, 0), "story": (3, 1)}

# Playwright selects each mission. Install this observer BEFORE takeoff to pick
# up the opening seconds. No clock override, imports, save edits or world writes.
# All vectors, contacts and counters come from copies made by flightReport().
PILOT = """scene => {
  const canvas=document.getElementById('world');
  const r=window.missionFlight={
    samples:[],rafMs:[],steering:0,peak:{},firstHostile:null,firstUnion:null
  };
  const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
  const peak=(name,value)=>r.peak[name]=Math.max(value,r.peak[name]??0);
  const held=new Set(),seen=new Set();
  const clearance=scene.startsWith('stage')||['story','ground','guardian'].includes(scene);
  function press(code,down){
    if(held.has(code)===down)return;
    if(down)held.add(code);else held.delete(code);
    window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
  }
  function steer(s,goal){
    const [x,y,z,w]=s.q;
    const [a,b,d]=goal.map((v,i)=>v-s.pos[i]);
    // World vector to local axes via inverse quaternion.
    const u=2*(z*b-y*d),v=2*(x*d-z*a),t=2*(y*a-x*b);
    const right=a+w*u+z*v-y*t,up=b+w*v+x*t-z*u,back=d+w*t+y*u-x*v;
    const dx=Math.round(Math.atan2(right,-back)/.002);
    const dy=Math.round(-Math.atan2(up,Math.hypot(right,back))/.002);
    if(dx||dy){
      r.steering++;
      canvas.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:dx,movementY:dy}));
    }
  }
  function pilot(s,c,l,hostiles){
    // Let the opening formation attack before returning fire in the default
    // dogfight. Fleet and open-world passes witness the unassisted battle.
    if(scene==='fleet'||scene==='living'||scene==='story'&&s.tick<360)return;
    const nearest=list=>list.sort((a,b)=>distance(a.pos,s.pos)-distance(b.pos,s.pos))[0];
    const mark=hostiles.find(t=>t.id===l.mark);
    const target=mark??nearest(hostiles.filter(t=>t.required))??nearest(hostiles.filter(t=>t.air));
    const convoy=c.allies.find(t=>t.kind==='cargo'&&t.hp&&!t.arrived);
    const goal=target??convoy;
    const range=goal?distance(goal.pos,s.pos):0;
    if(goal){
      const pos=goal.pos.slice();
      if(!target&&convoy)pos[1]+=65;
      steer(s,pos);
    }
    const desired=target?(range>1800?280:65):convoy?Math.min(250,Math.max(65,convoy.speed+(range-440)/3)):120;
    press('KeyW',s.speed<desired-10);
    press('KeyS',s.speed>desired+10);
    const canFire=target&&(scene!=='dogfight'||r.firstHostile!==null);
    if(canFire){
      const n=[3,5,4,2].find(id=>c.unlocked[id]&&c.ammo[id]&&(id!==5||range>420))??1;
      if(c.primary!==n){
        press('Digit'+n,true);
        press('Digit'+n,false);
      }
    }
    press('Space',!!canFire);
  }
  let lastFrame,lastState='',unlocked=0;
  function observe(now){
    const s=window.flightReport(),c=s.combat,l=s.living;
    if(!r.launch&&s.screen!=='flying')return requestAnimationFrame(observe);
    if(!l||!c||s.ruleset!==(clearance?5:4)){r.error='Missing Living World rules';return}
    if(lastFrame!==undefined)r.rafMs.push(Math.round((now-lastFrame)*100)/100);
    lastFrame=now;
    if(!r.launch){
      r.launch={tick:s.tick,seed:s.seed,mode:s.mode,ruleset:s.ruleset,scenario:l.scenario,stage:l.stage,
                title:l.title,region:s.region,density:c.density,score:l.score,quality:s.quality,
                deadline:l.deadline,ammo:c.ammo,air:c.objects.filter(t=>t.air).map(t=>t.kind)};
    }
    if(s.tick>14400||r.rafMs.length>30000){r.error='Pilot timeout';return}
    // Inspect armed defenders regardless of their objective flags. Otherwise
    // a missing flag would make both the game and this check miss the same foe.
    const defenders=c.objects.filter(t=>t.air||t.role||t.required);
    for(const t of defenders)seen.add(t.id);
    const hostiles=c.objects.filter(t=>t.hp>0),air=hostiles.filter(t=>t.air);
    const allies=c.allies.filter(t=>t.hp>0&&!t.arrived);
    const cargo=c.allies.find(t=>t.kind==='cargo');
    const visible=s.stats.combat?.inFrame??{union:0,dominion:0,cargo:0};
    peak('activeHostiles',air.length);
    peak('activeAllies',allies.length);
    peak('visibleUnion',visible.union);
    peak('visibleDominion',visible.dominion);
    peak('visibleCargo',visible.cargo);
    peak('shots',s.shots);
    peak('crossfire',c.incoming.length);
    for(const b of c.incoming){
      const entry={tick:s.tick,source:b.source,target:b.target};
      if(b.ally)r.firstUnion??=entry;
      else {
        r.firstHostile??=entry;
        if(b.target==='player')r.firstAtPlayer??=entry;
        if(cargo&&b.target===cargo.id)r.firstAtCargo??=entry;
      }
    }
    const sample={tick:s.tick,phase:l.phase,objective:l.objective,radio:l.radio?.code,score:l.score,
                  hull:c.hull,shield:s.shield,kills:l.destroyed,total:c.total,destroyed:c.destroyed,
                  active:[air.length,allies.length],visible,arrivals:l.arrivals,
                  cargo:cargo&&{id:cargo.id,hp:cargo.hp,arrived:cargo.arrived,pos:cargo.pos.map(Math.round)}};
    const key=[l.phase,l.radio?.code,l.score,l.arrivals,l.destroyed,c.destroyed,s.shield,c.hull,cargo?.hp].join('/');
    if(key!==lastState){r.samples.push(sample);lastState=key}
    if(c.destroyed>c.total||c.ammo.some(n=>n<0)){r.error='Combat counters invalid';return}
    const pass=(scene==='fleet'||scene==='living')&&s.tick>=710;
    if(s.screen!=='flying'||pass){
      r.end={...sample,screen:s.screen,status:s.status,reason:s.reason,debrief:l.debrief,
             bonusWon:l.bonusWon,stats:s.stats};
      if(clearance){
        r.end.observed=[...seen];
        r.end.pending=c.queue.length;
        r.end.defenders=defenders.map(t=>({id:t.id,kind:t.kind,air:!!t.air,role:t.role,
          required:t.required,hp:t.hp,state:t.state,deadTick:t.deadTick}));
      }
      return;
    }
    if(document.pointerLockElement!==canvas){
      if(++unlocked>5){r.error='Lost pointer lock';return}
    }else{
      unlocked=0;
      pilot(s,c,l,hostiles);
    }
    requestAnimationFrame(observe);
  }
  requestAnimationFrame(observe);
}"""


def enter(page, selector):
    button = page.locator(selector)
    button.wait_for(state="visible")
    button.press("Enter")


def fly(page, args, report, scene, button):
    page.evaluate(PILOT, scene)
    enter(page, button)
    try:
        # The first three seconds of Story are the mail run. Wait until the
        # emergency call for the photograph of the freighter and its raiders.
        tick = 460 if scene == "story" else 140
        wait(page, f"missionFlight.error || missionFlight.end || flightReport().tick>={tick}", seconds=120)
        if not page.evaluate("missionFlight.error"):
            capture(page, args.out, report, "living-" + scene + ".jpg")
        wait(page, "missionFlight.error || missionFlight.end", seconds=260)
    finally:
        for key in ("Space", "w", "s"):
            page.keyboard.up(key)
        log = report["flights"][scene] = page.evaluate("missionFlight")
        times = sorted(log.pop("rafMs", []))
        if times:
            log["frames"] = len(times)
            log["frameMs"] = {f"p{p}": times[math.ceil(len(times)*p/100)-1] for p in (50, 95, 99)}
    require(not log.get("error"), f"{scene} · {log.get('error')}")
    launch, end, peak = log["launch"], log["end"], log["peak"]
    expected = "arcade" if scene.startswith("stage") else scene if scene in ("living", "story") else "instant"
    print(scene, end["status"], end["reason"], end["tick"], end["score"], peak, flush=True)
    require(launch["mode"] == expected and launch["quality"] == "classic", f"Wrong launch · {scene}")
    if expected == "instant":
        require(launch["scenario"] == scene, f"Wrong scenario · {scene}")
    if scene in ("fleet", "living"):
        require(end["screen"] == "flying" and log["firstHostile"] and peak["visibleDominion"],
                f"Missing live patrol · {scene}")
        if scene == "fleet":
            require(log["firstUnion"] and peak["visibleUnion"], "Missing friendly return fire")
        page.keyboard.press("Escape")
        wait(page, "flightReport().screen==='pause'")
        return log
    require(end["status"] == "won" and end["screen"] == "result", f"Incomplete · {scene}")
    require(peak["shots"] and log["steering"], f"Missing pilot inputs · {scene}")
    if scene == "dogfight":
        require(log.get("firstAtPlayer") and log["firstAtPlayer"]["tick"] <= 1200 and end["kills"],
                "No immediate dogfight")
    if scene == "story":
        require(end["debrief"] and any(s.get("radio") for s in log["samples"]), "Missing Story radio or reveal")
    if scene in ("convoy", "story"):
        require(end["arrivals"] and peak["visibleCargo"] and log.get("firstAtCargo"), "Missing rescue")
    if scene in CLEARANCE:
        aircraft, posts = CLEARANCE[scene]
        defenders = end["defenders"]
        ids = {t["id"] for t in defenders}
        require(len(ids) == len(defenders) and ids == set(end["observed"]),
                f"Missing or duplicate defender · {scene}")
        require(sum(t["air"] for t in defenders) >= aircraft
                and sum(bool(t.get("role")) for t in defenders) >= posts, f"Incomplete roster · {scene}")
        remaining = [t["id"] for t in defenders if t["hp"] != 0 or t.get("state") != "dead"
                     or t.get("deadTick") is None or not 0 < t["deadTick"] <= end["tick"]]
        require(not remaining, f"Surviving defenders at victory · {scene} · {remaining}")
        require(all(t.get("required") for t in defenders) and not end["pending"]
                and end["destroyed"] == end["total"] == len(ids), f"Unsettled objectives · {scene}")
        capture(page, args.out, report, "living-" + scene + "-won.jpg")
    return log


def run(page, args, report):
    capture(page, args.out, report, "living-title.jpg")
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", "classic")
    enter(page, "#done")
    for mode in args.modes:
        if mode == "arcade":
            enter(page, "#arcade")
            require(page.locator("#best-score").inner_text() == "0", "Non-Arcade progress leaked")
            carry = 0
            for n in range(1, 6):
                log = fly(page, args, report, "stage" + str(n), "#launch" if n == 1 else "#next")
                launch, end = log["launch"], log["end"]
                require(launch["stage"] == n and launch["score"] == carry and end["score"] > carry,
                        "Invalid Arcade progression")
                carry = end["score"]
            report["localBest"] = page.evaluate("Number(localStorage.getItem('fv.004.arcade'))")
            require(report["localBest"] == carry, "Arcade best score missing")
            require(page.locator("#next").count() == 0, "Unexpected sixth stage")
        elif mode in ("story", "living"):
            enter(page, "#story" if mode == "story" else "#free")
            if mode == "living" and page.locator("#airspace").count():
                page.select_option("#airspace", "archive")
            fly(page, args, report, mode, "#launch")
        else:
            enter(page, "#instant")
            require(page.locator('[id^="quick-"]').count() == 8, "Missing quick-play choices")
            button = "#quick-" + mode
            if mode == "custom":
                enter(page, button)
                if page.locator("#airspace").count():
                    page.select_option("#airspace", "archive")
                for name, value in [("start-region", "glass"), ("friends", "0"), ("foes", "2"),
                                    ("family", "scout"), ("loadout", "full"), ("ammo", "50"),
                                    ("seconds", "60"), ("victory", "clear")]:
                    page.select_option("#" + name, value)
                capture(page, args.out, report, "living-custom-settings.jpg")
                button = "#launch"
            log = fly(page, args, report, mode, button)
            if mode == "custom":
                require(log["launch"]["region"] == "glass" and log["peak"]["activeHostiles"] == 2
                        and log["peak"]["activeAllies"] == 0 and log["launch"]["air"] == ["scout", "scout"]
                        and log["launch"]["deadline"] == 60*120, "Custom choices lost")
        page.get_by_role("button", name="Main menu", exact=True).press("Enter")
        wait(page, "flightReport().screen==='home' && !document.pointerLockElement")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--modes", nargs="+", choices=MODES, default=MODES)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    report = dict(status="FAIL", offline=True, viewport=VIEW, quality="classic",
                  inputs="Playwright menu selection and pointer lock with synthetic relative steering and keys",
                  timing="First observed live projectile per side, rounded up to the next sampled game frame. "
                         "RAF intervals include screenshot work and shader warmup.",
                  errors=[], unexpectedRequests=[], screenshots={}, flights={})
    try:
        with args.zip.open("rb") as source:
            payload = source.read(LIMIT + 1)
        require(len(payload) <= LIMIT, "Oversize archive")
        report["zipSha256"] = hashlib.sha256(payload).hexdigest()
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            path = Path(folder) / "index.html"
            path.write_bytes(read_game(payload))
            browser = pw.chromium.launch(executable_path=str(args.chromium.resolve()),
                args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
            report["chromium"] = browser.version
            page = browser.new_page(offline=True, viewport=VIEW, device_scale_factor=1)
            page.set_default_timeout(60000)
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
            run(page, args, report)
            browser.close()
        if not report["errors"] and not report["unexpectedRequests"]:
            report["status"] = "PASS"
    except Exception as exc:
        report["errors"].append(str(exc)[:1000])
    result = json.dumps(report, indent=2, sort_keys=True, allow_nan=False)
    (args.out / "living.json").write_text(result + "\n", encoding="utf-8")
    print(report["status"], str(report["errors"])[:360])
    return int(report["status"] != "PASS")


if __name__ == "__main__":
    raise SystemExit(main())
