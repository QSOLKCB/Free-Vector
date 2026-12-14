"""Measure the FV-005 interior mix and graph lifetime in offline Chromium."""

import argparse
import base64
import hashlib
import json
from pathlib import Path

from playwright.sync_api import sync_playwright
from smoke_audio import INSTALL, SOURCE

PROBE = """async () => {
  const a=window.audio, c=a.context;
  const regions=['rift','iron','ash','glass','verdant'];
  const facilities=Object.fromEntries(regions.map(id=>[id,{id,nodes:{arena:[60,80,0]}}]));
  const under={inside:true,near:'iron',node:'arena',facilities,alarm:true,warning:'Lift'};
  const game={pos:[0,80,0],q:[0,0,0,1],sites:[],terrain:{region:()=>under.near},
    status:'flying',under,combat:{objects:[],allies:[]},living:{music:'combat'}};
  a.update(500,false,80,game);
  const meters={};
  for(const key of ['wet','stem','reactor','siren','bell','radio']){
    const node=meters[key]=c.createAnalyser();
    node.fftSize=16384;
    (a.room[key]||a[key]).connect(node);
  }
  async function sample(){
    const end=c.currentTime+.46, deadline=performance.now()+5000;
    while(c.currentTime<end){
      if(performance.now()>deadline)throw Error('Stalled audio');
      await new Promise(resolve=>setTimeout(resolve,30));
    }
    const levels={};
    const data=new Float32Array(16384);
    for(const [key,node] of Object.entries(meters)){
      node.getFloatTimeDomainData(data);
      levels[key]=Math.sqrt(data.reduce((s,n)=>s+n*n,0)/data.length);
    }
    return levels;
  }
  a.cue('radio',{code:'evacuate'},game);
  const emergency=await sample();
  const graph={...window.factories};
  const transitions=1000;
  for(let i=0;i<transitions;i++){
    under.inside=!under.inside;
    under.warning='';
    under.alarm=false;
    under.near=regions[i%regions.length];
    a.update(210,false,80,game);
  }
  const after={...window.factories};
  a.volume(.72,0,0,.8,0);
  a.cue('radio',{code:'lockdown'},game);
  const radioOnly=await sample();
  const muted=[a.fx,a.music,a.ambient].map(bus=>bus.gain.value);
  a.volume(.72,.8,.5,.8,.8);
  for(let i=0;i<100;i++) a.cue('deflect',{pos:game.pos},game);
  const voices=a.voices.size;
  a.pause();
  const paused=await sample(),remaining=a.voices.size;
  a.dispose();
  return {emergency,radioOnly,muted,paused,graph,after,transitions,voices,remaining,closed:c.state==='closed'};
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path)
    args = parser.parse_args()
    errors = []
    source = SOURCE.read_bytes()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=str(args.chromium.resolve()) if args.chromium else None,
        )
        page = browser.new_page(offline=True)
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        page.on("request", lambda request: errors.append(request.url[:80]))
        page.set_content("<button>Start audio</button>")
        page.evaluate(INSTALL.replace("'createGain'", "'createConvolver','createGain'"),
                      "data:text/javascript;base64," + base64.b64encode(source).decode())
        page.get_by_role("button").click()
        report = page.evaluate(PROBE)
        report["chromium"] = browser.version
        browser.close()
    if report["graph"] != report["after"] or report["graph"]["createConvolver"] != 1:
        errors.append("Room graph rebuilt on transition")
    if not 20 <= report["voices"] <= 24 or report["remaining"] or not report["closed"]:
        errors.append("Voice or context lifetime")
    for key, rms in report["emergency"].items():
        if not rms or rms < .0001 or report["paused"][key] > .0001:
            errors.append("Unexpected RMS for " + key)
    if max(report["muted"]) > .001 or report["radioOnly"]["radio"] < .001:
        errors.append("Channel isolation")
    report.update(sourceSha256=hashlib.sha256(source).hexdigest(),
                  status="FAIL" if errors else "PASS", errors=errors)
    print(json.dumps(report, sort_keys=True, indent=2))
    return int(bool(errors))


if __name__ == "__main__":
    raise SystemExit(main())
