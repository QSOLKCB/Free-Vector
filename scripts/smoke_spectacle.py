#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Drive the unmodified offline Showcase. Controlled RAF, never a performance sample."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright
from benchmark import LIMIT, read_game
from verify_spectacle import check_scene, SCENES, TIERS


def require(ok, reason):
    if not ok:
        raise AssertionError(reason)


# Assign the same elapsed time to the same browser callbacks on every replay.
# Neither snapshots nor this fixture can access a mutable simulation object.
DRIVER = """(()=>{
  let callbacks=[], now=0;
  Object.defineProperty(performance,'now',{value:()=>now});
  window.requestAnimationFrame=f=>callbacks.push(f);
  const pad={id:'Recorder',index:0,mapping:'standard',connected:true,
    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({value:0,pressed:false}))};
  const shelf=()=>JSON.stringify(Object.entries(localStorage).filter(([k])=>k!=='fv.001.preferences'));
  const orig=shelf();
  let active=false;
  Object.defineProperty(navigator,'getGamepads',{value:()=>active?[pad]:[]});
  window.observe=(dt,button)=>{
    active=button!==undefined;
    pad.buttons.forEach((b,i)=>{b.pressed=i===button;b.value=Number(b.pressed)});
    pad.timestamp=now+=dt;
    const queue=callbacks;callbacks=[];
    if(!queue.length)throw Error('RAF stopped');
    for(const f of queue)f(now);
    if(shelf()!==orig)throw Error('Unexpected persistent progress');
    return window.showcaseReport();
  };
})()"""


def exercise(p, record):
    def button(selector):
        p.locator(selector).press("Enter")

    def frame():
        return p.evaluate("()=>observe(250)")

    def pause():
        p.keyboard.press("Escape")
        require(p.evaluate("()=>flightReport().screen==='pause'"), "pause")

    def resources(s):
        stats = s["stats"]
        check_scene(stats, s["quality"])
        require(s["audio"]["peakVoices"] <= 24, "voice cap")
        return [stats["geometries"], stats["textures"]]

    def pose(s):
        return {k: s[k] for k in ("id", "seed", "tick", "pos", "q", "status")}

    record["renderer"] = p.evaluate("""()=>{
      const gl=document.querySelector('#world').getContext('webgl2');
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    }""")
    require(p.evaluate("()=>flightReport().screen==='home'"), "title")
    button("#showcase")
    ids = p.locator("#actions button[id]").evaluate_all("list=>list.map(b=>b.id.slice(6))")
    require(ids == list(SCENES), "missing recorder flight")
    for name in ids:
        button("#scene-"+name)
        s = frame()
        require(s and s["id"] == name and s["tick"] == 30, str(s)[:220])
        start = resources(s)
        pause()
        require(frame()["tick"] == 30, "pause changed time")
        button("#restart")
        t = frame()
        require(pose(t) == pose(s), "restarted at another pose")
        end = resources(t)
        require(end == start, f"{name} resource drift {start} to {end}")
        record["restarts"] += 1
        record["scenes"].append(dict(**pose(t), memory=[start, end], stats=t["stats"],
                                     audioVoices=t["audio"]["voices"]))
        print(name, start, end, flush=True)
        pause()
        if name != ids[-1]:
            button("#scene-list")
    # Switch while paused, then use the same 30-tick trajectory each time.
    for tier in (*TIERS, *reversed(TIERS)):
        button("#actions button:text-is('Settings')")
        button('[data-tab="display"]')
        p.evaluate("""q=>{
          const el=document.querySelector('#opt-quality');el.value=q;
          el.dispatchEvent(new Event('input',{bubbles:true}));
          for(const id of ['reducedMotion','particles','shadows']){
            const input=document.getElementById('opt-'+id);
            if(input.checked!==(id==='particles'?q!=='classic':q==='ultra'))input.click();
          }
        }""", tier)
        button("#done")
        button("#restart")
        x = frame()
        require(x["quality"] == tier and pose(x) == pose(s), "tier replay difference")
        size = resources(x)
        post = x["stats"]["presentation"]["post"]
        require(post["passes"] == int(tier in ("high", "ultra")), "finish selection")
        record["switches"].append(dict(tier=tier, memory=size, post=post))
        record["restarts"] += 1
        if tier not in record["quality"]:
            record["quality"].append(tier)
        pause()
    button("#next-scene")
    x = frame()
    require(x["id"] == ids[0], "next scene did not wrap")
    p.keyboard.press("v")
    p.keyboard.press("h")
    x = frame()
    require(x["cockpit"] and x["hudHidden"], "clean view or cockpit toggle failed")
    pause()
    button("#scene-list")
    # Hold confirm across a connection and a context boundary.
    p.evaluate("()=>{observe(20,0);observe(20,0)}")
    require(p.evaluate("()=>!showcaseReport()"), "confirmation on connect")
    p.evaluate("()=>{observe(20,null);observe(20,13);observe(20,null);observe(20,0)}")
    require(p.evaluate("()=>showcaseReport()?.id==='storm'"), "controller selection")
    p.evaluate("()=>{observe(20,0);observe(20,null);observe(20,9)}")
    require(p.evaluate("()=>flightReport().screen==='pause'"), "controller pause")
    button("#exit-demo")
    frame()
    require(p.evaluate("()=>flightReport().screen==='home'&&!showcaseReport()"), "session leak")
    record.update(careerMutations=0, syntheticPad=True, hud=True, camera=True)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip",type=Path)
    parser.add_argument("--chromium",required=True)
    parser.add_argument("--out",type=Path,required=True)
    args=parser.parse_args()
    require(args.zip.stat().st_size<=LIMIT, "oversized input")
    data=args.zip.read_bytes()
    report=dict(status="fail", scenes=[], quality=[], switches=[], restarts=0, errors=[],
                zipSha256=sha256(data).hexdigest(), clock="controlled RAF", external=[])
    try:
        with TemporaryDirectory() as folder, sync_playwright() as w:
            index=Path(folder)/"index.html"
            index.write_bytes(read_game(data))
            b=w.chromium.launch(executable_path=args.chromium,
                                args=["--enable-unsafe-swiftshader","--use-angle=swiftshader"])
            report["chromium"]=b.version
            p=b.new_page(offline=True,viewport={"width":960,"height":540})
            p.add_init_script(DRIVER)
            p.on("pageerror", lambda e: report["errors"].append(str(e)))
            p.on("request",lambda req:report["external"].append(req.url[:130])
                 if req.url!=index.as_uri() else None)
            p.on("console",lambda m:report["errors"].append(m.text) if m.type=="error" else None)
            p.goto(index.as_uri())
            exercise(p,report)
            # Simulate a driver rejecting an optional colour copy. The base
            # frame and flight must continue, with no failed target retained.
            p.add_init_script("""WebGL2RenderingContext.prototype.copyTexSubImage2D=function(){
              throw Error('fixture: colour copy unavailable');
            }""")
            p.evaluate("()=>localStorage.removeItem('fv.001.preferences')")
            p.reload()
            p.locator('#showcase').press("Enter")
            p.locator('#scene-sunrise').press("Enter")
            s=p.evaluate("()=>{observe(250);return observe(250)}")
            post=s["stats"]["presentation"]["post"]
            require(s["tick"]==60 and post["fallback"] and not post["passes"]
                    and not post["rgbaBytes"], "WebGL fallback")
            report["copyFallback"]=post
            b.close()
            require(not report["external"] and not report["errors"],"browser diagnostics")
            report["status"]="pass"
    except Exception as exc:
        report["errors"].append(str(exc))
    args.out.parent.mkdir(parents=True,exist_ok=True)
    args.out.write_text(json.dumps(report,sort_keys=True,indent=2,allow_nan=False)+"\n")
    print(report["status"], *report["errors"])
    return int(report["status"]!="pass")


if __name__=="__main__":
    raise SystemExit(main())
