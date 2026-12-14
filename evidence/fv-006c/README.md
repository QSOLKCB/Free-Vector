# FV-006C · The Capital Fleet

**Owner flight review required.** Start with [Cut the drive and the owner checklist](../../docs/CAPITAL-FLEET.md#owner-flight-review). Use a separate browser profile for automated test saves. Importing a save replaces the current checkpoint. Keep an export of your regular captain.

[Package checksum](Free-Vector-v0.6.3-Offline.zip.sha256) · [Evidence and tool digests](qualification.json) · [Packaged voyages](voyages/voyages.json) · [Carrier operations](../../docs/CARRIER-OPERATIONS.md) · [Provenance](../../docs/FLEET-PROVENANCE.md)

![Frigate leaving the external slip in The outer line](voyages/battle.jpg)

## Which build flew

Trent [accepted FV-006B for progression](baseline.json). Its [detached candidate receipt](FV-006B-Review.json) and [merged checkout](FV-006B-Merge.json) differ only by commit. The [post-merge checks](baseline-ci.json) cover ten Flight jobs and Pages at dd44c938. Retain both the [original](../fv-006b-5358eb1/) and [sidebar-corrected](../fv-006b/) packages' records in place. The [preflight study](studies/) concerns the earlier network, including possible neutral input delays that reproduce different earnings. A witness for a receipt cannot identify the human input history.

The v0.6.3 ZIP was built independently in two output directories with Bun 1.4.5 and compared in full. The detached FV-006C review records the clean checkout commit and tree. It belongs outside that tree. Browser observations use Chromium 151.0.7922.34, Playwright 1.62.0, offline mode and SwiftShader. Source-only HTTP and Web Audio checks carry source digests. The archive contains no test automation.

## Two paid flights, then an unpaid battle

The [pilot](../../scripts/smoke_capital.py) imports real journals through the native file chooser and sends synthetic controls at observed frame boundaries. It reads snapshots without setting time, pose, damage, balances or rewards. The screenshots are live frame captures. Their names describe the requested phase. At low frame rates a capture can arrive after a target has already been destroyed. The event records establish the tick and consequence.

| Evidence | Kestrel 07 | Shrike |
| --- | --- | --- |
| Starting account | [Network revision 13](voyages/historical.json), 19,438 CR | [Funded revision 373](voyages/funded.json), 403,725 CR |
| Equipment | Existing regular vessel | [Purchase](voyages/boarded.json) −150,000 CR, [Arc servos](voyages/fitted.json) −16,000 CR |
| Departure | [Dawn Ark](voyages/wing-launch.jpg) | [External slip](voyages/captain-launch.jpg) |
| Engine disabled → reduced limit | [275 → 276](voyages/wing-attack.jpg) | [225 → 226](voyages/captain-attack.jpg) |
| Physical recovery | [Tick 2,375](voyages/wing-approach.jpg) | [Tick 3,038](voyages/captain-approach.jpg) |
| Two identified wrecks | [Revision 14](voyages/wing-paid.json), 24,238 CR | [Revision 376](voyages/captain-paid.json), 242,525 CR |

The two branches of the historical log are independent. Both complete **Subsystem assault** on Cadet. Flight inputs include a follow order, target approach, firing, drive selection, salvage and docking. The drive limit falls from 64 to 12.8 m/s. The Shrike also fires from an automatic turret and absorbs a hit on the forward screen. [Restore](voyages/restored.jpg) checks the exported bytes after closing the browser. [Switching back](voyages/fighter.json) at revision 377 leaves the upgraded corvette at the same yard. The [Academy](voyages/academy.jpg) and [paused tactical map](voyages/tactics.jpg) leave that checkpoint unchanged.

**Funded test account.** The [fixture generator](../../scripts/capital-fixture.js) extends the v0.6.2 Sawtooth checkpoint through 90 synthetic trade legs. It uses the ledger to buy and sell. This is accelerated funding. The [sensitivity study](studies/income.json) is a route sample, without a claim about typical play time. In an isolated profile, import [the funded save](voyages/funded.json) for an immediate owner test.

The [flight verifier](../../scripts/verify_capital.py) reconstructs launch, inbound displacement and radial clearance. The [economic verifier](../../scripts/verify_fleet_ledger.py) checks predecessor identity, receipts, settlement, markets, stock, consignments, the retained airframe and replay after restoration. [Mutation tests](../../tests/test_capital_evidence.py) include a balanced transfer against the wrong payer. Live convoy survival can earn a fee. Visible ships never settle aggregate market freight.

## Independent checks

- [Geometry](geometry.json) compares 1,024 contact cases in both orders, hardpoints, corridors and rail collisions. Fourteen regular hulls use the carrier. Three heavy classes use the slip. [Turning sweeps](../../docs/CAPITAL-GEOMETRY.md) have a conservative margin.
- [Fleet](fleet.json) covers 1,000 seeded scenarios, 240,144 sampled ticks, 21 heavy recoveries and 72,000 additional endurance ticks across twelve episodes. NPCs caused 128 kills in the endurance run. Peak counts in the scenario sample were 19 ships and 56 simultaneous shots.
- [Turrets](turret.json) covers 1,024 damage and obstruction cases and retains a Vesper boundary flip. Keep the earlier [Ascension counterexample](../../docs/COORDINATE-FRAMES.md).
- [Carrier](carrier.json) checks the production transforms with independent arithmetic for 1,944 forward/inverse cases and 45 derivatives. It checks 4,681 short and 1,024 seeded serial histories plus six fault and control sorties. The separate [INVARIANT reference](carrier-reference.json) includes all eight tests and the upstream negative observation. Only preauthorised serials can reinforce. No reinforcements are authorised in live duty.
- [A failed early diversion](early-diversion.json) hit the deck at tick 65. The corrected pilot clears the original channel first and reaches the rescue slip at tick 1,357. Recovery requires station keeping. Instantaneous moving-frame checks establish no general rotating collision guarantee.
- [Ledger](capital-ledger.json) covers 1,000 funded histories, 8,000 transactions, 8,000 retries and 2,000 interrupted writes. Hangar events are local to a sortie. Durable pilot settlements retain their own revision and receipt checks. No concurrent multi-writer guarantee is inferred.
- The [new commercial voyage](network/voyage.json) repeats the network journey including export and re-entry. The [sidebar](sidebar/sidebar.json) exercises both chart variants. Original expected traces remain fixed at 57,600 Free Flight ticks, 144 historical input comparisons and 500 Ascension legs.
- Local regression passed 510 Bun tests with 322,133 assertions and seven Python tests. The original 459 Bun tests remain. Controller and flight automation is synthetic.

## Performance and scope

[Instrumented CPU observations](cost.json) measure simulation only. [Shared cold entry](fleet-cold.json) and [concurrent workloads](fleet-shared.json) were captured with other local work in progress. [Separate Academy observations](fleet-performance.json) cover RETRO at a 1280 × 720 viewport. [The HIGH workload](candidate-1080.json) is the 1920 × 1080 historical living-world route. Its predecessor [missed 60 FPS](../fv-006b/candidate-1080.json). Each capture reports success of the measurement independently of the FPS target. Geometry and texture counters after disposal do not establish heap stability. Dedicated GPU performance, physical peripherals and hardware endurance remain **NOT RUN**.

All software observations here missed the 60 FPS target. HIGH averaged 0.979 FPS over 15 frames in 15.316 seconds. At RETRO the browser scaled its drawing buffer to 568 × 320. The following figures include observation overhead. The second run had no other game checks running locally. These samples cannot establish a speedup.

| Workload | Concurrent FPS | Separate FPS |
| --- | ---: | ---: |
| Fighter patrol | 1.165 | 5.867 |
| Corvette | 1.218 | 11.606 |
| Frigate | 2.034 | 10.574 |
| Carrier launch | 0.916 | 13.885 |
| Small fleet | 1.124 | 15.124 |
| Large fleet | 1.371 | 8.537 |
| Bounded endurance | 1.713 | 13.877 |

## Reproduction

Use the [pinned tool and browser commands](../../GETTING_STARTED.md#verify-and-build) from a clean checkout. For new observations choose fresh output paths. Keep their runtime and conditions together. Timings, captures and browser input schedules are observations. Compare deterministic JSON byte-for-byte with extended verification.

```sh
ZIP=dist/Free-Vector-v0.6.3-Offline.zip
uv run --no-project python scripts/package_offline.py
uv run --no-project python scripts/package_offline.py --output dist/second
cmp "$ZIP" "dist/second/${ZIP##*/}"
uv run --no-project python scripts/package_offline.py --verify "$ZIP"
(cd dist && sha256sum --check ../evidence/fv-006c/*.zip.sha256)
uv run --no-project python scripts/verify_evidence.py "$ZIP" --extended --receipt dist/FV-006C-Review.json
CHROME="$(command -v chromium || command -v google-chrome)"
uv run --no-project --with playwright==1.62.0 python scripts/smoke_capital.py "$ZIP" --chromium "$CHROME" --out dist/sorties
uv run --no-project --with playwright==1.62.0 python scripts/benchmark_capital.py "$ZIP" --chromium "$CHROME" --out dist/fleet.json
uv run --no-project --with playwright==1.62.0 python scripts/benchmark.py "$ZIP" --chromium "$CHROME" --software --living --seconds 15 --output dist/high.json
```

For a new candidate, retain this edition first. Rebuild and recapture every applicable report, then generate the new manifest with `uv run --no-project python scripts/verify_capital.py "$ZIP" > dist/qualification.json`. Inspect it before placing it with the reports. A new manifest alone cannot qualify an old observation.
