![Free-Vector — Freedom has a velocity](assets/banner.svg)

[![Flight checks](https://github.com/QSOLKCB/Free-Vector/actions/workflows/flight.yml/badge.svg)](https://github.com/QSOLKCB/Free-Vector/actions/workflows/flight.yml)
[![Licence Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-15818c)](LICENSE)
[![Bun 1.4.5](https://img.shields.io/badge/tests-Bun%201.4.5-253242)](GETTING_STARTED.md)

# Free-Vector

**FV-002 · The Terraformer · v0.2.0 candidate**

Fly the Kestrel 07 across **128 × 128 km** of Cinder Reach. Thread the spans of the Great Rift at 620 m/s, climb to the mining decks of the Iron Plateau or follow the lakes to Veil Falls. The five regions share one continuous world. The default seed has 296 sites to find.

![Kestrel 07 approaching Veil Falls in the packaged game](evidence/fv-002/verdant.jpg)

## Take off

**Portable ZIP** · Extract the archive and open `Free-Vector/index.html` in a desktop browser with WebGL 2 and hardware acceleration. All game resources are local. No installation or account is required.

**From source** · Run the following in the repository root, then visit [localhost on port 8000](http://localhost:8000/).

```sh
uv run --no-project python -m http.server 8000
```

For a first run choose **Expeditions → The Great Rift Run → Take off**. Keep the first amber ring centred. Fly through nine gates in order, using short bursts of boost on the straights. If you miss one, loop around and cross it in the original direction.

Prefer to explore at your own pace? Choose **Free flight**, pick a departure and press **M** to open the [world chart](docs/NAVIGATION.md). Scroll to zoom, drag to pan and click a site to set a waypoint. Resume and follow the cyan cue. The chart logs visits until restart.

| Input | Action |
| --- | --- |
| Mouse or arrow keys | Pitch and yaw |
| W / S | Increase / reduce throttle |
| A / D | Roll left / right |
| Q / E | Yaw left / right |
| Left mouse or Space | Fire pulse cannon |
| Left Shift | Afterburner |
| V | Change camera |
| M | Pause on tactical map |
| Escape | Release pointer and open pause menu |

Throttle holds when released. The minimum speed is 65 m/s. Full throttle reaches 330 m/s and boost reaches 620 m/s. The first click to capture a free mouse never fires. See [Getting started](GETTING_STARTED.md) for bindings, controller mapping, settings, verification and packaging.

## Choose a flight

| Activity | Objective |
| --- | --- |
| Great Rift Run | Cross 9 directional gates along the river and under open spans |
| Industrial Circuit | Fly 11 gates through a freight corridor on the Iron Plateau |
| The Surveyor | Reach 5 scan locations across the Verdant Basin and Ashlands |
| Impact Basin | Inspect 4 sites around a desert impact crater |
| Training | Destroy 5 practice drones within 150 seconds. Hold Space for three hits on the first target straight ahead |
| Free Flight | Depart from any region. Approach a site within 950 m to log it |

![Full boost above the river in the Great Rift Run](evidence/fv-002/rift-run.jpg)

**Launch training → FV-001 original range** selects the historical 18 km range, flight rules and centre clearance. The expanded world keeps the original handling defaults and protects the wings, nose and tail with a [swept hull](docs/COLLISION.md). Leave room around rounded structures. The closed bore gates are solid. Underground routes, expanded weapons, enemies and campaign progression remain on the [roadmap](ROADMAP.md).

Trent approved [First Flight](evidence/fv-002/baseline.json). **FV-002 awaits owner flight review.** Read the [validation results and limitations](evidence/fv-002/README.md) for offline Chromium runs, timing comparisons and the hardware checks still open.

## Development

```sh
bun test
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py
```

Use [the flight lab](docs/FLIGHT-LAB.md) for temporary handling profiles and [the observatory](docs/PERFORMANCE.md) for live counters, world-size comparisons and endurance checks.

[World generation](docs/WORLD.md) · [Landmark guide](docs/LANDMARKS.md) · [Navigation](docs/NAVIGATION.md) · [Architecture](docs/ARCHITECTURE.md) · [Flight model](docs/FLIGHT-MODEL.md) · [Invariants](docs/INVARIANTS.md) · [Technology review](docs/TECHNOLOGY.md) · [Reference study](docs/REFERENCE-STUDY.md) · [Asset origins](docs/ASSET-PROVENANCE.md) · [Changes](CHANGELOG.md)

QSOL-IMC · [Apache-2.0](LICENSE) · [three.js r180 MIT notice](vendor/three/LICENSE)
