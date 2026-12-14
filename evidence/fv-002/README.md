# FV-002 · The Terraformer · v0.2.0 review

14 December 2026 · QSOL-IMC · **OWNER VALIDATION REQUIRED**

[Trent approved First Flight](baseline.json) at candidate `06cbf401a4f57946725e0b355bc977ee91764b55`. The [merge](https://github.com/QSOLKCB/Free-Vector/commit/35c69cddd05e2dec0b7e6686991c66b824e6058f) preserved its tree. A clean worktree reproduced the 816,805-byte v0.1.0 package, 25 passing Bun tests, 2 Python tests, the historical replay and an offline five-drone victory. The [original records](../README.md) remain unchanged.

The new [package checksum](Free-Vector-v0.2.0-Offline.zip.sha256) identifies the 914,036-byte review build. The PR and detached FV-002-Review.json identify its exact Git commit and tree. This avoids putting a commit's own hash inside its tree. Rebuild with Bun 1.4.5 on Linux x64 using the [review commands](../../GETTING_STARTED.md). On a clean checkout, create the record outside Git with an unused output path.

```sh
uv run --no-project python scripts/verify_evidence.py dist/Free-Vector-v0.2.0-Offline.zip --receipt ../FV-002-Review.json
```

## Executed checks

| Check | Result | Observation |
| --- | --- | --- |
| [Bun](bun.txt) and [Python](python.txt) | PASS | 63 tests across 10 files, 119,991 expectations and 2 packaging tests. Vendor lock, ZIP checksums, member allowlist and source rebuild verified |
| [World corpus](geography.json) | PASS | 1,000 seeds split across both widths, 33,000 seam vertices, 1,000 reverse-order pairs, 1,000 evictions, 1,020,000 course queries |
| Independent segment comparison | PASS | 1,000 boost-speed boundary traversals. 623 hits, 377 clear. The independent triangle and sea tests agreed within 1e-8 in segment fraction |
| [Hull](../../docs/COLLISION.md) | PASS | 1,804 rigid triangles enclosed. Wing-tip regression, seam ridge, grazing plate at every integer speed from 65 through 620 m/s, inverted dives, half-roll and structure obstruction |
| [Replay](replay.json) and isolation | PASS | Five winning traces, 30/60/144/165 Hz schedules on the declared runtime. 1,000 ruleset 2 restart cycles plus historical tests. [FV-001 trace](../replay.json) reproduced byte for byte |
| [Browser controls](browser.json) | PASS | Mouse capture without firing, pulse damage, blur, map pause, camera, rebind, preset, six restarts, crash recovery and lock loss |
| [Training](mission.json) | PASS | Five drones destroyed in 2,230 ticks, shield 100 |
| [Expeditions](expedition.json) | PASS | 9 Rift gates, 11 Circuit gates, 5 Surveyor scans, 4 Impact scans. All four won at 100 shield and reached 620 m/s. Chart selection, pan, zoom, clear and pause tested |
| [Departures](regions.json) | PASS | All five regions, historical range and a confirmed 620 m/s terrain loss |
| [Local HTTP](http.json) | PASS | Loaded source at /Free-Vector/?lab=1 with 24 loopback requests. The diagnostics panel appeared and setting a 220 m/s ceiling limited full throttle |
| [Web Audio](audio.json) | PASS | Source module, nine loop sources, regional signals, 1,000 transitions, 24 transient cap, mute, pause and teardown |
| [CPU endurance](observatory.json) | PASS | Twenty simulated minutes for each expanded width, 144,000 ticks each. Every update retained full resolution below the pilot. Tile disposals balanced |
| 1080p High at 60 FPS on SwiftShader | FAIL | 2.08 FPS in the candidate and 2.64 FPS in the fresh baseline |
| RTX 5060 Ti, physical controller, long GPU endurance | NOT RUN | No physical device measurements |
| Handling, visibility, sound balance and approval | OWNER VALIDATION REQUIRED | Record the decision against the exact review commit, tree and archive digest. No merge or tag authorised |

### Browser method and limitations

Chrome for Testing 151.0.7922.34 ran the actual extracted HTML offline. All four final packaged gameplay reports record zero browser errors and zero external requests. The pilots use keyboard events, pointer lock and synthetic relative mouse motion through the ordinary controls. They observe flight reports and never write simulation state. Local testing ran the full expedition pilot. CI exercises a shorter expedition subset and rechecks the saved full run.

An earlier headless restart run failed its clean-state assertion. Native menu clicks under automation could send a recenter delta after mouse capture. The repeated transitions now activate the buttons with Enter. The initial launch and held acquisition checks still use clicks. The original state assertions remain in place. Physical pointer feel needs a pilot. This run cannot separate all platform-specific pointer behaviour.

At 620 m/s the [historical miss](fv001-wing-miss.json) left 8.058 m of centre clearance with a wing vertex 2.043 m inside rock. The revised sweep stops before contact. It can report contact up to 2.049 m before the rigid artwork reaches the declared obstacle. The independent centre margin and structure boxes around rounded details can also stop a close pass. Distant tile interiors approximate the terrain and may change silhouette on approach. Sealed bores have no underground route.

## Comparing the worlds

| Measurement | 18 km | 64 km | 128 km |
| --- | ---: | ---: | ---: |
| Cold High terrain construction, ms | 157.81 | 104.20 | 111.24 |
| First-pass chunk p95, ms | 1.080 | 0.980 | 1.030 |
| One-tile jump p95 without normal lookahead, ms | 14.70 | 32.68 | 22.21 |
| Mean tick cost per batch, p95 µs | 5.87 | 5.48 | 7.38 |
| Rotating hull mean cost per batch, p95 µs | — | 40.38 | 45.88 |
| Named and generated sites, seed 49619 | — | 88 | 296 |
| Timed boundary crossings with prediction | — | 406 | 404 |
| Predicted crossing p95, ms | — | 0.164 | 0.244 |
| Final height cache hit rate | — | 90.88% | 90.64% |

Both expanded worlds covered 519.25 km with 169 active High tiles, a peak of 27 prepared tiles and at most 6,975,360 terrain buffer bytes. **128 km** retains those bounds with a larger permanent structure index of 7,682 boxes. In the larger trial post-collection process RSS grew from 126.0 MB at the first quarter to 133.1 MB at the end and returned to 114.4 MB after terrain disposal. All 11,077 observed active geometries were released. The process includes Bun and the observer. A fixed-time trial cannot prove absence of all leaks.

[Fresh baseline](baseline-benchmark.json) and [candidate](benchmark.json) used the same software renderer, viewport, High setting, seed, 155 m/s free flight and 15-second request. Candidate callbacks had a 900 ms p95 against 1,533.4 ms in the baseline. Observed simulation throughput was 55.25 and 31.62 ticks per wall second respectively. Neither met real time. The new final frame submitted 102 calls and 102,865 triangles with an estimated 3,107,504 texture bytes. Terrain detail and shading changed between releases. The slower average and irregular frame intervals do not establish a hardware trend. See [method and caveats](../../docs/PERFORMANCE.md).

## Flight gallery

| Scene | Captures |
| --- | --- |
| Cockpit and navigation | [Menu](menu.jpg) · [Chase](chase.jpg) · [Cockpit](cockpit.jpg) · [Overview](map.jpg) · [Waypoint](waypoint.jpg) |
| Regions | [Great Rift](rift.jpg) · [Ashlands](ash.jpg) · [Glass Desert](glass.jpg) · [Iron Plateau](iron.jpg) · [Verdant Basin](verdant.jpg) |
| Flight events | [Full boost](rift-run.jpg) · [Scan](impact-scan.jpg) · [Pulse hit](combat.jpg) · [Terrain impact](impact-loss.jpg) |
| Settlement | [Rift Run](rift-complete.jpg) · [Impact Basin](impact-complete.jpg) · [Training](complete.jpg) |
