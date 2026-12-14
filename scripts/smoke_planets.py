# SPDX-License-Identifier: Apache-2.0
"""Launch each planetary route using the packaged game and a single pilot."""
from base64 import b64encode
from itertools import combinations
from math import dist

from smoke_explore import LOCKED, capture, require, wait
from smoke_living import enter

# Decode each actual JPEG in Chromium. Compare broad bands above and below
# the horizon, clear of the reticle and side panels. These observations
# detect a uniform fallback. The captures still need visual review.
SAMPLE = """async encoded => {
  const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
  const image = await createImageBitmap(new Blob([bytes], {type:'image/jpeg'}));
  const context = new OffscreenCanvas(64,16).getContext('2d');
  function band(y) {
    context.drawImage(image, image.width*.24, image.height*y,
                      image.width*.52, image.height*.16, 0, 0, 64, 16);
    const pixels = context.getImageData(0,0,64,16).data;
    const total = [0,0,0];
    for (let i=0; i<pixels.length; i+=4)
      for (let j=0; j<3; j++) total[j]+=pixels[i+j];
    return total.map(n => Math.round(n/(64*16)));
  }
  const colors = {sky:band(.15), terrain:band(.69)};
  image.close();
  return colors;
}"""


def fly_planets(page, args, report):
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", args.quality)
    enter(page, "#done")
    enter(page, "#career")
    worlds = report["worlds"] = {}
    for destination in ("yard", "reach", "pool", "magma", "ruin", "outpost", "pad"):
        origin = "outpost" if destination == "pad" else "pad"
        page.select_option("#port-destination", destination)
        page.select_option("#port-density", "peaceful")
        preview = page.locator(".pd-world")
        require(preview.get_attribute("data-world") == destination, "Wrong world preview")
        if destination == "yard":
            capture(page, args.out, report, "concourse.jpg")
        enter(page, "#port-depart")
        wait(page, LOCKED + " && flightReport().tick>30")
        state = page.evaluate("flightReport()")
        require(state["screen"] == "flying" and state["quality"] == args.quality and
                state["planet"] == state["career"]["to"] == destination and
                state["career"]["from"] == state["player"]["station"] == origin,
                f"Unexpected flight from {origin} to {destination}")
        name = destination + ".jpg"
        capture(page, args.out, report, name)
        encoded = b64encode((args.out / name).read_bytes()).decode("ascii")
        colors = page.evaluate(SAMPLE, encoded)
        worlds[destination] = {**colors, "planet": state["planet"], "tick": state["tick"],
                               "from": origin}
        print(destination, colors, flush=True)
        if destination == "outpost":
            # Divert the marker to Transfer Yard but hold course to Meridian.
            page.keyboard.press("n")
            wait(page, "flightReport().career.to==='yard'")
            report["reroute"] = page.evaluate("""() => {
                const {planet,career}=flightReport();
                return {planet,to:career.to};
            }""")
            require(report["reroute"]["planet"] == destination, "Retarget switched world")
            page.keyboard.down("w")
            try:
                wait(page, "flightReport().screen==='port' && flightReport().player?.rev===1", 240)
            finally:
                page.keyboard.up("w")
            require(page.evaluate("flightReport().career.action.to") == destination,
                    "Physical docking disagrees with arrival")
        else:
            page.keyboard.press("Escape")
            wait(page, "flightReport().screen==='pause'")
            enter(page, "#return-port")
            page.locator("#port-depart").wait_for(state="visible")
            require(page.evaluate("flightReport().player") == state["player"],
                    "Discarded flight changed the captain")

    for layer in ("sky", "terrain"):
        samples = [world[layer] for world in worlds.values()]
        require(max(dist(a, b) for a, b in combinations(samples, 2)) > 30,
                f"No meaningful {layer} colour variation")
    enter(page, "#port-exit")
    enter(page, "#free")
    page.select_option("#density", "peaceful")
    enter(page, "#launch")
    wait(page, LOCKED + " && flightReport().tick>30")
    legacy = page.evaluate("flightReport()")
    report["legacy"] = {k: legacy[k] for k in ("mode", "planet")}
    require(report["legacy"] == {"mode": "free", "planet": None},
            "Career sky carried into Free Flight")
