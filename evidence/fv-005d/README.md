# FV-005D · Owner flight card

**The Shipyard · v0.5.4 · OWNER VALIDATION REQUIRED**

Trent approved [the exact Universal Pilot baseline](baseline.json) for progression. The [previous detached receipt](FV-005C-Review.json) still shows the state before that decision. The new branch needs a separate decision. No tag or merge is authorised here.

| Candidate item | Where to check |
| --- | --- |
| Offline ZIP | [SHA-256](Free-Vector-v0.5.4-Offline.zip.sha256) · 132ad85645f4434a83be875e73f768b55c9456441d83cf638a3964b357745a51 |
| Source | The review PR identifies the full head and tree. Generate the detached FV-005D-Review.json from that clean checkout with the command below. The receipt binds the commit and tree to every file in this directory. Storing the receipt inside its own tree would change that tree. |
| Original files | [Source identities and licence boundaries](../../docs/SHIPYARD-SOURCES.md). Existing generation evidence and v1 save reader retained. |

## Try these flights

1. **Back up first.** In the old build use Logbook → Export save. Extract the new ZIP and open Free-Vector/index.html. Select Independent Pilot. Import the export if needed. Check the old ship, magazines, hold, contracts, discoveries, money and last receipt. Export v1 should recover that checkpoint even after new purchases.
2. **Choose your ship.** Browse all ten entries at one dealer. Drag the rotating preview, compare the credit gap, inspect a remote model and try cancelling an order with a held button. At Vacant Works a 37,180-credit pilot can keep the Kestrel and board a Peregrine for 23,000. Switch back to check the Kestrel's equipment, then reboard the Peregrine.
3. **Compare fittings.** At Vacant Works try Echo Prism on the Peregrine. It requires tier 3. Fit Lumen Thread for 3,600, store and retrieve it. Its magazine should survive. Use the Weapons lab to compare the six new systems independently of purchases.
4. **Take off without a contract.** Set Courier Deck from Vacant Works, leave Frontier active and follow the initial heading. Try the new secondary. Fly through the Prism Fan signal and the service ring. Fit the claim, add Veil I for 850 and check for 125 shield after launch. Cash varies with confirmed combat.
5. **Test the alternatives.** Try a peaceful trade flight in a freighter and a high climb in an interceptor. Take a large ship through a branch with a moving shutter. Brake early, watch the opening and compare the stock Kestrel with Free Flight on both profiles.
6. **Test persistence.** Export at port, keep an independent copy, reload, restore and fly again. Leave a flight unfinished and check the docked state. Report the export revision, flight profile, control setup and route with any discrepancy.

Please rate the handling differences, ease of fitting and switching, value of a second ship, dealer variety, discovery clues, time to the next purchase, legibility and enjoyment. Record separate results for hardware performance and physical inputs.

| At Vacant Works | After restoration |
| --- | --- |
| ![Peregrine inspection](shipyard/peregrine.jpg) | ![Second launch on Iskra](shipyard/continued.jpg) |

## Reproduction

Run from a clean checkout with Bun 1.4.5. A source checkout needs the baseline history for historical comparisons. The detached receipt path must be unused.

~~~sh
git log -1 --format='%H %T'
bun test
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py
ZIP=dist/Free-Vector-v0.5.4-Offline.zip
uv run --no-project python scripts/package_offline.py --verify "$ZIP"
uv run --no-project python scripts/verify_evidence.py "$ZIP" --extended --receipt dist/FV-005D-Review.json
~~~

[How to drive the extracted builds](../../GETTING_STARTED.md#exercise-the-packaged-game) covers the Chromium checks and prior releases. Run the game directly from the ZIP's extracted folder for offline play. Use a single browser window. A migrated save needs Web Crypto. The documented localhost server is also supported. Physical GPU and controller results must be collected separately.

## What was exercised

- **PASS** · [Local qualification](qualification.json) and [previous baseline](baseline.json). 326 baseline tests plus 38 new tests. The 16 original Free Flight routes matched all 57,600 ticks against the merged v0.5.3 source. The 48 [normalised input comparisons](../fv-005c/input-history.json) regenerated unchanged.
- **PASS** · [1,000 funded scenarios](corpus.json). Independent checks cover 24,950 transaction comparisons including 22,000 with sealed freight, and 260 model × kit combinations. Funded synthetic fixtures exercise both sides of the accounting entries. They do not measure accessibility from a fresh captain.
- **PASS** · [Journal limit](fleet-endurance.json) and [migration](../../docs/CAREER-COMPATIBILITY.md). The count boundary used 6,000 legacy entries and 7,200 total. The test covers the entry limit and the final docking reserve. It does not simulate every browser quota. [v0.5.1](upgrade1/upgrade.json), [v0.5.2](upgrade2/upgrade.json) and [v0.5.3](upgrade3/upgrade.json) each created a real purchase and booked cargo before in-place replacement, v1 export and launch. Personal pilot files are excluded.
- **PASS** · [Progression](progression.json). Four fresh captains, 92 simulated dockings and 493 receipts. Two bounties covered Veil I, three wreck pickups covered Signal comb and a single peaceful survey also covered it. The isolated projection ignores other income on the same history. Trade uses menu-sized orders on seed 49619. The first 14 parts cost 1,448 and sold for 6,960 after the market day. The exchange left 3,862. Swift, Atlas, Leviathan and Sovereign exchanges occurred after legs 1, 6, 34 and 87. The pilot then landed the Sovereign. This repeated route and its simulation seconds cannot predict playthrough length.
- **PASS** · [Fleet flights](fleet-flight.json) use ten controlled starts with the live Frontier director. All ten recorded a kill above the clouds, and all ten completed a facility recovery. Fifteen successful recoveries cover ten new sites. [Geometry](../../docs/COLLISION.md) distinguishes the measured rigid hulls from their conservative swept contacts. [World endurance](observatory.json) covers CPU work and teardown at 64 and 128 km.
- **PASS** · [Packaged Shipyard](shipyard/shipyard.json). Chromium 151 with SwiftShader, RETRO, network disabled, synthetic standard controller. A [synthetic v1 fixture](../../scripts/shipyard-fixture.js) used seven simulated flights and legal ledger-sized bulk orders to earn 37,180 through an independent history. The browser started from that fixture. The [ten inspections](shipyard/), [hangar](shipyard/hangar.jpg), [rejected fitting](shipyard/incompatible.jpg), [combat](shipyard/flight.jpg), [cache](shipyard/recovery.jpg), [arrival](shipyard/arrival.jpg), [fitting](shipyard/shield.jpg) and [relaunch](shipyard/continued.jpg) share one controller run. Seven kills and one salvage paid 3,470. The pilot docked at 725.4 m/s after 5,340 ticks and 255 observations with no step over the declared travel bound. The restored captain had 13,200 credits. Observation counts and earnings depend on actual input timings.
- **PASS** · [Web Audio](audio.json), [room transitions](depth-audio.json), [standard controls](universal/universal.json), [mixed rig](rig/rig.json), [backup](backup/backup.json) and [basic flight](browser.json). These tests use browser APIs and synthetic input. They do not establish physical or subjective quality.
- **PASS** · [Six range presets](range/shipyard-range.json) consumed the expected cartridge and energy, preserved the photo-mode snapshot and registered projector damage after flight resumed. [Seven sky appearances](planets.json), [courier exchange](career/career.json), [freelance survey](freelance/freelance.json), [patrol](patrol/patrol.json), [open hunt](roam/roam.json) and [loopback HTTP](http.json) have separate receipts. The final packaged checks include 68 hashed screenshots with external network requests blocked.

## Failures and limits

- **FAIL** · In the [first Independent Pilot CI run](https://github.com/QSOLKCB/Free-Vector/actions/runs/49327652915/job/151787803841), a closed New pilot dialog was still attached when Restore opened. The global selector found both buttons. The browser checks now require the open modal, exact action name and affirmative control. An isolated fixture keeps the closed copy in the DOM alongside the live Restore control. It passed 50 consecutive trials and the [packaged backup rerun](backup/backup.json). The first fixture integration tried to reuse a single-page Playwright context and failed before assertions. It now uses a separate offline context. No runtime bytes changed.

- **FAIL** · An [interim build](observations/provisional-view.json) still indexed the legacy colour table on firing Lumen Thread. The revised combat renderer uses the extended table. The final career trial fired it in combat.
- **FAIL** · The first [upgrade screenshot](observations/upgrade-timeout.json) exceeded the 30-second host deadline under overlapping software-rendered workloads. The original download had matched. The rerun used RETRO with 90 seconds for browser operations. All three final upgrade probes use the same settings.
- **FAIL** · The diagonal Sovereign approach in the [reservoir trial](fleet-flight.json) struck a moving shutter on tick 25,369. No claim settled. An alternate approach aimed 215 m north of centre passed. Early overhanging Swift and Atlas panels were fitted within their original collision template.
- **NOT RUN** · Physical peripherals, dedicated GPU, extended hardware endurance, human balance and accessibility assessment. Historical SwiftShader benchmark failures remain failures. No FV-004B hardware measurement is attributed to this build.
- One ship of each type per captain. One local locker unit per fitting per port. No remote transfers, automatic journal compaction, cross-device synchronisation or spaceflight. Terrain, encounters and the original campaign remain separate from purchases. Journal replay checks internal consistency without attesting a human trajectory.
