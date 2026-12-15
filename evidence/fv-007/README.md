# FV-007 · evidence index

**Corporate Sovereignty · v0.7.0 review candidate**

The [game checksum](Free-Vector-v0.7.0-Offline.zip.sha256) identifies the five-member game ZIP. [Start with the pilot’s guide](../../docs/CORPORATE-SOVEREIGNTY.md). The detached review and reproduction JSON files identify the final commit, tree and game separately from this tracked evidence. The [decision](baseline.json) applies to the preceding Jump Gate package only.

## Executed campaign checks

| Record | What was exercised | Observed result |
| --- | --- | --- |
| [Pilot histories](playthroughs/README.md) | Independently replay each route from revision 378, including industrial work and one failed attempt per run | Three endings. 54 successful case returns, 12 jumps and 18 surface or orbital legs |
| [Decision and custody corpus](histories.json) | Rebuild 1,000 seeded combinations of the three pilot routes and six successive choices | 729 distinct six-chapter decision paths, 243 histories per ending in the exhaustive subset. Earlier mandates overruled the final preference in 246 |
| [Economic histories](histories.json) | Reconcile each grant, the fixed trust and final cash on those same 1,000 histories | 18,000 grants, 36,000 refused duplicate attempts. Total per route 6,765–6,990 cr |
| [Restoration and interruptions](histories.json) | Reconstruct each completed export and inject a write failure on each of 1,000 separate seeded pilot histories | 1,000 canonical restorations and 1,000 recoveries. Failures included 386 attempted flight payments. The focused ledger test separately interrupts a decision |
| [Flight matrix](tactical-flight.json) | Exercise compatible regular and heavy configurations with and without a wing, Peaceful and Cadet encounters | 1,512 successful guided recoveries. 1,296 deck returns and 216 slips. These are local simulation fixtures |
| [Migration panel](migration.json) | Reopen old readers and register, accept, decline, restore and verify unchanged independent data | 118 inputs, including repeated historical exports. 89 distinct histories |
| [Packaged campaign](campaign/browser.json) | Chromium with networking disabled, keyboard, pointer, synthetic Gamepad API, disconnect and reconnect, cancellation, reopen, return and first decision | +180 cr once at tick 2,977. All three completed pilots imported and exported byte-identically. Practice left the saved bytes unchanged |

Progression, economic and restoration checks share the recorded controls. The 1,000 combined histories use distinct combinations of route and mandate. The full-route simulation and the 1,512 configuration sweep give different kinds of evidence. The independent Python reader checks the archived itinerary, geometry, cash, serials, assignments and decisions. Bun additionally executes the controls. The browser checks the packaged interface, performs one full initial assignment, checks the hearing and replays the completed journals on import. No claim of eighteen manually flown browser sorties or human pacing follows from this.

## Boundaries and retained failures

- The [initial audit](foundation/merge-review.json) verifies the accepted controls and archive. The candidate verifier fingerprints the 1,274 prior evidence files. The original handling references, prior owner decisions, donor resource-loss counterexamples and negative performance records remain unchanged.
- The first geometry sweep passed 917 of 954 profiles. Early turns and wing recovery interfered with deck clearance. The later sweep passed all 954 before expansion. The [flight regressions](../../tests/sovereign-flight.test.js) include physical steering without guidance and a sub-millimetre crossing that rounds to zero in a presentation sample. A stale pre-correction tape failed at revision 388 of CS03. Regenerated inputs are bound to the current physics.
- The [case tests](../../tests/sovereign-ledger.test.js) exercise malformed and stale proofs, unearned rewards, conflicting disclosure, rollback, practice and an interrupted choice. [Voyage mutations](../../tests/test_sovereign_voyage.py) check independent refusal. The first concurrent full Bun run recorded two five-second timeouts while several other jobs were active. See [the checkpoint log](../../docs/CORPORATE-SOVEREIGNTY-CHECKPOINTS.md) and the separate review bundle for reruns.
- [Prior SwiftShader failure](../fv-006e/candidate-1080.json) remains a failure. Judge software-rendered timings separately from successful replay. No dedicated GPU, physical controller or hardware endurance result is claimed.

## Reproduction

Start from a clean checkout of the candidate. Follow [Verify and build](../../GETTING_STARTED.md#verify-and-build) for the full historical suite. These commands isolate the new receipts.

```bash
set -euo pipefail
mkdir -p dist
bun test tests/sovereign-*.test.js
bun scripts/sovereign-migration.js | cmp - evidence/fv-007/migration.json
bun scripts/sovereign-corpus.js | cmp - evidence/fv-007/histories.json
bun scripts/sovereign-flight-matrix.js | cmp - evidence/fv-007/tactical-flight.json
uv run --no-project python scripts/verify_sovereign_voyage.py evidence/fv-007/playthroughs --extended
bun scripts/sovereign-browser.js evidence/fv-007/campaign
uv run --no-project python scripts/package_offline.py
ZIP=dist/Free-Vector-v0.7.0-Offline.zip
uv run --no-project python scripts/qualify_sovereignty.py "$ZIP" > dist/qualification.json
cmp dist/qualification.json evidence/fv-007/qualification.json
```

For a new browser run use a fresh directory and the local Chrome executable. The screenshot pixels, real elapsed time and new pilot identity may vary.

```bash
uv run --no-project --with playwright==1.62.0 python scripts/smoke_sovereign.py "$ZIP" --chromium "$CHROME" --out dist/new-campaign
bun scripts/sovereign-browser.js dist/new-campaign
```
