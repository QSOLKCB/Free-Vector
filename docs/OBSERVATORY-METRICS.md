# Flight Observatory measurements

A recording covers one fixed configuration, including any workload changes within the run. The game exports `free-vector.observatory.telemetry.v1`. Its browser-only report describes the observed flight. The local qualification runner binds that report to an exact source, package and host and checks hardware identity and duration separately. A successful software-rendered run cannot certify a physical GPU.

The release comparison uses the accepted FV-009 offline ZIP as the Living reference and FV-010 as the candidate. The historic FV-008 to FV-009 comparisons retain their own report names, dashboard and measurements. An archived report is selected by its candidate ZIP digest. Trial labels alone cannot reclassify a new capture.

## Clock, frame pacing and completion

The first requestAnimationFrame (RAF) timestamp starts warm-up. The first callback at or after the requested warm-up becomes the measurement anchor. Its ticks belong to `warmupTicks`. Every subsequent callback contributes one complete interval in milliseconds and the actual tick count since the previous callback. Measurement includes the entire first interval reaching or exceeding the requested duration. A slow frame at the end still counts. Browser RAF intervals describe delivered frame opportunities, with no claim about panel scanout or input-to-photon delay.

For interval count N, sum T in milliseconds and admitted tick count K, use the following definitions.

| Field | Definition |
| --- | --- |
| `elapsedMs`, `frames`, `ticks` | T, N and K. Simulation duration is K / 120 seconds. |
| `fps`, `meanMs`, `ticksPerSecond` | 1000 N / T, T / N and 1000 K / T |
| `p50Ms`, `p95Ms`, `p99Ms`, `maxMs` | Sort ascending and take the one-based rank ceil(N × percentile / 100). Maximum takes rank N. |
| `low1Fps`, `low01Fps` | Divide 1000 by the arithmetic mean duration of the slowest ceil(N × 0.01) or ceil(N × 0.001) intervals respectively. At small N both can reduce to the slowest frame. |
| `histogram` | First bin whose inclusive upper bound covers the interval, with a final overflow bin. `intervalsMs` retains raw binary64 samples in original order. |
| `catchUps`, `excludedMs` | Count intervals over the 250 ms catch-up bound and sum their excess. Frame statistics retain the full durations. |
| `dropped`, `deferred` | Explicit presentation work reported by the host. Zero counts no such signals. RAF cannot identify every missed refresh. |
| `transitionCount`, `transitions` | Recorded scene changes, including during warm-up. Each row includes the destination ID, host transition duration, phase, cumulative completed ticks and elapsed measurement time, and the preceding plan summary when supplied. |

The final `workload` record retains the current plan's trace, seed, ruleset, tick position, event counts and input fingerprint. The summary and transition records are copies. No instrument writes into a flight, an input object or a save.

A complete local recording has a **mean-only** status of PASS for ≥60 FPS and FAIL below 60. A short diagnostic recording cannot qualify the historical 2 s + 15 s protocol. Assess every workload, quality level, renderer and tail latency separately. A truncated run, duplicate or regressing RAF timestamp, invalid tick count, change to viewport, device pixel ratio or drawing buffer, hidden tab or lost context remains INCOMPLETE. If supplied, raw elapsed seconds must match the RAF delta within 0.000001 ms for conversion rounding. Stopping or disposing preserves partial data. No restart can silently append to a completed recording.

## Portable receipts and actual audio settings

The v1 Python reports preserve the original mixed JSON number convention. For floating-point intervals keep a Neumaier correction alongside the binary64 sum. For whole intervals represented by JSON integers, add the integer directly and retain the preceding correction. Finish with the sum plus correction. The same rule applies to the ordered intervals, their sorted worst tails and the elapsed-time field. Do not coerce the raw bytes to all floats or depend on the interpreter's built-in sum. The original [trial 0021](../evidence/fv-009/first-run/performance/trials/0021.json) changes under direct addition. [Trial 0062](../evidence/fv-009/first-run/performance/trials/0062.json) changes if integer additions are compensated too. The browser comparison tolerance is unchanged. Rebuilt reports must match their sealed bytes without rounding.

Every current non-legacy timing capture includes the observed mixer `backgroundLimit` alongside the recording. It must equal 6, 10, 13 or 16 for Retro, Classic, High or Ultra respectively. This caps background priority only. The independent overall limit stays at 24. The packaged UI check uses a saved Classic tier, compares all four configurations and reads back the restored Classic limit. The voyage check reads the Retro limit after every transition. Silencing the global mixer during a measurement interrupts that measurement. Only the superseded ZIP's sealed reports predate the mixer field. They remain visible under [first-run](../evidence/fv-009/first-run/).

## Two instrumentation levels

**Minimal** keeps identity, raw cadence, ticks, trace, transition records and safety checks. **Full** adds resource samples, CPU stages, long tasks and WebGL probes. Neither uses a second animation loop. Compare the two at matched settings to estimate observer cost, retaining the individual trials. A difference between trials also includes run-to-run variation. The measured cost inside the telemetry stage alone cannot account for wrapper overhead, driver queries or the graph.

- `cpu` measures host elapsed time between named stage markers using the monotonic performance clock. Polling, simulation, dispatch, audio command preparation, rendering, HUD and transition calls can occur at different frequencies. Each summary reports its own count, sum, mean and maximum. An absent stage has zero samples and null mean. CPU intervals include scheduling and driver waits.
- `submission.render` and `submission.copy` sum host calls to Three's render and framebuffer copy methods within a frame. Copy averages include only frames with copies. These calls overlap the outer render stage. Avoid summing nested timers. Audio timing measures command preparation. Browser audio thread mixing and output latency remain unavailable.
- `longTasks` counts browser long-task entries starting at or after the anchor and delivered or queued by closure. The browser may still be executing the last task when recording ends. Unsupported observers report UNAVAILABLE.
- Counters are scoped to one renderer and context. Full instrumentation wraps individual methods, preserves the original receiver, and restores the previous own descriptors or inherited methods on teardown. The visibility and WebGL loss listeners and long-task observer detach at closure. No hooks are installed on browser prototypes.

### GPU time

The full recorder requests `EXT_disjoint_timer_query_webgl2` and requires a positive elapsed counter width. One elapsed query brackets the drawing command stream. It includes work such as the final colour pass. It provides no per-shader breakdown. The recorder checks availability in submission order on subsequent draws, rejects disjoint batches and invalid nanosecond results, and skips busy slots and foreign queries. It never calls `finish` or forces a readback.

Up to eight queries can be in flight. On shutdown outstanding results are counted as pending and all owned query objects are deleted. `submitted` equals `sampleCount + pending + discarded`. `skipped` counts opportunities when no query was issued due to pressure, a conflict or a disjoint event. A PASS in this section means at least one valid elapsed sample. Inspect the count, reason and discarded fraction before comparing means. UNAVAILABLE covers unsupported or unusable timers and zero valid samples. Minimal reports NOT RUN. A SwiftShader timer result describes software renderer work. It supplies no dedicated GPU measurement or utilisation percentage.

## Resources and bounds

`resources.first`, `last` and numeric `peak` cover measured frames. `history` retains the first sample and at most one sample per subsequent elapsed second. Empty intervals have no synthetic sample. A missing optional counter is null. Probe exceptions appear as bounded warnings. The following fields have different scopes and can overlap.

| Fields | Scope |
| --- | --- |
| `calls`, `triangles`, `textures`, `geometries`, `programs` | Renderer and presentation-layer counters for the current scene. The base pass and finish pass can both contribute. |
| `directCalls`, `activeMaterials`, `activeGeometries` | Direct draw submissions and distinct material and geometry identities seen by the renderer hook within a frame. |
| `activeGeometryBytes` | Unique typed arrays referenced by submitted vertex attributes, indices and instance matrices or colours. Includes spare capacity. Excludes other buffers and driver copies. |
| `activeMapBytes`, `textureBytes` | RGBA8 estimates for maps and texture uniforms of submitted materials, and the existing scene-wide estimate where available. Generated mip levels are included. |
| `terrainBytes`, `terrainCacheBytes`, `cloudBytes`, `postBytes` | Resource-specific estimates or buffer sizes. Post reports the colour texture width × height × 4. These figures can overlap the estimates above. |
| `create*`, `delete*`, `shaderCompiles`, `programLinks`, `programsCreated` | Cumulative successful GL object creations, non-null deletion requests, shader compilation and program link submissions since attachment, including warm-up. Driver completion and reclamation time remain unknown. |
| `netGeometryAdditions`, `netGeometryReleases` | Positive and negative changes between sampled geometry counts. Same-frame replacement may cancel out. |
| `lights`, `pointLights`, `shadowCasters`, `shadowSize` | Distinct positive-intensity visible scene lights, point or spot subset, shadow-casting light visits across passes, and reported shadow map side length. These counts do not establish fragment shader cost. |
| `particles`, `ambientParticles`, `fragments`, `bursts`, `pulseLights` | Observed live presentation effects, separate from gameplay entities. |
| `voices`, `peakVoices`, `loops`, `droppedCues`, `audioState`, `audioBankBytes` | The audio engine's counters, context state and additional synthesized samples × 4. Peaks and cue drops can span the context lifetime. |
| `heapBytes` | Browser-reported used JavaScript heap when exposed. Privacy rounding and garbage collection can produce steps. |

Report JavaScript heap, process memory and hardware memory as separate observations. Never total these estimates as VRAM. Compare repeated returns to the same scene after warm-up and check growing live counts against creation and deletion requests. A stable pool can stay allocated between visits.

The period is bounded to 1–3600 seconds with 0–30 seconds of warm-up. A run supports 1,000,000 raw intervals, 4,096 transition receipts, up to 3,601 resource snapshots and 20 unique counter warnings. Exceeding a raw history limit ends the run as incomplete. The live graph copies only the last 180 intervals. Detailed probes release per-frame sets on reset and closure.

## Rendering cost investigation

Start with the timing distribution and matching workload trace. Compare full and minimal runs before attributing a slowdown to rendering. Then examine frame submission, terrain builds, copy calls, command counts, program compilation and resource growth. Where valid, the asynchronous elapsed query helps separate slow submission from expensive GPU work. A software rasteriser can allocate both to competing CPU threads. Results from that environment alone cannot rank the costs on a discrete card.

- **Colour finish.** The established finish path copies a frame into a sampled texture and draws a full-screen plane. At 1920 × 1080 an RGBA8 image is 8,294,400 bytes. That is storage arithmetic only. Extra reads, writes, shader samples, format conversion and driver tiling depend on implementation. Keep the finish in fixed-profile measurements. A separately labelled experiment could compare rendering the scene into a reusable target first. Match output, antialiasing, depth, overlay order, resizing and fallback behaviour before adoption.
- **Visibility and detail.** Compare submitted triangles, direct draws and unique geometries along the same camera path. Inspect coarse bounds on large instanced batches before partitioning them. Smaller spatial batches may improve frustum rejection at the expense of more draws. Prove conservative bounds on moving entities and retain off-screen simulation updates. Compare matched captures for silhouette, fog, landmark and transition changes.
- **Batching and reuse.** Investigate high draw counts with few materials as instancing candidates. Check recurring program and texture creation after scene changes before adding a cache. Preserve transparency ordering, per-instance attributes and disposal. Cap retained entries and measure peak memory as well as timing.
- **Optional effects.** Correlate dynamic lights, shadow size, particles and post passes with repeated captures. Any experiment changing one effect belongs to a separately identified configuration. Preserve authored tiers and original fixed-profile reference runs. Avoid scheduling skips based on RAF cadence that change the deterministic flight or consume simulation randomness.

Run `bun test tests/observatory-telemetry.test.js` for the synthetic clock, lifecycle and timer fault cases. Use the packaged qualification workflow for hardware evidence.
