# The Merchant Network · Eight parts for Meridian

Sawtooth Yards has eight Machine Parts. Meridian Exchange has none. Send two aboard a packet, carry the other six as sealed freight and check who gets paid when both ships arrive. Then follow the Raw Ore shipment in the other direction and compare its fate with and without a booked escort.

## Try the same pilot

Use a fresh browser profile, separate from your own saves. From the repository root under Bun 1.4.5, run

```bash
bun scripts/merchant-voyage.js --pilot > Meridian-review-pilot.json
sha256sum Meridian-review-pilot.json
```

The expected SHA-256 is `d79bb6b23e76670dfdd6f4e11798514c70040ffc3f2e3a1b8c647865415148b8`. Keep the bytes unchanged, including the absence of a final newline.

This is the exact revision 409 checkpoint from [The Grand Voyage](GRAND-VOYAGE.md). The command restores the [historical test captain](../evidence/fv-006d/studies/return/surface.json) through the normal reader and submits the next 31 archived orders. The historical funding study included synthetic flight receipts. This continuation uses the credits, equipment and mined iron already earned in that verified ledger. It grants nothing on import.

1. Extract the candidate. Open **Free-Vector/index.html** and import the file through **Independent Pilot → Logbook → Import file**. Check that the Excavator is at Sawtooth Yards on day 104 with 204,102 CR, four iron and one steel.
2. Sign the **Atlas** jump charter. Open **Traders → Join merchants**. Use **Logbook → Export Generation I** to retain an old-build copy of this pilot at the revision immediately before joining.
3. In **Traders → Freight** inspect the shortage of eight. Select **Dispatch local convoy** first. Open **Convoys** to identify the carrier, then book **Emergency supply** under **Freight**. The six sealed lots take hold space. You cannot sell them as personal cargo.
4. Fly to **Meridian Exchange** in Peaceful. Hold **W** and **Left Shift** on the launch heading through both lane rings and the receiving aperture. Check **Traders → Receipts** and **Market**. The packet supplied two units and your delivery supplied six. The stock is now eight and your fee is 1,170 CR. Export a backup for the alternative trip.
5. Book **Emergency escort** for the Raw Ore packet bound for Sawtooth. Use the same boosted departure and stay in formation through both rings. Dock and check for two delivered units and 1,150 CR in escort pay. Later scheduled shipments have other identities.
6. Under **Industry → Works** start one Vacuum steel batch, advance one paid industrial shift and collect it. Buy one Hull Alloys lot at **Market**. In **Atlas** select **Lyra**, **Direct to berth**, **Auto** and **Peaceful**. Launch and centre controls until you dock.
7. At Spindle Refinery use **Atlas → Exchange** to sell one alloy under **Trade goods** and one steel under **Industrial lots**. Export the career and import it into another fresh profile. The reference pilot keeps the same Excavator, two iron, one steel and 207,301 CR.

## The same shortage with a different pilot

The browser comparison uses the earlier public Kestrel pilot at day 5 with 19,438 CR. That captain cancels, rebooks, docks and restores the day 6 balance of 20,608 CR. The following images show that isolated browser flight. The Excavator reference below has a different journal and the same delivery split.

[Shortage](../evidence/fv-011/desk/shortage.jpg) · [Convoy](../evidence/fv-011/desk/convoys.jpg) · [Regional quotes](../evidence/fv-011/desk/quotes.jpg) · [Two receipts](../evidence/fv-011/desk/receipts.jpg)

## Recorded transactions

The [recording](../evidence/fv-011/merchant-voyage.json) covers three flights at 120 Hz, 9,964 ticks in total, approximately 83.03 seconds of simulated flight. Port decisions take no simulated flight ticks. This run measures neither human playtime nor delivered frame rate.

| Revision | Event | Pilot balance |
| --- | --- | ---: |
| 410–411 | Sign the two optional charters | 204,102 CR |
| 412 | Meridian reserves 520 CR for the carrier’s two parts | 204,102 CR |
| 413 | Meridian reserves 1,560 CR for the six sealed parts and 1,170 CR for the pilot | 204,102 CR |
| 414 | Dock at Meridian. The shortage falls from eight to zero. The observed bid changes from 568 to 563 CR | 205,272 CR |
| 415–416 | Book and complete the threatened return convoy | 206,422 CR |
| 417–419 | Spend two iron, 64 CR in processing and 40 CR for the extra shift | 206,318 CR |
| 420–421 | Buy an alloy for 51 CR and cross the Lyra gate for 40 CR | 206,227 CR |
| 422–423 | Sell alloy for 273 CR and steel for 801 CR | 207,301 CR |

The two orbital carriers each engaged the lane at tick 428, began approach at 1,358 and moored at 1,790. Both pilot dockings crossed at 1,964. Escrow and stock settled with the pilot’s successful flight. A visible mooring before that checkpoint writes no journal entry. Subsequent commercial days consume up to four parts at Meridian, so inspect the change on arrival.

On the Lyra flight a separately funded Longhaul crossed the gate at tick 675 and mapped into the receiving frame at 855. The pilot crossed at 1,938 and arrived at 2,118. The same carrier reached Spindle’s service plane at 5,686. The Excavator docked at 6,036. The carrier’s two alloy lots increased stock from one to three and paid Sawtooth 260 CR. Existing demand then consumed all three. The personal sale at revision 422 added one fresh lot. Compare the individual receipt with the final market to distinguish delivery from consumption.

## Two alternate histories

Use isolated profiles for alternatives. An older export cannot rewind that captain’s later receipts in the same logbook.

- **Cancel at Sawtooth.** Cancel the emergency supply booking before launch. Six parts return to the yard and 2,730 CR returns to Meridian. The packet retains its two parts and funded passage. The pilot receives no fee.
- **Decline the watch.** From the revision 414 Meridian backup, fly to Sawtooth without booking the escort. The same packet suffers a scheduled failure. The buyer recovers 120 CR. One lot is destroyed, one enters salvage custody and neither reaches stock. Return to Meridian, book **Recover stranded freight**, and take the single recoverable lot to Sawtooth. A separate packet contributes two other lots. The recorded receipt shows the recovered lot raising stock from two to three, a supplier payment of 60 CR and a 480 CR pilot fee. These three alternate flights add 5,892 simulation ticks only to this separate history.

## Independent replay

```bash
set -euo pipefail
bun test tests/merchant-voyage.test.js
bun scripts/merchant-voyage.js | cmp - evidence/fv-011/merchant-voyage.json
```

The tests reconstruct the journal, compare account changes and check swept pilot crossings and carrier positions against the route geometry. The second command runs the flight integrators and compares every output byte. Each main row contains the ticket, canonical port or arrival action, observed balance and full checkpoint SHA-256. Flight options and held controls apply from launch until docking. Each per-tick trace hashes newline-terminated JSON arrays of tick, input, pilot position, orientation, flight status, local carrier position and phase. Unobserved fields encode as null.

The runner exports and restores the main route at revisions 414 and 423. It resubmits all 14 earlier orders against their original tickets to the restored captain and checks that the checkpoint stays byte-identical. It also rejects a conflicting request at a previously used revision. The separate cancellation and loss histories cannot contribute to the main route.
