# FV-002 performance observatory

## Read the flight counters

Append `?stats=1` to the extracted page address or visit [the local instrumented page](http://localhost:8000/?stats=1) after starting the server. [Flight lab](FLIGHT-LAB.md) also enables the panel. Launch any flight. Each screen change clears the measurement window. Ordinary play creates no diagnostic panel.

- FPS and mean frame time use elapsed animation time over windows of at least 250 ms. Tick time covers the fixed-step loop, input sampling and event dispatch. A low tick rate can indicate the 250 ms catch-up limit.
- Calls and triangles describe the latest Three.js draw, including the sky, particles where applicable, visible terrain and water. The triangle count measures primitives submitted after object culling. It cannot measure fragments hidden by other surfaces.
- The map count comes from Three.js. Estimated bytes sum distinct scene RGBA8 material maps and shader textures, including generated mip levels even for hidden meshes. This excludes render targets, driver allocations, the framebuffer and CPU copies.
- Tile counts separate active, coarse and staged chunks. Coarse tiles are a subset of active tiles. Terrain memory counts position, normal, exposure, biome and index buffers for active and staged geometry. Water reuses those buffers.
- Stream time is the most recent window change. The peak excludes first construction. The cache line shows occupied slots and the cumulative knot hit fraction. The 4 MiB limit applies to stored knot values. Table objects and metadata have additional overhead.

## Reproduce the CPU trial

Use a clean detached checkout of the original merge alongside this repository. Bun 1.4.5 on Linux x64 is the reference runtime. The output is JSON. Timing and memory figures vary with scheduling, garbage collection and machine load.

```sh
git worktree add --detach ../baseline001 35c69cddd05e2dec0b7e6686991c66b824e6058f
mkdir -p dist
bun scripts/observatory.js --baseline ../baseline001 > dist/observatory.json
bun test tests/endurance.test.js
```

Omit `--baseline` to measure just the two expanded sizes. The [observatory](../scripts/observatory.js) verifies the supplied baseline commit and working tree before importing its modules. The report identifies the candidate source files by SHA-256. Run the comparison without concurrent builds or other performance tests. See the [recorded trial](../evidence/fv-002/observatory.json).

### Equal-work comparison

Each width gets a warm-up followed by the same sequence on seed 49619. The measured CPU work comprises two passes over 169 full-resolution position buffers, initial High geometry, twelve consecutive one-tile camera jumps, then 3,600 no-input simulation ticks at 155 m/s. The test checks that the final flight positions agree. A camera jump deliberately gives the forecast only one update per tile. The new renderer uses less detail at distance and stores biome attributes. Frame cost also includes new physical structures, exploration and rotating hull checks. The two releases have different gameplay and rendering costs.

For contact timings, 1,600 northbound segments start at 12 or 80 m over their local surface and span a boost tick. Start heights and paths are prepared outside the measured loop. The vertical centre sweep is reported separately from the full FV-002 hull. Tick and query percentiles use the mean cost per operation in groups of 30 ticks and 20 queries respectively. Percentiles use nearest rank. Test geometry includes both clear paths and contacts. The numbers describe this mix, with no claim of a worst-case bound.

### World size decision

**128 × 128 km** retains the same per-view terrain bounds as 64 × 64 km. At High, both keep 169 active chunks and allow at most 48 staged chunks. The measured peak across the two twenty-minute runs was 27 staged and 6,975,360 terrain buffer bytes. Each route covered about 519 km and crossed more than 400 chunk boundaries. Both trials reached 620 m/s. The larger world increases the permanent site catalogue and collision index, and gets more map coverage from the same local terrain budget.

One early implementation checked whether the complete array of structure boxes was frozen on every query. In Bun this became expensive as the list grew. The revised spatial index checks immutability on a cache miss. A frozen array remains frozen. Mutable arrays take the linear path. `structureProbe` times 1,000 repeated frozen checks and 1,000 warm queries separately. It also compares the index against linear queries. These are distinct workloads. The probe isolates avoidable overhead and does not estimate a frame-rate gain.

### Endurance and disposal

Every trial creates a new seed-scoped world. The pilot holds boost and full throttle, climbs until above 2,800 m, levels out and turns through 90° near each boundary. Thrust follows ordinary fuel and cooldown rules. Simulation runs at 120 Hz and terrain preparation runs every second tick. This supplies 72,000 camera updates over 144,000 ticks per width. The camera sits at the craft centre. Each update must include a full-resolution tile beneath the craft. The test checks cache bounds, residency and accounting. It attaches independent geometry disposal observers to active ground meshes. Forecast meshes which never become active appear only in the total build and disposal counts. Teardown must remove every tile, release its buffers and balance all observed disposal events.

`chunkTransitionMs` covers calls crossing a tile boundary. `betweenTransitionsMs` includes ordinary updates and predictive preparation. Neither includes rendering. Memory samples follow requested Bun garbage collections outside timed sections. They cover the whole process, including the observer, compiler and the retained world cache after tile disposal. Compare the post-warm-up trend and explicit resource counts. The trial exercises terrain buffer construction and release in memory without a GPU. Browser tests separately check live renderer and audio resources. Physical GPU endurance remains **NOT RUN**.

## Measure the portable game

Build the package first. Provide a local Chromium executable and Python Playwright 1.62.0. Keep the window visible for a hardware run. Do not interact with the game during capture. Run the two packages sequentially on the same computer, browser, backend and power settings.

```sh
uv run --no-project python scripts/package_offline.py
CHROME="$(command -v chromium || command -v google-chrome)"
ZIP=dist/Free-Vector-v0.2.0-Offline.zip
uv run --no-project --with playwright==1.62.0 python scripts/benchmark.py "$ZIP" --chromium "$CHROME" --seconds 15 --output dist/gpu.json
uv run --no-project --with playwright==1.62.0 python scripts/benchmark.py "$ZIP" --chromium "$CHROME" --seconds 15 --software --output dist/software.json
```

Use the same command with the verified v0.1.0 ZIP and different output filenames for the comparison. The [baseline capture](../evidence/fv-002/baseline-benchmark.json) used Chrome for Testing 151.0.7922.34 on SwiftShader. The original [historical result](../evidence/benchmark.json) is preserved separately.

The [browser benchmark](../scripts/benchmark.py) reads and verifies the ZIP members, opens the extracted HTML offline, selects Free Flight and warms up for two seconds. It checks a 1920 × 1080 drawing buffer at High, 155 m/s and the chase camera. The FV-002 departure must be the Great Rift on seed 49619. Renderer snapshots are taken on the first and last callbacks. Raw frame intervals, nearest-rank percentiles and simulation tick throughput describe what happened between them. Wall-clock trials can cover different tick ranges, especially when software rendering triggers the catch-up cap.

A measurement **PASS** confirms a completed capture. `mean60Fps` separately reports whether the observed mean reached 60 FPS. Review the p95, p99 and worst interval as well. Animation callbacks cannot establish GPU execution time, monitor scanout or control feel. Check the GPU string before attributing a result to a particular device. The owner's RTX 5060 Ti remains **NOT RUN** until measured. Responsiveness and handling are **OWNER VALIDATION REQUIRED**.
