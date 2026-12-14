# FV-004B · The Atmospheric Frontier

**v0.4.1 review candidate** · [Baseline authorisation](baseline.json) · [Owner flight card](OWNER-REVIEW.md) · [Build and test](../../GETTING_STARTED.md)

**Package SHA-256** `604fc7268dbd562b01f7a8faf6bef8f32a8d04c316fa47e90f8d9ace41d16dee`. The [checksum](Free-Vector-v0.4.1-Offline.zip.sha256) identifies the 1,128,622-byte ZIP. The review PR and detached receipt bind the candidate commit and tree. Rebuilding or verifying the archive does not require contacting a service.

## Fly the new routes

| Climb from the Great Rift | Inside the deck |
| --- | --- |
| ![Climb with Classic Atmospheric](ascent.jpg) | ![Cruising amid cloud](cloud.jpg) |
| ![Upper air above the deck](upper.jpg) | ![Descending to the same valley](return.jpg) |
| ![Free Flight contacts in cloud](cloud-patrol.jpg) | ![Upper patrol exchange](upper-battle.jpg) |
| ![Upper Custom Battle](upper-custom.jpg) | ![Cloudbreak approaching Zenith](cloudbreak.jpg) |
| ![Approach to the valley enclosure](bore-approach.jpg) | ![Shaft with physical light rails](bore.jpg) |
| ![Glasswing crystal gallery](cavern.jpg) | ![Bore exit with seven gates](bore-won.jpg) |

**PASS** · [Offline Chromium 151, Classic, 1152 × 648](atmosphere.json) ran the extracted game entry point with network access disabled. Playwright used the menus, real pointer lock, keys and synthetic relative mouse movement. The observer read public flight reports. All six flights had zero reported browser errors and unexpected requests. Thirteen screenshots have SHA-256 digests and before/after state snapshots. The exact exposure tick can fall between those readings.

- A single Peaceful flight with Classic Atmospheric reached 5,943 m and 794.6 m/s at different points, recording surface → cloud → above → upper → above → cloud → surface. Every observed frame stayed within the allowed displacement per elapsed tick.
- The first observed incoming shot aimed at the pilot occurred at tick 153 in cloud, 118 in upper Free Flight and 106 in upper Custom Battle. Each pilot also fired. These are observation ticks, rounded up to a rendered frame.
- [Cloudbreak](cloudbreak-won.jpg) settled all nine gates on tick 4,944. Glasswing Bore settled seven on tick 2,816. Both were continuous flights. The [bore](../../docs/CAVERN.md) is a constructed enclosure above the existing valley floor. The 626 solid parts include the floors, walls, overhead slabs, pillars and rails. Curved passages and terrain excavation remain future work.

## Checks and limits

| Result | Scope |
| --- | --- |
| PASS | Merged FV-004 tree matched the owner's supplied candidate. The original 172 tests and two packaging tests passed. The approved ZIP reproduced byte for byte. Extended historical verification passed. |
| PASS | [203 Bun tests](bun.txt) and [two Python tests](python.txt). An independent 720-tick trajectory from the accepted merge pins the default flight controller. |
| PASS | [Ten atmospheric traces](replay.json) with both handling choices at 24 and 165 FPS. [Replay procedure](../../docs/INVARIANTS.md) retains the first four generations. Same-runtime comparisons use Bun 1.4.5 on Linux x64. |
| PASS | [Collision corpus](velocity.json) exercised 1,471 speeds at 0.5 m/s spacing. 17,652 hull sweeps, 14,710 ray comparisons and 27,949 outgoing and incoming shot cases. See the [bounds and limitations](../../docs/VELOCITY-COLLISION.md) for intermediate speeds. |
| PASS | [Vertical pacing](vertical.json) on 105 flights, including 15 historical controls. All 90 expanded flights offered an unobstructed nominal Pulse opportunity in the first ten seconds and drew hostile fire. |
| PASS | [Terrain endurance](observatory.json) over both comparison widths, [local HTTP and flight lab](http.json), [audio](audio.json), [controls, restart and impact](browser.json), [five regions](regions.json), [training](mission.json) and [earlier patrols](hostile.json). |
| NOT RUN | Physical RTX 5060 Ti, physical gamepad and owner desktop frame rates. |
| OWNER VALIDATION REQUIRED | Default handling, optional curve, readability, challenge and enjoyment. Verify the exact build on the [flight card](OWNER-REVIEW.md). |

**Earlier experiment · FAIL.** A [development pass](interim.json) left a 39.7 s gap between forward opportunities on the fastest low route. The director now checks for vertical separation and a clear approach before requesting another bounded contact. The longest such gap across the 15 Classic surface flights fell to 11.5 s. The archived FV-004 control measured 19.4 s. There was a trade-off. Aircraft appeared in the forward sample cone 31.84% of the time in Classic surface flight, against 35.97% historically. [Full results](../../docs/VERTICAL-PACING.md) separate the two profiles and three departures. Visible cloud density is approximate and can differ from the simulation's fixed sensor layer.

The Warzone endurance pilot lost its first hull. Its next sortie completed eleven surface-to-upper-air round trips, reaching 10,233 m. The 72,000-tick run checked identity, displacement and resource limits including the loss. An earlier 58-second test failed because the first pilot died. The revised 120-second test counts a return only within one uninterrupted sortie.

## Reproduce

Use the [launch and browser commands](../../GETTING_STARTED.md). In a clean checkout on the reference runtime, place the delivered ZIP and its checksum together in dist or rebuild the ZIP. Write the receipt to a fresh path outside tracked files.

```sh
bun test
uv run --no-project python scripts/package_offline.py
uv run --no-project python scripts/verify_evidence.py dist/Free-Vector-v0.4.1-Offline.zip --extended --receipt dist/FV-004B-Review.json
```

The verifier checks exact replay bytes, package rebuilding, baseline identities, recorded flights and image hashes. Browser reruns can differ in frame timing. Legacy FV-003 captures of other operations and the historical FV-004 Warzone and lab benchmarks are checked against their own ZIP identities. The CI jobs exercise the earlier activities again on the candidate. Preserve the distinction between archived records, this local run and current GitHub checks.

## Corrected clearance conditions

**FAIL on the original inputs, PASS after correction.** [Six archived control sequences](clearance.json) won while one or more assigned defenders were alive. The current simulation continues at the same tick with the same surviving identities and a live objective marker. The [regression pilot](../../tests/clearance.test.js) resumes each flight and finishes it through normal input. The table compares the old playback with separate [offline browser flights](living.json) on the corrected build.

| Activity | Live defenders at old win | Defenders destroyed in corrected browser flight | Live at new win | Result |
| --- | ---: | ---: | ---: | --- |
| Arcade II | 2 | 5 / 5 | 0 | [Result screen](living-stage2-won.jpg) |
| Arcade III | 1 | 3 / 3 | 0 | [Result screen](living-stage3-won.jpg) |
| Arcade V | 4 | 5 / 5 | 0 | [Result screen](living-stage5-won.jpg) |
| Story including raiders | 1 | 4 / 4 | 0 | [Result screen](living-story-won.jpg) |
| Ground Assault | 2 | 5 / 5 | 0 | [Result screen](living-ground-won.jpg) |
| Guardian Encounter | 4 | 5 / 5 | 0 | [Result screen](living-guardian-won.jpg) |

Every credited aircraft and armed site has a recorded identity, death tick and zero HP. The final 85-tick delay and empty detonation queue are also checked. A freighter can still win by arriving safely. Custom timer and team score victories retain their own end conditions. Old ruleset 4 replays reproduce the original outcomes, including the six counterexamples.

## Historical modes and frame delivery

**PASS** · The [Living World pilot](living.json) completed Arcade, scoring 17,700 through the Guardian, and brought Petrel home in Story. It won Dogfight, Convoy Defence, Ground Assault, Guardian Encounter and Custom Battle, and observed the fleet battle and archived Living World patrol. These runs explicitly select original airspace in Custom Battle and Free Flight. The [atmospheric pilot](atmosphere.json) covers their new choices. The six offline capture reports bind 50 screenshots to this package.

| 1920 × 1080 High, Chromium 151 SwiftShader | Mean FPS | p50 / p95 frame interval | Ticks per wall second |
| --- | ---: | ---: | ---: |
| [Archived Peaceful, ruleset 2](benchmark.json) | 1.66 | 483.3 / 1,166.7 ms | 40.49 |
| [Atmospheric Frontier, ruleset 5](frontier-benchmark.json) | 1.65 | 533.3 / 1,600.0 ms | 41.89 |

**PASS** for recording the two workloads serially, **FAIL** for 60 FPS under software rendering. Frontier includes traffic and cloud rendering. These timings cannot isolate the cost of clouds. The [earlier FV-004 Frontier sample](../fv-004/frontier-benchmark.json) measured 1.81 FPS rounded to two decimals. Small samples and long outliers preclude a performance equivalence claim. The 250 ms catch-up cap limits ticks on slow frames. [Hardware and software commands](../../docs/PERFORMANCE.md) describe separate checks.
