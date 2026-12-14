"""Offline Chromium check of the FV-004 Web Audio graph. Requires Playwright."""

import argparse
import base64
import hashlib
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

SOURCE = Path(__file__).resolve().parents[1] / "src" / "audio.js"

INSTALL = """async url => {
  const {FlightAudio} = await import(url);
  const button = document.querySelector('button');
  const a = new FlightAudio();
  // Count native graph construction, including sources that would otherwise
  // disappear from JS tracking before the next update.
  window.factories = {};
  for (const name of ['createGain','createBufferSource','createStereoPanner','createBuffer',
                      'createBiquadFilter','createDynamicsCompressor']) {
    const create = BaseAudioContext.prototype[name];
    window.factories[name] = 0;
    BaseAudioContext.prototype[name] = function (...args) {
      window.factories[name]++;
      return create.apply(this, args);
    };
  }
  button.addEventListener('click', () => {
    const start = performance.now();
    a.start();
    window.initTime = performance.now() - start;
  });
  window.audio = a;
}"""

PROBE = """async () => {
  const a = window.audio, c = a.context;
  if (!a.active || !c) throw Error("Audio did not start in a user gesture");
  // Meter the mix before dynamics compression, independently of system output.
  const analyser = c.createAnalyser();
  analyser.fftSize = 8192;
  a.master.connect(analyser);
  const buffer = new Float32Array(analyser.fftSize);
  async function meter() {
    // Leave room for the gain ramp, then read a full, fresh analysis window.
    const end = c.currentTime + .35 + buffer.length / c.sampleRate;
    const deadline = performance.now() + 5000;
    while (c.currentTime < end) {
      if (performance.now() > deadline) throw Error('Audio clock stalled');
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    analyser.getFloatTimeDomainData(buffer);
    const peak = Math.max(...buffer.map(Math.abs));
    const rms = Math.sqrt(buffer.reduce((s,v) => s + v*v, 0) / buffer.length);
    if (!Number.isFinite(peak + rms)) throw Error('Non-finite audio samples');
    return {peak, rms};
  }
  const levels = {};
  a.volume(.72, 0, .38);
  levels.music = await meter();
  a.volume(.72, .8, 0);
  a.update(155, false, 150);
  levels.cruise = await meter();
  a.update(300, false, 750);
  levels.high = await meter();
  const highWind = a.wind.gain.value;
  a.update(300, false, 12);
  levels.low = await meter();
  if (!(a.wind.gain.value > highWind)) throw Error('Missing low-altitude airflow');
  a.update(600, true, 10);
  levels.boost = await meter();
  const boostWind = a.wind.gain.value;
  a.update(600, false, 10);
  levels.coast = await meter();
  if (!(a.wind.gain.value < boostWind)) throw Error('Boost transition did not decay');
  // Meter the ambient bus in isolation, before music and propulsion mix in.
  a.master.disconnect(analyser);
  a.ambient.connect(analyser);
  const graph = {...window.factories};
  const regions = ['rift','ash','glass','verdant','iron'];
  const game = {pos:[0,80,0],q:[0,0,0,1],sites:[],terrain:{region:()=>game.zone}};
  for (const region of regions) {
    game.zone = region;
    a.update(300, false, 80, game);
    levels[region] = await meter();
    if (a.layers[region].level.gain.value < .08) throw Error('Silent region ' + region);
  }
  for (const [kind, layer] of [['falls','falls'],['vent','ash'],['power','iron']]) {
    game.sites = [{kind, x:200, z:0, ground:0}];
    a.update(300, false, 80, game);
    levels[kind] = await meter();
    const emitter = a.layers[layer];
    if (emitter.level.gain.value < .2 || emitter.pan.pan.value < .6)
      throw Error('Missing position or gain for ' + kind);
    game.sites[0].x = -200;
    a.update(300, false, 80, game);
    await meter();
    if (emitter.pan.pan.value > -.6) throw Error('No stereo reversal for ' + kind);
  }
  const transitions = 1000;
  for (let i = 0; i < transitions; i++) {
    game.zone = regions[i % regions.length];
    game.sites[0].x = i % 3 === 0 ? 4000 : i % 2 === 0 ? -200 : 200;
    a.update(300, false, 80, game);
  }
  a.ambient.disconnect(analyser);
  a.master.connect(analyser);
  const living = {stems:{},calls:{}};
  const craft = (x,kind) => ({pos:[x,80,0],vel:[0,0,200],air:true,hp:2,kind});
  game.living={};
  game.combat={objects:[craft(-120,'interceptor')],allies:[craft(160,'heavy')]};
  const modes=['exploration','tension','combat','recovery'];
  for (let i=0; i<transitions; i++) {
    game.living.music=modes[i%4];
    a.update(300,false,80,game);
  }
  a.volume(.72, 0, .38);
  for (const mode of ['title', ...modes]) {
    if (mode==='title') a.title();
    else {
      game.living.music=mode;
      a.update(300,false,80,game);
    }
    if (a.scene!==mode) throw Error('Incorrect soundtrack state '+mode);
    levels[mode]=await meter();
    living.stems[mode]=a.stems.map(node=>node.gain.value);
  }
  if (!(living.stems.combat[3]>.8 && living.stems.recovery[1]>.68 &&
        living.stems.tension[2]>.5 && living.stems.exploration[0]<.5))
    throw Error('Adaptive arrangement did not change');
  living.flyby=Object.fromEntries(Object.entries(a.motors).map(([id,node])=>
    [id,{pan:node.pan.pan.value, rate:node.source.playbackRate.value, level:node.level.gain.value}]));
  if (!(living.flyby.union.pan>.8 && living.flyby.dominion.pan<-.8 &&
      living.flyby.dominion.rate>living.flyby.union.rate &&
      living.flyby.dominion.level>.09 && living.flyby.union.level>.09))
    throw Error('Missing engine or pan');
  a.update(300,false,80);
  if (JSON.stringify(graph) !== JSON.stringify(window.factories) ||
      graph.createBufferSource !== 14 || graph.createStereoPanner !== 5)
    throw Error('Unexpected regional or combat audio allocation');
  a.volume(.72, .8, .38);
  a.cue('radio',{code:'mayday'},game);
  await meter();
  if (a.score.gain.value>.62) throw Error('Radio music duck missing');
  a.cue('radio',{code:'station'},game);
  a.title();
  levels.returnToMenu=await meter();
  if (a.transmission || a.voices.size || a.engine.gain.value>.001 ||
      a.motors.union.level.gain.value>.001 || a.score.gain.value<.9)
    throw Error('Obsolete flight sound at title');
  a.volume(0, .8, .38);
  levels.mute = await meter();

  const names = ['menu','fire','hit','destroy','impact','won','lost','warning','discover','checkpoint'];
  for (const name of names) {
    const clip = a.clips[name];
    if (!clip || !clip.getChannelData(0).some(v => Math.abs(v) > .01))
      throw Error('Missing or silent cue ' + name);
    a.cue(name);
  }
  for (let i = 0; i < 1000; i++) a.cue('fire');
  const cap = a.voices.size;
  a.volume(.72, .8, .38);
  a.pause();
  levels.pause = await meter();
  const afterPause = a.voices.size;
  for (let i = 0; i < 32; i++) {
    a.start();
    if (a.context !== c) throw Error('Context replaced on resume');
    a.update(155, false, 200);
    a.pause();
  }
  a.start();
  a.update(155, false, 200);
  levels.resume = await meter();
  // In isolation, render each event through the real cue selector, gain and
  // panner on an offline stereo graph. Reuse the generated buffers only.
  const combat = {profiles:{}, stereo:{}, burstRequests:1000};
  const pilot = {pos:[0,0,0], q:[0,0,0,1], combat:{}};
  async function render(name, weapon, kind, x=0, extra={}) {
    const voice = new a.constructor();
    const graph = new OfflineAudioContext(2, 48000, 24000);
    Object.assign(voice, {active:true, context:graph, clips:a.clips, fx:graph.destination});
    voice.cue(name, {pos:[x,0,0], weapon, kind,...extra}, pilot);
    if (voice.voices.size !== 1) throw Error('Missing event ' + name);
    const output = await graph.startRendering();
    const rms = channel => Math.sqrt(output.getChannelData(channel).reduce((s,v)=>s+v*v,0) / output.length);
    const sample = {left:rms(0), right:rms(1)};
    if (!(sample.left + sample.right > .001 && Number.isFinite(sample.left + sample.right)))
      throw Error('Invalid mix for ' + name);
    return sample;
  }
  for (const name of ['fire','hit']) {
    const profile = [];
    for (let id=1; id<=7; id++) profile.push((await render(name,id,'drone')).left);
    if (new Set(profile).size !== 7) throw Error('Indistinct ' + name + ' signals');
    combat.profiles[name] = profile;
    // Retain the seven-slot comparison above and check the expanded bank together.
    const extra = [];
    for (let id=8; id<=13; id++) extra.push((await render(name,id,'drone')).left);
    if (new Set([...profile,...extra]).size !== 13) throw Error('Indistinct Shipyard ' + name);
    combat.profiles[name+'Shipyard'] = extra;
  }
  for (const kind of ['ammo','fuel','power','guard','shield','weapon'])
    combat.profiles[kind] = (await render('pickup',0,kind)).left;
  for (const kind of ['drone','mine','crystal','power'])
    combat.profiles[kind+'Destruction'] = (await render('destroy',4,kind)).left;
  for (const name of ['lock','miss','blast','counter']) combat.profiles[name] = (await render(name,5)).left;
  combat.incoming = {};
  for (const kind of ['bolt','seeker']) {
    const right = await render('incoming', 1, kind, 330);
    const left = await render('incoming', 1, kind, -330);
    const far = await render('incoming', 1, kind, 2500);
    if (!(right.right > 4*right.left && left.left > 4*left.right && far.right < right.right/2))
      throw Error('Incorrect incoming spatial mix for ' + kind);
    combat.incoming[kind] = {left, right, far};
  }
  for (const code of ['mayday','thanks','clear','station','break','contact','hunt','signal','warning']) {
    living.calls[code]=(await render('radio',0,'',0,{code})).left;
  }
  if (new Set(Object.values(living.calls)).size!==9) throw Error('Indistinct radio calls');
  living.union=(await render('incoming',1,'bolt',0,{ally:true})).left;
  living.shield=(await render('hit',1,'scout',0,{ally:true})).left;
  if (living.union===(await render('incoming',1,'bolt')).left ||
      living.shield===combat.profiles.hit[0]) throw Error('Incorrect alliance cue');
  const launchLevels = [...combat.profiles.fire, (await render('incoming',1,'bolt')).left,
    (await render('incoming',1,'seeker')).left];
  if (new Set(launchLevels).size !== 9) throw Error('Indistinct launch signals');
  const stereo = combat.stereo;
  stereo.near = await render('blast', 4, 'fuel', 250);
  stereo.far = await render('blast', 4, 'fuel', 2250);
  pilot.q = [0,0,1,0];
  stereo.inverted = await render('blast', 4, 'fuel', 250);
  if (!(stereo.near.right > 4*stereo.near.left && stereo.far.right < stereo.near.right/2 &&
      stereo.inverted.left > 4*stereo.inverted.right)) throw Error('Incorrect combat spatial mix');

  // Exercise an actual saturated live graph. Limit allocations before even
  // creating one-shot sources. Trip the pause path with these voices active.
  const startCounts = {...window.factories};
  for (let i=0; i<combat.burstRequests; i++) a.cue('blast', {weapon:4,pos:[i,0,0]}, pilot);
  combat.positionalVoices = a.voices.size;
  for (let i=0; i<1000; i++) a.cue('incoming', {weapon:1,kind:i%2?'seeker':'bolt',pos:[i,0,0]}, pilot);
  combat.withIncoming = a.voices.size;
  for (let i=0; i<3; i++) a.cue('destroy', {weapon:4,kind:'fuel',pos:[0,0,i]}, pilot);
  a.cue('won', {}, pilot);
  combat.fullVoices = a.voices.size;
  combat.newPanners = window.factories.createStereoPanner - startCounts.createStereoPanner;
  if (combat.positionalVoices !== 20 || combat.withIncoming !== 22 ||
      combat.fullVoices !== 24 || combat.newPanners !== 23 ||
      window.factories.createBufferSource - startCounts.createBufferSource !== 24 ||
      window.factories.createBuffer !== startCounts.createBuffer)
    throw Error('Combat voice limit exceeded or result tone crowded out');
  a.pause();
  await meter();
  combat.afterPause = a.voices.size;
  if (combat.afterPause !== 0) throw Error('Combat voices survived pause');
  a.dispose();
  a.dispose();
  for (let i = 0; i < 100 && c.state !== 'closed'; i++)
    await new Promise(resolve => setTimeout(resolve, 10));
  return {initMs: window.initTime, levels, cap, afterPause, graph, transitions, combat, living,
          closed: c.state === 'closed' && !a.layers && !a.ambient && !a.transmission && !a.motors && !a.stems && !a.score};
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chromium", type=Path, help="Chromium or headless shell executable")
    args = parser.parse_args()
    source = SOURCE.read_bytes()
    url = "data:text/javascript;base64," + base64.b64encode(source).decode()
    problems = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(
            executable_path=str(args.chromium.resolve()) if args.chromium else None,
        )
        page = browser.new_page(offline=True)
        page.on("pageerror", lambda error: problems.append(str(error)))
        page.on("console", lambda msg: problems.append(msg.text) if msg.type == "error" else None)

        def block(route):
            problems.append("Unexpected request " + route.request.url[:120])
            route.abort()

        page.route("**/*", block)
        page.set_content("<button>Start audio</button>")
        page.evaluate(INSTALL, url)
        page.get_by_role("button").click()
        report = page.evaluate(PROBE)
        report["chromium"] = browser.version
        browser.close()
    report["sourceSha256"] = hashlib.sha256(source).hexdigest()
    for phase, levels in report["levels"].items():
        silent = phase in ("mute", "pause")
        if (silent and levels["peak"] > .001) or (not silent and levels["rms"] < .001):
            problems.append("Unexpected signal level during " + phase)
    if report["cap"] != 24 or report["afterPause"] or not report["closed"]:
        problems.append("Voice or context lifecycle violation")
    report.update(status="FAIL" if problems else "PASS", errors=problems)
    print(json.dumps(report, sort_keys=True, indent=2))
    return int(bool(problems))


if __name__ == "__main__":
    raise SystemExit(main())
