# FV-006D-HF1 · The Helmsman

The [owner playtest](../../docs/HELMSMAN.md) covers both reported problems. The [baseline](baseline.json) records the original findings. Merged PR #16 reproduces the [reviewed ZIP and evidence](FV-006D-Review.json). Compare the [merge replay](FV-006D-Merge.json) after changing only the commit field. [Earlier CI](FV-006D-Checks.json) belongs to the Prospector.

## What failed

- The mouse adapter handed all motion since the previous rendered frame to one simulation tick. The heavy pilot discarded anything beyond that tick’s limit. On the packaged Shrike a horizontal 160-count movement yielded 0.463°. HF1 retained 18.335° across ticks. The queue holds at most 29 additional ticks, shortens during sustained high-rate input and drops stale motion on reversals and handovers.
- Any axis over 2% could release docking. In [offline Chromium on PR #16](helm-before/helm.json) Shrike lost guidance after a small mouse input and Longhaul lost it on slight stick movement. Resolute was the quiet keyboard control. [The corrected flights](helm/helm.json) completed one recovery each. Steering can still deliberately cancel guidance.
- The old route to the slip could intersect Dawn Ark. Matching the angle, hull and input from [the failures](courses-before.json) now gives [66 successful returns](courses-after.json) against 51 previously. Six cancellations and nine collisions account for the difference. The approach panel distinguishes clearance, direction, speed, drift, centring and a blocked route. Manual and assisted pilots use the same swept crossing and collision checks.

![Shrike approaching the external slip under guidance](helm/shrike-final.jpg)

## What the checks cover

| Trial | Observation |
| --- | --- |
| [Original](turns-before.json) and [corrected](turns-after.json) yaw | 216 trials per build, both directions. Synthetic mouse at 4, 10, 15, 30, 60, 120 and 240 Hz, plus keys and simulated stick separately. The slowest three capital tests start stopped after launch to keep the baseline in range. Fighter, atmosphere, Atlas, Leviathan, Titan, Seeker, Excavator, Mule and Harvester retained their recorded timing and pose digests. |
| [Matched courses](courses-after.json) | 24 launches including nine manual and three overspeed retries, plus 42 synthetic starts. Three extra precision runs and 30 admission and collision cases bring the replay count to 99. Adjacent positions and velocities independently establish entry. |
| [Approach sweep](slip-sweep.json) | 1,008 guided entries in 2,469,440 simulation ticks. Each heavy hull made 336 approaches across all seven worlds, with lateral speeds of 0, 100 or 180 m/s and elevations of −20°, 0° or +20°. These are cleared, synthetic Peaceful starts 2,100 m from the slip. Active traffic can still obstruct or damage a ship. |
| [Paid escorts](courses-after.json) | Starting from the same funded career, each hull made one durable write despite interruption, concurrent retry and replay after reopening. Shrike earned 11,240 CR, Longhaul 14,840 CR and Resolute 12,620 CR. Conflicting and stale settlements were rejected. |
| Offline regressions | [Controls](browser.json), [fleet](voyages/), [trade and freight](network/), [chart](sidebar/sidebar.json) and [mining and production](voyage/voyage.json). The two industrial legs replayed 27,585 ticks with 23 receipts. [HTTP](http.json) covers source loading. Unchanged audio and observatory measurements retain their original source hashes. |

## Performance and scope

[HIGH 1920 × 1080](candidate-1080.json) averaged **1.032 FPS on SwiftShader**. The 60 FPS target failed. Keep the [Capital Fleet](../fv-006c/candidate-1080.json) and [Prospector](../fv-006d/candidate-1080.json) failures, including the [shared run](../fv-006d/studies/shared-1080.json). The [seven fleet workloads](fleet-performance.json) are software-rendered RETRO observations. Successful sampling only establishes that the benchmark completed. Dedicated graphics, physical input and hardware endurance remain unqualified. Owner validation is required.

## Reproduce

Use the [full local checks](../../GETTING_STARTED.md) and Bun 1.4.5. Use a clean checkout of the original merge for the two before files. The same scripts drive both versions.

```sh
set -eu
base="$(mktemp -d)"
git worktree add --detach "$base" 403e64b6d8738dcd6ff2009e9713b66efc614868
mkdir -p dist
for trial in turns courses; do
  bun "scripts/helm-$trial.js" --baseline "$base" > "dist/$trial-before.json"
  cmp "dist/$trial-before.json" "evidence/fv-006d-hf1/$trial-before.json"
  bun "scripts/helm-$trial.js" > "dist/$trial-after.json"
  cmp "dist/$trial-after.json" "evidence/fv-006d-hf1/$trial-after.json"
done
git worktree remove "$base"
bun scripts/slip-sweep.js > dist/slip-sweep.json
cmp dist/slip-sweep.json evidence/fv-006d-hf1/slip-sweep.json
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py
zip=dist/Free-Vector-v0.6.4-HF1-Offline.zip
(cd dist && sha256sum -c ../evidence/fv-006d-hf1/*.zip.sha256)
uv run --no-project python scripts/verify_evidence.py "$zip" --extended --receipt dist/FV-006D-HF1-Review.json
```

Keep a fresh output filename for each detached review. Match its commit, tree, [package digest](Free-Vector-v0.6.4-HF1-Offline.zip.sha256) and [evidence list](qualification.json) to the exact draft head. Browser timing and screenshots are observations of the recorded sessions. Replay their inputs and validate each flight’s invariants independently.
