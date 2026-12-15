# FV-009 · Measured software performance

Measured source `35b6e53499ef69dbfdadfa2b4887facb1ba3942b`, tree `08575600a56843905b4365b8a4f3a74cc8ac9b8f`. Packaged SHA-256 `8c31ae5ffaa435d0aee188bea00bb603fadcba733eeb6dcb3267345fa071ac05`. Debian GNU/Linux 13 (trixie), INTEL(R) XEON(R) PLATINUM 8573C, Chromium 151.0.7922.34, SwiftShader. Dedicated GPU, physical controls and all four endurance sessions remain **NOT RUN**.

Each row comes from a fresh browser. The reference viewport is 1920 × 1080 at DPR 1. Each recording requests two seconds of warm-up followed by fifteen seconds of measurement. Every interval counts through the first callback at or beyond the cutoff. See [the reports and raw observations](performance/) for the full precision and per-trial SHA-256 values.

Each non-legacy capture verifies the measured background voice limit for its tier. See the [superseded series](first-run/MEASUREMENTS.md) for the earlier mixer defect.

## Three independent pairs per comparison

| Flight | Build | Instrumentation | Run 1 FPS | Run 2 | Run 3 | Mean | Median |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| atmosphere | FV-009 | full | 0.677 | 0.522 | 0.729 | 0.643 | 0.677 |
| atmosphere | FV-009 | minimal | 0.997 | 0.995 | 0.786 | 0.926 | 0.995 |
| living | FV-008 | legacy | 0.559 | 0.466 | 0.558 | 0.528 | 0.558 |
| living | FV-009 | legacy | 0.736 | 0.537 | 0.531 | 0.601 | 0.537 |

| Change | Trial | Mean frame time change (ms) | FPS change |
| --- | ---: | ---: | ---: |
| FV-008 → FV-009 | 1 | -430.54 | +0.177 |
| FV-008 → FV-009 | 2 | -282.25 | +0.071 |
| FV-008 → FV-009 | 3 | +90.73 | -0.027 |
| minimal → full | 1 | +473.92 | -0.320 |
| minimal → full | 2 | +909.00 | -0.472 |
| minimal → full | 3 | +100.50 | -0.058 |

## Four fixed tiers

Mean FPS with the individual 60 FPS verdict. There is one matrix observation per cell. Retro uses 568 × 320, Classic 1280 × 720, High and Ultra 1920 × 1080. The separate paired series above uses High throughout.

| Plan | Retro | Classic | High | Ultra |
| --- | ---: | ---: | ---: | ---: |
| atmosphere | [6.146 FAIL](performance/trials/0026.json) | [1.782 FAIL](performance/trials/0028.json) | [0.524 FAIL](performance/trials/0012.json) | [0.438 FAIL](performance/trials/0030.json) |
| terrain | [5.894 FAIL](performance/trials/0032.json) | [1.716 FAIL](performance/trials/0044.json) | [0.729 FAIL](performance/trials/0013.json) | [0.615 FAIL](performance/trials/0056.json) |
| speed | [9.845 FAIL](performance/trials/0033.json) | [2.426 FAIL](performance/trials/0045.json) | [0.819 FAIL](performance/trials/0014.json) | [0.834 FAIL](performance/trials/0057.json) |
| tunnel | [4.901 FAIL](performance/trials/0034.json) | [1.330 FAIL](performance/trials/0046.json) | [0.701 FAIL](performance/trials/0015.json) | [0.834 FAIL](performance/trials/0058.json) |
| fighter | [17.011 FAIL](performance/trials/0035.json) | [3.961 FAIL](performance/trials/0047.json) | [2.113 FAIL](performance/trials/0016.json) | [2.069 FAIL](performance/trials/0059.json) |
| fleet | [10.089 FAIL](performance/trials/0027.json) | [3.763 FAIL](performance/trials/0029.json) | [1.465 FAIL](performance/trials/0017.json) | [1.281 FAIL](performance/trials/0031.json) |
| destruction | [10.456 FAIL](performance/trials/0036.json) | [3.137 FAIL](performance/trials/0048.json) | [1.191 FAIL](performance/trials/0018.json) | [1.296 FAIL](performance/trials/0060.json) |
| carrier | [20.978 FAIL](performance/trials/0037.json) | [4.097 FAIL](performance/trials/0049.json) | [1.778 FAIL](performance/trials/0019.json) | [1.654 FAIL](performance/trials/0061.json) |
| station | [18.227 FAIL](performance/trials/0038.json) | [3.297 FAIL](performance/trials/0050.json) | [1.153 FAIL](performance/trials/0020.json) | [1.260 FAIL](performance/trials/0062.json) |
| surface-mining | [9.723 FAIL](performance/trials/0039.json) | [2.492 FAIL](performance/trials/0051.json) | [0.827 FAIL](performance/trials/0021.json) | [0.985 FAIL](performance/trials/0063.json) |
| mining | [15.499 FAIL](performance/trials/0040.json) | [3.763 FAIL](performance/trials/0052.json) | [1.486 FAIL](performance/trials/0022.json) | [1.567 FAIL](performance/trials/0064.json) |
| jump | [28.836 FAIL](performance/trials/0041.json) | [7.110 FAIL](performance/trials/0053.json) | [2.522 FAIL](performance/trials/0023.json) | [2.531 FAIL](performance/trials/0065.json) |
| campaign | [13.703 FAIL](performance/trials/0042.json) | [2.500 FAIL](performance/trials/0054.json) | [1.620 FAIL](performance/trials/0024.json) | [1.485 FAIL](performance/trials/0066.json) |
| transitions | [6.438 FAIL](performance/trials/0043.json) | [2.217 FAIL](performance/trials/0055.json) | [1.427 FAIL](performance/trials/0025.json) | [0.999 FAIL](performance/trials/0067.json) |

## High frame pacing

Frame times and percentile ranks use milliseconds. The lows are FPS. A flight can hit the wall-time cutoff before finishing its plan. The last column counts completed plans including warm-up.

| Plan | Frames | Mean | Median | P95 | P99 | Max | 1% low | 0.1% low | Ticks/s | Clamps | Plans |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| atmosphere | 10 | 1906.59 | 1133.30 | 7683.00 | 7683.00 | 7683.00 | 0.13 | 0.13 | 13.11 | 8 | 0 |
| terrain | 11 | 1371.15 | 1166.70 | 2349.90 | 2349.90 | 2349.90 | 0.43 | 0.43 | 20.55 | 10 | 0 |
| speed | 13 | 1221.75 | 966.70 | 2799.90 | 2799.90 | 2799.90 | 0.36 | 0.36 | 21.09 | 10 | 0 |
| tunnel | 11 | 1427.22 | 1433.30 | 3416.60 | 3416.60 | 3416.60 | 0.29 | 0.29 | 20.00 | 10 | 0 |
| fighter | 33 | 473.22 | 583.20 | 1333.30 | 1733.40 | 1733.40 | 0.58 | 0.58 | 46.23 | 20 | 0 |
| fleet | 23 | 682.59 | 849.90 | 1800.00 | 2116.60 | 2116.60 | 0.47 | 0.47 | 30.77 | 14 | 0 |
| destruction | 19 | 839.44 | 250.00 | 3183.20 | 3183.20 | 3183.20 | 0.31 | 0.31 | 22.57 | 9 | 0 |
| carrier | 28 | 562.48 | 616.60 | 1166.70 | 1183.40 | 1183.40 | 0.85 | 0.85 | 43.75 | 21 | 0 |
| station | 19 | 867.51 | 583.40 | 2916.70 | 2916.70 | 2916.70 | 0.34 | 0.34 | 30.15 | 16 | 0 |
| surface-mining | 13 | 1208.92 | 899.90 | 4083.20 | 4083.20 | 4083.20 | 0.24 | 0.24 | 21.25 | 11 | 0 |
| mining | 23 | 673.16 | 516.70 | 2249.90 | 3083.20 | 3083.20 | 0.32 | 0.32 | 29.00 | 13 | 0 |
| jump | 39 | 396.56 | 333.40 | 1383.30 | 1399.90 | 1399.90 | 0.71 | 0.71 | 65.05 | 31 | 0 |
| campaign | 25 | 617.31 | 700.00 | 1516.60 | 1999.90 | 1999.90 | 0.50 | 0.50 | 39.40 | 18 | 0 |
| transitions | 22 | 700.73 | 883.30 | 1499.90 | 1600.00 | 1600.00 | 0.62 | 0.62 | 33.21 | 14 | 0 |

## High resource and submission observations

Draws, triangles, geometries, textures, particles and active voices are measured maxima. CPU stage and elapsed-query means use their own sample counts in milliseconds. An unavailable or pending query is excluded. A dash denotes an unavailable value. The memory columns show sampled JS heap and the largest single process RSS in MiB. These are different quantities and neither represents total GPU memory.

| Plan | Draws | Triangles | Geom. | Tex. | Particles | Voices | Tick | Audio | Draw stage | Query | n | JS | RSS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| atmosphere | 129 | 116796 | 82 | 15 | 20 | 5 | 0.062 | 0.010 | 771.290 | — | 0 | 16.3 | 354.3 |
| terrain | 127 | 129138 | 80 | 15 | 0 | 0 | 0.012 | 0.004 | 5.055 | — | 0 | 13.1 | 330.5 |
| speed | 133 | 109491 | 85 | 15 | 0 | 0 | 0.018 | 0.006 | 5.823 | — | 0 | 16.7 | 343.7 |
| tunnel | 119 | 102635 | 101 | 16 | 0 | 3 | 0.206 | 0.028 | 14.600 | — | 0 | 16.2 | 354.8 |
| fighter | 51 | 13338 | 97 | 22 | 158 | 13 | 0.070 | 0.018 | 2.700 | 623.61 | 8 | 17.2 | 351.1 |
| fleet | 99 | 65654 | 120 | 30 | 238 | 17 | 0.610 | 0.063 | 7.357 | 891.12 | 7 | 22.8 | 339.8 |
| destruction | 82 | 68192 | 115 | 26 | 244 | 18 | 0.439 | 0.047 | 4.600 | 757.97 | 2 | 27.6 | 340.9 |
| carrier | 28 | 4408 | 87 | 18 | 0 | 1 | 0.042 | 0.007 | 2.025 | 606.35 | 6 | 15.9 | 353.0 |
| station | 41 | 13510 | 30 | 10 | 8 | 3 | 0.213 | 0.009 | 267.500 | — | 0 | 19.1 | 353.6 |
| surface-mining | 56 | 24071 | 40 | 16 | 22 | 2 | 0.095 | 0.007 | 508.292 | — | 0 | 28.8 | 366.2 |
| mining | 71 | 16104 | 41 | 10 | 19 | 2 | 0.105 | 0.008 | 310.857 | 580.34 | 2 | 25.1 | 366.2 |
| jump | 32 | 14665 | 89 | 16 | 0 | 1 | 0.027 | 0.007 | 1.736 | 336.02 | 8 | 17.2 | 348.8 |
| campaign | 33 | 14438 | 90 | 24 | 0 | 1 | 0.066 | 0.012 | 3.784 | 702.39 | 3 | 17.0 | 347.9 |
| transitions | 142 | 98905 | 126 | 19 | 0 | 0 | 0.077 | 0.007 | 10.650 | 903.00 | 1 | 23.2 | 395.9 |

## Controlled High frame cost

Each matched pair uses the same camera, commands, 49619 seed and simulation tick. The externally controlled clock advances thirty simulation ticks per draw. An additional full RGBA readback drains queued work. Each table entry is the median of three independent browser repetitions. Serial elapsed time includes stepping, submission and readback. Split query results are command stream measurements under SwiftShader. They cannot be added to host timings or converted into a gameplay FPS claim.

| Plan | Tick | Build | Serial ms | Before copy ms | Copy ms | After copy ms | Valid queries (sets) |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| sunrise | 30 | FV-008 | 2779.40 | 1688.365 | 10.253 | 95.752 | 3 |
| sunrise | 30 | FV-009 | 2921.90 | 1795.314 | 11.499 | 99.718 | 3 |
| sunrise | 60 | FV-008 | 1462.00 | 1344.436 | 7.373 | 76.551 | 3 |
| sunrise | 60 | FV-009 | 1488.00 | 1382.106 | 7.594 | 69.412 | 3 |
| sunrise | 90 | FV-008 | 1451.70 | 1343.022 | 4.656 | 77.750 | 3 |
| sunrise | 90 | FV-009 | 1452.40 | 1321.871 | 4.753 | 85.520 | 3 |
| destruction | 30 | FV-008 | 5040.20 | 1753.271 | 6.868 | 89.979 | 3 |
| destruction | 30 | FV-009 | 4839.30 | 1986.749 | 6.672 | 94.087 | 3 |
| destruction | 60 | FV-008 | 1557.30 | 1346.635 | 4.449 | 83.554 | 3 |
| destruction | 60 | FV-009 | 1644.50 | 1406.003 | 4.530 | 83.300 | 3 |
| destruction | 90 | FV-008 | 1486.00 | 1336.356 | 4.493 | 80.638 | 3 |
| destruction | 90 | FV-009 | 1485.50 | 1315.220 | 5.429 | 83.904 | 3 |

**18/18** paired colour buffers had identical SHA-256 values. See [the individual readbacks and query results](render.json).

## Scope of the results

56/56 fixed-tier observations and 12/12 paired observations missed the 60 FPS target. Every failure remains in the evidence. The [controlled voyage](voyage.json) independently exercises operations that late frames can miss. See [interpretation and limitations](../../docs/PERFORMANCE.md).
