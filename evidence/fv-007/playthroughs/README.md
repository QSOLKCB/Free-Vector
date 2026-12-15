# Corporate Sovereignty · three pilot histories

The [starting export](../../fv-006d/studies/return/surface.json) is the archived Independent Pilot at Courier Deck, revision 378. Its pilot has 242,525 credits, a Kestrel and a Shrike moored at Sawtooth Yards. Each route starts from those exact bytes in a separate slot. The three histories are mutually exclusive.

| Route and completed export | Chapter V deployment | Ticks at 120 Hz | Simulated flight | Automated Bun run |
| --- | --- | ---: | ---: | ---: |
| [Open Keel](mutual.json) · [The Open Counter](mutual-pilot.json) | Owned Shrike, wing support | 161,349 | 22m 24.575s | 7.402s |
| [Passage Office](office.json) · [A Hearing at Every Port](office-pilot.json) | Regular ship, Peaceful throughout | 161,975 | 22m 29.792s | 6.015s |
| [Kiln & Spur](bond.json) · [The Underwriter’s Mark](bond-pilot.json) | Regular ship, wing support | 159,600 | 22m 10.000s | 5.269s |

Simulation time covers all 18 extractions, the failed departure, six surface or orbital legs and four jumps. The clock stops during menu decisions. These routes use the optional copilot on successful campaign sorties. [Automation timing](timings.json) measures an unrendered Bun run including persistence and duplicate checks. Human playtime, enjoyment and physical hardware performance remain unmeasured.

## Reading a route

Each row records an input, elapsed simulation ticks, significant physical events, any failure, the resulting transaction, the pilot balance and the SHA-256 of the resulting portable journal. Key edges apply at the indicated tick. Held keys persist to release or extraction. Mouse deltas apply once. The [Prospector recording](../../fv-006d/voyage/voyage.json) supplies the two mining input sequences. Flight destinations and guidance settings select where to fly. No recorded position, award or docking result drives the next simulation tick.

1. Opt in, accept, stand down and accept again. Fly beyond the patrol boundary. Reopen the unchanged checkpoint and retry. Finish the first Cinder assignment, climb to Sawtooth and recover the two records. The [first hearing](first-decision.json) is the Open Keel route just before its first disclosure. Select one faction consistently in each run to exercise every ending.
2. Descend, survey and fit the Kestrel. Recover nine iron units from an asteroid. Refine eight units into four steel. Supply one under pledge and build a truss from two. Sell the truss. Buy and fit an Excavator, recover three surface units and climb back to Sawtooth. Four iron and one steel remain aboard.
3. Buy one alloy, carry a paid dispatch to Lyra, investigate a distress signal and sell both the alloy and the remaining steel. Carry four sealed fuel units to Veil and locate the wreck. Return via Lyra. The waypoint and beacon are separate discoveries.
4. Fly the fleet and final chapters. The Shrike returns to its original mooring on the Open Keel path. Other routes leave it there. Each ending closes 18 exhibits under six mandates. The trust pays 6,990 credits and retains 5,010. At export the pilot has 210,996 credits. Reopen the completed journal in a new slot, descend and buy fuel for 51 credits. Final balance is 210,945. Post-campaign transactions preserve the closed file.

The [index](index.json) binds the source, input tapes, pre-decision checkpoint, completed exports and final balances. A completed export already includes every receipt through the last hearing. The final two sandbox receipts are in the route. Use an empty browser profile for each alternate export. An existing pilot with another history can correctly reject it.

## Reproduce

Use Bun 1.4.5 and Python through uv from the repository root.

```bash
uv run --no-project python scripts/verify_sovereign_voyage.py evidence/fv-007/playthroughs --extended
uv run --no-project python -m unittest discover -s tests -p 'test_sovereign_voyage.py'
```

Python independently checks the archive prefix, balances, objective order, vessel custody, physical crossing planes and disclosures. Extended mode also repeats each input tape with Bun and compares the full reports and portable journals byte for byte. The following commands generate a new recording in a fresh directory. Elapsed milliseconds can vary.

```bash
out="$(mktemp -d)"
bun scripts/sovereign-voyage.js --out "$out"
bun scripts/sovereign-voyage.js --check "$out"
cmp "$out/index.json" evidence/fv-007/playthroughs/index.json
```
