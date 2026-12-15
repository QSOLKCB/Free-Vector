# FV-010 · Measured software performance

Measured source `0d7e450c41de560b8fa43332f33d7f508ad024f8`, tree `21e99916877073d92f143b3cddddefd63bf92529`. Packaged SHA-256 `9863a4d55ecc1c6776da606fe411aa5778a28fb415c0720146b076f210608dfe`. Debian GNU/Linux 13 (trixie), INTEL(R) XEON(R) PLATINUM 8573C, Chromium 151.0.7922.34, SwiftShader. Dedicated GPU, physical controls and all four endurance sessions remain **NOT RUN**.

Each row comes from a fresh browser. The reference viewport is 1920 × 1080 at DPR 1. Each recording requests two seconds of warm-up followed by fifteen seconds of measurement. Every interval counts through the first callback at or beyond the cutoff. See [the reports and raw observations](performance/) for the full precision and per-trial SHA-256 values.

Each non-legacy capture verifies the measured background voice limit for its tier. See the [superseded series](../fv-009/first-run/MEASUREMENTS.md) for the earlier mixer defect.

## Three independent pairs per comparison

| Flight | Build | Instrumentation | Run 1 FPS | Run 2 | Run 3 | Mean | Median |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| atmosphere | FV-010 | full | 0.571 | 0.659 | 0.699 | 0.643 | 0.659 |
| atmosphere | FV-010 | minimal | 0.941 | 0.944 | 0.931 | 0.939 | 0.941 |
| living | FV-009 | legacy | 1.139 | 0.407 | 0.561 | 0.703 | 0.561 |
| living | FV-010 | legacy | 0.426 | 0.470 | 0.431 | 0.442 | 0.431 |

| Change | Trial | Mean frame time change (ms) | FPS change |
| --- | ---: | ---: | ---: |
| FV-009 → FV-010 | 1 | +1468.47 | -0.713 |
| FV-009 → FV-010 | 2 | -326.37 | +0.062 |
| FV-009 → FV-010 | 3 | +538.49 | -0.130 |
| minimal → full | 1 | +687.48 | -0.370 |
| minimal → full | 2 | +457.27 | -0.285 |
| minimal → full | 3 | +356.48 | -0.232 |

## Four fixed tiers

Mean FPS with the individual 60 FPS verdict. Each measured cell represents one run. **NOT RUN** marks an unsampled tier. Retro uses 568 × 320, Classic 1280 × 720, High and Ultra 1920 × 1080. The separate paired series above uses High throughout.

| Plan | Retro | Classic | High | Ultra |
| --- | ---: | ---: | ---: | ---: |
| atmosphere | [5.689 FAIL](performance/trials/0026.json) | [1.572 FAIL](performance/trials/0028.json) | [0.462 FAIL](performance/trials/0012.json) | [0.491 FAIL](performance/trials/0030.json) |
| terrain | **NOT RUN** | **NOT RUN** | [0.832 FAIL](performance/trials/0013.json) | **NOT RUN** |
| speed | **NOT RUN** | **NOT RUN** | [0.897 FAIL](performance/trials/0014.json) | **NOT RUN** |
| tunnel | **NOT RUN** | **NOT RUN** | [0.690 FAIL](performance/trials/0015.json) | **NOT RUN** |
| fighter | **NOT RUN** | **NOT RUN** | [2.064 FAIL](performance/trials/0016.json) | **NOT RUN** |
| fleet | [9.292 FAIL](performance/trials/0027.json) | [2.697 FAIL](performance/trials/0029.json) | [1.078 FAIL](performance/trials/0017.json) | [1.075 FAIL](performance/trials/0031.json) |
| destruction | **NOT RUN** | **NOT RUN** | [1.235 FAIL](performance/trials/0018.json) | **NOT RUN** |
| carrier | **NOT RUN** | **NOT RUN** | [1.271 FAIL](performance/trials/0019.json) | **NOT RUN** |
| station | **NOT RUN** | **NOT RUN** | [1.382 FAIL](performance/trials/0020.json) | **NOT RUN** |
| surface-mining | **NOT RUN** | **NOT RUN** | [0.866 FAIL](performance/trials/0021.json) | **NOT RUN** |
| mining | **NOT RUN** | **NOT RUN** | [1.386 FAIL](performance/trials/0022.json) | **NOT RUN** |
| jump | **NOT RUN** | **NOT RUN** | [2.169 FAIL](performance/trials/0023.json) | **NOT RUN** |
| campaign | **NOT RUN** | **NOT RUN** | [1.441 FAIL](performance/trials/0024.json) | **NOT RUN** |
| transitions | **NOT RUN** | **NOT RUN** | [1.174 FAIL](performance/trials/0025.json) | **NOT RUN** |

## High frame pacing

Frame times and percentile ranks use milliseconds. The lows are FPS. A flight can hit the wall-time cutoff before finishing its plan. The last column counts completed plans including warm-up.

| Plan | Frames | Mean | Median | P95 | P99 | Max | 1% low | 0.1% low | Ticks/s | Clamps | Plans |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| atmosphere | 8 | 2162.41 | 1300.00 | 6049.70 | 6049.70 | 6049.70 | 0.17 | 0.17 | 13.87 | 8 | 0 |
| terrain | 13 | 1202.52 | 1200.00 | 2733.30 | 2733.30 | 2733.30 | 0.37 | 0.37 | 22.52 | 11 | 0 |
| speed | 14 | 1114.24 | 1016.60 | 2083.20 | 2083.20 | 2083.20 | 0.48 | 0.48 | 25.77 | 13 | 0 |
| tunnel | 11 | 1448.43 | 1716.60 | 2899.80 | 2899.80 | 2899.80 | 0.34 | 0.34 | 18.39 | 9 | 0 |
| fighter | 31 | 484.39 | 383.30 | 1316.70 | 1683.30 | 1683.30 | 0.59 | 0.59 | 40.36 | 16 | 0 |
| fleet | 17 | 927.42 | 1000.00 | 2483.20 | 2483.20 | 2483.20 | 0.40 | 0.40 | 25.69 | 11 | 0 |
| destruction | 19 | 809.61 | 733.30 | 1849.90 | 1849.90 | 1849.90 | 0.54 | 0.54 | 31.92 | 15 | 0 |
| carrier | 20 | 786.63 | 683.30 | 1433.30 | 2450.00 | 2450.00 | 0.41 | 0.41 | 32.29 | 14 | 0 |
| station | 22 | 723.45 | 500.10 | 1949.90 | 2249.90 | 2249.90 | 0.44 | 0.44 | 27.52 | 14 | 0 |
| surface-mining | 13 | 1155.08 | 849.90 | 2449.90 | 2449.90 | 2449.90 | 0.41 | 0.41 | 22.91 | 11 | 0 |
| mining | 21 | 721.40 | 566.70 | 2116.60 | 2916.50 | 2916.50 | 0.34 | 0.34 | 29.70 | 14 | 0 |
| jump | 33 | 461.09 | 366.70 | 950.00 | 1866.50 | 1866.50 | 0.54 | 0.54 | 60.59 | 29 | 0 |
| campaign | 22 | 693.91 | 733.30 | 1366.60 | 1966.60 | 1966.60 | 0.51 | 0.51 | 37.67 | 15 | 0 |
| transitions | 18 | 851.82 | 933.30 | 2099.90 | 2099.90 | 2099.90 | 0.48 | 0.48 | 30.52 | 14 | 0 |

## High resource and submission observations

Draws, triangles, geometries, textures, particles and active voices are measured maxima. CPU stage and elapsed-query means use their own sample counts in milliseconds. An unavailable or pending query is excluded. A dash denotes an unavailable value. The memory columns show sampled JS heap and the largest single process RSS in MiB. These are different quantities and neither represents total GPU memory.

| Plan | Draws | Triangles | Geom. | Tex. | Particles | Voices | Tick | Audio | Draw stage | Query | n | JS | RSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| atmosphere | 129 | 117516 | 82 | 15 | 20 | 5 | 0.183 | 0.013 | 762.187 | — | 0 | 16.8 | 353.6 |
| terrain | 127 | 129140 | 80 | 15 | 0 | 0 | 0.015 | 0.004 | 4.985 | — | 0 | 13.7 | 338.2 |
| speed | 133 | 110187 | 85 | 15 | 0 | 0 | 0.017 | 0.005 | 7.114 | — | 0 | 16.0 | 347.8 |
| tunnel | 119 | 102635 | 101 | 16 | 0 | 3 | 0.165 | 0.036 | 7.491 | — | 0 | 24.6 | 353.5 |
| fighter | 51 | 13338 | 97 | 22 | 158 | 13 | 0.092 | 0.027 | 2.919 | 663.13 | 8 | 17.1 | 345.7 |
| fleet | 81 | 64290 | 114 | 26 | 238 | 18 | 0.604 | 0.056 | 8.153 | 1042.83 | 1 | 18.1 | 347.4 |
| destruction | 82 | 68192 | 115 | 26 | 244 | 20 | 0.524 | 0.088 | 8.521 | 829.14 | 2 | 22.9 | 338.2 |
| carrier | 28 | 4408 | 87 | 18 | 0 | 1 | 0.046 | 0.005 | 2.850 | — | 0 | 17.4 | 353.6 |
| station | 40 | 13510 | 30 | 10 | 8 | 3 | 0.167 | 0.023 | 254.123 | — | 0 | 17.4 | 344.9 |
| surface-mining | 56 | 24071 | 40 | 16 | 22 | 2 | 0.082 | 0.008 | 431.315 | — | 0 | 26.3 | 382.6 |
| mining | 71 | 16104 | 41 | 10 | 19 | 2 | 0.073 | 0.009 | 224.586 | 573.91 | 2 | 27.2 | 343.7 |
| jump | 32 | 14665 | 89 | 16 | 0 | 1 | 0.029 | 0.010 | 2.727 | 342.32 | 8 | 15.7 | 332.6 |
| campaign | 33 | 14438 | 90 | 24 | 0 | 1 | 0.074 | 0.012 | 3.859 | 749.36 | 2 | 16.3 | 343.5 |
| transitions | 142 | 98907 | 126 | 19 | 0 | 0 | 0.099 | 0.006 | 9.806 | — | 0 | 24.2 | 380.7 |

## Controlled High frame cost

Each matched pair uses the same camera, commands, 49619 seed and simulation tick. The externally controlled clock advances thirty simulation ticks per draw. An additional full RGBA readback drains queued work. Each table entry is the median of three independent browser repetitions. Serial elapsed time includes stepping, submission and readback. Split query results are command stream measurements under SwiftShader. They cannot be added to host timings or converted into a gameplay FPS claim.

| Plan | Tick | Build | Serial ms | Before copy ms | Copy ms | After copy ms | Valid queries (sets) |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| sunrise | 30 | FV-009 | 2712.80 | 1578.319 | 9.706 | 96.046 | 3 |
| sunrise | 30 | FV-010 | 2641.30 | 1748.109 | 10.507 | 95.583 | 3 |
| sunrise | 60 | FV-009 | 1679.60 | 1546.749 | 8.056 | 84.851 | 3 |
| sunrise | 60 | FV-010 | 1624.00 | 1500.871 | 7.560 | 74.370 | 3 |
| sunrise | 90 | FV-009 | 1584.20 | 1454.010 | 4.439 | 84.669 | 3 |
| sunrise | 90 | FV-010 | 1565.10 | 1394.431 | 7.769 | 79.870 | 3 |
| destruction | 30 | FV-009 | 4096.70 | 1871.447 | 7.568 | 100.257 | 3 |
| destruction | 30 | FV-010 | 4399.20 | 1850.803 | 6.904 | 97.224 | 3 |
| destruction | 60 | FV-009 | 1637.60 | 1408.333 | 5.155 | 92.061 | 3 |
| destruction | 60 | FV-010 | 1685.30 | 1437.940 | 5.126 | 73.352 | 3 |
| destruction | 90 | FV-009 | 1606.30 | 1448.551 | 5.337 | 85.730 | 3 |
| destruction | 90 | FV-010 | 1509.80 | 1286.605 | 4.909 | 91.432 | 3 |

**18/18** paired colour buffers had identical SHA-256 values. See [the individual readbacks and query results](render.json).

## Scope of the results

20/20 fixed-tier observations and 12/12 paired observations missed the 60 FPS target. Every failure remains in the evidence. The [controlled voyage](cycles.json) independently exercises operations that late frames can miss. See [interpretation and limitations](../../docs/PERFORMANCE.md).
