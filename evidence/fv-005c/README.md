# FV-005C · The Universal Pilot

**OWNER VALIDATION REQUIRED** for v0.5.3. Trent approved the [v0.5.2 baseline](baseline.json) for this work. The [detached baseline receipt](Planetary-Skies-Review.json) covers the original files. Its historical status remains unchanged.

[Control layout and compatibility matrix](../../docs/CONTROLLERS.md) · [Input experiment](../../docs/INPUT-EQUIVALENCE.md) · [Donor file identities](../../docs/CONTROLLER-SOURCES.md) · [Build and browser commands](../../GETTING_STARTED.md)

## Owner flight card

Extract **Free-Vector-v0.5.3-Offline.zip** and open **Free-Vector/index.html**. Keep your existing logbook safe by exporting it from the previous location first. Try these checks with a test pilot. Record the exact commit, tree and ZIP from the detached FV-005C-Review.json, OS, browser version, device models, connection type and slots.

1. Connect a standard pad, press and release a button and centre the sticks. From the title screen, open Independent Pilot using the D-pad and A/Cross. Check the focus border and switch tabs with the shoulders.
2. Buy two Machine Parts and hold confirm through the redraw. Check that there is only one purchase. Accept Priority freight to Meridian, choose Peaceful, launch and keep confirm down. Check that the ship holds fire until release and a fresh press.
3. Open the chart with View/Share. Zoom with the shoulders, place a mark and clear it. Return to flight. Use the right stick to accelerate, boost, cycle both slots and fly through the gate. Keep primary fire down during arrival. Check for one payment, the correct port and no extra order.
4. Sell the parts. Open the Swift trade-in and verify that Cancel starts focused. Cancel once, check your credits, then complete the trade and buy Ion. In Logbook, back up locally, reload and check the pilot. Test restore on a disposable captain.
5. Open Settings → Controllers. Add each raw device to a single draft, select the axis you are moving, capture the stops and centre, adjust the curve and apply. Export and reimport. Try a lever at a non-centred setting, a rudder and both sticks where available.
6. Disconnect during flight and reconnect with a trigger held. Release and press again. Check for accidental firing or purchases. Check slot assignments if identical devices trade places.
7. Compare Free Flight at low altitude on the protected profile and Classic Atmospheric. Check steering, drift, transitions, aiming and encounter pacing. Try a different Independent Pilot bearing and verify its planet preview. Report any browser-specific activation or focus problems.

## Independent Pilot in Chromium

| Dockside | In flight |
| --- | --- |
| ![Market quantity and focus](universal/market.jpg) | ![Controller flight toward Meridian](universal/flight.jpg) |
| ![Confirmation starts on Cancel](universal/confirm.jpg) | ![Tactical cursor and waypoint](universal/chart.jpg) |
| ![Rudder response curve](rig/calibration.jpg) | ![Mixed devices in cockpit view](rig/rig-flight.jpg) |

## Local qualification

The [package SHA-256](Free-Vector-v0.5.3-Offline.zip.sha256) is `a21c2ac0761e35620e70b053055db7873905c4c940aa4edcec3ada497d0000f3`. The detached receipt binds those bytes to the Git commit, tree and the SHA-256 of each file here. Regenerate it in a clean checkout with a fresh output filename. Keeping it out of the tree avoids a self-reference.

| Status | Evidence |
| --- | --- |
| PASS | Bun 1.4.5 on Linux x64. All 305 baseline tests retained. 326 tests in 50 files, 216,745 assertions and zero failures on the candidate. Two Python packaging tests, locally vendored Three.js verification, archive manifest and byte-for-byte rebuild. |
| PASS | [48 matching histories](input-history.json) against independent commands, four render schedules, six configurations and both flight profiles. Includes absolute lever checks and a hardware-free replay. [Baseline](transition-before.json) and [candidate](transition-after.json) show the transition changes. |
| PASS | [Free Flight](../fv-005b/free-flight.json) measured separately on the PR #9 merge and this source. All 16 flights and 57,600 ticks matched the historical report byte for byte. SHA-256 `9c695480521b5960f926480408ff1ca505ce389548604090414cccfac77cc85b`. This checks simulation and encounter traces under a common command history. |
| PASS | [Standard pad](universal/universal.json) · six unique transactions. The pilot started with 2,500 credits, flew through the booked gate, traded into a Swift, installed Ion and finished with 264 credits. The chart held at tick 62 and docking settled at tick 1,635. No discontinuities were observed in 392 samples. Held buttons did not place repeat orders or fire on launch. The [logbook](universal/logbook.jpg) survived backup, reset, restore and reload byte for byte. |
| PASS | [Mixed rig](rig/rig.json) · remapped stick, throttle and asymmetric rudder response. The editor showed 0.250 for 0.595 raw. Invalid profile refused, valid export imported as a draft and reapplied. Reconnection with fire held produced zero shots until a new press. |
| PASS | [Upgrade](upgrade/upgrade.json) from the approved ZIP with cargo and an open job, [file backup](backup/backup.json), [career](career/career.json), [roaming](roam/roam.json), [patrol](patrol/patrol.json), [freelance discovery](freelance/freelance.json) and [seven skies](planets.json). |
| PASS | [Offline launch and pointer controls](browser.json), [local HTTP](http.json) and [CPU observatory](observatory.json). The observatory compares terrain workloads and measures no GPU throughput. |
| NOT RUN | Physical pads, sticks, throttles, pedals, wireless behaviour, physical GPU performance and long-duration hardware endurance. |
| OWNER VALIDATION REQUIRED | Feel, comfort, menu readability, suitability of the default layout and qualitative review of this exact build. |

The automated browser used Chromium 151.0.7922.34 and SwiftShader. The controller samples are synthetic. The standard-pad route uses gamepad actions throughout. The mixed rig uses pointer and keyboard input for setup. Those two runs use RETRO. The browser reads real game state, including the ledger and flight trajectory. The tests run extracted files with external networking disabled, except for the separate localhost source check. No donor test counts as a game result.

## Failures and limits

- **FAIL in development** · [Two input regressions](counterexamples.json) showed a queued press arriving early and a rounded resting value preventing arming. The [corrected tests](../../tests/pilot-devices.test.js) exercise the same inputs.
- **FAIL in an exploratory harness** · [Playwright rejected the string 0.10](development/slider-failure.json) on a range input in a prior build. Using its canonical value 0.1 let the same calibration proceed. The record retains the old ZIP and screenshot hashes for diagnosis. Current screenshots are in the rig directory.
- A pulse entirely between polls is unobservable. A [retained counterexample](../../docs/INPUT-EQUIVALENCE.md#limits-and-retained-counterexamples) produces different command histories. Only identical normalized tick commands under matched conditions support the equivalence claim.
- A browser may need a key or click for audio, fullscreen or a file chooser. Local controller backups share site storage. Export separately before moving installations. Browser slot identity cannot distinguish all identical-device swaps.

To repeat the save upgrade experiment, set PREVIOUS to the accepted v0.5.2 ZIP and CHROME to a local Chromium executable.

```bash
uv run --no-project --with playwright==1.62.0 python scripts/smoke_pilot_upgrade.py \
  "$PREVIOUS" dist/Free-Vector-v0.5.3-Offline.zip --chromium "$CHROME" --out dist/checks/upgrade
```

Use the [input experiment commands](../../docs/INPUT-EQUIVALENCE.md#reproduce) for byte comparisons. Browser frame timings and screenshot bytes can vary between runs. The verifier checks stored screenshot hashes and measured outcomes separately.
