# Free-Vector performance observatory

See [the portable benchmark](#measure-the-portable-game) for FV-002 and FV-003 flight comparisons and the FV-003 combat trial.

## FV-012 · The Industrial Empire

[CPU samples](../evidence/fv-012/enterprise-cost.json) · [Approach comparison](../evidence/fv-012/geometry/geometry.json) · [Packaged flights](../evidence/fv-012/performance/FV-012-Performance-Comparison.json)

### What changes at settlement?

The same boosted crossing from Sawtooth to Meridian took 1,911 simulation ticks at 120 Hz in every case. The [study](../scripts/enterprise-cost.js) uses the Observatory station input, one warmup per case and nine measured runs per case with rotated order. For each crossing it evaluates settlement 40 times independently from the same revision. The producing case finishes two steel batches and admits another two. Each mode reached a single reproducible final state. These medians are from Bun 1.4.5 on an Intel Xeon Platinum 8573C. They exclude rendering, browser storage and journal replay.

| Starting state in v1.2.0 | Simulation per crossing | One settlement | Serialised player |
|---|---:|---:|---:|
| Merchant charter only | 73.071 ms | 0.263 ms | 16,163 bytes |
| Empty enterprise | 76.496 ms | 0.280 ms | 16,521 bytes |
| Working refinery | 78.929 ms | 0.416 ms | 19,200 bytes |

The active case added about 0.153 ms at settlement and 3,037 bytes to this player record relative to merchant-only play. Production runs on admitted orders and clock advances. Each site holds at most four plans and each enterprise has at most twelve properties and one outstanding freight order. No factory worker runs between receipts. Flight timings fluctuate on this shared host.

### How much geometry is visible?

The [source experiment](../scripts/enterprise-geometry.py) flew three fresh profiles to the same gate. All three docked on tick 1,587 with 10,850 collision boxes. Empty registration added no drawing resources. At the [1,150-tick sample](../evidence/fv-012/geometry/works-1150.jpg), three leases added three draw calls, 616 submitted triangles, two geometries and one texture. Resident settlement geometry grew by 1,620 triangles and the renderer's texture estimate grew by 1,080,316 bytes. These are scene counters on this approach. They do not measure total GPU allocations.

### Can this host meet 60 FPS?

**All six software-rendered trials missed the target.** The reference workload used High, legacy detail, 1920 × 1080, a two-second warmup and 15 requested seconds per trial. Chrome for Testing 151.0.7922.34 ran SwiftShader. The browser qualification and local regression were kept separate from these six serial trials.

| ZIP | Trial 1 | Trial 2 | Trial 3 |
|---|---:|---:|---:|
| v1.1.0 | 1.049 FPS | 0.397 FPS | 0.557 FPS |
| v1.2.0 | 0.408 FPS | 0.585 FPS | 0.447 FPS |

Each trial collected only 7–16 frame intervals. This comparison cannot establish a speedup or dedicated GPU performance. The [raw captures and dashboard](../evidence/fv-012/performance/) passed the Observatory integrity check. The input ZIPs are the exact FV-011 and FV-012 builds. The tested runtime comes from commit `a7bd7d60beab73460d2049fb28c14c87607b2cac`. Batch D binds that unchanged runtime to the comparison tools, archive digest and review receipts. See [workstation qualification](OBSERVATORY-HARDWARE.md) for the remaining physical tests.

## FV-011 · The Merchant Network

### What does a merchant cost?

[Raw observations](../evidence/fv-011/merchant-cost.json) · [Replay source](../scripts/merchant-cost.js) · [Earlier measurements](../evidence/fv-011/preflight/merchant-cost.json)

At `a47d2f2c0833968323d10cfc0d89c5f5f118fe78` (tree `bf3be078cea0883f69ff633237c879066d507957`) the 120 Hz station trace flew the same Peaceful, boosted Sawtooth–Meridian leg on Bun 1.4.5 on an Intel Xeon Platinum 8573C. One uncounted crossing per mode preceded three measured runs, with the starting mode rotated each round. Each flight ran 1,911 ticks. Each trial produced 956 observations, plus a separate settlement. The visible mode updates the instanced scene and reads a second traffic snapshot for the panel. It omits WebGL submission, text layout and browser compositing.

| Pilot and view | Total loop time in run order (ms) | Median simulation (ms) | Median projection (ms) | Median settlement (ms) |
| --- | --- | ---: | ---: | ---: |
| Unextended | 92.772 / 83.342 / 84.008 | 83.955 | 0.055 | 0.450 |
| Chartered escort without drawing | 74.226 / 85.292 / 86.396 | 85.160 | 0.054 | 0.927 |
| Same escort with local merchants | 112.792 / 105.451 / 101.960 | 84.826 | 25.063 | 0.872 |

The difference of visible and unloaded loop medians was +20.159 ms per crossing. Median projection time was about 26 microseconds per observation including the extra snapshot. This small sample cannot resolve the cost of the commercial rules alone. All nine flight receipts matched after excluding the new escort proof. The six chartered settlements matched exactly. Peak residency was two projected carriers, with no child left in the scene on disposal. The earlier package measured 19.228 ms median total projection and 0.803 ms median visible settlement. Individual timings can vary with scheduling and compilation. A future experiment could share the two position reads within a single render call and compare exact carrier traces before accepting a cache.

### Same-host package comparison

The [Observatory dashboard](../evidence/fv-011/performance/dashboard.html) contains raw links and per-run results. Open the saved HTML locally. We used Chrome for Testing 151.0.7922.34 with SwiftShader at 1920 × 1080 High and DPR 1. Each run used the historical Living World seed 49619 with two seconds of warm-up and fifteen measured seconds. The benchmark runs without a charter. It measures the default build. The separate crossing above measures an active escort.

| Serial trial | FV-010 FPS | Corrected FV-011 FPS | Change (FPS) | Intervals (old / new) | Simulation ticks (old / new) |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1 | 0.716 | 0.480 | −0.236 | 13 / 8 | 211 / 146 |
| 2, reverse order | 0.663 | 0.641 | −0.022 | 11 / 10 | 162 / 294 |
| 3 | 0.437 | 0.455 | +0.018 | 9 / 7 | 216 / 126 |
| Median | 0.663 | 0.480 | | | |

**FAIL on all six observations.** The candidate was slower in two pairs. The worst individual frame took 11,949.4 ms on the candidate and 10,699.6 ms on the baseline. The [raw trials](../evidence/fv-011/performance/trials) have only 7–13 frame intervals per run. Each opening sample recorded 126 calls, 79 geometries, 15 textures and between 115,240 and 115,246 triangles. With the charter inactive, there are no funded merchant instances in this flight. Exposure to later terrain and effects differs because the two runs execute different tick counts in the wall-clock window. These trials establish a lower observed median here. They cannot isolate the cause or predict the result on the owner's GPU.

Retest using the [existing workload and frame probes](OBSERVATORY-METRICS.md) on dedicated hardware. Compare submission and GPU times at the same ticks, then isolate terrain and the full-frame copy in a labelled diagnostic pass. Keep every effect enabled for the original acceptance run. The [performance comparison](../evidence/fv-011/performance/FV-011-Performance-Comparison.json) includes the exact driver identity, host, frame distributions and individual deltas where available. The comparison suite leaves other workloads and endurance explicitly unmeasured.

The [original comparison](../evidence/fv-011/preflight/performance/FV-011-Performance-Comparison.json) preceded the last-slot correction. All twelve observations failed the same 60 FPS target. The three original baseline rates were 0.539, 0.128 and 0.539 FPS. The middle run captured just two intervals. The first merchant build returned 0.517, 0.595 and 0.432 FPS. Additional atmospheric runs measured 0.938, 1.086 and 0.818 FPS with minimal instrumentation and 0.625, 0.749 and 0.827 with full instrumentation. Those atmospheric probes belong only to that earlier package.

Reproduce from a clean candidate worktree after [rebuilding the reference](GENERATION-II-FOUNDATION.md#recoverable-foundation). Set CHROME to the Chromium executable and run serially with no other performance workload.

```bash
set -eu
uv run --no-project python scripts/package_offline.py
(cd dist && sha256sum -c ../evidence/fv-011/*.zip.sha256)
bun scripts/merchant-cost.js > dist/merchant-cost.json
ZIP=dist/Free-Vector-v1.1.0-Offline.zip
uv run --no-project --with playwright==1.62.0 python scripts/observatory.py run "$ZIP" \
  --chromium "$CHROME" --mode swiftshader --out dist/merchant-timing \
  --baseline ../fv-010-reference/dist/Free-Vector-v1.0.0-Offline.zip --suite reference --repetitions 3
uv run --no-project python scripts/observatory.py verify dist/merchant-timing --zip "$ZIP"
```

The [physical procedure](OBSERVATORY-HARDWARE.md) remains separate. All earlier measurements below retain their original identities.

## FV-010 · Release candidate

[Actual observations and per-trial links](../evidence/fv-010/MEASUREMENTS.md) · [Measurements](OBSERVATORY-METRICS.md) · [Reproduction and owner workstation](OBSERVATORY-HARDWARE.md)

The 1920 × 1080 High target is mean 60 FPS for each required workload, with tail pacing assessed separately. The frozen game ZIP is `9863a4d55ecc1c6776da606fe411aa5778a28fb415c0720146b076f210608dfe`. The timed checkout is `0d7e450c41de560b8fa43332f33d7f508ad024f8`, tree `21e99916877073d92f143b3cddddefd63bf92529`. The final detached receipts check the same package, runtime and five members. A review-only change to quiet output during concurrent stage verification leaves the measured driver unchanged.

### Observations

All 32 SwiftShader captures passed the measurement integrity checks and failed the 60 FPS target. These include 12 comparison runs, 14 High workloads and six additional runs of atmosphere and fleet at Retro, Classic and Ultra. The remaining 36 software profile and workload combinations are **NOT RUN**.

All fourteen High captures on Chromium 151.0.7922.34 with SwiftShader missed the goal. Mean rates ranged from 0.462 FPS in atmospheric flight to 2.169 FPS on the jump plan. P99 intervals ranged from 1.68 to 6.05 seconds. Samples were sparse. None completed its entire input sequence in the fixed window. For instance, the jump plan reached 922 measured ticks. Crossing occurs at tick 1,938. Never infer the cost of a complete transit from that prefix. The separate [controlled-clock run](../evidence/fv-010/cycles.json) reached all 42 transitions, including three crossings and arrivals, then repeated its opening atmosphere segment. Its 86,565 ticks have no delivered FPS verdict.

The preserved Living World comparison uses a two-second warm-up and fifteen measured seconds. Three serial pairs gave median 0.561 FPS on the accepted Observatory and 0.431 on this edition, **23.2% slower** on this host. The three individual FV-009 results were 1.139, 0.407 and 0.561, compared with 0.426, 0.470 and 0.431. Reversing order changed the sign of the second pair. Full atmospheric instrumentation itself measured 0.659 FPS at the median versus 0.941 with minimal counters, a 29.9% penalty. The Living World comparison uses its unchanged legacy counter. Do not subtract the instrumentation difference from it.

### Attribution and open work

The source comparison against the final FV-009 tree shows three modified existing game modules covering menus, help, the port desk and Observatory version labels, plus a new guide. The simulation, terrain, audio mixer, scene renderer and shaders are unchanged. The adjusted compact layout is outside the 1920 × 1080 viewport. These facts narrow the code review. They do not explain the measured regression.

The fleet plan recorded a 0.604 ms mean simulation stage, 8.153 ms mean host render stage and 2,483 ms P99 frame interval. One timer result was available for that flight, too few to characterise graphics cost. Atmosphere had no completed timer samples and a 762 ms mean host render stage. These observations are consistent with substantial rendering and queue waits on the software path. They cannot isolate driver scheduling, CPU contention, rasterisation, or a particular effect as the cause. CPU submission, elapsed queries and delivered intervals overlap.

The [controlled readbacks](../evidence/fv-010/render.json) matched all 18 pairs at 1080p High, including colour buffer hashes, camera transforms, triangles, particles and resource counts. The six candidate medians for GPU timer queries on SwiftShader ranged from 1,286.605 to 1,850.803 ms before the colour copy and 4.909 to 10.507 ms for the copy. This points to investigating scene work before the copy first on this backend. These short, synchronised sunrise and destruction samples cannot establish the cause of the Living World difference.

Retain the paired failures and the [independent upstream rerun](FLIGHT-OBSERVATORY-CHECKPOINTS.md#independent-software-rerun-and-verifier-follow-up). On the physical workstation, repeat the fixed plans first. For any failing plan compare identical camera and input samples with split timing around the framebuffer copy, stable scene submission and queue drain. Use matched readbacks before considering any reduction of redundant passes. Keep the unmodified High run as the acceptance reference. All four physical endurance runs, dedicated GPU and physical peripherals remain **NOT RUN**.

## FV-009 · The Flight Observatory

[Run the lab](FLIGHT-OBSERVATORY.md) · [Definitions and limits](OBSERVATORY-METRICS.md) · [Workstation procedure](OBSERVATORY-HARDWARE.md) · [Trial table](../evidence/fv-009/MEASUREMENTS.md)

### Corrected recording series

The current [software observations](../evidence/fv-009/MEASUREMENTS.md) use the exact corrected recording mixer. The clean timing checkout was `35b6e53499ef69dbfdadfa2b4887facb1ba3942b`, tree `08575600a56843905b4365b8a4f3a74cc8ac9b8f`, archive SHA-256 `8c31ae5ffaa435d0aee188bea00bb603fadcba733eeb6dcb3267345fa071ac05`. Each serial series uses the same seed, workload, drawing buffer and requested timing as its counterpart. Keep the corrected measurements separate from the [original trial archive](../evidence/fv-009/first-run/). In particular, the earlier Retro run used a High background voice limit of 13. It cannot demonstrate the corrected six-voice limit.

We repeated the Living World series under SwiftShader on the same Xeon 8573C host with Chromium 151.0.7922.34, 1920 × 1080 High, DPR 1 and the historical two-second warm-up and 15-second window. Each launch used the original Great Rift Frontier input, seed 49619. The order reversed in pair 2. These wall-clock trials captured different ticks. No other performance trial ran concurrently.

| Pair | FV-008 FPS | FV-009 FPS | FV-008 ticks | FV-009 ticks | FV-009 longest interval |
| --- | ---: | ---: | --- | --- | ---: |
| 1 | 0.559 | 0.736 | 324–537 | 276–570 | 3,366.6 ms |
| 2 | 0.466 | 0.537 | 246–374 | 267–399 | 9,299.6 ms |
| 3 | 0.558 | 0.531 | 209–367 | 159–389 | 7,249.7 ms |

All six trials **failed**. The candidate delivered higher mean FPS in two pairs. The baseline median was 0.558 FPS and the candidate median was 0.537, a 3.8% regression using unrounded values. The median compares the middle value of each series, which comes from different pairs. Even the baseline median moved substantially between the original and repeated series. Do not attribute changes between series solely to the mixer fix. The legacy benchmark never opens the recorder.

In the [three additional overhead pairs](../evidence/fv-009/performance/FV-009-Performance-Comparison.json), minimal counters delivered a median 0.995 FPS and live probes 0.677. Live mean intervals increased by 473.92, 909.00 and 100.50 ms respectively. The CPU instrumentation, overlay and renderer queues contribute to these observations. They do not establish a per-frame overhead to subtract or a dedicated-GPU prediction.

| Tier | FPS range across 14 plans | Plans reaching at least one endpoint | Measured background voice budget |
| --- | ---: | ---: | ---: |
| Retro | 4.901–28.836 | 6 | 6 |
| Classic | 1.330–7.110 | 3 | 10 |
| High | 0.524–2.522 | 0 | 13 |
| Ultra | 0.438–2.531 | 0 | 16 |

Every cell and all 12 paired observations failed the 60 FPS requirement. A plan can end before reaching a simulated event. Even the fastest observation, Retro jump, stopped short of the gate arrival. Use the controlled replay for that result. The [serial measurement manifest](../evidence/fv-009/performance/SHA256SUMS) has SHA-256 `dd5f2afc8aa5fbbd01108553734ecdb7407abce6784d1779f35c27e9752638d6`.

The [High fleet observation](../evidence/fv-009/performance/trials/0017.json) recorded the actual 13-voice background allowance, 1.465 FPS over 23 frames, P95 1,800 ms, P99 2,116.6 ms and 14 debt clamps. It processed 30.77 ticks per wall second. Average CPU time was 0.610 ms per simulation tick, 0.063 ms per audio update and 7.357 ms per draw stage. Seven completed elapsed queries averaged 891.12 ms. Seven were pending and nine frames skipped query submission. Peak submissions were 99 draws and 65,654 triangles. These observations support investigating scene cost and queuing before further simulation changes. They do not identify a dedicated-GPU bottleneck. The flight did not complete its input plan within the observation window.

#### Matched frame retest

[All 18 corrected pairs](../evidence/fv-009/render.json) matched the baseline pose, camera, submitted geometry, particle budget and full RGBA digest. The observations below pool nine frames per scene and build, comprising ticks 30, 60 and 90 in three launches. Times are medians in milliseconds. The serial clock includes stepping and readback. Do not add the query timings to the host clock.

| Scene | Build | Before copy | Copy | After copy | Serial |
| --- | --- | ---: | ---: | ---: | ---: |
| Sunrise | FV-008 | 1,351.624 | 7.383 | 85.182 | 1,482.1 |
| Sunrise | Corrected FV-009 | 1,461.930 | 7.594 | 88.344 | 1,604.3 |
| Destruction | FV-008 | 1,348.749 | 4.538 | 86.116 | 1,557.3 |
| Destruction | Corrected FV-009 | 1,444.296 | 5.954 | 84.128 | 1,644.5 |

The serial median rose by 8.2% and 5.6% respectively. This unfavourable result differs from the first series. Both experiments put most of the command time before the full-frame copy. The readback enforces comparable work, but changes how much work the driver can queue. It cannot establish the cause of the wall-clock regression. The existing atmospheric workload does not exercise capital collision optimisations, and direct image comparison found no change in the two controlled views.

#### Corrected resource and recovery observations

With the corrected package and Retro's six background voices, [three complete circuits](../evidence/fv-009/cycles.json) covered 86,565 controlled ticks, 42 scene changes and 21 late markers. Each return sampled 75 geometries, 14 textures, 21 loops, 103 net GL buffers, six net GL textures and 3,153,920 terrain cache bytes. Peak voices reached 23 out of 24. Coarse JS heap samples reported 60,300,000 bytes. The accelerated flight recorded 8,703 dropped cues. This is a priority and scheduling stress result. Native mixer cost and audible loss require physical testing. The [single circuit](../evidence/fv-009/voyage.json) and the longer replay produced identical admitted endpoint summaries to their respective first-run counterparts. The exported pilot restored byte-for-byte. The [offline controls check](../evidence/fv-009/observatory/report.json) measured each tier and restored Classic's saved limit of 10 after the four-tier comparison.

### Superseded first recording series

Keep the pre-existing 1.195, 1.242, 0.714 and 0.476 FPS records below and all seven Retro fleet failures. None established a dedicated-GPU rate. A new comparison used the same local Intel Xeon Platinum 8573C host, Debian, Chrome for Testing 151.0.7922.34, explicit SwiftShader, 1920 × 1080 at DPR 1, High, Great Rift, seed 49619, hands-off Frontier traffic and the original two-second warm-up and fifteen-second request. Both builds ran from the reviewed offline ZIPs. Trial 2 reversed the order. No two performance trials ran concurrently.

| Trial | FV-008 FPS | FV-009 FPS | FV-008 tick range | FV-009 tick range | Slower build |
| --- | ---: | ---: | --- | --- | --- |
| 1 | 1.362 | 0.383 | 150–501 | 195–379 | FV-009 |
| 2 | 0.470 | 0.654 | 162–377 | 184–338 | FV-008 |
| 3 | 1.000 | 0.634 | 240–493 | 177–477 | FV-009 |

The median of the three rates dropped by about 36.6%. Retain this **regression**. Frame deliveries were exceptionally irregular. The first FV-008 trial contained eleven intervals below 20 ms in a 22-interval trace. The first FV-009 trial recorded seven intervals, including one lasting almost seven seconds. Even the better FV-009 result in trial 2 contained a single 10.866-second stall. A short burst of callbacks can raise an average without delivering smooth flight. See the [individual records](../evidence/fv-009/first-run/performance/FV-009-Performance-Comparison.json).

### Counter overhead and attribution

Three more High atmosphere pairs compared the same FV-009 flight with **Minimal** versus **Live** counters. Median FPS was 0.796 versus 0.646. Full instrumentation increased mean interval by 463.79 and 699.27 ms in the first two pairs and decreased it by 402.76 ms in the third. These observations include driver waits, the graphs and additional polling. They do not yield a constant correction to apply to a score. All three full comparisons had eight pending timer queries at cutoff and no valid sample. The copy's host submission cost cannot establish its execution time.

The ordinary Living benchmark never opens the Observatory, so the added full probes cannot explain its regression. Changes to angular padding and endpoint allocation operate in capital combat. This comparison flies the original atmospheric rules. It preserves High's full 8,294,400-byte RGBA8 image, presentation features, 169 terrain chunks and existing shader source. Wall-time-locked sampling does not guarantee identical rendered ticks. See the [controlled frame comparison](../evidence/fv-009/first-run/render.json) for equal-work diagnostics. Its extra readback deliberately drains queued rendering work. Never combine that timing with the RAF observations.

### Matched scene costs

All 18 pairs at ticks 30, 60 and 90 yielded identical full-buffer RGBA digests, poses, draw calls, submitted triangles and particle counts. Each cell below pools nine frames across three launches. Times are medians in milliseconds. The three query columns cover consecutive GL command ranges. The serial column uses the host clock and includes controlled stepping and readback. The two clocks measure different scopes.

| Scene | Build | Before copy | Copy | After copy | Serial |
| --- | --- | ---: | ---: | ---: | ---: |
| Sunrise | FV-008 | 1,361.757 | 9.761 | 85.132 | 1,505.2 |
| Sunrise | FV-009 | 1,355.750 | 8.506 | 80.617 | 1,474.2 |
| Destruction | FV-008 | 1,392.427 | 5.322 | 90.408 | 1,639.3 |
| Destruction | FV-009 | 1,369.763 | 4.825 | 84.563 | 1,575.6 |

SwiftShader spent most of each measured command interval on work submitted **before** copying the frame. This weakens the hypothesis that removing the copy alone will resolve the slowdown. The controlled experiment used different scenes and a synchronising readback. At tick 30 both FV-009 median serial times were worse. The results neither explain nor cancel the recorded Living World regression. The [raw table](../evidence/fv-009/first-run/MEASUREMENTS.md) keeps each tick and sample count.

The fixed High fleet trial delivered 21 intervals at 1.365 FPS, P99 3,049.8 ms, 32.63 ticks per wall second and 14 debt clamps. Peak submissions reached 99 draws and 64,290 triangles. Mean simulation time was 0.534 ms per tick, audio update 0.040 ms and host draw stage 5.890 ms. Four valid elapsed queries averaged 925.44 ms and eight remained pending. Slow driver or rendering work is a stronger suspect here than collision CPU time. This run did not reach the end of its flight plan. A live native sample and the separate complete controlled flight are both needed for context.

### Repeated flight and recovery

The [three-circuit controlled voyage](../evidence/fv-009/first-run/cycles.json) ran the exact package for 86,565 admitted ticks, 42 plan changes and 21 late-event markers. The final atmospheric leg is a fourth visit to the same checkpoint. Three carrier recoveries, gate arrivals, underground entries and asteroid extractions completed. Both funded sales settled identically in each circuit. The sandbox journal stayed empty and the original exported career restored byte-for-byte. No context was lost. The separate [UI recovery test](../evidence/fv-009/first-run/observatory/report.json) deliberately lost the WebGL context and reloaded the checkpoint. See [how to repeat the tests](OBSERVATORY-HARDWARE.md#reproduce-the-software-observations).

| Atmospheric checkpoint | Tick | Geometries | Textures | Net buffers | Net textures | Terrain cache bytes | Audio loops |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial | 2,400 | 68 | 14 | 67 | 6 | 1,859,584 | 17 |
| Return 1 | 30,455 | 75 | 14 | 103 | 6 | 3,153,920 | 21 |
| Return 2 | 58,510 | 75 | 14 | 103 | 6 | 3,153,920 | 21 |
| Return 3 | 86,565 | 75 | 14 | 103 | 6 | 3,153,920 | 21 |

The net columns are GL creations less deletions observed since instrumentation began. Each warm circuit created and deleted 3,173 buffers and 111 textures. That churn warrants investigating terrain buffer reuse. The active geometry estimate stayed at 1,688,376 bytes on each return. The audio bank stayed at 4,084,480 bytes. Underground acoustics initialise on first use. Peak voices reached 23 of 24. The mixer dropped 8,599 cues over the accelerated flight. Feeding up to 30 simulation ticks per draw while audio runs in real time stresses priority limits. Check audible losses under native pacing separately. Repeated coarse JS heap samples of 53,500,000 bytes do not exclude leaks. These are bounded observations for three circuits only. All four hardware endurance sessions remain **NOT RUN**.

### CPU work

The [Bun profile](../evidence/fv-009/cpu-audit/README.md) used the admitted source version of the collision optimisation. Summed median elapsed time across nine cases fell by 6.29%. The first destruction comparison regressed 2.34%. Six further alternating pairs found a 12.01% reduction in the median repeat mean and inconsistent cold starts. The reference and optimised [1,000 exact chains](../evidence/fv-009/reference.json) agree for 38,048 ticks and 108,000 extra contact sweeps. These measurements cannot establish browser speedup. [Provenance and rejected techniques](OBSERVATORY-OPT-PROVENANCE.md) explain what was changed.

### Unresolved performance work

Keep the 60 FPS threshold per workload. Reproduce on the nominated GPU with the [dedicated procedure](OBSERVATORY-HARDWARE.md). First split pre-copy timing around opaque terrain or hulls, lighting, clouds and transparent effects at identical ticks. Test whether reducing overdraw or redundant submissions helps. Then compare the existing copy and a reused render target at equivalent sampling and antialiasing. Accept changes only after matching the image, silhouettes, depth, HUD order, disposal and authoritative trace. Compare draw and material counts before subdividing large instance batches. Preserve all profiles, clip distances, mission logic, visual effects and the 120 Hz tick. If elapsed queries are absent, distinguish pending commands, host submission stalls and process CPU time. Obtain a hardware trace before attributing a slowdown to GPU saturation.

## FV-008 · The Spectacle

**Keep the historical failure.** Corporate Sovereignty delivered [19 frames in 15.8994 seconds](../evidence/fv-007/candidate-1080.json) on SwiftShader. That is 1.195 FPS at 1920 × 1080 High against a 60 FPS goal. The [seven Retro fleet observations](CORPORATE-SOVEREIGNTY-CHECKPOINTS.md) also missed the target. Earlier results stand independently of subsequent replays. Hardware endurance, dedicated GPU and physical controller measurements remain outstanding.

FV-008 performance records belong under `evidence/fv-008/performance/`. Keep local repetitions outside the tracked evidence. Use both verified offline ZIPs, the same Chromium executable and the same machine. Run them serially with all other trials stopped. The Living World workload launches the Great Rift on seed 49619 in chase view at 155 m/s. Keep the 2-second warm-up, 15-second observation request, 1920 × 1080 High drawing buffer and 60 FPS criterion.

```bash
set -euo pipefail
mkdir -p dist/checks/performance
CHROME="$(command -v chromium || command -v google-chrome || command -v chromium-browser)"
pilot=(uv run --no-project --with playwright==1.62.0 python)
for edition in 7 8; do
  game="Free-Vector-v0.$edition.0-Offline.zip"
  (cd dist && sha256sum -c "../evidence/fv-00$edition/$game.sha256")
  "${pilot[@]}" scripts/benchmark.py "dist/$game" --chromium "$CHROME" \
    --living --software --seconds 15 --output "dist/checks/performance/fv-00$edition.json"
done
```

Interpret a capture status separately from `mean60Fps`. Compare wall time, intervals, tail latencies, FPS and ticks per second. The existing catch-up ceiling means a slow renderer can traverse fewer ticks during the same wall interval. Use the [matched scene exposures](SPECTACLE-SHOWCASE.md) for comparisons at identical simulation ticks. A single frame that includes compilation and readback cannot establish a sustained rate.

Compare draw calls, triangles, active particles, fragments, lamp counts, audio voices and available texture and heap observations alongside the timing records. A retained pool can keep its storage after a quality downgrade. Check repeated scene changes for continued growth and inspect disposal separately. See the [ship](SPECTACLE-SHIPS.md), [environment](SPECTACLE-ENVIRONMENTS.md) and [destruction](SPECTACLE-DESTRUCTION.md) budgets. WebGL and JavaScript counters cannot measure total driver memory.

Use `bun scripts/spectacle-traces.js > dist/spectacle-traces.json` to compare 1,000 seeded histories against a simulation run without the observers. The [four fixed profiles, audio disabled, particles disabled and changing settings](SPECTACLE-INVARIANT.md) use the same admitted tick inputs. This command measures deterministic state equivalence. For a physical hardware run use the separate [owner procedure](../GETTING_STARTED.md#owner-benchmark-and-flight-review).

## Read the flight counters

Append `?stats=1` to the extracted page address or visit [the local instrumented page](http://localhost:8000/?stats=1) after starting the server. [Flight lab](FLIGHT-LAB.md) also enables the panel. Launch any flight. Each screen change clears the measurement window. Ordinary play creates no diagnostic panel.

- FPS and mean frame time use elapsed animation time over windows of at least 250 ms. Tick time covers the fixed-step loop, input sampling and event dispatch. A low tick rate can indicate the 250 ms catch-up limit.
- Calls and triangles cover the scene and active finishing pass, including the sky, particles where applicable, visible terrain and water. The triangle count measures primitives submitted after object culling. It cannot measure fragments hidden by other surfaces.
- The map count comes from Three.js. Estimated bytes sum distinct scene RGBA8 material maps and shader textures, including generated mip levels even for hidden meshes. The Spectacle also counts the colour copy when the finishing pass is active. These estimates exclude driver allocations, the default framebuffer and CPU copies.
- Tile counts separate active, coarse and staged chunks. Coarse tiles are a subset of active tiles. Terrain memory counts position, normal, exposure, biome and index buffers for active and staged geometry. Water reuses those buffers.
- Stream time is the most recent window change. The peak excludes first construction. The cache line shows occupied slots and the cumulative knot hit fraction. The 4 MiB limit applies to stored knot values. Table objects and metadata have additional overhead.

## Reproduce the FV-002 CPU trial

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

### Executed FV-008 software observations

Both builds ran at the original 1920 × 1080 High setting under Chromium 151.0.7922.34 and SwiftShader on an Intel Xeon Platinum 8573C. The [comparison](../evidence/fv-008/performance/comparison.json) retains both replays of the older build. A static gallery decode may overlap the first run. Its exact overlap with the measured RAF window is unknown, so use the later isolated repeat for comparison.

| Same-host build | Intervals | Seconds | Mean interval | FPS | 60 FPS |
| --- | ---: | ---: | ---: | ---: | --- |
| [FV-007, first observation](../evidence/fv-008/performance/baseline-1080.json) | 20 | 16.0994 | 804.97 ms | 1.242 | FAIL |
| [FV-007, isolated repeat](../evidence/fv-008/performance/baseline-1080-repeat.json) | 11 | 15.4161 | 1,401.46 ms | 0.714 | FAIL |
| [FV-008](../evidence/fv-008/performance/candidate-1080.json) | 8 | 16.7994 | 2,099.93 ms | 0.476 | FAIL |

Mean interval rose by 698.46 ms against the isolated repeat. The variation between baseline runs and the different tick windows limit how precisely we can attribute that increase. The first FV-008 sample reported five more draw calls and 247 more triangles. The estimated texture increase of 8,622,080 bytes comprises 8,294,400 bytes of framebuffer copy, 262,144 bytes of hull sheet and 65,536 bytes of weather field. Environment instances moved from 101 to 103, transient particles from 0 to 20 and one-shot voices from 0 to 5 with 17 loops. The baseline did not expose equivalent counters.

The [seven Retro Academy runs](../evidence/fv-008/performance/fleet-performance.json) measured 3.323–8.889 FPS. Each failed the 60 FPS goal. Renderer geometry and texture counts returned to their original values after each departure and recovery. Reported JS heap changes ranged from −11,131,876 to +10,368,700 bytes without forced collection. This short observation cannot certify heap stability. Dedicated GPU performance, physical controls and endurance remain open.

## Measure the portable game

Use a trusted build, Bun 1.4.5, Python Playwright 1.62.0 and a locally installed Chromium. Run the following commands from the FV-003 repository in one shell. The first use of uv may need to fetch the test dependency. The game itself runs from an isolated local file with browser networking disabled. The script checks the portable member list, size and hashes before opening the HTML. The inner manifest alone cannot authenticate a downloaded game.

### Prepare the packages

If you already have the reviewed FV-002 archive, place it in `dist` and skip the two worktree commands. Otherwise recreate it from the merge. The checksum check must print OK.

```sh
mkdir -p dist
git worktree add --detach ../baseline002 f104b57f3f3e0be3e9145b2e8605d76c63700bc0
uv run --no-project python ../baseline002/scripts/package_offline.py --output dist
(cd dist && sha256sum -c ../evidence/fv-002/Free-Vector-v0.2.0-Offline.zip.sha256)
uv run --no-project python scripts/package_offline.py
BASE=dist/Free-Vector-v0.2.0-Offline.zip
ZIP=dist/Free-Vector-v0.3.0-Offline.zip
uv run --no-project python scripts/package_offline.py --verify "$ZIP"
CHROME="$(command -v chromium || command -v google-chrome || command -v chromium-browser)"
run_fv_benchmark() {
  uv run --no-project --with playwright==1.62.0 python scripts/benchmark.py \
    --chromium "$CHROME" --seconds 15 "$@"
}
```

### Owner hardware run

Use the same browser, driver and power settings for each trial. Close other intensive applications. Keep the window visible and leave the controls untouched. On Linux, record the driver and selected GPU alongside the JSON results.

```sh
nvidia-smi --query-gpu=name,driver_version --format=csv > dist/gpu-driver.csv
run_fv_benchmark "$BASE" --expect-gpu 'RTX 5060 Ti' --output dist/fv002-gpu.json
run_fv_benchmark "$ZIP" --expect-gpu 'RTX 5060 Ti' --output dist/fv003-gpu.json
run_fv_benchmark "$ZIP" --expect-gpu 'RTX 5060 Ti' --combat --output dist/fv003-lab-gpu.json
run_fv_benchmark "$ZIP" --expect-gpu 'RTX 5060 Ti' --warzone --seconds 10 --output dist/fv003-warzone-gpu.json
```

The renderer check fails if Chromium reports a different GPU, redacts its name or falls back to a recognised software renderer. For a different machine use its renderer name. The owner's RTX 5060 Ti remains **NOT RUN** until measured.

### Matched software run

For the same software setup, point `CHROME` to Chrome for Testing 151.0.7922.34 headless shell. Run one capture at a time. SwiftShader executes on the CPU. Its results cannot predict physical GPU performance.

```sh
run_fv_benchmark "$BASE" --software --output dist/fv002-swiftshader.json
run_fv_benchmark "$ZIP" --software --output dist/fv003-swiftshader.json
run_fv_benchmark "$ZIP" --software --combat --output dist/fv003-lab-swiftshader.json
run_fv_benchmark "$ZIP" --software --warzone --seconds 10 --output dist/fv003-warzone-swiftshader.json
```

### Interpret the results

The [benchmark](../scripts/benchmark.py) checks a 1920 × 1080 drawing buffer at High, the chase camera, 155 m/s and the Great Rift on seed 49619. After two seconds of warm-up it measures 15 seconds of animation callbacks. Each run records the ZIP SHA-256, OS, CPU, browser version and WebGL renderer. Compare the two **Free Flight** reports directly. Free Flight explicitly selects **Peaceful** on builds that expose an encounter selector. This reproduces the FV-002 no-input flight without civilian or hostile traffic. The matched trial rejects a Free flight capture with ruleset 3. It samples renderer statistics only at the first and last callbacks. The [historical FV-002 result](../evidence/fv-002/benchmark.json) and [FV-001 rerun](../evidence/fv-002/baseline-benchmark.json) remain separate.

The optional **Weapons Laboratory** trial records a different workload. The range always uses Peaceful, so this trial also excludes live traffic and hostile AI. It selects 200 HP, holds Space from take-off through warm-up and capture, and follows the straight level approach at 425 m altitude. Each frame reads a copied flight report. Unexpected course changes, shield loss or departure from the flight screen fail the trial. `pulse.peakShots` counts the peak simultaneous projectiles visible in sampled simulation states. The newest surviving pulse per frame gives a launch tick from its remaining lifetime. The observed ticks are a lower bound. Nearby shots can land before the next frame. `damageSamples` pairs observation ticks with the first projector's remaining HP. A valid run requires at least two observed launches inside the sample, a decrease in HP and no gap above 60 simulation ticks between launch or damage observations, including both ends. This check can reject very short or severely stalled captures.

The **Warzone** trial flies Free flight on ruleset 3 without firing. It samples ten seconds to keep the measurement inside the opening encounter. Both snapshots must contain live patrols. The counters include aircraft, incoming projectiles, shield and hull. This workload has no FV-002 counterpart.

A **PASS** records a valid measurement. `mean60Fps` separately reports whether the observed mean reached 60 FPS. Review raw intervals, the nearest-rank p95 and p99, worst frame, tick throughput and streaming deltas. The 250 ms catch-up limit means two wall-clock trials can cover different tick ranges. Browser callback timing cannot establish GPU execution time, monitor scanout or handling quality. Control feel remains **OWNER VALIDATION REQUIRED**.

## FV-004 · flight pacing and frame delivery

See [pacing](PACING.md) for sightlines, first fire, encounters and completion. See the [review table](../evidence/fv-004/README.md) for serial frame measurements. The previous sections describe historical builds.

From the repository root, with the approved v0.3.0 archive under dist alongside v0.4.0, reproduce the flight sequence using the Python Playwright environment from [Getting Started](../GETTING_STARTED.md). Supply the local path to a Chromium executable in CHROME. Allow each process to finish before the next run.

```bash
observe_flight() {
  local edition=$1 trial=$2
  shift 2
  "${pilot[@]}" scripts/benchmark.py "dist/Free-Vector-v0.$edition.0-Offline.zip" \
    --software --seconds 15 --chromium "$CHROME" --output "dist/checks/$trial.json" "$@"
}
observe_flight 3 baseline-benchmark
observe_flight 4 benchmark
observe_flight 4 frontier-benchmark --living
observe_flight 4 warzone-benchmark --warzone
observe_flight 4 combat-benchmark --combat
observe_flight 4 repeat-004
observe_flight 3 repeat-003
```

The repeat reverses the order of the two Peaceful flights. The Living World activity uses Frontier and all seven weapon slots. The Warzone switch selects the historical patrols. The combat switch holds Pulse on a practice target. In the software renderer a long frame can exceed the 250 ms debt cap. Both frame intervals and ticks per elapsed second matter. Use the hardware commands for local observations.

## FV-004B · Atmospheric flight

The [atmospheric measurements](../evidence/fv-004b/README.md) use the same serial 15-second 1080p High procedure. The ordinary trial explicitly selects legacy Peaceful to keep ruleset 2. The Living World trial launches the ruleset 5 default Frontier on the surface with fixed FV-004 handling. These are separate workloads. The latter includes the offscreen volume pass and traffic. See the [pacing measurements](VERTICAL-PACING.md) for the high-altitude trials in simulation time. Hardware results require the [local benchmark](../GETTING_STARTED.md#owner-benchmark-and-flight-review).

```bash
"${pilot[@]}" scripts/benchmark.py "$ZIP" --software --seconds 15 --chromium "$CHROME" --output dist/checks/benchmark.json
"${pilot[@]}" scripts/benchmark.py "$ZIP" --software --seconds 15 --chromium "$CHROME" --living --output dist/checks/frontier-benchmark.json
```
