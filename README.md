![Free-Vector — Freedom has a velocity](assets/banner.svg)

[![First Flight checks](https://github.com/QSOLKCB/Free-Vector/actions/workflows/flight.yml/badge.svg)](https://github.com/QSOLKCB/Free-Vector/actions/workflows/flight.yml)
[![Licence Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-15818c)](LICENSE)
[![Bun 1.4.5](https://img.shields.io/badge/tests-Bun%201.4.5-253242)](GETTING_STARTED.md)

# Free-Vector

**FV-001 · First Flight · v0.1.0 candidate**

Fly the Kestrel 07 through Cinder Reach, an 18 km × 18 km canyon range beneath a ringed planet. Take out five practice drones in 150 seconds or switch to free flight and trace the river at full boost. Roll over a ridge, dive inverted and pull through the other side.

![Actual training flight in the offline build](evidence/combat.jpg)

## Take off

**Portable ZIP** · Extract the archive and open `Free-Vector/index.html` in a desktop browser with WebGL 2 and hardware acceleration. All game resources are local. No installation or account is required.

**From source** · Run the following in the repository root, then visit [localhost on port 8000](http://localhost:8000/).

```sh
uv run --no-project python -m http.server 8000
```

Choose **Launch training → Take off**. The first drone is straight ahead. Hold the left mouse button or Space for three hits. Turn slightly right and climb for the second drone. Brake before you turn back for a missed target. The yellow marker and radar keep track of it.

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

## What this candidate covers

- Independent pitch, yaw and roll at 120 simulation ticks per second. Choose optional roll levelling, aim assist, inverted pitch and cockpit or chase view.
- Seeded ridges, spires, river and terraces. Rendering and swept contact queries use the same triangles and water plane.
- One unlimited pulse cannon, three-hit training projections, shield damage, time and boundary limits, retry and untimed sandbox.
- Procedural Web Audio, an original tracker-style score and four graphics presets. The static source works at a subdirectory path on GitHub Pages. No deployment is required.

The course has stationary practice targets. Hostile AI, expanded weapons, underground routes and campaign progression have their own [milestones](ROADMAP.md). Owner approval is pending. Check [what was tested](evidence/README.md) before drawing conclusions about performance or handling.

## Development

```sh
bun test
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py
```

[Architecture](docs/ARCHITECTURE.md) · [Flight model](docs/FLIGHT-MODEL.md) · [Invariants](docs/INVARIANTS.md) · [Technology review](docs/TECHNOLOGY.md) · [Reference study](docs/REFERENCE-STUDY.md) · [Asset origins](docs/ASSET-PROVENANCE.md) · [Changes](CHANGELOG.md)

QSOL-IMC · [Apache-2.0](LICENSE) · [three.js r180 MIT notice](vendor/three/LICENSE)
