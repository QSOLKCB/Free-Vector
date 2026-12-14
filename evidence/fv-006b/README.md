# FV-006B · The Orbital Network

**Owner validation required** for the v0.6.2 candidate. Trent approved [the exact Ascension build](baseline.json) after PR #13. Its [detached review](FV-006A-Review.json), [CI and Pages records](baseline-ci.json) and historical evidence are preserved. The previous approval authorises development only.

The [package checksum](Free-Vector-v0.6.2-Offline.zip.sha256) binds [qualification](qualification.json) to the offline build. The detached FV-006B-Review.json contains the candidate commit, Git tree, archive identity and evidence hashes. Create it outside the tracked tree from a clean checkout using the [reproduction commands](../../GETTING_STARTED.md). A file committed inside that same tree cannot contain its enclosing commit ID.

## Sidebar recovery · FV-006B-R1

The [original directory](../fv-006b-5358eb1/README.md) is an unchanged snapshot from `5358eb11e0b99514c77262d1b71fc266a0e2faec`, tree `94c746fda9ac424e12e295989d3c5f343163a86b`. Its [original detached receipt](FV-006B-5358eb1-Review.json) covers all 64 files and ZIP `4c67520a80939060d311aa2fb12269a0135786456492088a1704e1e5a549ce94`. The verifier checks that complete manifest and rechecks the archived voyage independently.

[The correction](https://github.com/QSOLKCB/Free-Vector/commit/377bb9672ae77cdd58a76e735697e9c7add85752) uses a gate's normal to distinguish it from a signal with a sponsoring port. All new packaged browser runs used ZIP `11d86232c06524333b2cce9378d452a6a71e135fc9165f1acc5f73a43c8ecd9e` except the explicitly labelled negative control and v0.6.1 comparison. Two independent builds with Bun 1.4.5 produced identical bytes. The runtime source tree at the correction was `9ca3b8afcbe4e0ac36cb83961b814a271f03525b`. The detached receipt identifies the final checkout including this evidence.

The [packaged pointer test](../../scripts/smoke_orbital_sidebar.py) imported the same Ascension berth in two fresh browser profiles per ZIP. The [original failures](sidebar-before/sidebar.json) and [corrected results](sidebar/sidebar.json) are separate from the commercial flight.

| Signal | Original selection | Corrected selection |
| --- | --- | --- |
| [Knifepoint lost hauler](sidebar/network.jpg) | Tick 88, cinderWest changed to pad, no waypoint | Tick 84, cinderWest retained, `space\|cinder\|ark` marked |
| [Limb probe](sidebar/ascension.jpg) | Tick 76, orbit changed to pad, no waypoint | Tick 75, orbit retained, `space\|cinder\|survey` marked |

All five signal clicks preserved their destination, pending earnings, position, tick and journal on the corrected ZIP. Clear removed the waypoint. The surface gate and relay changed destination and cleared the mark. The [two Bun tests](../../tests/orbital-sidebar.test.js) also check the copied position and object identity. Both failed against the original source and passed on the correction with 63 assertions. Another 44 navigation, chart and orbital tests passed with 4,915 assertions.

## What actually flew

The [offline browser pilot](voyage/voyage.json) used a synthetic standard controller in Chromium 151.0.7922.34 with SwiftShader, 1280 × 720 RETRO. It restored an Ascension export and made a free charter choice. It flew 24,001 simulation ticks across four legs with ordinary rendering. The observer recorded 2,468 frames, 22 unique game captures, 11 journal checkpoints, no external requests and no browser errors. The pilot input was automated. No state editor placed a ship at a destination.

| Leg | Ticks | Flight result | Mean / p95 frame interval | Peak draws |
| --- | ---: | --- | ---: | ---: |
| [Courier Deck → Beacon Nine](voyage/picket.jpg) | 4,715 | Climb, seven kills, five recoveries, 4,750 cr settled | 56.0 / 99.9 ms | 74 |
| [Beacon Nine → Meridian](voyage/sling.jpg) | 5,463 | Lane to exchange at up to 800 m/s. Machine Parts cost 103 cr and sold at 313 cr each | 232.4 / 700 ms | 59 |
| [Meridian → Sawtooth](voyage/yards.jpg) | 1,913 | Install Pulsar, carry an express load, receive 2,324 cr, sell a personal Fuel Cell bought for 38 cr at 182 cr | 148.8 / 333.4 ms | 61 |
| [Sawtooth → Courier Deck](voyage/home.jpg) | 11,910 | Reopen the exported orbital berth, relaunch, descend and dock with 19,438 cr | 84.9 / 183.3 ms | 119 |

The two physical lane passages ran from ticks 490 to 4,964 and 474 to 1,405 of their respective legs. The independent verifier checked the aperture crossings, arrival positions, bounty and salvage identities, 11 journal revisions, local transfers, commodity totals and escrow. Accounted cash remained 35,502,500 cr after the charter. The final pilot held 19,438 cr and no cargo.

Every saved player state matched the corresponding original checkpoint. The only changes in the exported journals were three leg durations (−9, +8, 0 and +1 ticks across the four legs). The synthetic controller sends inputs on browser frames, which vary with rendering and capture time. The fixed-input replays below use identical tick schedules. All six deterministic network reports matched the original bytes.

| [Orbit desk](voyage/network.jpg) | [Final approach](voyage/meridian.jpg) |
| --- | --- |
| ![Local stations and quotes](voyage/network.jpg) | ![Meridian Exchange in flight](voyage/meridian.jpg) |

Inspect the [market](voyage/market.jpg), [contract](voyage/contracts.jpg), [payment](voyage/paid.jpg), [Starhawk](voyage/shipyard.jpg), [Pathfinder](voyage/pathfinder.jpg), [Corsair](voyage/corsair.jpg), [Titan](voyage/titan.jpg) and [reopened berth](voyage/restored.jpg). The browser inspected these hulls. The [Bun ownership route](orbital-fleet.json) separately paid for and flew a Corsair.

## Reproduction and coverage

- **PASS** · 459 Bun tests across 74 files, 320,818 assertions, including 418 inherited tests. Four Python tests, vendor check, offline archive rebuild, [controls](browser.json), [audio](audio.json), [interior audio](depth-audio.json) and [HTTP](http.json). The protected 57,600 ticks, 144 historical input comparisons (48 original plus 96 Ascension) and 500 historical docking legs reproduce.
- **PASS** · [1,008 layouts](survey.json) and 1,008 lane runs with 168 interruptions. Independent impact checks cover 1,008 hull and 1,008 projectile sweeps. Worst forward error was 1.24e−10 m rounded up. [Survey costs](survey-cost.json) measure the host process. Median generation took 0.69 ms per layout.
- **PASS** · [784 physical dockings](lanes.json) over 3,437,120 fixed ticks with 14 hulls × 7 worlds, six directed lanes per pair and two surface legs. The same program checks 24 new synthetic device and schedule combinations. The [exploration script](explore.json) flew 42 legs across all seven worlds, including four job types and one-time finds.
- **PASS** · [1,000 deterministic ledger histories](ledger.json). The observer checks 42,000 aggregate consignments, 12,357 accepted actions, their identical retries, 16,250 refusals and 2,000 interrupted writes with restoration. It settles 250 of each job. These are synthetic accounting cases. [Physical activity](traffic.json) is separate. Freight actors have no authority to settle inventory. A tactical kill never writes a market loss.
- **PASS** · [Frontier patrol](traffic-cost.json) ran 72,000 ticks with four enemies and eight friendlies at peak. The observer saw 40 crews, seven arrivals and two losses. Mean step cost was about 0.319 ms. Sampled process RSS was 106.9–120.2 MB including the observer. The [terrain observatory](observatory.json) covers earlier comparable routes and disposal. These bounded workloads cannot establish long-duration stability.

## Performance and limits

**FAIL** · 60 FPS at 1920 × 1080 HIGH on SwiftShader. [The original candidate](../fv-006b-5358eb1/README.md) measured 0.955 FPS during verification and 1.299 FPS separately. The [corrected package during verification](candidate-1080.json) measured 0.554 FPS with a 6.333 s maximum frame. The captures below ran consecutively, one browser at a time, while a CPU replay was running. They use the same Living World route, seed 49619, two-second warm-up and 15-second requested window.

| ZIP | Frames | FPS | Ticks per wall second |
| --- | ---: | ---: | ---: |
| [Ascension v0.6.1](ascension-solo.json) | 18 | 1.158 | 24.18 |
| [Corrected v0.6.2](network-solo.json) | 16 | 0.998 | 21.71 |

These short software trials cannot establish a speedup or predict dedicated GPU performance. The commercial route used RETRO and includes screenshots, observer overhead and concurrent verification. To repeat a software trial, set ZIP and CHROME as in [Getting started](../../GETTING_STARTED.md) and run the following command for each verified archive with a fresh output path.

```sh
uv run --no-project --with playwright==1.62.0 python scripts/benchmark.py "$ZIP" --chromium "$CHROME" --software --living --seconds 15 --output dist/measurement.json
```

**NOT RUN** · Dedicated GPU, physical gamepad, HOTAS, HOSAS, pedals, sustained hardware endurance. No result from FV-004B qualifies this build. The route retains the 30 km ceiling and local patch. Player flights remain continuous. A commercial day still uses aggregate freight. Convoy protection is a voluntary encounter. There is no mining economy, fleet command, simulated interplanetary cruise or automatic carrier transfer.

## Retained failures

1. The [first bearing](first-approach.json) had only 101 m clearance. A [220 m lateral entry](aperture.json) was legal at the relay but met a habitat after 249.79 m. The [revised bearing](approach.json) cleared 265.20 m on the central check. The old failure and revised path both run in the test suite.
2. At Vesper (1, 12000, 0) reconstructs at 11999.99999999997 m altitude. The small error changes a discrete decision. Thresholds stay in patch coordinates.
3. A pilot at cinderWest with the last journal slot reserved for landing could get a charter-required error. The correction keeps solid network geometry and limits available destinations to surface gates. The bounded journal test covers this case.
4. Chromium's offline policy refused a harness string evaluation. A later observer assumed every pickup had a wreck ID and failed on null. The harness now polls without that evaluation and handles optional IDs. The archive keeps its offline policy. Only the final successful pass supplies the voyage above.

## Owner flight card

1. Export your captain and confirm the free charter. Compare credits and parked vessels. Try the [worked Peaceful trade](../../docs/PORT-GUIDE.md).
2. Launch from Beacon Nine for Meridian Exchange. Press **M** and click the Knifepoint lost hauler. Check that the waypoint appears, Meridian remains selected and the flight stays paused. Clear it, resume and boost into the lane. Break out of a lane to defend cargo, fly the belt, then look under the broken hauler. Try the telescope at 500 m/s or less. Dock to save.
3. Take a job, check the sealed hold, ride the return lane and complete the final approach by hand. Verify a single payment and try the new dealer.
4. Export, close the game, reopen and restore at the correct orbital berth. Descend and check the cargo, ship and surface handling. Compare other worlds and try your own controls.

Please report station readability, pacing, navigation, combat, trading margins, performance and anything that interrupts a second trip. An owner decision should identify the exact commit, tree and archive. Merging and tagging require separate approval.
