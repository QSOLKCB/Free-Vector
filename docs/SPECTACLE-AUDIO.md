# The Spectacle · listening guide

**Settings → Audio** keeps six levels in the local pilot preferences. Start at a comfortable listening level. Use the mute button for the whole mix or pull Music to zero to hear the machinery alone. The first pointer or keyboard gesture enables the local Web Audio graph when the browser allows playback. The pilot can still fly in silence.

| Control | Signal |
| --- | --- |
| Master | All channels, including radio and the score |
| Weapons and effects | Fire, shield and hull impacts, loss of a subsystem, extraction transients, docking clamps and gate cues |
| Engines | Own turbine and shaft, boost bypass, manoeuvring jets and closest passing vessels |
| Environment | Airflow, regional beds, machine rooms and sustained cutter sound |
| Music | Original tracker, variations, new counterpoints and the underground musical layer |
| Radio and PA | Radio speech and campaign dispatch calls |

Legacy preferences inherit the old effects level for any missing engine, radio or environment control. **Adaptive score** off returns to the original *Redshift Relay* arrangement. **Positional sound** off folds engines, effects and environment to the centre while retaining the score's stereo mix. **Room reflections** off fades out the underground effects return. These preferences do not enter the career journal or a tick input.

## Listening tour

Compare a fighter with a heavy ship in the showcase. Listen for a tighter higher turbine against the heavy hull's low shaft beat, the brief sideways jet as a turn begins, and a rising bypass when boost engages. An approaching pass changes pitch and position. Roll past a contact and its bearing follows the pilot. A shield rings upwards. A hull strike rattles in three resonances. A failing reactor winds down before the heavier, staggered structural breaks of a capital loss. The nearest carrier can be heard underneath the launch transient.

Two new eight-bar pieces, *Lantern Watch* and *The Drop Hammer*, share the original 144 BPM transport in F♯ minor. The first uses a delayed, struck glass voice. The second answers with a low metal pattern displaced across the beat. The mixer keeps time through scene changes and moves the faders over a 320 ms time constant, tightened to 120 ms in combat. Neither track restarts on an encounter.

| Scene | Listen for |
| --- | --- |
| Surface exploration and approach | Air, high chords and glass, then a pulse on low approach or ascent |
| Underground | Machinery, *Fault Line* and damped reflections, with distinct encounter and escape mixes |
| Orbital commerce and industry | Suspended chimes, then low offbeat hammer strokes and the press on accepted processing or collection |
| Hostile contacts and fleet action | The pursuit line followed by stronger metal percussion in a crowded engagement |
| Gate and transit | A bearing pulse, sweep and slow field swell, then a wide, uncluttered chord at displacement |
| Campaign briefing and successful return | Quiet counterpoint below dispatches, then sustained chords and a mechanical latch on delivery |

The original [music and radio](SOUND.md), [combat cues](COMBAT-AUDIO.md), gate tones and campaign dispatch synthesis remain local. The [new instruments](../src/spectacle-audio-bank.js) use mathematical oscillators and a private seeded noise sequence. No samples, external voices or runtime downloads are required.

## Listener and lifecycle

The [mixer](../src/spectacle-audio.js) reads committed ship poses and events. The cockpit remains the listener for chase and cinematic views. Photography pauses flight sound. At emission the source offset is projected onto the pilot's rolled right axis. Pan approaches ±0.92 with a soft centre inside 45 m. Amplitude follows `1 / (1 + (distance / 1640)²)`. The rear bulkhead reduces it by up to 21 percent. Distant covered impulses beyond 240 m receive a further factor of 0.63. This approximates absorption without querying gameplay visibility. Passing engines track relative motion continuously using two reusable emitters.

Atmospheric wind thins through the original ascent band. In local orbital and jump frames the mixer treats external signals as fictional onboard telemetry and hull conduction. Vacuum carries no airborne sound. Local orbital Y can be negative and conveys no altitude over terrain.

Pause fades the master and stops short voices. Losing focus or hiding the page flushes pending voices and suspends the context. A gesture and flight resume, or returning to the active dock, reuses the context. Page exit closes it. A disabled device or failed initialisation leaves a silent session. The first gesture synthesizes buffers synchronously and can cause a noticeable one-time delay on slower machines.

| Resource | Bound |
| --- | --- |
| Shared live context | One per game session |
| Background fleet and distant combat admission | RETRO 6, CLASSIC 10, HIGH 13, ULTRA 16 |
| Shared transient pool | 24 including legacy cues, gates, dispatches and results. Regular fleet fire admits below 20, incoming warnings below 22 and major losses below 23 |
| Continuous sources | 17 initially, 21 after the first underground graph. Up to 45 sources including transients |
| Positional nodes | Five continuous panners plus one underground, at most one additional panner per transient |
| Added sample bank | 18 mono buffers at 24 kHz, 1,021,120 samples, 4,084,480 bytes of float PCM |
| Room return | One reusable stereo impulse response, with a damped send and wet return |
| Output protection | Soft saturation on the combined buses followed by the existing master and compressor |

The tier limit controls new background admissions. Lowering it lets existing voices decay. No skipped cue is queued for later. Gate and campaign clips are cached lazily by context. The pool tracks live sources until their end callbacks disconnect the transient nodes. `spectacleSound()` returns a detached status record. The dropped counter measures refusals at the new mixer inlet only.

## Reproduction and evidence

From a checkout with Bun, uv and local Chromium, use fresh output names. The packaged test opens the extracted game offline and checks activation, the six level controls, saved preferences, fixed music, mute, training, pause and resume.

```sh
bun test tests/spectacle-audio.test.js tests/sound.test.js tests/lab.test.js
uv run --no-project --with playwright==1.62.0 python scripts/smoke_spectacle_audio.py \
  dist/Free-Vector-v0.8.0-Offline.zip --chromium "$CHROME" \
  --out dist/sound.json --demo dist/Spectacle-Flight-Mix.wav
```

The same script separately bundles the production mixer, measures the live signal through a Chromium analyser, changes scenes and preferences 1,000 times, exercises priority under saturation and checks suspension, restart and disposal. The 48 kHz stereo render measures left and right separation and coincident impacts. The optional 26⅔ second WAV presents eleven scripted scenes through the production instruments in a browser OfflineAudioContext. It is a listening demonstration. It makes no claim about real-time pacing, physical speaker output or audio hardware latency. The receipt records source hashes, the tested ZIP digest, levels, cue times and the recording hash.

An early native check rejected the surface-to-orbit switch. The inherited 170 ms wind response left an audible tail in the local frame. The local vacuum path now targets zero with a 24 ms time constant. The test still requires wind gain below 0.001 after the sampling interval and a non-silent music channel. The original planetary ascent response remains intact.
