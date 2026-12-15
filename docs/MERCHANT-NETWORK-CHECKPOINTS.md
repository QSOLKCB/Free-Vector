# FV-011 · The Merchant Network

Work only on `fv-011/the-merchant-network`. The GitHub identities below name the completed source and tree for each batch. The detached receipts identify the final commit, avoiding a self-referential hash. Keep the PR a draft. Do not publish, tag or merge.

## A · Founding accounts and commercial clock

The owner authorised Generation II from [merged PR #22](https://github.com/QSOLKCB/Free-Vector/pull/22) at `e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af`. Both the merge and `2c226188683303fa7d86080ca02f98daf197af2c` have tree `da6140f86050fb8b841da8fa79d35d38532e934a`. The independent Bun 1.4.5 rebuild matched the [baseline](../evidence/fv-011/baseline.json) ZIP and all five members. [Main Flight checks](https://github.com/QSOLKCB/Free-Vector/actions/runs/49558501325) passed 18/18, [Pages](https://github.com/QSOLKCB/Free-Vector/actions/runs/49558501163) 2/2. The GitHub releases page was empty and the v1.0.0 ref absent at inspection. Keep the 1,861 prior evidence files and the unreleased v1 candidate intact. Its software failures, physical qualification and human review remain separate.

Read [the foundation](GENERATION-II-FOUNDATION.md). The v3 charter, export boundary and funded local accounts use the old dock clock. Local buyer and feeder escrow are separate from Atlas freight. Supplier stock, delivery, loss, recovery and cancellation have one settlement point. The journal keeps the latest 33 statements and reserves 65,536 bytes per outstanding landing after activation.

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

Initial measurement freeze, game SHA-256 `ae8887c198bfa894282b577a1e810a38a18e99b28381d9314bf96657dcb276ed`. Compare the preserved v1.0.0 game on the same software renderer with three independent trials, two seconds of warm-up and fifteen seconds of wall time. Separately compare identical orbit inputs with charter off, active and unloaded via `bun scripts/merchant-cost.js`. Keep all trials. Run these serially in an isolated checkout. Verify the timing source and archive before importing measurements.

The runtime freeze includes version metadata and packaging. Qualification tools retain the historical bindings and add a current edition. Reproduce with `uv run --no-project python scripts/package_offline.py` and check against the tracked FV-011 checksum from dist. The timing commit follows this entry. Measurements, full regression, hosted checks, independent reproduction and owner playtest remain to be reconciled.

### Preflight measurements

GitHub source `6c47b365e21dc25049d2f102741707d3fe1890bd`, tree `0cc6c28423a6de4092572bb683e8768e061d67ec`. The package built in a second worktree matched the original. The offline merchant run and all eight historical save transfers passed. The preflight directory preserves their initial receipts, the CPU experiment and the original wall-clock trials.

A separate inspection of the journal limit found a possible double reservation between booking and launch. Check this before final qualification with `bun test tests/merchant-log.test.js -t 'last three slots'`. Retain superseded measurements under their own identity. Any change to a runtime module needs a fresh package, offline checks and new comparisons.

### Return-space correction

The [failing regression](../evidence/fv-011/preflight/logbook-before.txt) reproduced the double reservation. The [same test](../evidence/fv-011/preflight/logbook-after.txt) then passed all 36 assertions on delivery, return and cancellation through descent and reload. Source paths in the initial log are relative. The booked flight consumes the existing cancellation slot. Independent obligations retain their reserves. No historical receipt changed. The targeted eight-file run passed 60 tests and 2,719 assertions with `bun test tests/merchant*.test.js tests/orbital-{berth,ledger}.test.js tests/industry.test.js`.

The preflight Observatory checksums verified all twelve trials. All twelve missed the 60 FPS target on SwiftShader. Retain the trial with two intervals. After rebuilding, a preliminary Python run while Chromium was still flying rejected the old browser digest against the new archive as intended (104 of 105 passed). Repeat only with the new receipt in place.

New package SHA-256 `41cc029f30d21e6e6cf303d09be28939528616d7b55d7156da2eaa8f5141d4a7`. Rebuild this correction from the following commit for the final CPU crossing and three serial comparison pairs. Use `--suite reference --repetitions 3` with the same v1.0.0 package and renderer. The four-profile hardware matrix, physical controls, endurance and owner playthrough remain open.

### Corrected measurement source

Commit `a47d2f2c0833968323d10cfc0d89c5f5f118fe78`, tree `bf3be078cea0883f69ff633237c879066d507957`. A clean GitHub checkout reproduced all five package members. The sole runtime change since preflight is in src/fleet-log.js. The complete commercial, charter and protected industry selection passed. The next Python run passed 105/105. The corrected browser run matched dispatch, cancellation, rebooking, physical delivery and re-import, plus the eight cross-profile transfers including all three endings. The desktop screenshots show the actual Kestrel browser run. The separate Grand Voyage continuation uses an Excavator.

- `bash scripts/merchant-regression.sh` runs the full regression and detached rebuild from a clean full clone. Use a fresh output directory for each attempt. It compares the original evidence tree with the accepted PR #22, verifies the runtime, replays the commercial experiments and checks all generations with the extended verifier.
- [Browser commands](../GETTING_STARTED.md) use fresh Chromium profiles. The offline tests drive the package. The HTTP test covers the separate loopback source path.
- [Timing commands](PERFORMANCE.md) reproduce the matched trial design. Run serially. Elapsed times are observations. Compare tick counts, custody and receipts independently.
- Collect the completed workflow and job summaries as `dist/merchant-review/FV-011-Hosted.json`. Run `uv run --no-project python scripts/review_merchant.py assemble` and verify the resulting bundle with `uv run --no-project python scripts/review_merchant.py verify dist/merchant-review/FV-011-Review.zip DIGEST`. Supply the detached digest from the PR. Keep the exact review head and tree in the external receipts.

### Batch D observations

The new qualification tools check the preflight seal and both timing protocols. The corrected run verified six captures against the frozen source. All six failed the per-workload 60 FPS target. Median SwiftShader FPS fell from 0.663 to 0.480 in this small sample. The isolated active charter measurement retained identical flight receipts and matched visible and unloaded settlements. See [all measured costs](PERFORMANCE.md) before interpreting the difference.

The release preparation adds documentation, version metadata, a pinned nineteenth Flight Checks job, independent offline reproduction, detached review tooling and a separate owner playtest. It preserves GitHub Pages deployment permissions and leaves all prior evidence unmodified. The Kestrel desktop captures are under evidence/fv-011/desk. The small-viewport test is separate. Both delivered the same two consignments. A single available item can still display the plural label “1 funded offers” on the board. This is a text defect only.

Batch D source `3840733b2073b8b8e78472400be6aa27a0b943be`, tree `67e31bebc5b96aeba77c61ada786ef1fd74f18d0`. The non-extended `uv run --no-project python scripts/verify_evidence.py dist/Free-Vector-v1.1.0-Offline.zip` check passed against the new ZIP (locally built under dist/rechecked). The measured and packaged runtime is byte-identical. Git showed zero changes to the 1,861 historical evidence files. The only subsequent change at handoff is this checkpoint.

Next inspect the [draft PR](https://github.com/QSOLKCB/Free-Vector/pull/23) head and the detached FV-011-Review.json for the final exact Git identity. Run the full clean regression and confirm every hosted job against that same commit. Read the detached logs and FV-011-Reproduction.json in the review bundle for the executed totals and byte comparison. Check for any new findings before recommending owner review. Keep the PR in draft for Trent. Obtain separate owner decisions on acceptance, merge and publication. No v1.0.0 release, physical result or human playthrough is implied.

### Hosted browser correction

First draft `3954ad9ab6e547ad514a469e9c52d56445ecd96d`, tree `f82364917cae626886cc3f6a86fcb612d60b843d`. Both local suites passed (739 Bun, 447,469 assertions, 105 Python). The [Spectacle job](https://github.com/QSOLKCB/Free-Vector/actions/runs/49569964810/job/152632532062) hit a [browser predicate error](../evidence/fv-011/preflight/hosted-audio-failure.json). A Playwright wait installed a string predicate in the game's page. Chromium refused that evaluation under the offline content policy.

The audio and first-flight drivers now sample the same predicates from the existing driver loop with explicit 30-second bounds. The game, content policy, archive, timetable, test assertions and deadline are unchanged. The old qualifications retain their original checksums. Successor checks bind each replacement script to its current digest. Both browser drivers passed on the exact ZIP. The guide receipt was byte-identical, the [mixer receipt](../evidence/fv-011/sound.json) passed the Spectacle verifier and the detached 48 kHz stereo sample passed the original PCM checks. All 105 Python tests passed again.

Reproduce the driver runs from GETTING_STARTED.md, then use the full clean commands above against the revised PR head. Match the external review and reproduction records to that exact commit, tree, runtime and ZIP. Keep the failed attempt available even if all jobs subsequently pass.
