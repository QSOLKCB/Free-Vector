# The Jump Gate · FV-006E · v0.6.5

**Owner validation required.** [Flight card](../../docs/JUMP-GATE.md) · [Workflow and checkpoints](../../docs/JUMP-GATE-CHECKPOINTS.md) · [Package checksum](Free-Vector-v0.6.5-Offline.zip.sha256) · [Review manifest](qualification.json)

## Scope

The [owner decision](baseline.json) accepts the exact Prospector and Helmsman candidate solely for implementation. The independent [merged-tree replay](FV-006D-HF1-Merge.json) has the same tree, package and evidence digests as the [reviewed head](FV-006D-HF1-Review.json). [Hosted checks and Pages](Hosted.json) refer to that baseline. The detached v0.6.5 review, reproduction and CI details must identify their own final commit. No final head is embedded in the data that creates it.

## Expected outcomes

Each direction needs a forward swept crossing with sufficient room for the whole ship, a paired exit and a separate berth crossing. Refusals, lost flights and incomplete writes must not change the last dock. An escort payment requires funded stock. Delivery, cancellation, loss and stock arrival must be mutually exclusive for that shipment. After export, importing the same history must reproduce the same vessel, assets and balance. Repeating all pilot inputs must produce byte-identical journal exports. Browser frame cadence and rendered pixels may differ.

## Executed · deterministic cases

| Harness | Observations |
| --- | --- |
| [Stellar atlas](stellar.json) | 4,000 independent frame projections, maximum position error 4.55 × 10⁻¹³ m and velocity error 1.14 × 10⁻¹³ m/s. 1,000 seeded route histories, 9,134 hops and 990 refused selections. |
| [Gate crossing](jump-flight.json) | 1,024 seeded cases. 256 accepted. 128 refusals each for direction, speed, angle, alignment, clearance and duplicates. |
| [Flight replay](jump-flight.json) | 1,008 full passages and moorings, 252 per directed link. 6,220,005 simulation ticks, 252 heavy, 408 Peaceful, 840 finds, 153 protections, 447 convoy losses. Largest receipt 1,947 bytes. |
| [Economic and save replay](jump-ledger.json) | 1,000 economic and 1,000 restoration histories using constructed gate records. 16,000 consignments, 337 losses, 333 protections, 1,170 freight and 830 courier jobs, 500 cancellations. 7,662 writes, 4,000 reopens, 10,000 refusals, 662 legacy upgrades. |
| [Donor counterexamples](studies/sources.json) | [Stationary admission](studies/gate-probe.json) and [partial pickup loss](studies/pickup.json) reproduced. The [frame study](studies/carrier-reference.json) covers instantaneous relations. See [scope and reproduction](../../docs/JUMP-GATE-SOURCES.md). |

## Executed · surface to Lyra and back

![Atlas at Sawtooth Yards](jump/outbound-atlas.jpg)

Start with the [preserved surface export](../fv-006d-hf1/voyage/surface.json), SHA-256 `32ab263facf92b024ca372ed2d7af7a06875d3bfa7c2d511693d18cf625bbdc4`. The same Excavator holds six units of iron throughout. The [first observation](jump/voyage.json) and [independent repeat](repeat/voyage.json) contain the complete menu sequence, per-leg input transitions, flight samples, gate receipts, balances, screenshot digests and journal hashes. Each invocation uses two clean offline browser profiles. Both voyages recompute all flight ticks and all eight new journal orders in [Bun](../../scripts/jump-replay.js). No sampled pose drives a simulation step.

| Revision | Action and custody | Credit change | Credits |
| ---: | --- | ---: | ---: |
| 401 | Start at Courier Deck | — | 200,586 |
| 402 | [Climb and dock](jump/climb.json) at Sawtooth Yards | 0 | 200,586 |
| 403 | Buy one lot of Hull Alloys | −52 | 200,534 |
| 404 | Sign charter. Dispatch two separate yard alloys against a 260 CR reservation. | 0 | 200,534 |
| 405 | Reserve priority courier payment | 0 | 200,534 |
| 406 | Moor at Spindle. Courier 680 + survey 65 − toll 40. | +705 | 201,239 |
| 407 | Sell one alloy. [Export](jump/abroad.json) and import at Spindle. | +269 | 201,508 |
| 408 | [Return to Reach](jump/return.json) with no second toll | 0 | 201,508 |
| 409 | [Descend and dock](jump/home.json) at Courier Deck | 0 | 201,508 |

Both passages crossed at tick 1,938, emerged at 2,118 and cleared the exit at 2,405. Rime sounder was observed at tick 3,113 on the outward leg. The four flight durations were 12,610, 4,958, 6,036 and 12,690 ticks. Net change **+922 CR**. The restored Spindle journal hashes to `73e47cd4cf61b8a6acc7f933006e8a197d2783efe5b86a6147c1ef743446a0be`. The final journal hashes to `8b86ff62ddf660317ed3400b8bd26fe2b80a267ca8582b323facab4961bc9853`.

![Heading through the gate](jump/outbound-transit.jpg)
![Rime sounder logged](jump/discovery.jpg)

## Executed · other packaged checks

- [Heavy flight](heavy/heavy.json) uses the authentic [fitted Shrike](../fv-006d-hf1/voyages/fitted.json). The keyboard cancelled guidance, the synthetic gamepad required neutral after reconnection and the chart opened. Abandonment before the gate and during transit restored identical saved bytes. Serial `capital:v1/374` moored at Spindle, was [refused Veil](heavy/denial.jpg) and returned at revision 378 after paying 40 CR once.
- The same archive passed [Helmsman](helm/helm.json), [Prospector](voyage/voyage.json), [Capital Fleet](voyages/voyages.json), [Network](network/voyage.json), [offline controls](browser.json) and [HTTP](http.json). The earlier concurrent network capture timed out while collecting a screenshot. A fresh run completed all legs. Development rehearsals also timed out on a final screenshot. The camera now records the final physical approach. The [checkpoint record](../../docs/JUMP-GATE-CHECKPOINTS.md) distinguishes these from the executed candidate runs.
- The [network discovery sidebar](sidebar/sidebar.json) preserved site and gate identities. The [input probes](helm/helm.json) used synthetic inputs in Chromium 151.0.7922.34. Local suites passed 597 Bun tests (411,674 assertions) and 24 Python tests. The protected `src/replay.js` output matched its original receipt.

## Performance · measured failure

The [HIGH 1920 × 1080 living-world check](candidate-1080.json) recorded 15 frames in 16.0494 seconds, **0.935 FPS · FAIL** against 60 FPS on SwiftShader. The separate [fleet workloads](fleet-performance.json) also missed 60 FPS. The longest software sample was a bounded run. No dedicated GPU, physical controller or hardware endurance measurement was taken. Retain the original [Capital Fleet](../fv-006c/README.md), [Prospector](../fv-006d/README.md) and [Helmsman](../fv-006d-hf1/README.md) failures. A green regression check confirms the recorded result and does not turn it into a performance pass.

## Reproduce from a clean checkout

Follow [Getting started](../../GETTING_STARTED.md#verify-and-build) with Bun 1.4.5 and Python via uv. The three corpus generators must match their JSON records byte for byte. [Repeat the physical profiles](../../GETTING_STARTED.md#exercise-the-packaged-game) into fresh output directories. For the reference archive run the following in Bash at repository root.

```bash
set -euo pipefail
ZIP=dist/Free-Vector-v0.6.5-Offline.zip
uv run --no-project python scripts/package_offline.py --verify "$ZIP"
uv run --no-project python scripts/qualify_jump.py "$ZIP" > dist/qualification.json
cmp dist/qualification.json evidence/fv-006e/qualification.json
uv run --no-project python scripts/qualify_jump.py "$ZIP" --reproduce dist/FV-006E-Reproduction.json
uv run --no-project python scripts/verify_evidence.py "$ZIP" --extended --receipt dist/FV-006E-Review.json
```

Use fresh output filenames for the two detached receipts. The independent builder extracts only named inputs from Git. The extended review additionally replays the archived qualifications and checks the current evidence digest map. Do not overwrite historical results when refreshing an observation.
