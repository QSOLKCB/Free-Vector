# The Flight Observatory · operating guide

Open **Observatory** in the title bar of the extracted game. The v1.0.0 session export identifies this build as `FV-010`. The desk runs locally on the same canvas and audio context as normal flight. Select **Fleet engagement**, **High**, **15 s** and **Live**. Watch frame times as the opposing carriers launch. Try **Compare four** on the same workload. Stop with Escape or Back. Before leaving, select **Export JSON**. The last eight summaries and the most recent complete or partial trace travel together. Open the review's `dashboard.html` from disk to compare files without a server.

![Quality comparison in the extracted game](../evidence/fv-010/observatory/comparison.png)

## What a result means

- **PASS** means an eligible observation met its mean FPS target. Inspect tail latency and tick throughput before recommending a setting.
- **FAIL** retains a completed observation below the target or a failed check. A valid capture can contain a performance failure.
- **INCOMPLETE** includes short diagnostic probes, interruptions and early termination. One-second and five-second runs are for inspecting setup.
- **NOT RUN** means no qualifying observation was attempted in that slot.
- **UNAVAILABLE** denotes missing instrumentation or an unavailable measurement. Missing GPU times must never be read as zero.

The raw telemetry field `status` evaluates the local mean for a completed recording. The UI summaries and Python verifier separately check duration and eligibility. The dashboard does not authenticate an uploaded report. Verify its manifest before relying on it.

The desk deliberately uses a fixed 62° field of view, full render scale, nominal exposure, the established tier rules and optional local shadows off. It honours reduced motion, flash, shake and audio preferences. Controls for sound and particles permit deliberate differential runs. A muted run cannot pass for the standard sound-enabled configuration. The recorder records actual drawing buffer dimensions. It never writes back to pilot preferences.

| Profile | Nominal height cap | What to check |
| --- | ---: | --- |
| Retro | 320 | Low-resolution fallback, readability and basic throughput |
| Classic | 720 | Hull detail, weather and the cost of increased resolution |
| High | 1080 | Reference lighting, full-frame grading and bloom |
| Ultra | 1800 | Higher scene budgets. On a 1080p display at DPR 1 this still uses a 1080p buffer |

With sound active the desk uses that recording’s background voice budget, even when the saved flight tier differs. Stopping restores the saved setting. Use the desk’s sound selector before recording. Switching the global mute during a trial interrupts it.

The desk suggests a tier only after comparing all four on one plan for at least 15 seconds each. It looks for a 60 FPS mean and P95 at or below 16.67 ms. Repeat the demanding terrain and fleet workloads before adopting a choice manually. A profile that works for one plan may fail on another. We have no measured physical hardware recommendation yet. Dynamic resolution could make identical traces render different workloads. This candidate keeps automatic changes disabled and exposes the actual resolution in each record.

## Two clocks and one simulation

[The fourteen plans](OBSERVATORY-WORKLOADS.md) supply literal input runs to the existing 120 Hz simulation. The private clock retains fractional debt and the ordinary 250 ms catch-up limit. A slow renderer can produce less than 120 ticks per wall second. The trace retains every delivered interval, including the slowest. The wall-clock test may end before the ship reaches its gate. Inspect the submitted tick range, event counts and completed plan summaries. A separate [controlled-clock voyage](OBSERVATORY-HARDWARE.md#reproduce-the-software-observations) covers every late event. It cannot establish frame rate or sustained hardware reliability.

Each measurement starts with a fresh plan. The title view and unmeasured first frame do not count toward the duration. A completed plan repeats from its original seed at the next admitted tick, or advances to the next plan in a mixed observation. The recorder measures replacement cost, preserves the ending receipt and continues consuming the remaining ticks from that callback. It never settles a real pilot. The station fixtures trade through isolated v3 histories. The campaign plan uses practice flight. No private controller map, live journal, account identifier or exported captain enters the telemetry.

Full counters use a bounded set of WebGL query objects and detachable wrappers on this renderer only. Minimal mode retains only the identification, trace and cadence work needed to interpret a recording. Ordinary play never attaches the lab probes. The [counter guide](OBSERVATORY-METRICS.md) describes samples, driver stalls, allocation estimates and limits. The [OPT investigation](OBSERVATORY-OPT-PROVENANCE.md) and [CPU evidence](../evidence/fv-009/cpu-audit/README.md) describe the independently checked work removal.

## Failure and recovery

Switching away, hiding the tab, changing the drawing buffer or interrupting active sound stops a measurement. Return to the desk, export the interrupted record and start again. If WebGL is lost, use **Reload Free-Vector** and restore the last saved berth. The lab cannot advance or repair career history. A sudden process exit may leave only the Python driver's last checkpoint. Preserve it in place and use a new output directory. If the renderer cannot initialise, check WebGL 2 support and graphics acceleration before reopening.

![Recovery after a forced WebGL loss](../evidence/fv-010/observatory/recovery.png)

## Evidence paths

- [Hardware laboratory](OBSERVATORY-HARDWARE.md) contains the serial reference, matrix, endurance and physical input commands. A visible desktop, identified NVIDIA adapter and matching unmasked WebGL renderer are needed for Trent’s dedicated run.
- [Software comparison](PERFORMANCE.md) distinguishes original failures, new trials and hypotheses. [Candidate reports](../evidence/fv-010/performance/) include a fully offline dashboard, trial records and checksums.
- [Release checkpoints](FREE-VECTOR-RELEASE-CHECKPOINTS.md) record the accepted source, measurement commit and reproduction steps. Final detached receipts bind the candidate independently of the earlier measurement commit. A runtime change requires new captures.
