# Two dock trusses for Meridian

At Sawtooth Yards a Kestrel pilot has **229 CR** left in the operating account. A shelf expansion costs 240 CR. The buyer has already reserved 2,524 CR for the two trusses riding on a merchant packet. To spend those credits the pilot has to get the cargo through a threatened crossing.

[Recorded voyage and alternatives](../evidence/fv-012/enterprise-voyage.json) · [Flight replay](../scripts/enterprise-voyage.js) · [Independent account checks](../tests/enterprise-voyage.test.js)

## Try the escort first

Use an isolated browser profile. Export your own career before importing a public pilot. Extract the offline ZIP and open **Free-Vector/index.html**. To prepare the public captain at the moment of departure, run this from the repository root with Bun 1.4.5.

```sh
bun scripts/enterprise-voyage.js --checkpoint 400 > Sawtooth-watch.json
```

1. Choose **Independent Pilot → Logbook → Import file** and restore Sawtooth-watch.json. Check Sawtooth Yards, day 99 and 235,635 personal credits. **Enterprise → Freight** shows two dock trusses in merchant custody, due on day 100.
2. Select **Traders → Freight → Book Emergency escort** for Meridian Exchange. Check that the related shipment is `merchant:v1/49619/400/cinderEast/cinderWest/truss`. Confirm **Book**. Meridian reserves a separate 1,150 CR for the pilot.
3. Launch on **Peaceful**. Apply throttle and boost immediately with **W + left Shift**, or the **right stick forward + left trigger** on a standard gamepad. Keep the starting heading. Stay within 1 km of the carrier at both lane rings and clear the second within 12.625 seconds of simulated flight. Continue through Meridian's service ring to dock. Peaceful still allows a scheduled mechanical failure.
4. Check **Traders → Receipts** and **Enterprise → Freight**. The ship delivers both trusses. **Enterprise → Accounts** shows 2,524 CR in revenue and 2,753 CR available. The pilot now has 236,785 CR. The escort payment belongs to the pilot.
5. Under **Enterprise → Overview**, select the Sawtooth orbital refinery and install **Storage expansion**. Check the same serial, 28 shelves and 2,513 CR available. Use **Logbook → Export save** and restore it in another clean profile. Verify the three properties, one iron still in storage and the same balances.

**Try the loss separately.** In another clean profile, import the same departure, leave the escort unbooked and boost straight to Meridian. One truss is lost and one survives in salvage. Meridian recovers 2,524 CR. The business keeps 229 CR, with the 75 CR transport fee already spent. Fly back to Sawtooth and use **Enterprise → Freight** to recover the surviving truss into the ship. A second claim fails. Alternative careers cannot be combined or used to rewind the active journal.

## Start at the warehouse

The [public Capital Fleet captain](../evidence/fv-006c/voyages/fighter.json) begins at Sawtooth Yards on day 96, revision 377, with 242,525 CR. Its historical funding study includes synthetic flight receipts. The continuation reads the exact published save, grants no additional resources and simulates every new flight. Export the opening captain or a shorter starting point with the following commands.

```sh
bun scripts/enterprise-voyage.js --pilot > Sawtooth-start.json
bun scripts/enterprise-voyage.js --checkpoint 386 > Sawtooth-iron.json
```

The checkpoint option accepts 386 for the mining return, 392 for active production, 399 for an agreement before loading, 400 for the watch and 403 for the upgraded refinery. It replays the recorded orders, checks each receipt and checkpoint digest, then verifies the exported save through a fresh reader. Keep the bytes unchanged.

| Revision | What to do | What to verify |
| --- | --- | --- |
| 378–381 | Sign the Industry charter. Join Traders. Open Enterprise and lease the local commercial warehouse in Properties. | Pay 140 CR once. The warehouse has 24 empty shelves. |
| 382–385 | Fly to Courier Deck. Fit a field cutter, assay lens and collector drone. | Personal equipment costs 3,650 CR. |
| 386 | Set Sawtooth Yards as first bearing. Follow the [Knifepoint vein 9 approach](PROSPECTOR.md#the-belt-route). Scan, cut and recover three batches, then cross the Sawtooth aperture. | The vein falls from 24 to 15. The hold gains nine iron. |
| 387–390 | In Warehouse, deposit all nine iron. Buy the orbital refinery for 980 CR and manufacturing workshop for 1,120 CR. In Accounts deposit 1,000 CR. | Three serials at one service gate. The deposit transfers existing pilot funds. |
| 391–394 | Deposit eight iron from the warehouse into the refinery. In Production schedule four Vacuum steel, priority 5, minimum reserve 0, output limit 4. Advance two paid shifts. | Two lines each complete twice. One iron remains in storage. Four steel cost 256 CR to process and 80 CR in paid shifts. |
| 395–398 | Deposit all four steel from the refinery into the workshop. Schedule two Dock truss, priority 5, reserve 0, output limit 2. Advance two more paid shifts. | Two lines finish together. Fabrication costs 280 CR plus 80 CR for shifts. The commercial day stays at 98. |
| 399 | Select the workshop under Freight. Choose Sell to partner works, Dock truss, two lots. Reserve shipment. | The two trusses leave stock. The buyer reserves 2,524 CR and the operator reserves 75 CR. No sale has settled. |
| 400 | Launch towards Meridian. Clear Sawtooth by more than 600 m. Brake with U before entering the lane, turn around and cross the Sawtooth gate again. | This physical return advances one market day and loads the carrier. The reference ship turns about 1.89 km from the gate. |
| 401–403 | Follow the escort and reinvestment steps above. | At Meridian two trusses enter works stock and the upgrade becomes affordable. |

## Read the accounts

| Business cash movement | CR |
| --- | ---: |
| Settled truss sale | +2,524 |
| Warehouse lease | −140 |
| Six production batches | −536 |
| Four paid shifts | −160 |
| Carrier fee | −75 |
| **Operating result** | **+1,613** |
| Refinery and workshop purchases | −2,100 |
| Storage expansion | −240 |
| **Cash result after asset costs** | **−727** |

The operator paid for the lease and property purchases directly from personal credits. The operating account therefore closes at 1,000 − 536 − 160 − 75 + 2,524 − 240 = **2,513 CR**. The pilot closes at 242,525 − 140 − 3,650 − 2,100 − 1,000 + 1,150 = **236,785 CR**. The warehouse's single iron lot has an estimated catalogue value of 145 CR. It produces no revenue while stored. The business needs further trade to recover its initial investment.

## Reproduce the evidence

```bash
set -euo pipefail
bun test tests/enterprise-voyage.test.js
bun scripts/enterprise-voyage.js | cmp - evidence/fv-012/enterprise-voyage.json
```

The first command replays the journal and checks the individual pilot, operating and port balances after every main event. It follows work reservations, transformations, carrier custody, merchant receipts and the swept docking segments. The second regenerates the four main flights and alternate flights. Only the selected rock and recorded control inputs come from the [Prospector flight tape](../evidence/fv-006d/voyage/voyage.json). Each flight trace hashes the actual tick, controls, position, orientation, speed, outcome and visible carrier position and phase. The main run takes 28,514 ticks at 120 Hz, about 237.62 simulated seconds. Hardware performance and human play remain separate checks.

The independent forks start from named checkpoint hashes. A full eight-shelf leased refinery rejects a ninth unit and blocks production without burning inputs. A different empty refinery waits first for materials, then funds. Suspending a funded line freezes both batches through a flight and restoration. Closing the queue returns its inputs and keeps the processing charge. Cancelling before loading restores both trusses and both deposits. A failed unescorted delivery exercises destruction, recovery and refusal of a second claim.

Three fresh imports cover active work, merchant custody and the final upgrade. The replay resubmits all 26 original tickets and checks byte identity after each. A new shift on completed work fails. Reissuing the settled escort crossing on a fresh revision also fails. The exact pre-enterprise export returns the revision 379 merchant captain.

### Repeat the keyboard trial in the offline game

The [two-profile browser recording](../evidence/fv-012/voyage-browser.json) starts from revision 400. It uses ordinary menu controls and holds W and left Shift at launch. Its crossings were on ticks 537 and 1,467, followed by docking on tick 1,958. It checks the journal, the carrier's terminal receipt, the signs on the Accounts panel and every final player field. It restores the actual downloaded save into a second isolated profile and compares the next export byte for byte. Keyboard timing can change the flight ticks and journal hash relative to a fixed-input flight. What must agree is the resulting player, property, stock and credit state.

Run from the full candidate checkout with Bun 1.4.5, Playwright 1.62.0 and the path to Chrome in CHROME. The script verifies the reviewed file's digest before launching.

```sh
ZIP=dist/Free-Vector-v1.2.0-Offline.zip
uv run --no-project python scripts/voyage-browser.py --source . --zip "$ZIP" --digest "$ZIP.sha256" \
  --chromium "$CHROME" --out dist/keyboard-voyage.json
```
