# Sound design · The Armoury

All effects and the original Redshift Relay tracker score are synthesised in [audio.js](../src/audio.js). The first menu or flight interaction creates a 24 kHz sample bank on the first user gesture. Firing starts short samples through the effects bus. No network requests, imported samples or continuous oscillators are needed.

## Listen for the differences

| Slot | Launch | Registered hit |
| --- | --- | --- |
| 1 · Pulse Cannon | Original short descending pulse | Bright ring |
| 2 · Ion Blaster | High FM chirp with a short tail | Highest, fastest ping |
| 3 · Plasma Accelerator | Detuned voices sliding into a bass tone | Midrange clang |
| 4 · Fusion Rocket | Low thump followed by a noisy rising plume | Low metallic tap |
| 5 · Hunter Missile | Two climbing whistles over the wake | Sharp chime |
| 6 · Shockwave Torpedo | Paired bass beats | Lowest ringing tone |
| 7 · Singularity Cannon | Detuned octaves with a long beating tail | Resonant middle tone |

An obstruction gives a quiet hiss. A damage event triggers the confirmation tone. Fuel and power installations rupture with a prolonged rumble, industrial frames collapse with metallic overtones, crystals shatter and projected drones keep the original training burst. Secondary detonations have their own shorter thud. Six pickup motifs share the tracker's F-sharp minor scale. A short double chirp marks a lock.

## Incoming contacts

In an [active encounter](HOSTILE.md), listen for a short descending rasp when a hostile bolt launches. A seeker has two rising sweeps over a longer rush of air. Each cue uses the launch position and the Kestrel’s orientation at that instant. You may hear the launch even if the projectile misses. A separate impact cue signals contact with the ship.

## Space and limits

The Kestrel is the listener. For impacts and incoming launches, project the source direction onto the craft's local right axis, taking account of yaw, roll and pitch. The pan narrows inside 45 m to prevent a near-centre source jumping between ears. The level halves at 1,640 m. The position is fixed for the life of each transient. This model does not simulate reflection, occlusion or propagation delay. Camera motion alone cannot change a cue.

The original nine loops and three environmental panners stay resident alongside [the five additional loops and two panners in FV-004](SOUND.md). Combat cues share the original limit of 24 transient voices. Routine combat events stop allocating at 20 occupied voices. Incoming launches can start while fewer than 22 voices are active. Destruction, pickups and shield impacts can start below 23. A result cue can use the last slot. Saturation may drop sounds without dropping simulation events. Each positional voice owns at most one gain and one stereo panner in addition to its source. The end callback disconnects them. Pause fades the output and stops transients. Resume reuses the context. Master, music and effects levels remain independent.

## Checks

Run from the repository root.

```sh
bun test tests/sound.test.js tests/lab.test.js
CHROME="$(command -v chromium || command -v google-chrome)"
uv run --no-project --with playwright==1.62.0 python scripts/smoke_audio.py --chromium "$CHROME"
```

The Bun suite simulates 1,000 saturated cascades and pauses with instrumented node lifetimes. It checks incoming pan, level and priority under another 1,000 launch requests. The [Chromium probe](../scripts/smoke_audio.py) renders individual cues through the selector into a stereo OfflineAudioContext and measures two-second RMS windows. It checks inversion, distance, distinct launch and hit levels, left and right incoming cues at different distances, 1,000 blast and 1,000 incoming requests on the live graph, pause, closure, music and ambient transitions. The report identifies the source module by SHA-256. These are signal checks. Perceived balance and comfort still require owner listening on headphones or speakers.
