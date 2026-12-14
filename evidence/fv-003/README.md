# FV-003 · The Armoury and hostile encounters

14 December 2026 · **OWNER VALIDATION REQUIRED** for v0.3.0. The owner accepted [FV-002](baseline.json). No gameplay approval, merge, release or tag is recorded for FV-003.

| Identity | Record |
| --- | --- |
| Parent | [FV-002 merge](https://github.com/QSOLKCB/Free-Vector/commit/f104b57f3f3e0be3e9145b2e8605d76c63700bc0) with the same tree as the [reviewed candidate](https://github.com/QSOLKCB/Free-Vector/commit/a10e9758c630ce00649b1caca5a9337961f107d4) |
| Reviewed archive | Free-Vector-v0.3.0-Offline.zip · [checksum](Free-Vector-v0.3.0-Offline.zip.sha256) · 1,024,702 bytes |
| SHA-256 | `77f9fe622978250de5560df6600201423eef553ed4503d820ad3127ab2045488` |
| Source and tree | Use the head and tree in the pull request and detached FV-003-Review.json. Recreate them from the clean review checkout using the commands below. An in-tree receipt cannot include the SHA of the commit containing itself. |
| Determinism | Bun 1.4.5 on Linux x64, with identical inputs, seed and configuration. The browser captures are input trials, independent of bitwise replay. |

## What changed on this flight

![Inbound Dominion formation](warzone.jpg)

The default Free flight now launches into Frontier. Over the Great Rift the pilot tracked a moving Wisp, took nine shield damage and destroyed the drone. In Iron Hammer, the refinery fired back. It was destroyed with 73 shield remaining. In a separate pass a Union freighter crossed the industrial corridor without being targeted. The Warzone observation recorded 12 simultaneously active patrol craft and eight incoming shots. The HUD can also count hostile buildings. [Encounter telemetry](hostile.json) contains launch, exposure and final samples. Screenshots can be several ticks later than an observation when the simulation is running.

| Great Rift dogfight | Industrial raid |
| --- | --- |
| ![Closing on a scout](dogfight.jpg) | ![Firing on the defended fuel installation](ground.jpg) |
| ![Freighter on the Meridian route](cargo.jpg) | ![Delayed secondary explosions](detonation.jpg) |

## Checks

| Result | Check | Evidence |
| --- | --- | --- |
| PASS | Approved baseline | Clean FV-002 rebuild matched the supplied SHA-256, 34 historical evidence hashes, both earlier replay generations, 63 Bun tests and two packaging tests. Reran the packaged training flight and all 29 expedition objectives. The observed Pages HTML and manifest matched FV-002. |
| PASS | Candidate unit and integration suite | [133 Bun tests](bun.txt), 161,201 expectations, [two Python tests](python.txt), vendor verification, independent ZIP CRC and member SHA-256 checks and byte-identical rebuild |
| PASS | Terrain and structure queries | [1,000 geography seeds](geography.json), 1,000 seam traversals, 33,000 shared vertices, 1,000 independent projectile comparisons, 1,000 combat restarts and 1,000 exploration restarts |
| PASS | Seeded approaches | [9,000 departures](approaches.json), 22,000 swept segments and 12,000 required targets. The checks apply to straight authored approaches. |
| PASS | Traffic | [1,000 seeded launches](patrols.json) with 200 per region. Checked 9,982 aircraft at launch across those flights against height samples and all physical boxes, then 15 no-steering trials. Hostile fire occurred in every region. Warzone breached the hull in three cases. |
| PASS | Combat endurance | [72,000 simulated ticks](endurance.json) in Warzone across 87 launches, including 86 terrain losses. Peak 12 hostiles, 29 incoming shots, 21 player shots. The stress pilot restarts after losses. |
| PASS | Terrain endurance | [CPU observatory](observatory.json) ran 144,000 ticks each at 64 and 128 km, 620 m/s peak. All 11,077 observed active tile geometries at 128 km were released. The historical 18 km reference uses the First Flight merge. |
| PASS | Three replay generations | [Combat](replay.json), [expeditions](../fv-002/replay.json) and [original training](../replay.json). All four Peaceful operations and three Frontier missions won with identical v3 outcomes across 30, 60, 144 and 165 Hz. |
| PASS | Networking and controls | [Offline browser](browser.json), [regional launches and boost impact](regions.json), [loopback HTTP lab](http.json). Packaged trials loaded only the extracted HTML and denied network requests. Real pointer lock, keyboard fallback, blur and six restarts exercised. |
| PASS | Flight activities | [Five training drones](mission.json), [29 exploration objectives](expedition.json), [four combat victories in Peaceful](sorties.json), [live patrol, ground engagement, cargo and Warzone](hostile.json) |
| PASS | Arsenal and photography | [Seven projectiles](armoury.json), secondary fire, lock, pickup, confirmed damage, paused-state checks, hidden HUD and a downloaded 1120 × 630 PNG. [Separate cascade](cascade.json) verifies the two cell deaths 27 ticks after the first core and the following detonations. |
| PASS | Audio | [Chromium Web Audio](audio.json) exercised 1,000 environmental transitions, both incoming signatures, distinct weapons, a 24-voice cap and cleanup. Listening quality needs a human review. |
| NOT RUN | Named Cloud Browser flight | The published FV-002 menu loaded there but WebGL 2 context creation failed. Real gameplay and captures used a separate Chrome for Testing 151.0.7922.34 with WebGL 2 via SwiftShader. |
| NOT RUN | Owner RTX 5060 Ti, hardware controller | [Local commands](../../GETTING_STARTED.md) include a renderer check and reject a software fallback in hardware mode. |

## Matched performance

The following are offline SwiftShader runs at 1920 × 1080 High on the same browser and renderer. The capture status confirms a measurement. The mean 60 FPS target is **FAIL** in software. No hardware result is inferred.

| Workload | Seconds | FPS | p95 ms | Ticks/s |
| --- | ---: | ---: | ---: | ---: |
| [FV-002 Free flight](baseline-benchmark.json) | 15.10 | 3.31 | 816.6 | 55.10 |
| [FV-003 Peaceful Free flight](benchmark.json) | 15.35 | 3.19 | 949.9 | 46.52 |
| [FV-003 Laboratory, Pulse held](combat-benchmark.json) | 15.45 | 1.75 | 916.7 | 46.22 |
| [FV-003 Warzone, no pilot fire](warzone-benchmark.json) | 10.35 | 4.06 | 833.3 | 45.41 |

Only the first two flights are a like-for-like comparison. The old FV-002 report measured 2.08 FPS. The different rerun on unchanged software illustrates the variability of this environment. The fixed clock drops excess wall time in frames longer than 250 ms. Slow rendering therefore also slows flight relative to wall time. The laboratory and Warzone runs add separate workloads. [Method and limitations](../../docs/PERFORMANCE.md).

## Flight gallery

| Pulse Cannon | Ion Blaster | Plasma Accelerator |
| --- | --- | --- |
| ![Pulse](pulse.jpg) | ![Ion](ion.jpg) | ![Plasma](plasma.jpg) |
| Fusion Rocket | Hunter Missile | Shockwave Torpedo |
| ![Fusion](fusion.jpg) | ![Hunter](hunter.jpg) | ![Shockwave](shockwave.jpg) |
| Singularity Cannon | Breakup | Photo controls |
| ![Singularity](singularity.jpg) | ![Impact](destruction.jpg) | ![Orbit and lens](photo.jpg) |

The seven weapon portraits use the paused camera after a live launch. The harness resumes to check the target's actual remaining HP. See also [cinematic chase](cinematic.jpg), [supply pickup](pickup.jpg), [cockpit](cockpit.jpg), [tactical map](map.jpg), [waypoint](waypoint.jpg) and [full-speed terrain loss](impact-loss.jpg).

| Scored operation | In flight | Complete |
| --- | --- | --- |
| Operation Iron Hammer | [Approach](hammer.jpg) | [Victory](hammer-won.jpg) |
| Ashlands Strike | [Approach](strike.jpg) | [Victory](strike-won.jpg) |
| Great Rift Assault | [Approach](assault.jpg) | [Victory](assault-won.jpg) |
| Weapons Laboratory | [Approach](lab.jpg) | [Victory](lab-won.jpg) |

## Review and reproduction

Use the [build and browser commands](../../GETTING_STARTED.md) and then run the following from a clean checkout. The verifier rejects mismatched runtime hashes, wrong archive bytes, stale screenshots, missing wins or changed replay traces. Extended mode regenerates both combat endurance and the patrol corpus. The receipt command creates a new file exclusively.

```sh
git log -1 --format='%H %T'
uv run --no-project python scripts/package_offline.py
uv run --no-project python scripts/verify_evidence.py dist/Free-Vector-v0.3.0-Offline.zip --extended --receipt dist/FV-003-Review.json
```

During development two floating-point contact ties initially failed. The simulation now favours terrain and solid obstructions within a segment fraction of 1e−10. A high ridge across some seeds led to terrain-aware launch heights. Two early browser probes used an encounter selector on an older intermediate archive. The first separate cascade probe also dispatched a non-cancellable photo key that reopened the flight. These attempts are excluded from the successful observations above. The current reports refer to the rebuilt archive, and the synthetic photo key is cancellable.

**OWNER VALIDATION REQUIRED.** Test steering, visibility, the threat curve, audio, chase-camera feel and controller behaviour on the target system. Patrols can pass through one another and the player. The game tests weapons and world contact, without ramming. Distant patrols re-enter on a calculated patrol path. Debris and scorch marks are cosmetic. Session identities and salvage have no persistent economic effects. See [encounter limits](../../docs/HOSTILE.md) and the [long-term programme](../../ROADMAP.md).
