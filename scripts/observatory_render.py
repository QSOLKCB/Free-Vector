#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Synchronous matched-frame cost experiment. Never a delivered FPS sample."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from time import monotonic

from playwright.sync_api import sync_playwright
from benchmark import read_game
from observatory_contract import BASELINE, RELEASE, SIZE, require, sha, write
from observatory_probe import read_renderer
from package_offline import verify_archive
from smoke_spectacle import DRIVER

# Timestamp only when the extension has meaningful counter bits and the
# context isn't disjoint. The workload still renders if timing is unsupported.
# One extra readback per frame deliberately exposes queue latency. It never
# appears in the acceptance benchmark or in any game module.
SPLIT = """async ()=>{
    const gl=document.querySelector('#world').getContext('webgl2');
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const ok=ext && gl.getQuery(ext.TIME_ELAPSED_EXT,ext.QUERY_COUNTER_BITS_EXT)>0 &&
      !gl.getParameter(ext.GPU_DISJOINT_EXT);
    const queries=[],pixels=new Uint8Array(1920*1080*4);
    let copies=0;
    function begin(){
      if(!ok)return;
      const query=gl.createQuery();
      if(!query)throw Error('Query allocation');
      queries.push(query);
      gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
    }
    function end(){if(ok)gl.endQuery(ext.TIME_ELAPSED_EXT);}
    const copy=gl.copyTexSubImage2D;
    gl.copyTexSubImage2D=function(...args){
      end();begin();copies++;
      try{return copy.apply(this,args);}
      finally{end();begin();}
    };
    const t0=wallNow();
    let sample;
    begin();
    try{sample=observe(250);}
    finally{end();delete gl.copyTexSubImage2D;}
    const t1=wallNow();
    gl.readPixels(0,0,1920,1080,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    const t2=wallNow();
    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
    let available=false,disjoint=false,times=null;
    for(let i=0;ok&&i<60;i++){
      await new Promise(r=>setTimeout(r,10));
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){disjoint=true;break;}
      if(queries.every(q=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))){available=true;break;}
    }
    if(available){
      const ns=queries.map(q=>gl.getQueryParameter(q,gl.QUERY_RESULT));
      if(!gl.getParameter(ext.GPU_DISJOINT_EXT)&&ns.every(n=>Number.isSafeInteger(n)&&n>0))
        times=ns.map(n=>n/1e6);
    }
    for(const q of queries)gl.deleteQuery(q);
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',pixels));
    const rgba=Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
    const {id,seed,tick,pos,q,quality,stats:s}=sample;
    return {id,seed,tick,pos,q,quality,calls:s.calls,triangles:s.triangles,geometries:s.geometries,
      textures:s.textures,post:s.presentation.post,particles:s.presentation.fx.particles,rgba,
      buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],copies,
      controlledStepAndSubmitMs:t1-t0,readbackMs:t2-t1,serialMs:t2-t0,
      timer:times?'available':disjoint?'disjoint':'UNAVAILABLE',splitMs:times};
}"""


def measure(pw, name, path, browser_file):
    with TemporaryDirectory() as directory:
        page_path = Path(directory)/"index.html"
        page_path.write_bytes(read_game(path.read_bytes()))
        browser = pw.chromium.launch(executable_path=str(browser_file), headless=True,
                                     args=["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"])
        page = browser.new_page(offline=True, service_workers="block", device_scale_factor=1,
                                viewport=dict(width=1920, height=1080))
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("websocket", lambda ws: errors.append("unexpected websocket"))
        page.route("**/*", lambda route: route.continue_() if route.request.url == page_path.as_uri()
                   else route.abort())
        page.set_default_timeout(90000)
        page.add_init_script("window.wallNow=performance.now.bind(performance);"+DRIVER)
        page.goto(page_path.as_uri())
        device = read_renderer(page)
        require("swiftshader" in device.lower(), "Software diagnostic requires SwiftShader")
        page.locator("#showcase").press("Enter")
        rows = []
        for scenario in ("sunrise", "destruction"):
            page.locator("#scene-"+scenario).press("Enter")
            for tick in (30, 60, 90):
                row = page.evaluate(SPLIT)
                require(row["id"] == scenario and row["seed"] == 49619 and row["tick"] == tick
                        and row["quality"] == "high" and row["buffer"] == SIZE
                        and row["copies"] == row["post"]["passes"] == 1
                        and row["post"]["rgbaBytes"] == 8294400 and not row["post"]["fallback"],
                        "Changed plan or missing colour pass")
                require(row["splitMs"] is None or len(row["splitMs"]) == 3, "Query scope")
                rows.append(row)
            page.keyboard.press("Escape")
            page.locator("#scene-list").press("Enter")
        require(not errors, str(errors))
        browser.close()
        return dict(build=name, chromium=browser.version, renderer=device, rows=rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("zip", type=Path)
    parser.add_argument("--baseline", type=Path, required=True)
    parser.add_argument("--chromium", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    before, after = RELEASE.builds
    paths = {before: args.baseline, after: args.zip}
    packages = {name:verify_archive(path) for name,path in paths.items()}
    require(packages[before] == BASELINE["zipSha256"] and packages[after] != packages[before]
            and not args.out.exists(), "Unexpected Flight Observatory ZIP, duplicate or occupied destination")
    record = dict(schema="free-vector.observatory.render.v1",status="INCOMPLETE",
                  protocol="Controlled 250 ms steps, serial full RGBA8 readback, no FPS verdict",
                  scope=["commands before copy","copyTexSubImage2D","remaining commands"],
                  browserSha256=sha(args.chromium), packages=packages, runs=[])
    write(args.out, record)
    with sync_playwright() as pw:
        for trial in range(1,4):
            ordered = list(paths) if trial % 2 else list(reversed(paths))
            for name in ordered:
                start = monotonic()
                row = measure(pw,name,paths[name],args.chromium)
                record["runs"].append(dict(trial=trial,wallMs=(monotonic()-start)*1000,**row))
                write(args.out, record)
                print(trial,name,record["runs"][-1]["wallMs"],flush=True)
    record["status"]="COMPLETE"
    write(args.out, record)


if __name__ == "__main__":
    main()
