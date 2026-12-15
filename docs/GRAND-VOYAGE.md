# The Grand Voyage

The pilot starts at Courier Deck on Cinder with 242,525 credits, a fitted Kestrel and a Shrike at Sawtooth Yards. The [public Prospector save](../evidence/fv-006d/studies/return/surface.json) has 378 prior receipts. Both runs restore that history through the normal Independent Pilot importer. Neither activates Corporate Sovereignty. The second run starts again from the original save.

## Replay from the repository root

Use Bun 1.4.5. These commands leave the archived files and browser saves untouched.

```sh
bun test tests/grand-voyage.test.js
bun scripts/grand-voyage.js --check evidence/fv-010/grand-voyage
```

The tests reapply the transactions, verify balances and checkpoint hashes, and intersect successive flight positions with docking and gate apertures. They also exercise rejection of a stationary slip sample and an altered jump receipt. The second command physically reflies every leg in the 120 Hz simulation and compares the files byte for byte. To generate an independent copy, use a new output directory.

```sh
out=$(mktemp -d)
bun scripts/grand-voyage.js --out "$out"
diff -r evidence/fv-010/grand-voyage "$out"
```

The [index](../evidence/fv-010/grand-voyage/index.json) records both input file hashes, route file hashes and final portable journal hashes. All durations below are simulation time. These are deterministic software observations. Physical controls, browser storage across profiles, real-time endurance and owner play remain separate checks.

## [Independent voyage](../evidence/fv-010/grand-voyage/voyage.json)

| Revision after step | Flight or port activity | Credits |
|---|---|---:|
| 379 | Fly from Courier Deck to Reach Observatory and discover Western Shelf | 243,625 |
| 380–383 | Return to the deck, accept priority freight, deliver to Meridian and fly home | 246,105 |
| 384–387 | Sign the industrial charter and fit cutter, analyser and collector | 242,455 |
| 388 | Ascend, assay the rock, cut and recover nine iron, cross the Sawtooth Yards dock | 242,455 |
| 389–399 | Refine eight iron into four steel and supply one under contract | 242,910 |
| 400–404 | Fabricate a truss from two steel and sell it | 244,352 |
| 405–408 | Buy and fit an Excavator, descend, collect three iron from a surface seam and land | 204,102 |
| 409 | Ascend again and dock at Sawtooth | 204,102 |
| 410–411 | Ride the trade lane to Meridian Exchange and back | 204,102 |
| 412–414 | Board the Shrike, protect a convoy, recover two wrecks, cross the external slip and reboard the Excavator | 215,342 |
| 415–417 | Buy one alloy, sign the jump charter and book a Lyra dispatch | 215,292 |
| 418 | Cross the gate, investigate the Lyra distress signal and deliver the dispatch at Spindle Refinery | 216,087 |
| 419–420 | Sell the alloy for 269 and the remaining steel for 801. Export and restore at Spindle | 217,157 |
| 421–422 | Return by gate, discover the Reach beacon, dock at Sawtooth and descend to Courier Deck | 217,222 |
| 423 | Continue to Reach Observatory without a second survey reward. Export and restore | 217,222 |

Reach Observatory is on Cinder. The capitalised system name Reach also appears in the jump chart. The surface flight and the interstellar crossing have separate receipts.

The journey took 88,254 ticks (12 min 15.45 s) and 45 committed orders. The pilot kept four iron and the Excavator. The original Kestrel and Shrike remain at Sawtooth. Twelve iron were depleted with none lost. The charted rock, seam, survey and stellar discovery identifiers are recorded in the route.

## [Separate heavy deployment](../evidence/fv-010/grand-voyage/deployment.json)

Fly the Kestrel to Sawtooth and sign the jump charter. Board Shrike `capital:v1/374` and cross the heavy-compatible gate to Lyra. Restore at Spindle while the Shrike is deployed and the regular vessel `airframe:v2/0` remains at Sawtooth. Return to Reach, take the recovery flight, request guidance at launch, clear the yard and cross its external slip. Reboard the Kestrel and restore again.

This run took 25,765 ticks (3 min 34.71 s rounded) and seven orders. The only charge was the 40-credit outbound gate toll. The pilot finished on revision 385 with 242,485 credits and the original fleet, equipment and ammunition.

## Reading the evidence

Each row contains the admitted request, any flight evidence, the journal receipt, selected post-settlement balances and the SHA-256 of the entire portable checkpoint. A restore has no payment or new receipt. The runner resubmits each paid or unpaid command with its original ticket and rejects a changed receipt or checkpoint.

- Tick zero means before the first update. Local key changes persist until released. Mouse impulses are summed per tick, multiplied by 0.002 and inverted vertically. Post-dock key releases do not advance the clock.
- The two mining legs use the deposit identifiers and key and mouse changes from the [Prospector recording](../evidence/fv-006d/voyage/voyage.json). Positions and mined amounts come from the new flights.
- Fleet orders are single-tick commands. Fire is held while the count of completed ticks is below `fireUntil`. Passage controls hold the recorded input with guidance active.
- Each flight's `traceSha256` covers newline-delimited JSON arrays of tick, input, position, quaternion, speed, velocity, health, domain or guidance phase and status after each update. Missing array values serialize as null. This is a selected trace. The receipt, full checkpoint hash and geometric observations are checked separately.
- Local approaches retain both centres at the crossing, aperture geometry, lane events, domain changes and resource transfers. Fleet logs include slip entry and clearance. Jump receipts contain the departure, arrival and docking samples. The journal importer verifies the complete history at every restore.
