# Flight Observatory · CPU investigation and OPT provenance

## Source and scope

I inspected the [QSOLKCB/OPT source tree](https://github.com/QSOLKCB/OPT/tree/90ac117a0cf9473b48f8a045bdb02fffce5941c8)
at commit `90ac117a0cf9473b48f8a045bdb02fffce5941c8`, tree
`77ea8215cdcd650ec45a0363ca5379f155ee5c79`. Its Apache-2.0 licence is in
`LICENSE` (Git blob `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64`).
The inspection was read-only. Free-Vector implements the ideas locally.
No donor files, examples, benchmarks, external dependencies or assets ship.
Upstream notices on the game modules remain intact.

I used `README4AI.md`, `OPTIMIZATION-PROBLEM.md`, `CATALOG.md`, the following
records in `optimizations/` and the provenance boundaries in
`sources/YTDLP-AUDIT-EXTENSIONS.md`. OPT's observations on other projects
provide no measured speed claim for Free-Vector.

| Record | Application or limit |
| --- | --- |
| OPT-REDUCE-001 and OPT-INV-002 | A separating world axis already proves that the ordinary sweep rejects a segment. Delay the two temporary endpoint arrays until all axes admit it. |
| OPT-INV-001 | Compute each active hull's angular pad once per moving projectile batch. Keep the stationary ray path and check liveness on every visit. |
| OPT-CACHE-001 | Retain values only for the batch that uses them. Reusing the values across frames would require invalidation on every change to angular velocity, membership or hull. |
| OPT-ENV-001 and OPT-BUDGET-001 | Bind each CPU trial to source, harness, Bun, OS and CPU. Keep fresh processes, the full ordered workload, sample counts and raw costs. Compare like with like. |
| OPT-LIFE-001 and OPT-OBS-001 | Require every case in order, expected work, matching endpoint receipts, successful worker exit and intact source identity. Retain collected rows on failure and exit nonzero. |

## What can change

The search is a finite local choice among the existing implementation,
scalar rejection and one bounded per-batch array. The objective is lower
wall time for equal completed work. Three independent process pairs are
the exploration budget. Stop on divergence. The separate authoritative
tick replay is the acceptance gate. This CPU experiment uses zero tolerance
for differences in its receipts but only covers selected observations.

The sweep in `src/capital-hulls.js` subtracts the same endpoints, with
the same operand order, axis order, radius, padding, epsilon and strict
inequalities. The values are plain simulation arrays. The eliminated
operations on rejected segments have no side effects. Keep the full local
rotation and box test for admitted segments, including equality at a face.

In `src/capital-combat.js` the synchronous projectile loop cannot change
ship order, hull, angular velocity or membership. Impact **can** change
health, shields, modules, events and effects. A later shot must still test
liveness and visit every eligible candidate in order. Never reuse hit
results. Rebuild pads on the next batch. Revert reuse if impacts acquire
rotation, spawning, revival or removal semantics during this pass.

No cache survives that call. A global pool risks stale state and aliasing.
A spatial index carries construction and ordering costs and would need
new proofs for compound rotating hulls, ties and intervening kills.
Leave the full actor scan in place. Keep the existing terrain cache and
bound its workload explicitly. No worker parallelism, tick changes,
approximate contacts, reduced quality or ledger shortcuts are proposed.

## Exploratory results

On the FV-008 merge tree, Bun 1.4.5 sampled three repetitions of five
showcase flights at seed 49619. The leading sampled leaf was `segmentHit`
with 405 of 2,498 samples. The next was `firstContact` with 106. These
counts identify a lead for CPU work. They cannot explain SwiftShader time.

Each comparison below used three serial, fresh-process pairs in AB, BA,
AB order. Each cell gives the sum of five unpaced destruction flight step
intervals in milliseconds, including the cold pass. Each flight ran 1,080
ticks and fired 608 shots. Setup and endpoint hashing were outside those
intervals. These are scratch experiments on copies of the merge source.

| Comparison | Reference sums (ms) | Variant sums (ms) | Median change |
| --- | --- | --- | --- |
| Original → scalar rejection | 2320.44, 2582.19, 2400.40 | 2218.87, 2337.73, 2181.09 | −7.56% |
| Scalar → scalar plus pad reuse | 2392.78, 2344.83, 2216.48 | 2122.84, 2092.00, 2066.68 | −10.78% |

The first cold scalar pass in pair one was slower (552.06 versus 541.76 ms).
The comparison sets have distinct references. Do not compound the percentages.
A separate all-tick JSON check for this flight gave the same SHA-256 in
all three variants. JSON has limits for signed zero, aliasing and functions.
Use the independent authoritative replay for those guarantees.

## Reproduce the committed source comparison

Use a clean checkout of the candidate and a separate worktree of FV-008.
The merge has the same tree as accepted FV-008.

```sh
git worktree add --detach ../spectacle-reference 17d2a3658069683da57e60bcd12f479d9563dda2
bun test tests/observatory-cpu.test.js
bun scripts/observatory-cpu.js --reference ../spectacle-reference --repeats 3 > cpu.json
```

Run serially, away from browser trials. The runner uses fresh Bun processes
for each arm and reverses the order for separately sampled trials.
`wallMs` uses the monotonic clock around setup, execution and teardown of a
case. Process CPU counters include other Bun threads. Startup, source
inspection, endpoint serialization and profile analysis sit outside case
timings. `sampledRatio` divides the median sum of sampled intervals by the
median sum of uninstrumented intervals. It includes process variability.
Sampling uses Bun's 1 ms profiler over the whole worker, including imports,
hashing and teardown. The nearest recognised stack frame owns each sample.
Zero samples can mean insufficient sampling. The top 30 leaves are reported
separately. These buckets are approximate attribution, never GPU timings.

- Five actual `src/showcase.js` input plans at 120 Hz exercise atmosphere,
  heavy destruction, an archive campaign operation, combat and jump transit.
- Terrain builds the High landscape for 240 camera positions, 28 metres
  apart, with a 1,680 m/s forecast. It includes a cold texture and eviction.
- The synthetic standard pad feeds 12,000 production reader samples with
  120 deliberate disconnects, neutral rearming and 120 trigger edges.
- A fresh v3 career opens and accepts the first operation, then buys and
  sells one unit of water 200 times using the real transaction checks.
- Combat runs again through the High presentation observer with all events
  and 600 transform updates. It exercises Three scene preparation in memory.
  Browser GL submission, rasterization and native audio require separate trials.

A CPU report PASS means the declared work completed with identical observations.
Hardware qualification and 1080p High frame-rate acceptance remain independent.
