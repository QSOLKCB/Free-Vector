# FV-005B · The Independent Pilot

**OWNER VALIDATION REQUIRED** for the v0.5.1 candidate. The [accepted FV-005 baseline](baseline.json) is recorded separately. Its [detached review receipt](FV-005-Review.json) still identifies all 47 archived files, including the original gameplay captures. The owner's physical playthrough is recorded in that decision. No new hardware timings were supplied.

## Reproduce this build

Run the [build and validation commands](../../GETTING_STARTED.md) on the exact candidate with Bun 1.4.5. The candidate commit and tree belong in a detached receipt, since committing the receipt itself would change those identities. Use a clean checkout and a new output filename.

```sh
git log -1 --format='%H %T'
bun test
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py
ZIP=dist/Free-Vector-v0.5.1-Offline.zip
(cd dist && sha256sum -c ../evidence/fv-005b/Free-Vector-v0.5.1-Offline.zip.sha256)
uv run --no-project python scripts/verify_evidence.py "$ZIP" --extended --receipt dist/FV-005B-Review.json
```

The [archive digest](Free-Vector-v0.5.1-Offline.zip.sha256) is `1c1a14ac501ac1ac04f8ef2b2095282952c8fab343e830192043a1d8e33a14c0`. The review receipt records all file digests in this directory. The terminal and original flight modes run from the same document.

## Executed checks

| Check | Result | Evidence and scope |
| --- | --- | --- |
| Regression and career suite | PASS | 281 Bun tests across 43 files, 198,121 assertions and zero failures. Included 247 pre-existing tests. The two Python tests, vendor verification, deterministic build, ZIP and member checks passed separately. |
| Pinned transfer | PASS | [51 source identities](donor-lock.json), two observed source behaviours and 23,901 comparisons of adapted rules. [Reproduction and differences](../../docs/OFFLINE-GAMES-CONVERGENCE.md). No donor test counts included in the Bun result. |
| Economic endpoints | PASS | [Independent BigInt calculations](economy.json) over 1,000 seeds and a separate 1,000-day voyage. 102,900 price comparisons, 9,000 applied economic commands and 7,000 refusals. Arrival inputs are synthetic in this test. |
| Career flights | PASS | [Flight cases](../../tests/career-flight.test.js) at seed 49619 cover 42 direct legs and four assignments per origin, 28 in total, using permitted controls. Origins were initialised separately. |
| Courier and trade | PASS | [Portable game](career/career.json) started with 2,500 cr. Bought one unit for 103, booked four sealed units and discarded the first flight. The second crossed Meridian’s gate at tick 2352. Earned 1,880 in fees and 392 in trading profit. Exchanged the Kestrel for a Swift and reloaded at Meridian with 622 cr. |
| Patrol | PASS | [Separate fresh captain](patrol/patrol.json). One confirmed intercept, still unpaid on observation at tick 656. Arrival at Transfer Yard at tick 2074 settled 2,550 cr once. |
| Storage and recovery | PASS | [Browser export](backup/backup.json), refusal of a modified balance, explicit reset, import and byte-identical re-export. The backup digest varies per captain. [Journal tests](../../tests/pilot-log.test.js) cover storage failure during docking, retry, stale tabs, duplicated commands and damaged saves. |
| Previous flight controls and HTTP | PASS | [Packaged browser checks](browser.json) and [loopback source](http.json) with no recorded console errors or external requests. [Bun CPU runs](observatory.json) include 144,000 ticks each at 64 and 128 km. These runs do not measure hardware rendering. |
| Physical GPU, long hardware endurance and physical controller | NOT RUN | The earlier strict [RTX results](../fv-005/fv-004b-hardware/) belong only to FV-004B. Controller controls were exercised with synthetic input. |
| Career pacing, readability and enjoyment | OWNER VALIDATION REQUIRED | The flights here used Playwright controls and the normal game clock in offline Chromium with SwiftShader. No human FV-005B flight is claimed. |

![Independent Pilot](career/courier-deck.jpg)

[Market](career/market.jpg) · [Contracts](career/contracts.jpg) · [Approach](career/approach.jpg) · [Docked](career/meridian.jpg) · [Shipyard](career/shipyard.jpg) · [Outfitter](career/outfit.jpg) · [Receipts](career/log.jpg) · [Patrol](patrol/patrol.jpg) · [Patrol settlement](patrol/patrol-paid.jpg)

## Owner flight card

1. Start a fresh pilot at seed 49619. Follow the [Meridian run](../../docs/PORT-GUIDE.md). Check pricing clarity, the HUD, steering and the payout. Try a missed approach and cross from the other side.
2. Trade up, try a larger cargo load, fit a compatible upgrade and change ports. Confirm the installed loadout and hull condition travel with the pilot. Compare both handling profiles.
3. Take a survey and a salvage job. Check the detour markers and visibility against the clouds. Try flying past the destination without the field item first.
4. Try a patrol with ambient traffic off, then with Frontier enabled. Judge challenge, usefulness of standing and whether the next job feels worth taking.
5. Export, reload and check the same captain. Return to Arcade, Story and The Underworld. Confirm career progress remains separate. Record the exact commit, tree, archive hash and decision.

## Limits and development observations

- The seven ports use projected service rings at 2,270 m. Docking is an arcade crossing, without landable interiors or walking. The Swift and Atlas share the Kestrel flight shape, with individual liveries, hold sizes, toughness and fitting limits.
- The economy advances by one day per arrival. Scheduled commercial freight is abstract. The existing visual civilian flights are separate. No orbital flight, capital ships, cross-game saves or common engine are included.
- Use a single active pilot window. Keep an exported backup. Browser storage availability and file URL persistence vary. Replay checks internal consistency, without external attestation. Native file pickers and confirmation prompts may require keyboard or pointer input.
- During development a preview without the port styles left a tab inaccessible. A preliminary projection missed its sign argument. A mismatched field pickup could temporarily bypass the fitting limit. The candidate includes the styles, sign and fitted-ammo conversion. An automation race when reading the asynchronously opened captain was fixed by waiting for the active panel. Preview images and trial hashes do not qualify this archive.
