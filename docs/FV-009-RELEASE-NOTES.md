# FV-009 · The Flight Observatory

Free-Vector v0.9.0 is a candidate for Trent's review. The owner authorised the accepted [Spectacle baseline](../evidence/fv-009/baseline.json) for this implementation. No release, merge, tag, Generation I completion or FV-010 approval is implied.

## Try the recorder

1. Extract `Free-Vector-v0.9.0-Offline.zip`. Open `Free-Vector/index.html` locally. Choose **Observatory** beside the sound and fullscreen controls.
2. Choose a **High** atmospheric run for 15 seconds. Follow frame intervals, ticks, render counts and voices. Keep the window visible. Review the slowest frame and P95 alongside the mean.
3. Try **Fleet engagement** with **Compare four**. The recorder loads a fresh flight per tier. Try the **Minimal** counters separately. Use **Export JSON** before leaving. Open the review dashboard from disk to inspect reports.
4. Try a long jump or a career fixture. A slow renderer can exhaust a short wall-time sample before the jump or landing. Stop early with Escape. Check that the run stays incomplete. Return to ordinary flight and check your own graphics settings.
5. Back up the Independent Pilot logbook before any personal playtest. Continue your existing career normally. This candidate adds no save version, compulsory conversion or new settlement. All lab flights use separate ephemeral state.

## What changed

- Fourteen repeatable workloads cover flight, terrain, industry, combat, jump gates, carrier operations, campaign practice and commerce. The dashboard and game stay offline.
- Projectile collision handling now calculates each moving hull's angular padding once per batch. It defers temporary vectors until all preliminary bounds tests admit the segment. The 120 Hz clock, contact order, exact faces, damage and naval accounting remain protected.
- The lab records timing distributions, actual drawing buffer and renderer, simulation progress, bounded resource counts, available WebGL timer samples, voice pressure, context failure and restart behaviour. Fixed trials do not edit saved preferences.
- Focus loss, visibility changes, interrupted sound and missing or invalid graphics measurements have explicit outcomes. After WebGL loss the title can be restored by reloading from the last legitimate career checkpoint.

## Corrections during review

The recording tier now controls the background mixer when a scene starts or changes. Exit restores the original settings. The runner checks the actual budget and the packaged smoke tests exercise all four tiers. A second fix makes original integer and floating-point intervals regenerate the same receipt bytes across Python summation implementations. See [the retained counterexamples](../evidence/fv-009/review-corrections/).

## Read the evidence

Start with the [measured table](../evidence/fv-009/MEASUREMENTS.md), [qualification method](OBSERVATORY-METRICS.md), [original trial files](../evidence/fv-009/performance/) and [CPU investigation](../evidence/fv-009/cpu-audit/README.md). The offline ZIP and the recorded performance checkout are bound to the same runtime. The detached review and reproduction receipts identify the final candidate and evidence manifest.

**Performance remains open.** The corrected Living World median fell from 0.558 to 0.537 FPS across three pairs on the same software renderer. The candidate recorded a 9.300-second interval. In the superseded first series, the measured Living World software median fell from 1.000 to 0.634 FPS at 1080p High in three pairs. The slowest first-series FV-009 interval was 10.866 seconds. These results fail the 60 FPS goal. The CPU timing improvement applies to isolated simulation work. The original historical failures remain on record. Read the [performance investigation](PERFORMANCE.md) before comparing machines or changing a quality recommendation.

**Hardware remains open.** The [workstation workflow](OBSERVATORY-HARDWARE.md) collects dedicated rendering, driver and device identity, repeated trials and 140 minutes of separate endurance workloads. The [controller guide](CONTROLLERS.md) describes the six physical input categories. No physical GPU, controller or real-time endurance approval is claimed.
