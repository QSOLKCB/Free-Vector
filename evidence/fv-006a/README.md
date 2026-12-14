# The Ascension · Flight review

**OWNER VALIDATION REQUIRED** for v0.6.1. Trent's [PASS](baseline.json) concerns the [reviewed v0.6.0 candidate](FV-006-Review.json) merged in PR #12. The new candidate remains separate. The detached `FV-006A-Review.json` records the tested commit, tree, ZIP and evidence digests. Generate it in a clean checkout so the record never needs to contain its own hash.

**Portable build** · [Free-Vector-v0.6.1-Offline.zip.sha256](Free-Vector-v0.6.1-Offline.zip.sha256) · [Rebuild and replay](../../GETTING_STARTED.md) · [What changed](../../docs/ASCENSION.md) · [Exact sources](donor-sources.json)

![The Kestrel over Cinder Reach on a separate HIGH departure from a restored orbital berth](limb.jpg)

## One career on both sides of the clouds

Chromium 151.0.7922.34 flew the extracted ZIP offline using automated keyboard and relative mouse events, normal animation frames and the real flight loop. The [voyage record](voyage/voyage.json) includes timing, inputs, sampled positions, survey fixes, combat events, both journal entries and image hashes. It covers Cinder Reach on Frontier, 1280 × 720 RETRO under SwiftShader. This was an automated flight. Screenshots sample the route. They cannot establish continuity between samples by themselves.

| Ground flight | Climbing through cloud | Crossing 12 km |
| --- | --- | --- |
| ![Along the plateau](voyage/level.jpg) | ![Inside the clouds](voyage/cloud.jpg) | ![Near space](voyage/boundary.jpg) |
| **Approach under fire** | **Beacon Nine** | **Saved in orbit** |
| ![Picket](voyage/intercept.jpg) | ![Service aperture](voyage/outpost.jpg) | ![Outpost services](voyage/orbital-berth.jpg) |
| **Fresh browser** | **Re-entry** | **Home berth** |
| ![Departure](voyage/departure.jpg) | ![Incoming contact](voyage/return.jpg) | ![Docked](voyage/home-berth.jpg) |

1. Restore the [v0.6.0 export](voyage/surface-v3.json) with 2,397 credits, one Machine Parts unit and an existing Kestrel. Fly north for at least a kilometre, fight, change bearing and steer for the station.
2. The first physical gate crossing at tick 4,962 settled seven bounties, five salvage recoveries and one limb probe. The balance reached 8,247. Export the [orbital checkpoint](voyage/orbital-v3.json).
3. Close Chromium. Open the ZIP in a fresh profile and restore the exact export. Depart for Courier Deck. Descend through the same layers. At tick 4,807 the [surface checkpoint](voyage/return-v3.json) settled six bounties and five salvage recoveries. Closing cash was 12,547. The vessel serial and cargo remained the same. The probe paid once. The hub treasury funded both legs. The verifier checks the identities of the events separately from the balances.
4. The [practice run](practice/practice.json) followed the opposing bearings in Peaceful. The [chart](practice/orbital-map.jpg) held tick 4,195 at 16,142 metres. Docking took 4,772 ticks outbound and 4,799 inbound. No career keys survived reload. The [HIGH frame](limb.json) above uses a separate departure from the first [orbital export](limb-pilot.json).

## What the tests establish

| Status | Evidence | Scope |
| --- | --- | --- |
| PASS | [Regression](qualification.json) | 418 Bun tests, 276,048 assertions in 67 files including all 388 baseline tests. Two packaging and two practice observer tests. Vendor, deterministic ZIP and archive checks. 16 protected routes, 57,600 ticks and 48 synthetic input comparisons reproduced unchanged. |
| PASS | [Reference](frames-donor.json) and [binary64](frames.json) | Independent rational controls against the pinned PR #20 reference. 1,024 floating-point cases including forward points, real steps, rebasing, swept contacts and 65,536 repeated conversions. [Limits and assumptions](../../docs/COORDINATE-FRAMES.md). |
| PASS | [Commands](flights.json) | Seven worlds, 25 surface ports, ten hulls. 500 surveyed dockings over 3,044,234 ticks, 21 extra site visits, 1,064 bidirectional boundary fixtures, 3,192 crossings and 96 additional synthetic input comparisons. [Test scope](../../docs/ASCENSION-TRIALS.md). |
| PASS | [Activity](patrol.json) | 16 populated service runs with orbital fire, bounty, wreck and docking. One had no observed shuttle raid. This is a seeded sample. |
| PASS | [Berths](berth.json) | 1,000 synthetic histories including 2,000 flights, 2,000 services, 8,000 refusals, 6,857 retries, 1,000 interruptions and 2,000 restores. No new orbital money or stock. |
| PASS | [Offline controls](browser.json), [HTTP](http.json), [audio](audio.json) and [subterranean audio](depth-audio.json) | Pointer lock, both cameras, held-input clearing, six restarts, terrain loss and recovery, local server and bounded voices. |
| FAIL | [Baseline](baseline-1080.json) and [candidate](candidate-1080.json) | The 60 FPS target failed in both software-rendered tests. |
| NOT RUN | Physical hardware | Dedicated GPU, physical peripherals and long-duration desktop endurance. No earlier GPU receipt applies. |

### Performance and limits

The same 15-second Living World workload at 1920 × 1080 HIGH measured 1.307 FPS and 34.38 simulation ticks per wall second on the accepted ZIP, 1.348 FPS and 33.50 ticks per wall second on the candidate. These short SwiftShader samples do not establish an improvement. The 120 Hz step is a simulation interval. A slow renderer can exhaust the catch-up budget.

The [headless timing probe](flight-cost.json) measured 72.02, 74.37 and 68.60 microseconds per tick at 8, 14 and 18.5 km during development. The [subsequent hull admission metadata change](preflight.json) is covered by the final deterministic replay. Over 216,000 simulated orbital ticks the heap samples after collection went from 17.0 to 15.7 MB and the terrain cache from 299 to 306 of 1,024 chunks. This finite observation cannot prove the absence of leaks. The [world observatory](observatory.json) includes explicit disposal.

The browser ascent began with 121 visible-window terrain chunks. At orbital entry all 205 built tiles had been disposed, with zero bytes of rendered terrain geometry and 262,144 bytes of survey data. The falling ship saw 121 chunks again below the upper air. Maximum sampled ascent draw calls were 122 over the surface and 69 in orbit. The flight traces include screenshot overhead and host contention. They are unsuitable for steady-state FPS comparison.

### Counterexamples retained

- [First-frame counterexample](first-frame.json) · The initial CI career trip passed and practice reached Beacon Nine at tick 4,695. The frame-only layer check then failed. A reproduction sampling every 30 ticks misses the 22-tick surface interval. The browser log did not include its first sampled frame, so this establishes a concrete failure mechanism without assuming that exact schedule. The corrected observer requires the launch record, all five ordered crossing events, one-tick altitude bounds and matching observed frames from the first sample. An absent interior frame, a false altitude or a missing event fails the tests.
- The [old ceiling](baseline-climb.json) terminated the climb. Historical commands keep it. Only the new flight option extends the patch to 30 km.
- Vesper reconstructed 12,000 m as 11,999.99999999997 m on a round trip. Classification uses the authoritative patch position. [The frame study](../../docs/COORDINATE-FRAMES.md) also checks a deliberately incorrect transform.
- [Test fixture corrections](../../docs/ASCENSION-TRIALS.md) cover quaternion sign, governor blend and an ineffective climbing command. [Rendering notes](../../docs/ORBITAL-VIEW.md) cover the double horizon.
- [First capture failure](voyage/missed-closeup.json) · The pilot docked before the final close-up. The complete repeat used earlier requests. The [first approach](voyage/first-intercept.jpg) remains separate.
- Several simultaneous software renderers stalled the host. A 177,009.6 ms practice frame and two Bun timeouts are retained. The full suite passed on its own with the original timeout settings. The stopped [controller journey](universal/universal.json) was repeated in full on its own, through restoration and reload. Run browser trials one at a time.

## Owner flight card

- Try **Free Flight → Ascension · Practice** in Peaceful, first in chase view and then in the cockpit. Open **M** above 10 km. Check the horizon, engine sound and pitch guidance. Turn away, recover the marker and dock. Try **Practise re-entry**.
- Back up your pilot. Choose an unbooked **Independent Pilot** launch from Courier Deck on Frontier. Fly level, then cycle gates to Beacon Nine and climb manually. Check the pace of the picket and whether the shuttle fight is readable. Turn down through 16 km before climbing again. Look for repeated rewards or abruptly disappearing contacts.
- Fly to the derelict and pod, dock, repair, resupply and export. Reopen the game and import the export. Check cargo, ship, equipment, receipts, credits and berth. Descend to a different port. Use the carrier from the surface to try another world.
- Compare both profiles, a freighter and an interceptor. Check your usual controls, chart and docking at full speed. Stay inside the 128 km square and below 30 km. The horizon is scenery outside that square. Only docking commits the active leg.
- Record the exact commit, tree, ZIP hash, browser, GPU and control profile. Report handling, combat pacing, clarity, performance, enjoyment and your decision separately. Keep merge and tag approval separate.
