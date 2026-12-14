# FV-006B · The Orbital Network

**Owner validation required** for the v0.6.2 candidate. Trent approved [the exact Ascension build](baseline.json) after PR #13. Its [detached review](FV-006A-Review.json), [CI and Pages records](baseline-ci.json) and historical evidence are preserved. The previous approval authorises development only.

The [package checksum](Free-Vector-v0.6.2-Offline.zip.sha256) binds [qualification](qualification.json) to the offline build. The detached FV-006B-Review.json contains the candidate commit, Git tree, archive identity and evidence hashes. Create it outside the tracked tree from a clean checkout using the [reproduction commands](../../GETTING_STARTED.md). A file committed inside that same tree cannot contain its enclosing commit ID.

## What actually flew

The [offline browser pilot](voyage/voyage.json) used a synthetic standard controller in Chromium 151.0.7922.34 with SwiftShader, 1280 × 720 RETRO. It restored an Ascension export and made a free charter choice. It flew 24,001 simulation ticks across four legs with ordinary rendering. The observer recorded 22 unique game captures, 11 journal checkpoints, no external requests and no browser errors. The pilot input was automated. No state editor placed a ship at a destination.

| Leg | Ticks | Flight result | Mean / p95 frame interval | Peak draws |
| --- | ---: | --- | ---: | ---: |
| [Courier Deck → Beacon Nine](voyage/picket.jpg) | 4,724 | Climb, seven kills, five recoveries, 4,750 cr settled | 56.5 / 83.4 ms | 74 |
| [Beacon Nine → Meridian](voyage/sling.jpg) | 5,455 | Lane to exchange at up to 800 m/s. Machine Parts cost 103 cr and sold at 313 cr each | 53.6 / 83.3 ms | 59 |
| [Meridian → Sawtooth](voyage/yards.jpg) | 1,913 | Install Pulsar, carry an express load, receive 2,324 cr, sell a personal Fuel Cell bought for 38 cr at 182 cr | 45.5 / 83.3 ms | 61 |
| [Sawtooth → Courier Deck](voyage/home.jpg) | 11,909 | Reopen the exported orbital berth, relaunch, descend and dock with 19,438 cr | 52.2 / 100 ms | 119 |

| [Orbit desk](voyage/network.jpg) | [Final approach](voyage/meridian.jpg) |
| --- | --- |
| ![Local stations and quotes](voyage/network.jpg) | ![Meridian Exchange in flight](voyage/meridian.jpg) |

Inspect the [market](voyage/market.jpg), [contract](voyage/contracts.jpg), [payment](voyage/paid.jpg), [Starhawk](voyage/shipyard.jpg), [Pathfinder](voyage/pathfinder.jpg), [Corsair](voyage/corsair.jpg), [Titan](voyage/titan.jpg) and [reopened berth](voyage/restored.jpg). The browser inspected these hulls. The [Bun ownership route](orbital-fleet.json) separately paid for and flew a Corsair.

## Reproduction and coverage

- **PASS** · 457 Bun tests across 73 files, 320,755 assertions, including 418 inherited tests. Four Python tests, vendor check, offline archive rebuild, [controls](browser.json), [audio](audio.json), [interior audio](depth-audio.json) and [HTTP](http.json). The protected 57,600 ticks, 144 Ascension input comparisons and 500 historical docking legs reproduce.
- **PASS** · [1,008 layouts](survey.json) and 1,008 lane runs with 168 interruptions. Independent impact checks cover 1,008 hull and 1,008 projectile sweeps. Worst forward error was 1.24e−10 m rounded up. [Survey costs](survey-cost.json) measure the host process. Median generation took 0.71 ms per layout.
- **PASS** · [784 physical dockings](lanes.json) over 3,437,120 fixed ticks with 14 hulls × 7 worlds, six directed lanes per pair and two surface legs. The same program checks 24 new synthetic device and schedule combinations. The [exploration script](explore.json) flew 42 legs across all seven worlds, including four job types and one-time finds.
- **PASS** · [1,000 deterministic ledger histories](ledger.json). The observer checks 42,000 aggregate consignments, 12,357 accepted actions, their identical retries, 16,250 refusals and 2,000 interrupted writes with restoration. It settles 250 of each job. These are synthetic accounting cases. [Physical activity](traffic.json) is separate. Freight actors have no authority to settle inventory. A tactical kill never writes a market loss.
- **PASS** · [Frontier patrol](traffic-cost.json) ran 72,000 ticks with four enemies and eight friendlies at peak. The observer saw 40 crews, seven arrivals and two losses. Mean step cost was about 0.203 ms. Sampled process RSS was 103–115 MB including the observer. The [terrain observatory](observatory.json) covers earlier comparable routes and disposal. These bounded workloads cannot establish long-duration stability.

## Performance and limits

**FAIL** · 60 FPS at 1920 × 1080 HIGH on SwiftShader. The earlier [Alien Horizons](../fv-006a/baseline-1080.json) and [Ascension](../fv-006a/candidate-1080.json) runs measured 1.307 and 1.348 FPS. Our [first v0.6.2 run](candidate-1080.json) during verification measured 0.955 FPS with a 5.58 s maximum frame. On separate consecutive runs of the same 15-second Living World workload, [v0.6.1](ascension-solo.json) measured 1.103 FPS and 27.63 ticks per wall second, then [v0.6.2](network-solo.json) measured 1.299 FPS and 30.78 ticks per wall second. This is the ordinary atmospheric workload. See the four recorded legs above for commercial flight at the lower preset. The runs establish neither a speedup nor a dedicated GPU estimate.

**NOT RUN** · Dedicated GPU, physical gamepad, HOTAS, HOSAS, pedals, sustained hardware endurance. No result from FV-004B qualifies this build. The route retains the 30 km ceiling and local patch. Player flights remain continuous. A commercial day still uses aggregate freight. Convoy protection is a voluntary encounter. There is no mining economy, fleet command, simulated interplanetary cruise or automatic carrier transfer.

## Retained failures

1. The [first bearing](first-approach.json) had only 101 m clearance. A [220 m lateral entry](aperture.json) was legal at the relay but met a habitat after 249.79 m. The [revised bearing](approach.json) cleared 265.20 m on the central check. The old failure and revised path both run in the test suite.
2. At Vesper (1, 12000, 0) reconstructs at 11999.99999999997 m altitude. The small error changes a discrete decision. Thresholds stay in patch coordinates.
3. A pilot at cinderWest with the last journal slot reserved for landing could get a charter-required error. The correction keeps solid network geometry and limits available destinations to surface gates. The bounded journal test covers this case.
4. Chromium's offline policy refused a harness string evaluation. A later observer assumed every pickup had a wreck ID and failed on null. The harness now polls without that evaluation and handles optional IDs. The archive keeps its offline policy. Only the final successful pass supplies the voyage above.

## Owner flight card

1. Export your captain and confirm the free charter. Compare credits and parked vessels. Try the [worked Peaceful trade](../../docs/PORT-GUIDE.md).
2. Climb on Frontier. Break out of a lane to defend cargo, fly the belt, then look under the broken hauler. Try the telescope at 500 m/s or less. Dock to save.
3. Take a job, check the sealed hold, ride the return lane and complete the final approach by hand. Verify a single payment and try the new dealer.
4. Export, close the game, reopen and restore at the correct orbital berth. Descend and check the cargo, ship and surface handling. Compare other worlds and try your own controls.

Please report station readability, pacing, navigation, combat, trading margins, performance and anything that interrupts a second trip. An owner decision should identify the exact commit, tree and archive. Merging and tagging require separate approval.
