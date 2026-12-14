# Ascension flight trials

The [flight receipt](../evidence/fv-006a/flights.json) describes synthetic piloting of the production 120 Hz simulation on Bun 1.4.5. It records commanded routes, crossings and pilot outcomes. The [cost samples](../evidence/fv-006a/flight-cost.json) vary with machine load. Run these checks from the checkout root.

```sh
bun test tests/ascension-flight.test.js
bun scripts/ascension-flight.js --metrics flight-cost.local.json > flights.local.json
cmp flights.local.json evidence/fv-006a/flights.json
```

The standalone script runs in a fresh process because the input fixtures install temporary DOM and Gamepad API substitutes. Allow a few minutes. Omitting `--metrics flight-cost.local.json` produces the same deterministic receipt. The headless script does not exercise the renderer, a physical controller, a save device or human judgement.

## Flying the routes

Seed 49619, Peaceful, ten hulls, 25 local ports and seven planetary environments. Fixtures provide each hull already owned, one point of hull wear and a local departure berth. The pilot buys a screen and one unit of machinery. Non-Cinder fixtures pay the normal transfer fare. These starts test route feasibility independently of the time or credits needed to acquire the hulls.

Each of 250 flights launches on the selected gate bearing. The synthetic pilot holds throttle up and boost. The ship changes speed with its own engine, fuel and governor. Every flight docks at its own orbital outpost, settles, launches on the opposite handling profile and returns to its departure port. Each leg begins at the physical station. There are no pose corrections between launch and docking.

- **PASS** across 500 gate settlements and 3,044,234 direct flight ticks. Both `fv004` and `classic-v1` appear on each route, one per direction. The runs do not cover every possible equipment combination.
- Every movement chord has the expected speed divided by 120. The final segment must cross the independent plane through the target and land inside its disk. The oracle uses the outpost's surface hub for the ascent normal, including departures from other ports. Worst centreline miss rounded up to a whole micrometre was 1 µm.
- The Cinder Kestrel from Courier Deck reached 12 km on tick 2,945, 16 km on tick 4,081 and docked on tick 4,695 (39.125 simulated seconds). The return on Classic Atmospheric took 5,327 ticks.
- Pilot snapshot, vessel, loadout, ammo, damage, cargo and storage checks bracket the actual flight transaction. Only a successful gate crossing can supply the settlement action. Each accepted leg advances the revision and commercial day exactly once.
- Seven additional Kestrel detours use mouse increments of 0.002 rad, capped at 0.028 rad every two ticks. Each visits its planet's probe, derelict and research pod, returns through the probe and docks. Each flight registers exactly three unique discoveries, one recovered kit and 1,420 credits. All 21 orbital sites were reached.

The focused tests additionally fly a sealed courier delivery up to local orbit and back to Meridian. The escrow, mission and pilot snapshot stay unchanged through all four crossings. Other tests miss the orbital aperture, turn and dock from the far side, and verify that leaving the patch with an outstanding discovery preserves only the earlier docked snapshot.

## Adversarial crossings and identity

The [script](../scripts/ascension-flight.js) sets absolute tolerances before running. Local position and impact error are limited to 10⁻⁷ m, unit attitude and nose-vector error to 10⁻¹², velocity error to 10⁻⁹ m/s and fuel error to 10⁻⁹ fuel units. Identity, counters and integer state require exact matches. See [coordinate frames](COORDINATE-FRAMES.md) for the independent survey-frame oracle.

The boundary fixtures vary initial kinematics using deterministic streams starting at 49619 through 50682. The world seed remains 49619. There are 152 starts per planet and 532 per threshold. For each, the pilot fires on tick one, crosses upward on tick two, reverses on tick three and aborts the descent on tick four. These extreme half-turn inputs exercise the simulation command bound. They say nothing about human steering speed. Initial speeds span the admitted 65–800 m/s interval. Cases include vertical and inverted attitudes.

- **PASS** across 1,064 cases and 3,192 threshold crossings. Each case retains the exact captain snapshot, flight references, navigation objective, pending event state, hull, shield and active projectile. Only the initial shot spends ammunition. Its cooldown and lifetime continue across all three crossings.
- Independent projections use the sampled pitch and an explicit quaternion expansion. The coasting shot follows its original 1,390 m/s vector even after the pilot reverses. The per-case trace digests are combined in world and case order.
- Sixteen synthetic occlusion fixtures exercise both travel directions, thresholds and upright or inverted Wraiths. A 3,600 m/s projectile crosses 30 m during one tick. A 1 mm plate placed 12.8 m beyond the boundary stops the shot and subsequently the hull. Removing the plate allows exactly one hit and free passage. A lost craft cannot continue advancing or settle a reward.
- Paired atmospheric trajectories compare tick, pose, angular input ramps, speed, throttle, shield and fuel exactly until the old 12 km ceiling. Only the opted-in flight continues.
- Six synthetic input configurations, four render schedules, both thresholds and both profiles yield 96 matches to an independent normalized command sequence. Each run covers 192 ticks including a crossing on tick 35. The receipt compares command histories, sampled state histories and the final state excluding the terrain cache. Frame schedules process the same input samples at prescribed ticks. Arbitrary hardware polling jitter remains outside this comparison.

## Repeated flight and resource observations

A single Kestrel uses ordinary steering commands to collect the probe, ascend, return below both transitions 16 times and climb again. It then levels and circles for 30 simulated minutes while firing. The run covers 293,720 ticks, 20,980 emitted shots and at most 11 simultaneous player projectiles. There is still only one pending probe reward. Every 60 ticks the frame report retains vessel and projectile identities. Consecutive report samples reflect 500 origin-cell changes. There is no mutation of the captain and no new flight, terrain, geometry list or orbit object.

The last 216,000 flight steps averaged 75.16 µs in the recorded run. Seven forced-GC process samples at five-minute intervals show 16.97 MB of reported heap at the start and 15.68 MB at the end. The shared terrain cache went from 299 to 306 chunks of 1,024. These figures include the surrounding Bun process. They cannot establish that a browser, GPU or longer-running session is leak-free.

| Altitude | Simulated ticks | Shots | Distance | Mean elapsed time per step |
|---|---:|---:|---:|---:|
| 8 km | 3,600 | 258 | 8.97 km | 72.02 µs |
| 14 km | 3,600 | 258 | 11.91 km | 74.37 µs |
| 18.5 km | 3,600 | 258 | 14.90 km | 68.60 µs |

Each timed sample follows one warm-up on the same northbound track at full throttle, with a synthetic 800 m/s initial condition and no boost. The governor changes the distance flown. These elapsed times include load on the test host. Physical GPU performance, physical peripherals and hardware endurance are **NOT RUN**. Enjoyment, visibility and difficulty remain **OWNER VALIDATION REQUIRED**.

## Retained counterexamples

1. Comparing signed quaternion components directly rejected a correct half-turn followed by its inverse. The same rotation can use either sign. The test now checks the smaller Euclidean distance to the two signed representatives and separately checks the nose direction.
2. An initial check required exactly 800 m/s on an ascending Wraith just below 16 km. The blended governor at 15,996.6 m yields 799.9999324123214 m/s. The descending fixture starts above 16 km and checks exactly 800 m/s. The ascending test retains the measured speed and checks the blend's upper range.
3. An early paired-control fixture commanded roll throughout the initial pitch change and never reached the ceiling within the test interval. Both simulations agreed. The comparison now completes the initial pitch change before applying roll so that it actually probes the protected ceiling.
