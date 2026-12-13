"""Offline Chromium check of the FV-001 Web Audio graph. Requires Playwright."""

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
  a.update(600, true, 10);
  levels.boost = await meter();
  a.volume(0, .8, .38);
  levels.mute = await meter();

  const names = ['menu','fire','hit','destroy','impact','won','lost','warning'];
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
  a.dispose();
  a.dispose();
  for (let i = 0; i < 100 && c.state !== 'closed'; i++)
    await new Promise(resolve => setTimeout(resolve, 10));
  return {initMs: window.initTime, levels, cap, afterPause, closed: c.state === 'closed'};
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
        page = browser.new_page()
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
