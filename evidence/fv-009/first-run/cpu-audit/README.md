# CPU evidence · FV-009 Batch B

## Boundaries

All comparisons use unpaced 120 Hz steps, seed 49619 and Bun 1.4.5 on
an Intel Xeon Platinum 8573C host. These are serial source diagnostics.
They do not measure packaged frame rates, GPUs or physical controls.

- Reference commit `17d2a3658069683da57e60bcd12f479d9563dda2`,
  tree `dab52b0613a34706dccff5061fa84109ba594eac`.
- Optimisation checkpoint `98790d07adc388324d0de7d382f2bea7b77c355c`,
  tree `6bff83db1323ca6151d110da47e159b9f2e8d487`.

A PASS here means complete work with matching endpoint observations.
The independent per-tick replay provides the authoritative equivalence
check. No timing target gates acceptance of this source experiment.

## Original observations

`exploration.json` retains the initial commands, scratch patches, per-flight
times, all-tick JSON check and the discovery profiler invocation. The
matching `discovery.cpuprofile` retains all samples and relative source
paths. The scratch experiments and the baseline self-comparison in
`baseline-control.json` used merge commit `30d637434d4ea8e9b6859a41015b54f0118ce0ac`
with the accepted tree. `dirty-rejection.json` demonstrates a rejected dirty
source after correcting the early failure path. This check did no timed work.

## Committed implementation

`cpu.json` has three process pairs per instrumentation mode. Each fresh
worker performed the same nine cases. All 108 observations matched their
counterparts. Median summed case wall times were 1,413.97 ms on FV-008 and
1,325.09 ms on FV-009. Sampling changed the median sum by +0.60% on
FV-008 and +29.66% on FV-009. Sampling includes runtime variability.
Compare uninstrumented trials for elapsed costs.

The most frequent sampled leaf remained `segmentHit` with 461 of 3,562
samples on the reference and 497 of 4,080 on the candidate. The nearest
recognised stack groups were fleet (965 → 1,123), collision (730 → 752),
terrain (506 → 555) and streaming (249 → 271), among others. Different
sample totals and profiling overhead limit comparisons of absolute counts.
Event dispatch received only 3 → 2 samples. Resolving its cost would need
a longer trace. The CPU evidence cannot attribute raster cost.

The single first fleet destruction flight **regressed by 2.34%** in
median wall time. These original measurements stand.

| Pair | FV-008 ms | FV-009 ms |
| --- | ---: | ---: |
| 1 | 540.09 | 552.74 |
| 2 | 532.22 | 484.87 |
| 3 | 583.34 | 579.87 |
| Median | 540.09 | 552.74 |

Two pairs improved but the median increased. Even unchanged controller
processing moved by −26.00%. The distribution is sensitive to process
warm-up, JIT activity and host scheduling. These are hypotheses. The
experiment cannot separate their individual costs.

## Consistency check

`cold.json` is a separate, later test. The fixed plan used six additional
pairs, alternating reference-first and candidate-first, with a fresh process
per arm. Each process ran the same import prelude and sunrise case, then
three complete destruction flights. Each flight ran 1,080 ticks and fired
608 shots. The first destruction flight exercises cold fleet code. The
last two supply a within-process repeat mean. Their endpoints matched the
earlier unprofiled and sampled results. All values are wall milliseconds.

| Pair | First FV-008 | First FV-009 | Repeat mean FV-008 | Repeat mean FV-009 |
| --- | ---: | ---: | ---: | ---: |
| 1 | 569.58 | 484.21 | 435.85 | 406.38 |
| 2 | 588.85 | 561.48 | 512.28 | 408.45 |
| 3 | 644.45 | 642.72 | 572.56 | 464.73 |
| 4 | 522.12 | 534.39 | 452.40 | 400.71 |
| 5 | 662.21 | 570.26 | 473.64 | 443.81 |
| 6 | 621.87 | 483.83 | 435.23 | 391.59 |
| Median | 605.36 | 547.94 | 463.02 | 407.42 |

Five of six first flights improved. Pair four was slower by 12.27 ms.
The follow-up first-flight median fell 9.49%. All six repeat means
improved with a median reduction of 12.01%. The evidence supports lower
repeated work on this host. Cold latency remains uncertain. Recheck the
first engagement with a fixed browser version and isolated resources on
physical hardware before recommending a profile. Retain the first-flight
latency separately from the sustained rate.

## Reproduction

Run from the game repository. Set `AUDIT` to this evidence folder.
The follow-up source is stored verbatim in `cold.json`. Materialise
and inspect that script before running it. Its hash is in the same file.
Use fresh output filenames to keep this evidence unchanged.

```sh
git worktree add --detach ../cpu-reference 17d2a3658069683da57e60bcd12f479d9563dda2
git worktree add --detach ../cpu-optimized 98790d07adc388324d0de7d382f2bea7b77c355c
bun ../cpu-optimized/scripts/observatory-cpu.js --reference ../cpu-reference --repeats 3 > ../cpu-repeat.json
uv run python -c 'import hashlib,json,sys
x=json.load(open(sys.argv[1]))
assert hashlib.sha256(x["script"].encode()).hexdigest()==x["runnerSHA256"]
sys.stdout.write(x["script"])' "$AUDIT/cold.json" > ../cold.js
bun ../cold.js ../cpu-reference ../cpu-optimized > ../cold-repeat.json
```
