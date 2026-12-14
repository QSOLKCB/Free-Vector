# FV-004 flight record · Hostile Skies

**Review build** · `Free-Vector-v0.4.0-Offline.zip`
**SHA-256** · `07f2ccd21ed29418e1682e0b87ad9d36498daf8e6ecb90efb890a795678963d6`

[Owner decision sheet](OWNER-REVIEW.md) · [Pilot guide](../../docs/LIVING-WORLD.md) · [Reproduction commands](../../GETTING_STARTED.md)

![Fleet Battle over the Iron Plateau](living-fleet.jpg)

## What was flown

The [packaged game](living.json) ran in Chromium 151.0.7922.34 using SwiftShader. The harness extracted the actual HTML, disabled networking, rejected external requests and read copies of flight state. Keyboard input and synthetic relative mouse movements went through the normal controls. No world writes, injected damage or clock jumps. An automatic pilot can be more accurate than a person.

- **Dogfight** offered a clear shot on the first simulation tick. The first Razor fired at the Kestrel at tick 97 (0.81 s). The browser first sampled one at tick 120 (1.00 s of flight). Software rendering slows wall-clock play.
- **Fleet Battle** put up to 6 Dominion and 3 Union craft in view and 11 simultaneous NPC shots in flight. Both factions exchanged fire during an input-free pass. Centre-in-frame counts require a clear line to the camera. They cannot guarantee the number of identifiable silhouettes.
- **Convoy Defence** ended with Orchid at 35/48 HP. **Story** brought Petrel home with 32/38 HP, recorded one delivery and concluded at Reach. Ignoring the distress call loses the ship in the [input tests](../../tests/living.test.js).
- **Arcade** carried five cleared stages to a local best of 16,350. The player can retry each stage from the score on entry. Browser-frame input timing differs from the [fixed tick recordings](replay.json).
- **Free Flight** had visible traffic without selecting a mission. At seed 49619, the [15 matched routes](../../docs/PACING.md) produced an unobstructed forward Pulse opportunity by ten seconds on 15/15 flights, up from 5/15. Enemies were ahead in 35.97% of samples, up from 3.86%. The longest sampled gap was 19.4 seconds. The pilot faced fewer active opponents on average (3.82 versus 8.39). A flight of twelve opponents could spend most of the encounter behind the Kestrel. These are short routes with scripted inputs. They do not guarantee a maximum wait in every situation.

## PR #5 regression checks

- [Canyon Pursuit](../../tests/squadron.test.js) initially registered escape and destruction on the same tick for seed 49619. The corrected flight registers one destruction and no escape, then wins on tick 86. A surviving runner still escapes. Companion cases cover a Union shot and a due blast.
- [Survival and Custom Battle](../../tests/living.test.js) initially threw after placing two of eight Guardians in the north-west corner. The corrected wave admits all eight in each corner with unique IDs and clearance. When both bearings are blocked, neither mode admits a partial wave. Removing the obstruction lets the wave arrive on the scheduled retry.

## Validation

| Status | Scope | Result |
| --- | --- | --- |
| PASS | Accepted baseline | [Owner decision](baseline.json) for the exact reviewed build. Both commits have tree `1edbd9bbf67d26b03d237f83a9cce0734aa20d17`. Fresh checkout at the merge reproduced the approved ZIP byte-for-byte, 133 Bun tests, two Python tests and the earlier extended verification. |
| PASS | Protected flight | Five starts × 1,007 manoeuvre ticks plus initial states. Comparing position, orientation, axes, speed, throttle, burner and fuel yields the same [digest](pacing.json) as the historical checkout. |
| PASS | Regression suite | [172 Bun tests](bun.txt), 165,072 assertions, [two Python integrity tests](python.txt), local vendor lock, duplicate build and extracted member hashes. |
| PASS | Determinism | [14 complete v4 traces](replay.json) including every Instant scenario. Earlier receipts remain separate. The extended verifier regenerates all four rulesets on Bun 1.4.5 Linux x64. |
| PASS | Encounters | [1,000 seeds, 1,000 restarts, 20/20 default Dogfight wins](pacing.json). Warzone ran 72,000 ticks across 5 launches. Peak live counts were 11 opponents, 4 Union actors and 29 NPC projectiles. |
| PASS | Region and resource checks | [Terrain lifecycle](observatory.json), [1,000 audio transitions](audio.json), [source HTTP flight laboratory](http.json), [offline pointer lock and restart](browser.json), [five departures and 620 m/s contact](regions.json), [training](mission.json), [original patrols and freight](hostile.json) and [new modes](living.json). |
| FAIL | Training capture on the [earlier candidate](https://github.com/QSOLKCB/Free-Vector/commit/f0113fdc634adb65d3482eca7f8668c019a9c24f) | [The renderer exceeded a 30-second screenshot wait](mission-timeout.json). The harness now grants the screenshot 120 seconds. The original retry and the subsequent corrected build both passed. No gameplay thresholds changed. |
| FAIL | Sustained 60 FPS in this environment | The software-rendered measurements below are too slow. |
| NOT RUN | Owner hardware and cloud WebGL gameplay | No physical RTX 5060 Ti, driver or controller check here. The named cloud browser previously failed to initialise WebGL 2. The game ran in local Chrome for Testing. |
| OWNER VALIDATION REQUIRED | Enjoyment and release decision | Flight feel, cadence, mission difficulty, radio clarity and visual readability need a human playthrough. No merge or tag approval. |

The [CI workflow](../../.github/workflows/flight.yml) also runs all four exploration courses, the original seven-weapon laboratory and photo tests, all previous combat operations and the cascade flyby on the candidate. Their historical image receipts remain in [FV-003](../fv-003/) and are checked against the earlier package only. Consult the PR checks for the results of those separate reruns.

## Frame delivery

Serial 15-second runs at 1920 × 1080 High. The two FV-003 control results are retained from the earlier runs in this environment. FV-004 measurements were repeated on the corrected archive. The first-frame renderer counts show the work submitted, including occluded triangles. Timings from the lower-resolution mission harness ran alongside other tests and are separate.

| Flight | Frames | FPS | Median ms | p95 ms | Ticks/s | Calls | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [FV-003 · Peaceful A](baseline-benchmark.json) | 29 | 1.93 | 533.3 | 983.3 | 45.8 | 106 | 108,353 |
| [FV-004 · Peaceful A](benchmark.json) | 35 | 2.29 | 450.0 | 966.7 | 54.3 | 106 | 108,353 |
| [FV-004 · Living World, Frontier](frontier-benchmark.json) | 28 | 1.81 | 500.0 | 1166.6 | 48.8 | 119 | 114,995 |
| [FV-004 · original patrols, Warzone](warzone-benchmark.json) | 31 | 2.05 | 416.6 | 999.9 | 43.1 | 119 | 122,907 |
| [FV-004 · 200 HP laboratory](combat-benchmark.json) | 32 | 2.08 | 466.7 | 800.0 | 56.1 | 116 | 116,171 |
| [FV-004 · Peaceful B](repeat-004.json) | 25 | 1.57 | 533.3 | 1366.6 | 37.8 | 106 | 108,353 |
| [FV-003 · Peaceful B](repeat-003.json) | 33 | 2.20 | 383.3 | 1216.7 | 51.3 | 106 | 108,353 |

Both Peaceful flights use ruleset 2. The Living World result includes the additional active aircraft and the director. Its value covers one run and cannot isolate the cost of a particular feature. The nominal fixed rate is 120 ticks per simulated second. A frame advances at most 30 ticks. Slow rendering therefore stretches elapsed wall time. Run the [hardware recipe](../../GETTING_STARTED.md#owner-benchmark-and-flight-review) before drawing conclusions about a desktop GPU.

## Screenshots

[Title](living-title.jpg) · [Dogfight](living-dogfight.jpg) · [Custom setup](living-custom-settings.jpg) · [Convoy](living-convoy.jpg) · [Free Flight](living-living.jpg) · [First Contact](living-stage1.jpg) · [Iron Hammer](living-stage2.jpg) · [Firestorm](living-stage3.jpg) · [The Siege](living-stage4.jpg) · [The Guardian](living-stage5.jpg) · [Final score](living-stage5-won.jpg)

![Petrel calling for help](living-story.jpg)

## Review identity

The pull request and detached receipt hold the exact commit, Git tree, ZIP digest and evidence hashes. Embedding a commit's own SHA in its tree would change that identity. Reproduce it from a clean checkout with the [documented toolchain](../../GETTING_STARTED.md).

```sh
git log -1 --format='%H %T'
bun test
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
uv run --no-project python scripts/package_offline.py
uv run --no-project python scripts/verify_evidence.py dist/Free-Vector-v0.4.0-Offline.zip --extended --receipt dist/FV-004-Review.json
```

The receipt path must be new. Keep the ZIP, checksum and receipt together.
