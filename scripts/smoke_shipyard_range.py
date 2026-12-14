#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Launch all six Shipyard presets in an offline ZIP and photograph live projectiles."""

import hashlib
import math

from smoke_armoury import LOCKED, digest, main, require, wait

BANK = (
    ("prism-fan", 64, 12, 5),
    ("lumen-thread", 48, 18, 1),
    ("flux-breaker", 44, 22, 1),
    ("chorus-swarm", 18, 38, 3),
    ("nova-bloom", 12, 54, 1),
    ("echo-prism", 26, 40, 1),
)

# Synthetic key taps against the live page. Shoot early so even the fastest
# Thread is still visible on the first frame under software rendering.
SHUTTER = """id => {
  function tap(code,key) {
    for (const type of ['keydown','keyup'])
      window.dispatchEvent(new KeyboardEvent(type,{code,key,bubbles:true,cancelable:true}));
  }
  let acquired=false;
  document.addEventListener('pointerlockchange',()=>{
    acquired=!!document.pointerLockElement;
  },{once:true});
  function watch() {
    const g = flightReport();
    if(g.screen==='flying' && acquired && g.tick>0) {
      if(!g.projectiles.length && (id!==11 || g.combat.lock===1)){
        tap('Space',' ');
      }
      const shot = g.projectiles[0];
      if(shot && Math.hypot(...g.pos.map((x,i)=>x-shot.pos[i]))>=75){
        tap('KeyP','p');
        return;
      }
    }
    requestAnimationFrame(watch);
  }
  requestAnimationFrame(watch);
}"""


def exercise(page, out, report):
    report["inputs"] = "Playwright range menus, synthetic fire and photo taps, camera controls"
    for weapon, (name, capacity, cost, count) in enumerate(BANK, 8):
        if weapon > 8:
            page.reload()
        page.locator("#expeditions").press("Enter")
        page.locator("#combat").press("Enter")
        page.locator("#op-lab").press("Enter")
        page.select_option("#range-hp", "200")
        page.select_option("#lab-weapon", str(weapon))
        page.evaluate(SHUTTER, weapon)
        page.locator("#launch").press("Enter")
        wait(page, "flightReport().screen==='photo' && !document.pointerLockElement")
        g = page.evaluate("flightReport()")
        c, shots = g["combat"], g["projectiles"]
        require(g["mode"] == "lab" and g["ruleset"] == 8 and c["primary"] == weapon,
                f"Incorrect loadout for {name}")
        require(c["ammo"][weapon] == capacity - 1 and 120 - cost <= c["energy"] < 120,
                f"Incorrect supply charge for {name}")
        require(len(shots) == count and all(s["weapon"] == weapon for s in shots),
                f"Unexpected volley for {name}")
        require(c["objects"][0]["hp"] == 200, f"Damage before impact for {name}")
        distance = min(480, max(62, round(.7 * math.dist(shots[0]["pos"], g["pos"]))))
        page.locator("#photo-distance").fill(str(distance))
        page.locator("#photo-fov").fill("52")
        page.locator("#photo-fov").blur()
        for _ in range(4):
            page.keyboard.press("Shift+ArrowRight" if weapon % 2 else "Shift+ArrowLeft")
        page.keyboard.press("h")
        wait(page, "flightReport().photo?.hidden")
        image = page.screenshot(type="jpeg", quality=92)
        filename = name + ".jpg"
        (out / filename).write_bytes(image)
        report["screenshots"][filename] = hashlib.sha256(image).hexdigest()
        require(digest(g) == digest(page.evaluate("flightReport()")), "Photo changed simulation")
        page.keyboard.press("p")
        wait(page, LOCKED + " && flightReport().combat.objects[0].hp<200")
        hit = page.evaluate("flightReport()")
        hp = [o["hp"] for o in hit["combat"]["objects"]]
        require(hit["tick"] > g["tick"] and hit["combat"]["ammo"][weapon] == capacity - 1,
                f"Unexpected resume or second charge for {name}")
        if weapon in (12, 13):
            require(hp[1] < 200, f"Missing secondary effect for {name}")
        report["weapons"][name] = dict(id=weapon, tick=g["tick"], frozenSha256=digest(g),
                                       projectiles=shots, energy=c["energy"], ammo=c["ammo"][weapon],
                                       observedTick=hit["tick"], projectorHP=hp)
        print("PASS", name, "photo tick", g["tick"], "projector HP", hp, flush=True)


if __name__ == "__main__":
    raise SystemExit(main(exercise, __doc__, "shipyard-range.json"))
