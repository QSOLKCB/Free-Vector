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


# The screenshot probe includes the simulation, graphics and automation
# overhead. Frame intervals here describe a short approach in this browser.
# This is deliberately separate from the hardware qualification benchmark.
INTERVALS = """() => new Promise(resolve => {
  const frames=[];
  function record(t){
    frames.push(t);
    if(frames.length<=15) requestAnimationFrame(record);
    else resolve(frames.slice(1).map((f,i)=>+(f-frames[i]).toFixed(2)));
  }
  requestAnimationFrame(record);
})"""


def fly_planets(page, args, report):
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", args.quality)
    enter(page, "#done")
    enter(page, "#career")
    worlds = report["worlds"] = {}
    report["sampleDefinition"] = ("15 consecutive requestAnimationFrame intervals during peaceful flight, "
                                  "before capture. Renderer counters are a single-frame sample.")
    sky = {"cinder": "pad", "iskra": "outpost", "vesper": "yard", "aurelia": "reach",
           "pelagos": "pool", "brimstone": "magma", "noctis": "ruin"}
    revision = 0
    for world, palette in sky.items():
        origin = "pad" if world == "cinder" else world + "1"
        destination = "outpost" if world == "cinder" else world + "2"
        if world != "cinder":
            enter(page, "#port-tab-system")
            page.select_option("#port-world", world)
            enter(page, "#port-transfer")
            enter(page, "dialog#pilot-confirm[open] #pilot-accept")
            revision += 1
            wait(page, f"flightReport().player?.rev==={revision}")
        page.select_option("#port-destination", destination)
        page.select_option("#port-density", "peaceful")
        preview = page.locator(".pd-world")
        require(preview.get_attribute("data-world") == palette and
                preview.get_attribute("data-planet") == world, "Wrong world preview")
        if world == "iskra":
            capture(page, args.out, report, "concourse.jpg")
        enter(page, "#port-depart")
        wait(page, LOCKED + " && flightReport().tick>30")
        intervals = page.evaluate(INTERVALS)
        state = page.evaluate("flightReport()")
        require(state["screen"] == "flying" and state["quality"] == args.quality and
                state["combat"]["density"] == "peaceful" and state["ruleset"] == 9 and
                state["planet"] == palette and state["career"]["to"] == destination and
                state["career"]["from"] == state["player"]["station"] == origin and
                state["worldId"] == state["player"]["world"] == world and
                state["clearance"] > 0, f"Unexpected flight from {origin} to {destination}")
        name = world + ".jpg"
        capture(page, args.out, report, name)
        encoded = b64encode((args.out / name).read_bytes()).decode("ascii")
        colors = page.evaluate(SAMPLE, encoded)
        if world == "cinder":
            # Divert the marker to Transfer Yard but hold course to Meridian.
            page.keyboard.press("n")
            wait(page, "flightReport().career.to==='yard'")
            report["reroute"] = page.evaluate("""() => {
                const {planet,worldId,career}=flightReport();
                return {planet,worldId,to:career.to};
            }""")
            require(report["reroute"] == {"planet": palette, "worldId": world, "to": "yard"},
                    "Retarget switched world")
        page.keyboard.down("w")
        page.keyboard.down("Shift")
        try:
            wait(page, "flightReport().screen!=='flying'", 240)
        finally:
            page.keyboard.up("Shift")
            page.keyboard.up("w")
        revision += 1
        wait(page, f"flightReport().screen==='port' && flightReport().player?.rev==={revision}")
        end = page.evaluate("flightReport()")
        action = end["career"]["action"]
        require(end["player"]["world"] == world and end["player"]["station"] == destination and
                end["status"] == "won" and action["to"] == destination and not action["lost"] and
                action["ticks"] == end["tick"] > state["tick"] and action["kills"] == 0 and
                end["player"]["day"] == state["player"]["day"] + 1, "Invalid gate settlement")
        worlds[world] = {**colors, "planet": palette, "tick": state["tick"], "from": origin,
                         "to": destination, "arrival": end["pos"], "ticks": end["tick"],
                         "frameMs": intervals, "clearance": state["clearance"],
                         "region": state["region"], "rev": revision,
                         "resources": {key: state["stats"][key] for key in (
                             "geometries", "textures", "textureBytes", "calls", "triangles")}}
        print(world, colors, end["tick"], "ticks to", destination, flush=True)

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


def photograph_surfaces(page, args, report):
    """Bank nothing on these descents. Each confirmed fare must persist."""
    enter(page, "#settings")
    page.click('[data-tab="display"]')
    page.select_option("#opt-quality", args.quality)
    enter(page, "#done")
    enter(page, "#career")
    report["descents"] = {}
    report["inputs"] = "Keys and pointer-locked synthetic mouse pitch. Real time, no state edits."
    for revision, name in enumerate(("pelagos","iskra","vesper","aurelia","brimstone","noctis"), 1):
        enter(page, "#port-tab-system")
        page.select_option("#port-world", name)
        enter(page, "#port-transfer")
        enter(page, "dialog#pilot-confirm[open] #pilot-accept")
        wait(page, f"flightReport().player?.rev==={revision}")
        booked = page.evaluate("flightReport().player")
        page.select_option("#port-destination", name+"2")
        page.select_option("#port-density", "peaceful")
        enter(page, "#port-depart")
        wait(page, LOCKED+" && flightReport().tick>30")
        page.evaluate("document.dispatchEvent(new MouseEvent('mousemove',{movementY:285}))")
        page.keyboard.down("Shift")
        try:
            wait(page, "flightReport().pos[1]<2260 || flightReport().screen!=='flying'")
        finally:
            page.keyboard.up("Shift")
        state = page.evaluate("flightReport()")
        require(state["screen"] == "flying" and state["worldId"] == name and
                state["pos"][1] < 2260 and state["clearance"] > 0, "Failed descent " + name)
        capture(page, args.out, report, name+".jpg")
        report["descents"][name] = {k: state[k] for k in ("tick","pos","q","clearance","speed","quality")}
        page.keyboard.press("Escape")
        wait(page, "flightReport().screen==='pause'")
        enter(page, "#return-port")
        page.locator("#port-depart").wait_for(state="visible")
        require(page.evaluate("flightReport().player") == booked, "Aborted flight changed paid transfer")
        print(name, "descent and abort PASS", flush=True)
