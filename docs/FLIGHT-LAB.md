# Kestrel 07 flight laboratory

## Open a trial

Start the game with `?lab=1` appended to the page address. For example, serve the source with `uv run --no-project python -m http.server 8000` and open [the local lab](http://localhost:8000/?lab=1). For the portable build, open the extracted index.html first, append `?lab=1` in the address bar and press Enter.

1. Open **Settings → Flight lab** from the title or pause menu.
2. Set the trial values. **FV-001 reference** fills in the original handling defaults. **Cancel** or Escape discards the draft.
3. Choose **Export JSON** to save a local copy of the draft. **Import JSON** loads a file into the editor. The import must match the complete `free-vector.lab.v1` schema, value ranges and steps in [lab.js](../src/lab.js). Files above 4 KiB are rejected.
4. Select **Apply**, then launch or restart. Resuming a paused flight keeps its current profile. Reloading the page restores the reference profile. Normal play has no lab controls.

Using the reference profile in FV-002 retains the expanded geography and swept hull. The historical FV-001 flight configuration has separate collision and replay rules. To reproduce the original distribution exactly, use the [approved source](https://github.com/QSOLKCB/Free-Vector/tree/06cbf401a4f57946725e0b355bc977ee91764b55) and the Bun version recorded in the [baseline](../evidence/fv-002/baseline.json).

## What changes

| Group | Reference | Effect |
| --- | --- | --- |
| Pitch, yaw and roll ramps | 10/s each | A full stick or key command builds over 100 ms. Releasing it takes 50 ms. Mouse motion still uses the sensitivity setting |
| Angular limits | 2.0, 1.8, 3.4 rad/s | Local pitch, yaw and roll limits for keys and standard stick inputs |
| Roll assistance | Off | Enabling this in either the profile or Flight settings requests levelling when the bank control is idle |
| Minimum, full throttle and boost | 65, 330 and 620 m/s | The lab keeps the 155 m/s launch within the selected cruise interval. No trial exceeds the tested 620 m/s envelope |
| Acceleration, braking and ignition | 175, 235 and 440 m/s² | Rates of change of forward speed at normal throttle, on deceleration and during boost |
| Camera | 62° vertical, 30 m chase offset, 0 s lag | View angle, base distance before field-of-view compensation and smoothing time |
| Visual and audio response | Glow on, multipliers 1 | Lab controls for engine glow, boost field-of-view change and speed response of the turbine and airflow. The usual motion, glow and volume options still apply |

For a manual A/B flight, keep the world seed, activity, departure, input settings, camera and graphics fixed. Record those separately with the exported profile. Repeat the same turns and a boost pass. Check steering comfort and terrain readability during a low bank. A successful script cannot certify either quality.

## Repeatable comparison with Bun

After exporting a profile, run these commands from the repository root with Bun 1.4.5. Change the file path to point at your download.

```sh
export PROFILE="$HOME/Downloads/Kestrel-07-profile.json"
bun - <<'JS' > /tmp/kestrel-comparison.json
import { createGame, step } from './src/sim.js';
import { compareProfiles, importProfile } from './src/lab.js';
const profile = importProfile(await Bun.file(process.env.PROFILE).text());
const comparison = compareProfiles(createGame, step, profile, 49619);
console.log(JSON.stringify(comparison, null, 2));
JS
sha256sum /tmp/kestrel-comparison.json
bun test tests/lab.test.js
```

Both trials start in free flight over the Great Rift, with an independent flight state. The comparison records 687 requested ticks of throttle, pitch, yaw, roll, boost and braking at 120 Hz. Each segment records the position, quaternion, speed, shield, outcome and tick. A terminal flight stops early. The JSON stores both profiles, the exact commands and seed. Repeat comparisons on the same revision and runtime. Presentation-only edits can change the profile bytes while leaving the recorded samples identical.

## Environmental audio

The original Redshift Relay pattern plays on its own music bus. The effects bus carries the turbine, speed-dependent filtered air and six continuous environment layers. Lower terrain clearance raises the airflow gain and brightens the filter. Boost engages with a 55 ms time constant and releases over a 170 ms time constant. Regional changes crossfade with a 210 ms time constant.

The Rift uses a resonant gust, the Ashlands a rumbling vent, the Glass Desert a thin harmonic whistle, the Iron Plateau a pulsing motor and the Verdant Basin a modulated call. Nearby falls add a separate water layer. The closest vent, operating machine and falls each have one stereo pan control tied to the local right axis of the ship. The abandoned impact mine is silent. Machinery and vents fade out at 1,650 m, falls at 1,100 m. This is a proximity mix without terrain occlusion or room acoustics.

One audio context owns fourteen looping sources, five resident stereo panners and up to 24 transient voices. Entering a region changes audio parameters on the existing graph. The [offline source probe](../scripts/smoke_audio.py) measures the five beds, water, industrial and geothermal emitters, pan reversal, wind, boost, tracker, pause and mute. It checks graph construction counts across 1,000 synthetic region transitions and closes the context after repeated resumes. Human judgement of the mix remains an owner check.
