# The Atmospheric Frontier

Take off in **Expeditions → Cloudbreak**. Fly through the amber rings. The third gate sits in cloud. At the sixth gate, Zenith, pitch down towards the next ring. The ninth is below the deck. All nine count only on a forward crossing of the correct disk. You can circle back after a miss. Losing sight of the ground never changes the flight controls.

For combat, launch **Free Flight → Living world** or **Instant Combat → Custom Battle**. Use the Airspace selector to start over your chosen region, inside cloud at 2,900 m or in upper air at 7,600 m. You can also select Peaceful in Free Flight. The surface start and FV-004 handling are the defaults. Change the flight profile separately to try **Classic Atmospheric**. Both profiles work in both new expeditions. [Glasswing Bore](CAVERN.md) tests enclosed flight at low level.

## Reading the sky

| Sea level altitude | Flight cue |
| --- | --- |
| Below 2,300 m | **LOW AIR**. Mountains and towers remain solid. Check AGL for clearance. |
| 2,300 to below 3,500 m | **IN CLOUD**. Wind rises, visibility varies and newly acquired visual contacts are closer. |
| 3,500 to below 5,200 m | **ABOVE DECK**. The terrain and traffic continue below. Wind fades. |
| 5,200 to 12,000 m | **UPPER AIR**. Watch for vertical breaks and the boundary warning. Crossing the ceiling ends the flight. |

The panel above the shield shows vertical speed or the selected contact's altitude relative to you. Positive means climbing or above you. Classic shows the current full-throttle or boost target. The right-hand speed readout is actual velocity. The two can differ while the engines respond. See [the engagement guide](UPPER-COMBAT.md) for the effect of cloud on visual contact.

## A separately versioned speed curve

The [reference investigation](REFERENCE-STUDY.md) established the direction of the effect. The precise curve below is an original tuning choice. The 120 Hz controller still has unrestricted quaternion steering, continuous forward motion, rate-limited acceleration, five seconds of boost on a full charge and the same fuel recovery. No gravity, stall rule or camera-based velocity term was introduced.

| Handling | Minimum | Full throttle | Afterburner |
| --- | ---: | ---: | ---: |
| FV-004 fixed, default tuning | 65 m/s | 330 m/s | 620 m/s |
| Classic Atmospheric v1, ≤60 m clearance | 65 m/s | 400 m/s | 800 m/s |
| Classic Atmospheric v1, 2,780 m clearance | 65 m/s | 340 m/s | 655 m/s |
| Classic Atmospheric v1, ≥5,500 m clearance | 65 m/s | 280 m/s | 510 m/s |

At each tick start the [controller](../src/atmosphere.js) uses the authoritative terrain height directly below the pilot. Subtract that height from world Y to get clearance in metres. Buildings and the chamber roof do not redefine clearance. Set `t = clamp((clearance − 60) / 5440, 0, 1)` and `h = t² (3 − 2t)`. Full throttle targets `400 − 120h` and boost targets `800 − 290h`. Throttle blends linearly from minimum to full. The flat ends ease changes near canyon floors and in high flight. At full boost the maximum displacement is 6⅔ m per tick. [Collision qualification](VELOCITY-COLLISION.md) covers the larger envelope.

The development lab's fixed maximum and boost sliders apply to fixed handling. Classic replaces those two targets while retaining the other lab settings. Reference receipts use the unmodified lab values. The lab export contains tuning only. To reproduce an atmospheric sortie, capture the separate handling and airspace choices as well.

## Compatibility and rendering

A launch with `atmosphere: {handling: 'classic-v1', departure: 'surface'}` selects ruleset 5. The other handling ID is `fv004`. Departure IDs are `surface`, `cloud` and `upper`. The new courses require a surface launch. The **FV-004 original** airspace omits this block and retains the old 4 km limit and director. FV-003 patrols keep their own legacy rules. Arcade, Story, Ground Assault and Guardian Encounter now use ruleset 5 for [defender clearance](LIVING-WORLD.md) in their original 4 km airspace. Other presets, historical expeditions and training keep their existing rules. Archived ruleset 4 traces restore the original objective roster. [Replays](../scripts/atmosphere-replay.js) use the reference lab profile and hash ordered tick inputs, events and final state on Bun 1.4.5 Linux x64. Historical receipts stay independent.

A seeded world-space volume moves across the Rift. The [renderer](../src/clouds.js) integrates density and transmitted light along each view ray, using four distance intervals against scene depth. This approximates occlusion around silhouettes. Long-edge resolution and the maximum number of ray samples are 272/15, 416/23, 624/34 and 896/50 from Retro through Ultra. High-altitude haze, stars and the distant cirrus blend in with camera altitude. Crossing the layer never reloads a scene, relocates the player or replaces terrain. Terrain, hull sweeps, projectile traces and the director never read the cloud textures. NPC vision uses a deterministic fraction of line length inside the fixed layer. Visible holes and local billows can therefore differ from sensor range.

The atmospheric wind envelope drives the existing audio graph. It peaks at 1.4× in the middle of the deck, falling to 0.42× in upper air. The cockpit, chase and photo cameras share the sky. Orbiting in photo mode cannot move the simulation.
