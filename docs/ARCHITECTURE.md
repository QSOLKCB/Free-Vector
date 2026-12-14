# Architecture · v0.2.0

Free-Vector is a static browser application. The source uses ES modules. The [portable build](../scripts/package_offline.py) puts the same entry point, style sheet and local dependencies into one HTML file with a SHA-256 inline script policy. Both paths run without an account or remote service.

## One flight

1. [Main](../src/main.js) selects a seed, activity, departure and handling profile. The **FV-001 original range** option invokes the historical 18 km simulation. Normal training and exploration use ruleset 2, with a 128 km square world and the original handling defaults. The [flight lab](FLIGHT-LAB.md) can apply a different immutable profile on the next launch.
2. [Controls](../src/controls.js) combine standard gamepad input, held keys, a trigger latch and accumulated mouse deltas. Acquiring pointer lock consumes the click. The next tick consumes relative motion once. Leaving flight clears inputs. Map, pause and results release the pointer and stop simulation time.
3. [Simulation](../src/sim.js) advances at 120 Hz. Each tick turns the ship, updates propulsion, sweeps its motion, resolves firing and processes objectives. Presentation consumes events after each tick, including between renders. The [activity rules](../src/expedition.js) own route progress, discoveries and visited regions. Restart creates a fresh logbook.
4. [View](../src/view.js) derives the camera and model pose from the flight state. A blocked chase path brings the camera to the cockpit. The [chart](../src/chart.js) samples a north-up relief image while paused. Setting a waypoint changes [guidance](NAVIGATION.md) only. Graphics quality, camera effects and audio do not determine flight outcomes.
5. [Audio](../src/audio.js) starts on user interaction. Wind responds to speed and height. Regional beds crossfade and nearby machinery, vents and waterfalls use stereo panning. The tracker, engine and environmental sounds are generated locally.

## World authority

[Terrain](WORLD.md) and the [atlas](../src/atlas.js) derive geography from the seed, extent and coordinates. One world record can be reused when seed and extent match. It holds a terrain sampler, frozen site records and [structure boxes](LANDMARKS.md). Physical queries work before the first frame and outside the camera window.

Each 1,280 m chunk has 32 cells per side. Nearby meshes and collision use the same binary32 knots, cell diagonals and sea plane. A point sweep visits every cell and diagonal crossing. Between crossings the gap is affine, so an intervening ridge cannot be skipped by testing only the flight endpoints. Pulses, visibility and camera checks also intersect closed structure boxes. Ruleset 2 adds a [continuous rotating hull sweep](COLLISION.md). The original range retains its centre-only clearance.

## Resource ownership

| Owner | Bound or lifecycle |
| --- | --- |
| Terrain | 1,024 reusable patches of 1,024 knots, up to 4 MiB of sample data per expanded world. The historical field has a separate bounded row cache |
| Landscape | 81 to 225 active tiles plus at most 48 staged tiles. Distant meshes preserve full border detail. Missing tiles are finished before drawing. Eviction disposes buffers |
| Landmarks | A finite catalogue and collision index per world. Meshes and particle buffers are created near the camera and disposed on eviction |
| Effects | Five drone visuals, 16 bolt visuals and 12 bursts of up to 32 fragments each. At most 11 live simulation pulses |
| Web Audio | One reusable context, nine loops, three panners and at most 24 transient voices. Page exit closes the graph |
| UI | Closing the map releases its handlers and raster. Restart clears clock debt, input, HUD and effects |

The [observatory](PERFORMANCE.md) reports resource and timing counters. Browser tests observe copied state through `window.flightReport()`. The [invariants](INVARIANTS.md) describe replay scope and evidence. See [technology](TECHNOLOGY.md) and [asset provenance](ASSET-PROVENANCE.md) for reuse boundaries. Tunnel portals stay sealed until an interior geometry system exists.
