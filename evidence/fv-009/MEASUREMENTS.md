# FV-009 · Measured software performance

Measured source `82406aaa1ff4aa83b16fe71b368ff2cb154acc38`, tree `f8b452d1fd046e015e08c389d789d5c891d97f6a`. Packaged SHA-256 `509efc6f63088f729ef2f56ab5433fa805d4985770ced94d62fd9fa053701edf`. Debian GNU/Linux 13 (trixie), INTEL(R) XEON(R) PLATINUM 8573C, Chromium 151.0.7922.34, SwiftShader. Dedicated GPU, physical controls and all four endurance sessions remain **NOT RUN**.

Each row comes from a fresh browser. The reference viewport is 1920 × 1080 at DPR 1. Each recording requests two seconds of warm-up followed by fifteen seconds of measurement. Every interval counts through the first callback at or beyond the cutoff. See [the reports and raw observations](performance/) for the full precision and per-trial SHA-256 values.

## Three independent pairs per comparison

| Flight | Build | Instrumentation | Run 1 FPS | Run 2 | Run 3 | Mean | Median |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| atmosphere | FV-009 | full | 0.646 | 0.511 | 0.745 | 0.634 | 0.646 |
| atmosphere | FV-009 | minimal | 0.922 | 0.796 | 0.573 | 0.764 | 0.796 |
| living | FV-008 | legacy | 1.362 | 0.470 | 1.000 | 0.944 | 1.000 |
| living | FV-009 | legacy | 0.383 | 0.654 | 0.634 | 0.557 | 0.634 |

| Change | Trial | Mean frame time change (ms) | FPS change |
| --- | ---: | ---: | ---: |
| FV-008 → FV-009 | 1 | +1880.13 | -0.980 |
| FV-008 → FV-009 | 2 | -598.31 | +0.184 |
| FV-008 → FV-009 | 3 | +576.63 | -0.366 |
| minimal → full | 1 | +463.79 | -0.276 |
| minimal → full | 2 | +699.27 | -0.284 |
| minimal → full | 3 | -402.76 | +0.172 |

## Four fixed tiers

Mean FPS with the individual 60 FPS verdict. There is one matrix observation per cell. Retro uses 568 × 320, Classic 1280 × 720, High and Ultra 1920 × 1080. The separate paired series above uses High throughout.

| Plan | Retro | Classic | High | Ultra |
| --- | ---: | ---: | ---: | ---: |
| atmosphere | [5.907 FAIL](performance/trials/0026.json) | [1.944 FAIL](performance/trials/0028.json) | [0.783 FAIL](performance/trials/0012.json) | [0.461 FAIL](performance/trials/0030.json) |
| terrain | [6.997 FAIL](performance/trials/0032.json) | [2.188 FAIL](performance/trials/0044.json) | [0.769 FAIL](performance/trials/0013.json) | [0.638 FAIL](performance/trials/0056.json) |
| speed | [8.875 FAIL](performance/trials/0033.json) | [2.473 FAIL](performance/trials/0045.json) | [1.077 FAIL](performance/trials/0014.json) | [0.779 FAIL](performance/trials/0057.json) |
| tunnel | [4.795 FAIL](performance/trials/0034.json) | [1.622 FAIL](performance/trials/0046.json) | [0.770 FAIL](performance/trials/0015.json) | [0.665 FAIL](performance/trials/0058.json) |
| fighter | [18.913 FAIL](performance/trials/0035.json) | [3.353 FAIL](performance/trials/0047.json) | [1.826 FAIL](performance/trials/0016.json) | [2.037 FAIL](performance/trials/0059.json) |
| fleet | [10.855 FAIL](performance/trials/0027.json) | [3.557 FAIL](performance/trials/0029.json) | [1.365 FAIL](performance/trials/0017.json) | [0.737 FAIL](performance/trials/0031.json) |
| destruction | [12.187 FAIL](performance/trials/0036.json) | [3.036 FAIL](performance/trials/0048.json) | [1.479 FAIL](performance/trials/0018.json) | [1.327 FAIL](performance/trials/0060.json) |
| carrier | [19.137 FAIL](performance/trials/0037.json) | [3.845 FAIL](performance/trials/0049.json) | [1.726 FAIL](performance/trials/0019.json) | [1.818 FAIL](performance/trials/0061.json) |
| station | [17.011 FAIL](performance/trials/0038.json) | [3.498 FAIL](performance/trials/0050.json) | [1.279 FAIL](performance/trials/0020.json) | [1.375 FAIL](performance/trials/0062.json) |
| surface-mining | [11.907 FAIL](performance/trials/0039.json) | [2.583 FAIL](performance/trials/0051.json) | [1.049 FAIL](performance/trials/0021.json) | [0.917 FAIL](performance/trials/0063.json) |
| mining | [13.570 FAIL](performance/trials/0040.json) | [3.858 FAIL](performance/trials/0052.json) | [1.530 FAIL](performance/trials/0022.json) | [1.712 FAIL](performance/trials/0064.json) |
| jump | [23.349 FAIL](performance/trials/0041.json) | [7.161 FAIL](performance/trials/0053.json) | [2.552 FAIL](performance/trials/0023.json) | [2.508 FAIL](performance/trials/0065.json) |
| campaign | [12.226 FAIL](performance/trials/0042.json) | [3.322 FAIL](performance/trials/0054.json) | [1.797 FAIL](performance/trials/0024.json) | [1.591 FAIL](performance/trials/0066.json) |
| transitions | [6.549 FAIL](performance/trials/0043.json) | [2.416 FAIL](performance/trials/0055.json) | [0.756 FAIL](performance/trials/0025.json) | [1.572 FAIL](performance/trials/0067.json) |

## High frame pacing

Frame times and percentile ranks use milliseconds. The lows are FPS. A flight can hit the wall-time cutoff before finishing its plan. The last column counts completed plans including warm-up.

| Plan | Frames | Mean | Median | P95 | P99 | Max | 1% low | 0.1% low | Ticks/s | Clamps | Plans |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| atmosphere | 12 | 1276.34 | 1066.70 | 2666.60 | 2666.60 | 2666.60 | 0.38 | 0.38 | 19.78 | 10 | 0 |
| terrain | 12 | 1299.95 | 1166.60 | 2299.90 | 2299.90 | 2299.90 | 0.43 | 0.43 | 21.80 | 11 | 0 |
| speed | 17 | 928.39 | 916.70 | 2083.20 | 2083.20 | 2083.20 | 0.48 | 0.48 | 29.40 | 14 | 0 |
| tunnel | 12 | 1298.56 | 1366.60 | 2883.20 | 2883.20 | 2883.20 | 0.35 | 0.35 | 23.10 | 12 | 0 |
| fighter | 28 | 547.60 | 583.20 | 1383.40 | 1766.60 | 1766.60 | 0.57 | 0.57 | 41.09 | 18 | 0 |
| fleet | 21 | 732.50 | 816.50 | 1816.60 | 3049.80 | 3049.80 | 0.33 | 0.33 | 32.63 | 14 | 0 |
| destruction | 23 | 676.06 | 716.60 | 1816.50 | 1966.60 | 1966.60 | 0.51 | 0.51 | 34.34 | 14 | 0 |
| carrier | 26 | 579.47 | 583.40 | 1233.30 | 1766.60 | 1766.60 | 0.57 | 0.57 | 38.76 | 17 | 0 |
| station | 20 | 781.64 | 533.30 | 1766.60 | 2016.70 | 2016.70 | 0.50 | 0.50 | 33.14 | 17 | 0 |
| surface-mining | 17 | 952.90 | 683.30 | 3299.90 | 3299.90 | 3299.90 | 0.30 | 0.30 | 23.40 | 12 | 0 |
| mining | 23 | 653.60 | 566.50 | 1566.60 | 2866.60 | 2866.60 | 0.35 | 0.35 | 36.99 | 17 | 0 |
| jump | 39 | 391.86 | 350.00 | 866.60 | 883.30 | 883.30 | 1.13 | 1.13 | 68.97 | 30 | 0 |
| campaign | 28 | 556.52 | 649.90 | 1333.20 | 1349.80 | 1349.80 | 0.74 | 0.74 | 44.41 | 18 | 0 |
| transitions | 12 | 1322.17 | 1116.60 | 2949.90 | 2949.90 | 2949.90 | 0.34 | 0.34 | 20.61 | 10 | 0 |

## High resource and submission observations

Draws, triangles, geometries, textures, particles and active voices are measured maxima. CPU stage and elapsed-query means use their own sample counts in milliseconds. An unavailable or pending query is excluded. A dash denotes an unavailable value. The memory columns show sampled JS heap and the largest single process RSS in MiB. These are different quantities and neither represents total GPU memory.

| Plan | Draws | Triangles | Geom. | Tex. | Particles | Voices | Tick | Audio | Draw stage | Query | n | JS | RSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| atmosphere | 130 | 118218 | 83 | 16 | 44 | 5 | 0.092 | 0.011 | 216.917 | — | 0 | 19.8 | 342.1 |
| terrain | 129 | 133232 | 80 | 15 | 0 | 0 | 0.013 | 0.004 | 6.600 | — | 0 | 13.8 | 330.9 |
| speed | 135 | 113627 | 98 | 15 | 0 | 0 | 0.016 | 0.005 | 6.124 | — | 0 | 15.4 | 341.6 |
| tunnel | 119 | 102635 | 101 | 16 | 0 | 3 | 0.194 | 0.015 | 12.942 | — | 0 | 20.8 | 353.3 |
| fighter | 34 | 12662 | 93 | 18 | 158 | 13 | 0.099 | 0.026 | 2.793 | 639.30 | 7 | 19.8 | 358.4 |
| fleet | 99 | 64290 | 120 | 30 | 238 | 19 | 0.534 | 0.040 | 5.890 | 925.44 | 4 | 23.1 | 332.7 |
| destruction | 82 | 61392 | 115 | 26 | 238 | 20 | 0.463 | 0.071 | 8.248 | 742.53 | 6 | 25.2 | 351.1 |
| carrier | 28 | 4408 | 87 | 18 | 0 | 1 | 0.051 | 0.005 | 2.285 | 618.35 | 4 | 18.6 | 352.7 |
| station | 40 | 13548 | 30 | 10 | 8 | 2 | 0.208 | 0.011 | 246.005 | — | 0 | 19.3 | 342.0 |
| surface-mining | 56 | 24073 | 40 | 16 | 22 | 2 | 0.067 | 0.009 | 454.047 | — | 0 | 23.1 | 367.1 |
| mining | 71 | 16104 | 41 | 10 | 19 | 2 | 0.096 | 0.005 | 84.096 | 526.99 | 2 | 26.6 | 366.0 |
| jump | 32 | 14665 | 89 | 16 | 0 | 1 | 0.019 | 0.006 | 2.195 | 332.21 | 8 | 15.3 | 334.2 |
| campaign | 33 | 14438 | 90 | 24 | 0 | 1 | 0.039 | 0.008 | 2.396 | 704.50 | 5 | 17.0 | 352.8 |
| transitions | 142 | 98905 | 112 | 19 | 0 | 0 | 0.068 | 0.005 | 10.783 | — | 0 | 24.0 | 365.5 |

## Controlled High frame cost

Each matched pair uses the same camera, commands, 49619 seed and simulation tick. The externally controlled clock advances thirty simulation ticks per draw. An additional full RGBA readback drains queued work. Each table entry is the median of three independent browser repetitions. Serial elapsed time includes stepping, submission and readback. Split query results are command stream measurements under SwiftShader. They cannot be added to host timings or converted into a gameplay FPS claim.

| Plan | Tick | Build | Serial ms | Before copy ms | Copy ms | After copy ms | Valid queries (sets) |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| sunrise | 30 | FV-008 | 2367.10 | 1437.235 | 9.773 | 86.699 | 3 |
| sunrise | 30 | FV-009 | 2504.10 | 1689.932 | 10.449 | 94.023 | 3 |
| sunrise | 60 | FV-008 | 1428.90 | 1301.444 | 9.840 | 80.226 | 3 |
| sunrise | 60 | FV-009 | 1473.60 | 1337.251 | 8.506 | 65.367 | 3 |
| sunrise | 90 | FV-008 | 1484.70 | 1361.757 | 5.116 | 85.132 | 3 |
| sunrise | 90 | FV-009 | 1443.00 | 1330.594 | 4.797 | 78.527 | 3 |
| destruction | 30 | FV-008 | 4005.80 | 1671.603 | 7.125 | 95.405 | 3 |
| destruction | 30 | FV-009 | 4346.50 | 1686.454 | 7.951 | 101.757 | 3 |
| destruction | 60 | FV-008 | 1639.30 | 1392.427 | 5.322 | 90.408 | 3 |
| destruction | 60 | FV-009 | 1575.60 | 1369.763 | 4.656 | 77.036 | 3 |
| destruction | 90 | FV-008 | 1399.00 | 1258.959 | 4.644 | 71.934 | 3 |
| destruction | 90 | FV-009 | 1419.90 | 1283.183 | 4.570 | 75.376 | 3 |

**18/18** paired colour buffers had identical SHA-256 values. See [the individual readbacks and query results](render.json).

## Scope of the results

56/56 fixed-tier observations and 12/12 paired observations missed the 60 FPS target. Every failure remains in the evidence. The [controlled voyage](voyage.json) independently exercises operations that late frames can miss. See [interpretation and limitations](../../docs/PERFORMANCE.md).
