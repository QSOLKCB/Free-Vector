# Corporate Sovereignty release review

**FV-010-05** · The campaign remains optional. All six chapters have three operations and one hearing each. There is no canonical outcome. This review found no blocker in the decision graph, inspected records or port transitions. The candidate replay, packaged controls and Trent’s playthrough have their own evidence requirements.

## Checks executed during the release audit

These checks used the campaign sources in the tree of `e61719fcaae92e73221071a6953192cd5d6d58c3` (tree `517ff1d248dad2b094b01a5f91cdcfb6c810ab16`) plus the [new stand-down regression](../tests/release-campaign.test.js). The audited campaign modules and archived records matched that source tree. The review covers a development checkout. Use the detached release dossier for the exact package and final run.

| Check | Observed | Scope |
|---|---|---|
| [Case requests](../tests/sovereign-case.test.js) and [story catalogue](../tests/sovereign-story.test.js) | 7 passed | Six chapter IDs, 18 operation and document IDs, legal locations, all 729 decision sequences, reputation bounds, conflicting disclosures and 15 next-chapter responses |
| [Stand down, trade and resume](../tests/release-campaign.test.js) | 3 passed | One ledger continuation for each first mandate. Each protected the completed chapter and refused a stale stand-down after reacceptance |
| [Independent itinerary reader](../scripts/verify_sovereign_voyage.py) | All 3 archived routes passed | Checked original pilot and mining inputs, journal prefixes, gate and recovery geometry, ordered events, disclosure, rewards, failed sortie, restoration and continued commerce |
| [Itinerary regression tests](../tests/test_sovereign_voyage.py) | 5 passed | Includes rejection of edited control tapes, unswept approaches, false disclosures, altered balances, extraction and mining discrepancies |

The 10 focused Bun tests ran under Bun 1.4.5. The Python checks read stored inputs and results. They did not execute the flight integrator. To reproduce these checks from the repository root, run

```sh
bun test tests/sovereign-case.test.js tests/sovereign-story.test.js tests/release-campaign.test.js
uv run --no-project python scripts/verify_sovereign_voyage.py evidence/fv-007/playthroughs
uv run --no-project python -m unittest discover -s tests -p 'test_sovereign_voyage.py'
```

## Leaving and resuming

- **Decline for now** leaves an unregistered career alone. After registration, **Stand down** releases the current assignment. Standing down preserves the case and prior decisions. It does not erase the campaign.
- **Discard sortie** returns to the board with the assignment still accepted. An incomplete or failed flight cannot issue a recovery receipt. The [three routes](../evidence/fv-007/playthroughs/index.json) each include a CS01 stand-down, reacceptance, a failed attempt at tick 1,232, unchanged dock hash and a successful retry. The failed attempt earned nothing.
- **New port check.** Starting with the [sealed first hearing](../evidence/fv-007/playthroughs/first-decision.json) at revision 388, each mandate was followed by acceptance of CS04, stand-down, a one-unit fuel purchase at Sawtooth for 103 credits and reacceptance. Every run reached revision 393 with 243,102 credits, three prior receipts and 680 credits of campaign awards. Custody and faction standing persisted. The legitimate trade added one observation. This checks assignment management at port. A CS04 launch still requires travel to the surface.
- **Archive practice** uses a temporary fighter. The [board tests](../tests/sovereign-board.test.js) inspect all 18 launch choices under each of the three endings. The [ledger tests](../tests/sovereign-ledger.test.js) check that practice cannot supply settlement proof. The packaged practice example below covers one completed sortie.

## Historical observations retained from FV-007

[Accepted source and package](../evidence/fv-008/baseline.json) · [Evidence index](../evidence/fv-007/README.md) · [Public continuity and unresolved claims](CORPORATE-SOVEREIGNTY-CONTINUITY.md)

| Historical record | Observation and limit |
|---|---|
| [Decision and economic corpus](../evidence/fv-007/histories.json) | 1,000 seeded combinations of recorded routes and decisions, 18,000 grants, 36,000 refused duplicates and 1,000 restorations. A separate set of 1,000 interrupted writes includes 386 attempted payments. These reuse three flight itineraries. |
| [Tactical matrix](../evidence/fv-007/tactical-flight.json) | 1,512 guided recoveries across craft and assistance configurations, including 1,296 deck returns and 216 external slips. These were simulation fixtures. |
| [Offline Chromium](../evidence/fv-007/campaign/browser.json) | The original package preserved the accepted dock through a discard at tick 164 and reload. A guided CS01 return paid 180 once. Three completed exports reopened. One CS01 archive flight ended at tick 2,977 with no proof and an unchanged exported hash. Inputs were synthetic. |

## Full replay and owner boundaries

For the release run, `uv run --no-project python scripts/verify_sovereign_voyage.py evidence/fv-007/playthroughs --extended` invokes [the Bun pilot](../scripts/sovereign-voyage.js) to regenerate each leg from menu commands and flight controls. It compares the resulting events, receipts, balances and hashes. The broader extended verification also runs [the decision corpus](../scripts/sovereign-corpus.js) and [the tactical matrix](../scripts/sovereign-flight-matrix.js).

The [packaged smoke check](../scripts/smoke_sovereign.py) exercises prompts, cancellation, one live assignment, a hearing, archive import, unpaid practice and return to the career. It imports the completed histories. A full human playthrough and feedback on readability, pacing and controls remain Trent’s decision. Automated tick counts measure simulated time only.

## Ending paths and consequences · spoilers

<details>
<summary>Show the three recorded paths, faction outcomes and account totals</summary>

Hearings follow CS03, CS06, CS09, CS12, CS15 and CS18. Each choice files its chapter’s three exhibits. The [ledger](../src/sovereignty.js) applies the standing change, local access rule and influence, with sponsor restrictions lasting up to three dispatches. Each mandate adds 22 to one party and subtracts 8 and 4 from the others within the −100 to 100 limits. [The resolution rule](../src/sovereign-story.js) gives 10 points to each of the first five mandates, 20 to the last and 5 per trusted party at standing 30 or higher. The independent model found 120 tied vote totals before trust, no remaining ties, 243 paths per ending and 246 outcomes that differed from the final preference.

These three controls files each choose one mandate at all six hearings. Standing columns follow Open Keel, Passage Office, then Kiln & Spur. Tick totals include the failed attempt and ordinary flights.

| Controls | Outcome | Chapter V | Final standing | Ticks | Export revision |
|---|---|---|---|---:|---:|
| [Open Keel](../evidence/fv-007/playthroughs/mutual.json) | The Open Counter | Owned Shrike, three slip recoveries | 100 / −24 / −48 | 161,349 | 463 |
| [Passage Office](../evidence/fv-007/playthroughs/office.json) | A Hearing at Every Port | Peaceful, no kills | −48 / 100 / −24 | 161,975 | 461 |
| [Kiln & Spur](../evidence/fv-007/playthroughs/bond.json) | The Underwriter’s Mark | Regular vessel, wing support | −24 / −48 / 100 | 159,600 | 461 |

Each archived route has 37 field events and 18 extractions, with a distinct evidence object per paid operation. The three routes total 54 successful campaign returns, 12 jumps and 18 local flights. Each paid 6,585 base credits plus 405 in bonuses, leaving 5,010 in the 12,000-credit trust. Each completed export held 210,996 credits. After restoration the pilot flew to Courier Deck and bought fuel, finishing with 210,945 credits and the same closed case. These examples apply to their own timelines only.

</details>
