![Free-Vector — Freedom has a velocity](assets/banner.svg)

[![Flight checks](https://github.com/QSOLKCB/Free-Vector/actions/workflows/flight.yml/badge.svg)](https://github.com/QSOLKCB/Free-Vector/actions/workflows/flight.yml)
[![Licence Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-15818c)](LICENSE)
[![Bun 1.4.5](https://img.shields.io/badge/tests-Bun%201.4.5-253242)](GETTING_STARTED.md)

# Free-Vector

**FV-003 · The Armoury — The Destruction Revolution · v0.3.0 candidate**

A Wisp scout turns towards you over the Great Rift. An inbound bolt flashes past the cockpit. The freighter on your radar is still making its run to Courier Deck. You have a choice. Stay low and turn back for the scout, take the canyon north or climb out and follow the cargo lanes.

![Incoming fire in Warzone over the Great Rift](evidence/fv-003/warzone.jpg)

Fly the Kestrel 07 across **128 × 128 km** of Cinder Reach. Five regions, seven weapons, four combat operations and an independent exploration programme share one continuous world. The game runs locally in a WebGL 2 browser. It uses native JavaScript, three.js and Web Audio.

## Take off

**Portable ZIP** · Extract the archive and open `Free-Vector/index.html` in a desktop browser with WebGL 2 and hardware acceleration. All game resources are local. No installation or account is required.

**From source** · Run the following in the repository root, then visit [localhost on port 8000](http://localhost:8000/).

```sh
uv run --no-project python -m http.server 8000
```

**First patrol** · Choose **Free flight → The Great Rift → Frontier → Take off**. Watch for a red scout over the water. Keep it near the reticle and fire with Space. Fly through the rings to collect supplies. Blue Union freighters run between settlements. Follow one with a map waypoint.

**Try all seven weapons** · Choose **Combat → The Weapons Laboratory**. Set 200 HP for long practice passes or 4 HP to see a quick breakup. Try charging a Hunter lock, then press **P** just after firing to photograph its arc. **Armed free flight** also starts fully equipped.

**Explore at your own pace** · Choose **Free flight → Peaceful** and pick a departure. Press **M** for the [world chart](docs/NAVIGATION.md). Scroll to zoom, drag to pan and click a site to set a waypoint. The original exploration expeditions and training routes stay clear of patrols.

| Encounters | What changes |
| --- | --- |
| Peaceful | Quiet survey flights or the combat objectives alone |
| Frontier | Solo patrols, working freight lanes and defended sites |
| Hostile | Pairs of faster-reacting defenders, closer patrol sectors |
| Warzone | Multiple three-ship flights and sustained incoming fire |

The [encounter guide](docs/HOSTILE.md) covers faction colours, patrol logic and the limits of each preset. Graphics settings never set difficulty.

| Input | Action |
| --- | --- |
| Mouse or arrow keys | Pitch and yaw |
| W / S | Increase / reduce throttle |
| A / D | Roll left / right |
| Q / E | Yaw left / right |
| Left mouse or Space | Fire primary |
| Right mouse or F | Fire secondary |
| 1–7 or wheel | Select primary, hold X for secondary |
| Left Shift | Afterburner |
| V | Cycle chase, cockpit and cinematic |
| P / H | Pause for a photograph / toggle the HUD |
| M | Pause on tactical map |
| Escape | Release pointer and open pause menu |

Throttle holds when released. The minimum speed is 65 m/s. Full throttle reaches 330 m/s and boost reaches 620 m/s. The first click to capture a free mouse never fires. See [Getting started](GETTING_STARTED.md) for bindings, controller mapping, settings, verification and packaging.

## Choose a flight

| Activity | Objective |
| --- | --- |
| Operation Iron Hammer | Break three industrial cores and escape the fuel-cell cascade |
| Ashlands Strike | Hunt the geothermal spindle and two defended installations |
| The Great Rift Assault | Cross five gates in order and knock out three relays |
| The Weapons Laboratory | Try four durability settings against three projectors |
| Great Rift Run | Cross 9 directional gates along the river and under open spans |
| Industrial Circuit | Fly 11 gates through a freight corridor on the Iron Plateau |
| The Surveyor | Reach 5 scan locations across the Verdant Basin and Ashlands |
| Impact Basin | Inspect 4 sites around a desert impact crater |
| Training | Destroy 5 practice drones within 150 seconds. Hold Space for three hits on the first target straight ahead |
| Free Flight | Depart from any region. Approach a site within 950 m to log it |

![A fuel cascade over the Iron Plateau](evidence/fv-003/detonation.jpg)

[The seven weapons](docs/ARMOURY.md) · [Combat instruments](docs/COMBAT-HUD.md) · [Photo mode](docs/CAMERA.md) · [Cargo routes](docs/FREIGHT.md) · [Effects](docs/SPECTACLE.md) · [Sound](docs/COMBAT-AUDIO.md) · [Water and rock](docs/MATERIALS.md)

**Launch training → FV-001 original range** selects the historical 18 km range, flight rules and centre clearance. The expanded world keeps the original handling defaults and protects the wings, nose and tail with a [swept hull](docs/COLLISION.md). Leave room around rounded structures. The closed bore gates are solid. Underground routes, campaign progression and the proposed **Living Frontier** career system remain on the [roadmap](ROADMAP.md). Salvage and damage last one flight.

Trent approved [First Flight](evidence/fv-002/baseline.json) and [The Terraformer](evidence/fv-003/baseline.json). **FV-003 awaits owner review.** See the [validation results and gallery](evidence/fv-003/README.md) for offline captures, replay receipts, timings and unmeasured hardware.

## Development

```sh
bun test
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py
```

Use [the flight lab](docs/FLIGHT-LAB.md) for temporary handling profiles and [the observatory](docs/PERFORMANCE.md) for live counters, world-size comparisons and endurance checks.

[World generation](docs/WORLD.md) · [Landmark guide](docs/LANDMARKS.md) · [Navigation](docs/NAVIGATION.md) · [Architecture](docs/ARCHITECTURE.md) · [Flight model](docs/FLIGHT-MODEL.md) · [Invariants](docs/INVARIANTS.md) · [Technology review](docs/TECHNOLOGY.md) · [Reference study](docs/REFERENCE-STUDY.md) · [Asset origins](docs/ASSET-PROVENANCE.md) · [Changes](CHANGELOG.md)

QSOL-IMC · [Apache-2.0](LICENSE) · [three.js r180 MIT notice](vendor/three/LICENSE)
