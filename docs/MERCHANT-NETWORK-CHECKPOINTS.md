# FV-011 · The Merchant Network

Work only on `fv-011/the-merchant-network`. The GitHub identities below name the completed source and tree for each batch. The detached receipts identify the final commit, avoiding a self-referential hash. Keep the PR a draft. Do not publish, tag or merge.

## A · Founding accounts and commercial clock

The owner authorised Generation II from [merged PR #22](https://github.com/QSOLKCB/Free-Vector/pull/22) at `e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af`. Both the merge and `2c226188683303fa7d86080ca02f98daf197af2c` have tree `da6140f86050fb8b841da8fa79d35d38532e934a`. The independent Bun 1.4.5 rebuild matched the [baseline](../evidence/fv-011/baseline.json) ZIP and all five members. [Main Flight checks](https://github.com/QSOLKCB/Free-Vector/actions/runs/49558501325) passed 18/18, [Pages](https://github.com/QSOLKCB/Free-Vector/actions/runs/49558501163) 2/2. The GitHub releases page was empty and the v1.0.0 ref absent at inspection. Keep the 1,861 prior evidence files and the unreleased v1 candidate intact. Its software failures, physical qualification and human review remain separate.

Read [the foundation](GENERATION-II-FOUNDATION.md). The v3 charter, export boundary and funded local accounts use the old dock clock. Local buyer and feeder escrow are separate from Atlas freight. Supplier stock, delivery, loss, recovery and cancellation have one settlement point. The signed ledger keeps the latest 33 statements and reserves 65,536 bytes per outstanding landing after activation.

- `bun test tests/merchant.test.js tests/merchant-log.test.js` passed 13 tests, 1,176 assertions.
- `bun scripts/merchant-corpus.js | cmp - evidence/fv-011/merchant-corpus.json` matched 1,000 histories each of conservation, representation and booking, 7,500 admitted commands, 30,691 closures and a separate 4,096-day stress history.
- `bun scripts/merchant-migrations.js | cmp - evidence/fv-011/merchant-migrations.json` matched 1,000 histories covering the three legacy formats, interrupted writes, retries, stale conflicts and exact pre-charter exports.

Initial failures are retained in the negative checks. A comparison harness moved the revision field during reconstruction. Preserving its original position fixed the false rejection. The first jump projection reported the charter revision for an older consignment and a 20-row display dropped fresh jump statements. The inherited revision is now unknown and the larger limit preserves a full commercial day. Test both in tests/merchant.test.js.

Next check the visible routes, sweep geometry, cancellation and physical handoff before relying on a ledger projection for flight evidence.

Batch A source `f1743573c87f5acc67a18b87b49df0f51f75e29b`, tree `5a42e92c93f218739947fa8333a93a89f37cdbde`. Changed the career and journal adapters, merchant ledger and traffic projection, foundation, roadmap, custody and migration studies. The 4,096-day stress run peaked at 28 local and feeder consignments and 23,705 merchant state bytes. A separate 18-passage review confirmed the correction for fresh jump receipts.

## B · Physical merchants

The career detector, view, HUD and jump adapters now join a funded identity to a visible carrier. Local projections use a bounded instanced mesh. Two swept lane samples authenticate an escort, and an absent or failed watch cannot also pay the pilot. A faster pilot can unload the last part of a merchant’s approach. The same scheduled crossing is checked without moving the pilot.

- `bun test tests/merchant-traffic.test.js` passed 9 tests, 107 assertions. All three heavy hulls kept their serials on Reach–Lyra. Veil rejected them.
- `bun scripts/merchant-actors.js | cmp - evidence/fv-011/merchant-actors.json` matched 1,000 lifecycles, 144,986 checks, 14 directed orbital lanes, four gate passages and a peak of two local craft with 42 of 48 mesh instances.

The first projection resumed directly at the receiving rally point. A rapid pilot approach could leave insufficient time for that displacement. The qualified route uses its mapped exit and a bounded inbound path. The 120 Hz pilot transition and existing time for responding to a raid are unchanged. Check the commercial desk, actual freight and alternate recovery next.

Batch B source `2c3c6f45af0c5f4a23fc0ea9b6350700159af3b2`, tree `021fd94b4ead1f3de2c5999ab0de2966fc8bdc0b`. The changes are in career-flight, jump-flight, jump-view, jump-hud, HUD, view and merchant-view, plus actor, cost and traffic experiments.

## C · Commercial gameplay

The Traders desk, port and career controls offer dispatch, funded work, regional comparisons, production requirements, receipts and an original journal download. The new [voyage](MERCHANT-VOYAGE.md) continues an exact v1.0.0 checkpoint on day 104.

- The 22-test run of merchant, merchant-log, merchant-desk and merchant-voyage passed 1,259 assertions. The separate nine traffic tests above also passed. Reproduce all five files with `bun test tests/merchant*.test.js`.
- `bun scripts/merchant-voyage.js | cmp - evidence/fv-011/merchant-voyage.json` matched 9,964 main ticks, 5,892 alternate ticks, 14 duplicate order submissions and an ending balance of 207,301 CR. Meridian received two machine parts from the packet and six from the pilot. One failed watch split two ore units into one written off and one recoverable unit. A later contract delivered that single unit.
- A disconnected Chromium smoke on the candidate game below paid 1,170 CR once and restored the pilot in a second profile. An earlier harness read the visual uppercase style as literal mixed-case text. The corrected assertion checks the case-preserved DOM string.

Next bind the actual browser evidence, perform serial timing, refresh qualification, verify all precursor replays and independently rebuild the exact review ZIP payload. No physical hardware verdict.

Batch C source `f2ef5849d39fe746c52c4fb01c92cac7e743c243`, tree `fb733f6a1298437bf5683bb329fb1c572318a6c3`. Changes include the merchant desk, log, menus, protected journal activation and deterministic voyage.

## D · Qualification protocol

Freeze game SHA-256 `ae8887c198bfa894282b577a1e810a38a18e99b28381d9314bf96657dcb276ed`. Compare the preserved v1.0.0 game on the same software renderer with three independent trials, two seconds of warm-up and fifteen seconds of wall time. Separately compare identical orbit inputs with charter off, active and unloaded via `bun scripts/merchant-cost.js`. Keep all trials. Run these serially in an isolated checkout. Verify the timing source and archive before importing measurements.

The runtime freeze includes version metadata and packaging. Qualification tools retain the historical bindings and add a current edition. Reproduce with `uv run --no-project python scripts/package_offline.py` and check against the tracked FV-011 checksum from dist. The timing commit follows this entry. Measurements, full regression, hosted checks, independent reproduction and owner playtest remain to be reconciled.
