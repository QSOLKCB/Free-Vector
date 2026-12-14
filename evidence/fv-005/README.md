# FV-005 · The Underworld · v0.5.0

**OWNER VALIDATION REQUIRED.** Fly the [ten checks](OWNER-REVIEW.md) against the same tree and portable package. The [accepted baseline](baseline.json) records Trent's decision for FV-004B only. All earlier evidence remains in its original directory.

**Portable SHA-256** `16f4e78a5599f70ce9b36d3687384364a58f55f6bb60f0db0e75738c8c76b95d` · [sidecar](Free-Vector-v0.5.0-Offline.zip.sha256)

The PR and the detached **FV-005-Review.json** identify the candidate commit and its Git tree. Embedding a commit's own digest in a tracked file would change that identity. Reproduce the receipt from a clean checkout of the reviewed head with the command below. Keep the output outside version control. The verifier hashes the complete evidence directory recursively, including all supplied baseline hardware records, checks the source rebuild, and repeats deterministic studies with Bun 1.4.5 on Linux x64.

```bash
bun test
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py
ZIP=dist/Free-Vector-v0.5.0-Offline.zip
uv run --no-project python scripts/package_offline.py --verify "$ZIP"
uv run --no-project python scripts/verify_evidence.py "$ZIP" --extended --receipt dist/FV-005-Review.json
```

See [Getting Started](../../GETTING_STARTED.md#exercise-the-packaged-game) for Chromium flags, source HTTP, the chart and the owner hardware trial. Browser timings and JPEG captures are observations. Their digests protect the supplied observations. Repeating the flight will yield different wall times and frames.

## Executed checks

| Status | Evidence | Scope |
| --- | --- | --- |
| PASS | [Bun](bun.txt) and [Python](python.txt) | 247 tests, 196,162 assertions including the existing 203 tests. Two Python packaging tests. Local three.js modules and licence verified. |
| PASS | [Geometry](depths.json) | Seeds 0–999, 5,000 facility layouts, 81,000 graph links, 5,000 independent collision comparisons, 2,000 traversals and 2,000 blocked controls across eleven portals. No rejected seeds. |
| PASS | [Steering](turns.json) and [flyable routes](depth-turns.json) | FV-004B turn fixture reproduced byte for byte. Ten precision input flights completed alternate routes at 155 m/s. The separate hull impact fixtures reach 800 m/s. |
| PASS | [Nineteen complete flights](deep-replay.json) | Stock input replays settle at 24 and 165 Hz with matching digests. The individual mission ledgers include target and leg receipts. Tests cover duplicate credit, protected extraction, checkpoint restoration, both witness decisions and isolation of practice. |
| PASS | [Endurance](deep-endurance.json) | 1,000 fresh game cycles, ten uninterrupted passes per facility with 100 crossings altogether, and 108,000 ticks of continuous turning and firing in a vault. Checks collection sizes. No GPU heap claim. |
| PASS | [Six offline flights](underworld.json) | Chromium 151.0.7922.34, CLASSIC, 1152 × 648. WebGL 2 SwiftShader. External networking disabled. Zero console/page errors and unexpected requests. Normal browser clock, automated keys and relative input. No position or mission edits. |
| PASS | [Map](chart/chart.json), [controls](browser.json), [HTTP](http.json) | Guided Training in RETRO, layer change and waypoint round trip with frozen state. Pointer lock, rebinding, restarts and training on the ZIP. Source HTTP Flight Lab checked separately. |
| PASS | [Interior audio](depth-audio.json), [original audio](audio.json) | Local synthesis. 1,000 simulated transitions on one graph. RMS and node checks do not establish mix quality. |
| PASS | [World comparison](observatory.json) | Historical 18/64/128 km CPU workload. Reproduce using `bun scripts/observatory.js --baseline PATH` with the FV-001 merge checkout. |
| FAIL | [Software render target](underworld.json) | Both matched cruise windows are below 60 FPS. Prior [software workloads](../fv-004b/README.md) retain their historical classifications. |
| NOT RUN | New physical hardware | No RTX 5060 Ti result for this ZIP. No cross-runtime bitwise guarantee. |
| OWNER VALIDATION REQUIRED | [Flight card](OWNER-REVIEW.md) | Human difficulty, handling, clarity, Story length, quality and enjoyment. |

## A continuous assault

| Approach | Physical entry | Combat |
| --- | --- | --- |
| ![Helix approach](industry-approach.jpg) | ![Moving piston](industry-entry.jpg) | ![Interior attack](industry-fight.jpg) |
| ![North corridor](industry-outbound.jpg) | ![Alarm](reactor-alarm.jpg) | ![Verified extraction](reactor-complete.jpg) |

Industrial Assault crossed into Helix at the first observed interior frame on tick 751 and returned outside on tick 3,340. Reactor Assault crossed at 734 and 3,346. Both detected fire and two destructions inside. The reactor alarm preceded the flight out. The separate Guardian sortie recorded the field, exposure, reserve and death transitions with five kills. The Blackglass Free Flight continued past the north exit into open air. These observations sample rendered frames. The one-tick portal corpus checks narrower boundary cases.

| Sentinel | Glasswing | Blackglass |
| --- | --- | --- |
| ![Final defence](guardian-critical.jpg) | ![Intake](rift-tunnel.jpg) | ![Daylight](glass-daylight.jpg) |
| ![Reservoir](verdant-tunnel.jpg) | ![Chart](chart/facility.jpg) | ![Cut plane](chart/cut.jpg) |

## Performance scope

The two matched moving windows use the same peaceful Glasswing flight at 155 m/s. They include observer and virtual host overhead. The 250 ms catch-up limit can slow simulation time under heavy software rendering. The FPS figures describe frame delivery, independent of the fixed 120 Hz tick size.

| CLASSIC on SwiftShader | Intervals | Mean / p95 ms | FPS | Median draws / triangles | Strict 60 |
| --- | ---: | ---: | ---: | ---: | --- |
| Approach | 25 | 274.65 / 616.70 | 3.64 | 88 / 76,088 | FAIL |
| Inside | 24 | 376.37 / 783.30 | 2.66 | 92.5 / 88,356 | FAIL |

Trent supplied the following raw **FV-004B** 1920 × 1080 HIGH observations. The separate capture status passed for all four. The strict threshold compares the unrounded measurement with 60. These are baseline results only.

| RTX 5060 Ti · Chromium 158 | FPS | Simulation ticks/s | Strict 60 |
| --- | ---: | ---: | --- |
| [Free](fv-004b-hardware/free-gpu.json) | 59.932135 | 119.997600 | FAIL |
| [Living](fv-004b-hardware/living-gpu.json) | 59.999600 | 119.999200 | FAIL |
| [Warzone](fv-004b-hardware/warzone-gpu.json) | 60.003994 | 120.007987 | PASS |
| [Lab](fv-004b-hardware/lab-gpu.json) | 60.001465 | 120.002930 | PASS |

## Counterexamples and limits

- The initial Helix approach prompted a turn into moving machinery on Classic Atmospheric seeds 1, 17 and 4294967295. The corrected scan lies beyond the gate. [Story notes](../../docs/STORY.md) give the failure and replay ticks. A closed security gate initially obscured its own lock point. The [combat fixture](../../tests/under-combat.test.js) now distinguishes the target surface from intervening cover.
- An early map query populated terrain cache entries during inspection. A non-resident height query and a cache snapshot regression cover that failure. The first chart harness used the wrong pause screen name and later imported a helper through the wrong module. Both test defects were fixed before the successful packaged chart run.
- Five engineered mountains use faceted rock cuts and stepped bends. A wide shared spine allows an easy first pass. Tight lift and freight turns require slowing. Machines translate along one axis. The illuminated turbines and water treatments do not implement rotating blade contact or fluid physics. [Physical bounds](../../docs/INTERIOR-GEOMETRY.md) and [visual details](../../docs/UNDERWORLD-VISUALS.md) specify the distinction.
- [The four missions](../../docs/STORY.md) pursue a disputed freight record through 41 objective steps, with one sortie-local disclosure choice. Dialogue uses subtitles and radio cues. The recording pilot takes 55,137 ticks, **7 min 39.475 s** of simulation. The 45–90 minute human target has not been established. Checkpoint replay can delay restoration on long flights. Browser storage is best effort. [Continuity](../../docs/CORPOWARS-CONTINUITY.md) records where newly written material begins.
- [Reference work](../../docs/UNDERWORLD-REFERENCE.md) reached Ymir in the original shareware game but did not confirm a successful tunnel crossing. The Descent II demo supplied direct enclosed flight. Original game mechanics are distinguished from evidence about historical engines.
