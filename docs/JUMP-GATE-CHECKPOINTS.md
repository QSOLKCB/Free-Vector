# FV-006E · The Jump Gate

## 006E-01 · Baseline review · 15 December 2026

**Owner decision · PASS for FV-006E implementation only.** Trent explicitly accepted the [exact baseline](../evidence/fv-006e/baseline.json) following review of this preflight. The independent preflight below describes the starting state. The working branch is `fv-006e/the-jump-gate`. Physical hardware and final candidate review remain separate.

| Binding | Verified value |
| --- | --- |
| [Merged PR #17](https://github.com/QSOLKCB/Free-Vector/pull/17) | `78510469ba31e8fa917057a69977aa783e5a696b` |
| Second parent and reviewed Helmsman head | `7d40c2c3a023890892055a4db7e64dfafd8463c5` |
| Shared Git tree | `96a53f881674dae7908a1e4380bb65b200da6497` |
| Free-Vector-v0.6.4-HF1-Offline.zip SHA-256 | `c73bb0d4dd8fe1e6ceb9840a362575f5419d38e9d638b2d2d9db9cf9d3d78995` |
| Extended HF1 review receipt SHA-256 | `e7671d634f21f3405f0006ca0208d2e830a084ddfe756da606f2386f1d75b26b` |

### Completed checks

- Rebuilt the offline archive on a detached merge checkout with Bun 1.4.5 and Python 3.12.16 through uv. Compared the ZIP to the delivered HF1 build. The 115 reviewed evidence digests match. The independent merge receipt differs from the reviewed receipt only in the commit field.
- All 562 Bun tests passed with 409,646 assertions. All 18 Python tests passed. The original flight replay matched byte for byte. The extended verification reproduced prior flight, mining, fleet and Helmsman checks including 66 matched returns and 1,008 guided entries. These tests cover existing slips. Jump trials require their own evidence.
- Re-ran the actual offline merge package in Chromium 151.0.7922.34 with Playwright 1.62.0. Simulated mouse, gamepad and keyboard recovered Shrike at tick 1,584, Longhaul at 1,814 and Resolute at 1,747. Input timing varies between browser runs. The report retains the observed samples.
- [Candidate CI](https://github.com/QSOLKCB/Free-Vector/actions/runs/49444842487) passed 13 jobs. [Merge CI](https://github.com/QSOLKCB/Free-Vector/actions/runs/49447973562) passed 13 jobs. Log checks bind each post-merge job to the merge and ZIP. [Pages](https://github.com/QSOLKCB/Free-Vector/actions/runs/49447973711) built and deployed the same merge through the existing workflow. The Pages artifact digest belongs to the hosting wrapper. It differs from the game ZIP digest.
- The retained HF1 HIGH 1080p SwiftShader measurement failed the 60 FPS target at 1.032 FPS. The prior Prospector and Capital Fleet performance failures stand. Dedicated GPU, physical controller and hardware endurance remain outstanding.

### Navigation and persistence boundaries

The seven established planets each have a 128 km square chart and a 16–30 km local orbit. The protected 120 Hz pilot runs in east, up and south metres. North is −Z. The chart can select a port or set a discovery waypoint. It cannot grant a crossing or an award. Preserve the paid surface carrier, local lanes, service rings and the physically separate external slip. The orbital lane ends 2,500 m short of the service ring. A heavy recovery still requires launch clearance, an inbound crossing, strict hull clearance and positive closing speed at most 200 m/s with lower transverse speed.

Existing v3 docking receipts reject other-world arrivals. Current heavy records bind the active captain and retained regular vessel to one yard. Safe departure needs enough journal space for a return, regular boarding and descent, including cancellation of any industrial commitment. Preserve the existing migration readers and dock checkpoint. Keep physical flight, receipt admission and durable journal writes separate. Unloaded shipment custody must remain distinct from visual convoy traffic.

Review the [navigation directory](https://github.com/QSOLKCB/Free-Vector/tree/78510469ba31e8fa917057a69977aa783e5a696b/docs) including NAVIGATION, PLANETARY-NAVIGATION, SPACEFLIGHT, ASCENSION, COORDINATE-FRAMES, TRADE-LANES, ORBITAL-NETWORK, ORBITAL-GEOMETRY, ORBITAL-TRAFFIC, PORT-FLIGHT, DISCOVERIES, CARRIER-OPERATIONS, HELMSMAN, CONTROLLERS, PROSPECTOR and CAREER-COMPATIBILITY before modifying their contracts.

### Read-only studies

- [OFFLINE-GAMES](https://github.com/QSOLKCB/OFFLINE-GAMES/tree/2ccc87108316327ff19b622d62952114d555aee7) supplies the pinned VAGRANT STARS and IRONWAKE references. The VAGRANT STARS route search traverses declared neighbours. Its jump admission at `VAGRANT_STARS/js/sim/world.js` accepts distance alone. A stationary unflown ship at offsets 559 and 560 started a jump on one use command, then arrived after 103 donor ticks at speed 70. At 561 it requested guidance. Do not adopt the proximity test, forced exit velocity or fallback to a different arrival gate. This is a compatibility counterexample.
- Both games credit just one unit from a three-unit pickup when one space remains and retire the other two. Re-running the exact Prospector fixture reproduced the committed file byte for byte. Keep both cases. Reject any economic transfer without an identified source, recipient and residual owner.
- [INVARIANT](https://github.com/QSOLKCB/INVARIANT/tree/eeaffa40ff2243c8350b72304ec45f6e3d502802) supplied the INV-016 and INV-017 references. Eight tests passed in isolation, including 1,944 frame cases, 45 derivative cases and 4,681 finite histories. INV-016 concerns instantaneous positions and velocities, including the world angular velocity crossed with the rotated offset. It does not validate a swept rotating aperture. Prefer declared stationary rigid gate mappings with independent forward anchors. Keep threshold decisions in the source frame. INV-017 concerns disjoint inventory partitions. Freshness and payment need separate tests.

### Resume after the baseline
Run the tests in [Getting started](../GETTING_STARTED.md) on the recorded merge. Compare the extended receipt with [the merge replay](../evidence/fv-006e/FV-006D-HF1-Merge.json). The [preflight log](../evidence/fv-006e/Hosted.json) binds the hosted checks to the baseline. Next implement a bounded atlas and stationary mappings, then physical travel, trade, journals, UI, qualification and packaging. Keep the historical files byte-identical.

## 006E-02 · Stellar atlas and frame anchors

- [Foundation commit](https://github.com/QSOLKCB/Free-Vector/commit/3de34e4d4a24138031a668ba93fdb27fbac76d65) publishes the owner decision and read-only preflight. This section describes the following change. Look up its exact commit with `git log -1 -- src/stellar.js`.
- The three-system registry retains all seven original world IDs. The first connection permits capitals and the second admits regular ships only. Each system has one bounded departure frame. The destination frame rotates position offsets, velocity and attitude. Prices and gate order come from the registry.
- `bun test tests/stellar.test.js` passed 3 tests and 261 assertions. `bun scripts/stellar-corpus.js | cmp - evidence/fv-006e/stellar.json` covers 4,000 frame anchors and 1,000 route histories. No failures in this scope. These results cover coordinates and planning. Physical crossings, settlements and packaged voyages remain to be tested.

## 006E-03 / 05–09 · Crossing and settlement

- Atlas commit `482749349e1022388d71a4139449d4203e503e6a` introduced the chart and independent frame corpus. The following implementation adds a continuous 120 Hz passage, bounded stationary frame mapping, a separate verifier and a v1 extension to the v3 journal. It preserves the retained ship, reserves space for return, moves a heavy serial to a single mooring and advances a bounded consignment ledger at commercial day boundaries.
- Early review uncovered contradictory guard poses, sparse vector entries and a clearance sample inside an asteroid. All three malformed receipts now reject without changing the previous slot. A saturated fuel market exposed an unfunded escort. Empty routes now produce no convoy, bounty or loss. The reservation check includes an extra cancellation slot for a return booking. One early test used an invalid descent fixture. It was corrected to exercise the actual flight record.
- Run `bun test tests/stellar.test.js tests/jump*.test.js` with the chart and presentation below. The integrated run passed 35 tests and 2,028 assertions. Run `bun scripts/jump-flight-corpus.js` and `bun scripts/jump-ledger-corpus.js` for the seeded suites. Preliminary runs passed 1,024 approaches, 1,008 full transits, 1,000 economic histories and 1,000 restoration histories. Repeat after the final verifier changes. The ledger suite uses constructed witnesses as well as separate flight integration tests. The sparse save evidence does not prove the exact intermediate trajectory. Independent replay covers that distinction for the recorded voyage.
- Next integrate the docked desk, tactical controls and renderer and collect new browser results. No protected flight profile was edited.

## 006E-04 / 10 · Navigation and presentation

- [Crossings and settlement](https://github.com/QSOLKCB/Free-Vector/commit/b3db0fc2bcd2dc70cb849f7f5040ffcebd6805b8) includes the receipt and economic fixes above. The next change adds the atlas, route quote, dispatch desk, exchange, flight chart, positional synthesis, system scenery and reduced effects. Port, tactical and flight controls share the configured input reader. The campaign and existing arcade profiles remain separate.
- Development checks passed 7 desk and 4 scene tests. The initial course preview forgot the final destination on a return through Lyra. A test now covers a four-leg return. Isolated offline Chromium checked 18 regular hulls and three capital hulls. A trial package took the archived fitted Shrike from revision 375 through two cancelled flights, then confirmed an external mooring at Lyra and the free trip back at revision 378. The controller fixture required release after reconnect. These were development observations.
- Run `uv run --no-project python scripts/verify_vendor.py`, build twice with `scripts/package_offline.py --output` to distinct directories, then compare both archives with `cmp`. The v0.6.5 archives matched at SHA-256 `d61ae62a95b07cbf201d985514a17c233e6fa895aa8207d91b5cd58f32302c84`. Archive verification passed. All 24 then-present Python tests passed. No observed failures remain in that subset. Any change to the runtime requires fresh results.
- Next run the packaged browser probes and independent replay. Keep all evidence through HF1 unchanged. Record actual failures, including software frame rates. Then validate a clean checkout and hosted jobs before requesting an owner decision.

## 006E-11 / 12 / 14 / 16 · Evidence tools and flight plan

- [Integrated runtime](https://github.com/QSOLKCB/Free-Vector/commit/e86e875f45237782f3ea059efad5e100c445e675) has tree `49510d1d09ce668dd48a13bea64374e70d959703`. Its exact package is the frozen ZIP above. Verify the source pins under [studies](../evidence/fv-006e/studies/sources.json) and follow [the donor reproduction](JUMP-GATE-SOURCES.md). Docs and qualification tooling do not enter the archive.
- The two corpus generators reproduced identical bytes after hardening. In 1,008 simulated passages, each direction accounted for 252. The 1,000 shipment and 1,000 restoration histories exercised 16,000 shipments, 7,662 writes, 4,000 reopenings and 10,000 refusals. The full Python discovery command in [Getting started](../GETTING_STARTED.md) passed all 24 tests. Completed measurements and expected results are distinct.
- The packaged pilot starts with the accepted revision 401 surface export. Rehearsals reached the home berth at revision 409 but timed out on an extra post-dock screenshot. The new camera records the final physical approach. A parallel run of the existing network check timed out on a screenshot during host saturation. Restarted that probe in a fresh directory. Stopped an extra concurrent corpus command. Retain the failures as observations and rerun all affected checks.
- Resume with the two separate `smoke_jump.py` profiles per run, a `--compare` pass, `smoke_jump_controls.py` and the previous browser tests in [Getting started](../GETTING_STARTED.md). Collect the final results under `evidence/fv-006e/`. Run the software benchmarks in isolation. Generate `qualification.json` only after validating the archive and filling the evidence directory. Run clean independent reproduction, the extended reviewer and hosted CI. Do not publish the candidate.

## 006E-13 · Regression replay

- Qualification tools and guide commit `f0f3e6a076de1f2ac2bc9b52957c39f187846839`, tree `524498899c9bcd3e06440ceeb9f60dbc02db85f6`. The package hash remains unchanged. The archived 120 Hz replay matched `bun src/replay.js` byte for byte.
- The new package passed `smoke_capital.py --quality retro` and `smoke_browser.py` with offline Chromium. Independent `verify_voyages` and corpus checks passed. No errors in either finished browser run. Retain these results, then check the full Prospector, Helmsman and Orbital Network replays against the identical archive. See [browser reproduction](../GETTING_STARTED.md#exercise-the-packaged-game).

## 006E-13 / 14 · From Courier Deck to Spindle and back

- Earlier fleet and control results are at `1b6abcfff3666389fe7a860860a3de2214b701a6`. The new package passed the original Prospector and Helmsman browser flights. `verify_prospector` and `verify_helmsman` accepted both. Three successful guided slip crossings occurred at ticks 1,599, 1,832 and 1,762 respectively for Shrike, Longhaul and Resolute. These browser samples vary with rendering cadence.
- `smoke_jump.py` passed in two isolated offline profiles. `bun scripts/jump-replay.js evidence/fv-006e/jump` and the Python plane and inventory checks matched the climb (12,610 ticks), outbound flight (4,958), return (6,036) and descent (12,690). Actual final credits 201,508. Final journal SHA-256 `8b86ff62ddf660317ed3400b8bd26fe2b80a267ca8582b323facab4961bc9853`. No new errors in those flights.
- Next complete the independent second packaged run with `--compare`, check cancellation and the heavy route in a separate profile, finish the network rerun and record isolated software performance.

## Network and complete local regressions

- Commit `140cfa72344c5bb0a67a3169198680d2fa80d4c2` records both latest historical flight replays and the first packaged loop. Run `bun test` in the repository and Python discovery as above. Results at the frozen runtime were 597 Bun passes, no failures, 411,674 assertions, 24 Python passes. Historical evidence still has an empty diff against PR #17.
- The restarted packaged network voyage, both discovery sidebar checks and HTTP smoke passed. `verify_sidebar` and `verify_network` accepted the fresh results. The previous concurrent timeout remains recorded. No change to the network harness or runtime was required.
- Remaining checks are heavy controls, the second voyage, software frame rates and the clean final review. Compare both journal sets and run `scripts/qualify_jump.py` on the ZIP before submitting a draft.

## 006E-12 / 14 · Independent packaged reproduction

- Network and sidebar commit `e9102b48348659aaedb311c2d8d83da723e3d035`. Both `smoke_jump.py` runs passed against the same v0.6.5 ZIP in separate profiles. The second run used `--compare` against the first. All four journal files were byte-identical. Both Bun source replays, the browser results and the calculated final SHA-256 matched. The three donor reproduction commands in [the source study](JUMP-GATE-SOURCES.md) reproduced the three recorded result files byte for byte.
- `smoke_jump_controls.py` passed independently. Both discarded Shrike trips (ticks 500 and 2,197) restored the same revision 376 with SHA-256 `3217ef1cb38993285291a2063ba3330c9f2972d632cf933180ce206ea8e98054`. The same serial moored at Spindle and Sawtooth. The light aperture was disabled. The controller check was synthetic.
- Next run both software measurements in isolation, preserve their actual frame rates and close the manifest. Use the detached clean verification workflow for the final head and inspect all hosted jobs. No outstanding functional failure observed in this set.

## 006E-16 · Candidate closure and restart

- The paired voyage and cancellation records are at `d3a03858654d60ac4f6c536f93ddea7172bd3c48`, tree `5975386ef7f48613e61aa983f37a59a0ef9f79f8`. This closing commit adds the 155-file [qualification manifest](../evidence/fv-006e/qualification.json), [observations](../evidence/fv-006e/README.md) and original software samples. Identify the exact closing commit and tree with `git log -1 --format='%H %T' -- evidence/fv-006e/qualification.json` or the detached receipt. Keeping that identity outside the manifest avoids a circular digest.
- The local main verifier passed the archive rebuild, protected replay and evidence checks against SHA-256 `d61ae62a95b07cbf201d985514a17c233e6fa895aa8207d91b5cd58f32302c84`. The isolated HIGH 1080p SwiftShader run measured 0.935 FPS and **failed** the 60 FPS target. The fleet checks ranged from 9.670 to 20.494 FPS and also failed the target. No physical GPU, controller or endurance qualification. No current functional failure reproduced after the fixes above.
- Resume by checking `git status --short --branch`, comparing the checked-out tree to the draft head and running [the clean review commands](../evidence/fv-006e/README.md#reproduce-from-a-clean-checkout). Compare the independent ZIP, then inspect the [Flight checks](https://github.com/QSOLKCB/Free-Vector/actions/workflows/flight.yml) run for that exact revision. Extended verification and hosted results belong to the detached receipts and draft PR because they require the finished commit. If they fail, retain diagnostics, fix and reverify. Any package change invalidates these captures.
- The next decision after green checks is Trent's [owner flight](JUMP-GATE.md) on the exact reviewed head, tree and ZIP. No merge, tag, release, Corporate Sovereignty or hardware sign-off is authorised.
