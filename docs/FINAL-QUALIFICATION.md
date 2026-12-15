# Final qualification · v1.0.0 candidate

**Open for review.** The five-member [offline package](../evidence/fv-010/audit.json) has SHA-256 `9863a4d55ecc1c6776da606fe411aa5778a28fb415c0720146b076f210608dfe`. Confirm the exact commit and tree in the detached FV-010-Review.json and FV-010-Reproduction.json. A new runtime requires fresh checks of affected work. The released edition, once published, must never be replaced in place.

## What to review

| Area | Source of evidence | Boundary |
| --- | --- | --- |
| Foundation | [Accepted baseline](../evidence/fv-010/baseline.json) and [hosted logs summary](../evidence/fv-010/foundation/FV-009-Hosted.json) | PR #21, its final head, main and Pages. The deployment concerns the preceding game. |
| Generation I | [20-row historical matrix](GENERATION-I-REPORT.md) and [1,778-file inventory](../evidence/fv-010/history.json) | Historical checks, original failures, interim corrections and precise owner decisions. |
| Simulation | [Contracts and evidence](GENERATION-I-INVARIANTS.md) and [voyage](GRAND-VOYAGE.md) | Commands at 120 Hz. Full physics reruns require the extended review. |
| Pilot freedom | [Eight independent careers](CAREER-QUALIFICATION.md) and [profile transfers](../evidence/fv-010/profiles.json) | Includes an explicitly identified expensive-hull fixture. No personal saves used. |
| Corporate Sovereignty | [Campaign review, with ending details](FINAL-CAMPAIGN-REVIEW.md) | 729 decision sequences and three complete itineraries. Human pacing remains open. |
| Presentation | [Training](../evidence/fv-010/first-flight.json), [file launch](../evidence/fv-010/browser.json), [chart](../evidence/fv-010/sidebar/sidebar.json), [dashboard](../evidence/fv-010/observatory/report.json), [three circuits](../evidence/fv-010/cycles.json) | Software renderer, controller simulation and controlled lifecycle clock. |
| Distribution | [Audit](RELEASE-PROVENANCE.md), [SHA-256](../evidence/fv-010/Free-Vector-v1.0.0-Offline.zip.sha256) and [loopback check](../evidence/fv-010/http.json) | Direct-file offline execution and source HTTP are distinct. |
| Timing | [Per-workload results](../evidence/fv-010/MEASUREMENTS.md) and [definitions](OBSERVATORY-METRICS.md) | A valid capture can have a failed performance verdict. No dedicated GPU result is inferred. |

The detached qualification JSON joins the final local and hosted results to the exact review, reproduction, runtime and package. Receipts use content hashes. Verify their trust anchor independently against the owner’s reviewed identity. Reproducing a ZIP does not reproduce elapsed timings.

## Clean replay

Use a new clone on the reviewed commit with Git, Bun 1.4.5 and uv. Keep evidence in the checkout unchanged. Do not run timings concurrently with other performance jobs. The full-history check requires the Git objects for earlier PRs. The shallow audit works in CI.

```bash
set -euo pipefail
git log -1 --format='%H %T'
test -z "$(git status --porcelain)"
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/generation_history.py --git > /dev/null
uv run --no-project python scripts/generation_history.py | cmp - evidence/fv-010/history.json
bun test
bun src/replay.js | cmp - evidence/replay.json
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
uv run --no-project python scripts/package_offline.py
ZIP=dist/Free-Vector-v1.0.0-Offline.zip
(cd dist && sha256sum -c ../evidence/fv-010/*.zip.sha256 && sha256sum -c *.sha256)
uv run --no-project python scripts/release_audit.py "$ZIP" | cmp - evidence/fv-010/audit.json
uv run --no-project python scripts/qualify_release.py "$ZIP" --reproduce dist/FV-010-Reproduction.json
uv run --no-project python scripts/verify_evidence.py "$ZIP" --extended --receipt dist/FV-010-Review.json
test -z "$(git status --porcelain)"
```

For the complete logged route instead, run `bash scripts/release-regression.sh` once from a new checkout. It writes the six identity-stamped logs and detached receipts to `dist/generation-I`. After independent CI verification, put the reviewed GitHub job summary in that directory as `FV-010-Hosted.json`. Run `uv run --no-project python scripts/review_release.py assemble dist/generation-I dist/review` to check the counts against hosted results and assemble the portable dossier. The GitHub log summary records captured observations. Verify its run ID and jobs independently on GitHub.

Keep the receipts in a new directory on a repeat run. The [browser commands](../GETTING_STARTED.md#exercise-the-packaged-game) run with isolated profiles. The profile transfer harness uses two separate browser processes. The committed [CI workflow](../.github/workflows/flight.yml) repeats the desktop checks on the PR head. It retains the previous timeouts, read-only permissions and pinned action commits. Only the separate main-branch Pages deployment can publish the verified site.

## Check the portable review

Compare the SHA-256 of FV-010-Review.zip with the separate digest Trent received. Use the verifier from the reviewed checkout, without opening or importing any submitted career. The following command needs only Python and the detached archive.

```bash
read -r -p 'Review ZIP SHA-256 > ' DIGEST
uv run --no-project python scripts/review_release.py verify FV-010-Review.zip "$DIGEST"
```

The ZIP contains a checksum inventory and nested playable package. The top-level JSON identifies the checkout and the five runtime members. Its performance section preserves each observed verdict and labels untouched hardware explicitly. The HTML dashboard in `evidence/fv-010/performance` opens locally. The logs and campaign results in the review include spoilers. Distribute the game ZIP separately.

## Owner playthrough

Use the supplied ZIP, extracted into a fresh folder. Read the version in the bottom-left corner. Use a new browser profile with no personal logbook. Keep your personal exports private. Record the commit, ZIP digest, browser, devices, settings, elapsed human time and anything that felt confusing, sluggish, too loud or hard to read. Mark steps skipped or blocked honestly.

1. **Training and atmosphere.** Open the optional guide, remap a control and check its prompt. Take off, switch views, climb above cloud and dive. Check original and Classic Atmospheric steering. Pause and recover focus.
2. **Underground and combat.** Fly The Underworld → Industrial Assault. Follow the tunnel lights, then try Instant combat → Dogfight. Confirm the first capture click is safe and target cues are legible.
3. **Commerce and mining.** Follow the [first paid flight](PLAYER-GUIDE.md#first-paid-flight). Buy an upgrade, join the network and industry, cut and collect a seam, then refine or sell a lot. Check the balances and hold. Decline the case once and continue trading.
4. **Fleet.** In Fleet Academy try a port and starboard turn on a heavy ship, precision input and manual slip recovery. Repeat with guidance. Approach too fast and confirm the rejection explains how to recover. Review the [Helmsman checklist](HELMSMAN.md).
5. **Frontier and recovery.** Take a regular ship to Sawtooth Yards. Fly the [Lyra route](PLAYER-GUIDE.md#orbit-and-the-first-jump), visit a signal, dock and sell cargo. Export at the berth. Restore in another fresh profile, check holdings, continue to Veil or return home.
6. **One complete campaign.** At a port, choose Campaign → Open case. Follow the [spoiler-free instructions](CORPORATE-SOVEREIGNTY.md). Fly all eighteen operations, decide each hearing yourself and report one ending. Stand down or discard a sortie and retry. Check for a single payout, save, restore and continue independent flight or trade. A recorded replay cannot assess whether the journey felt satisfying.

Write down **what you did**, **what you expected**, **what happened**, and **how often**. Include the mission, world, hull, controls and a screenshot when useful. The [hardware run and separate input procedure](OBSERVATORY-HARDWARE.md) capture instrumented evidence. Keep human impressions separate.

## Outstanding decisions

| Gate | Current disposition |
| --- | --- |
| Dedicated 1920 × 1080 High, 60 FPS per workload, tail pacing and resources | NOT RUN on physical hardware |
| Keyboard and mouse, standard pad and available flight peripherals | NOT RUN on physical hardware |
| 20-minute terrain, 30-minute commerce, 30-minute fleet, 60-minute mixed | NOT RUN in real time on dedicated hardware |
| Trent’s full playthrough | Awaiting observations |
| Accept the exact candidate | Awaiting Trent |
| Merge the reviewed PR | Separate permission required |
| Tag v1.0.0 and publish the reviewed assets | Separate permission required |

Until the gates close, Generation I stays open and later programmes remain proposals.
