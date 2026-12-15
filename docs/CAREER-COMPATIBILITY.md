# Pilot logbook compatibility

## Moving to v1.2.0 · optional Enterprise v1

1. Save at a berth and **Export save** before changing builds. A v3 captain can keep playing without activating Enterprise. Join Industry and Traders before confirming the optional register. The new entry changes the revision, adds empty operating accounts and records your captain ID. It leaves existing titles, cargo, receipts, balances, survey depletion, jobs, campaign and location untouched.
2. **Logbook → Export pre-enterprise** reconstructs the exact v1.1.0-compatible prefix immediately before registration. **Export Generation I** retains its distinct earlier boundary before the merchant charter. Use **Export save** to carry the current enterprise forward. Restore an old prefix in a separate profile. A stale or conflicting copy cannot replace a later history in the same slot.
3. After registration the journal budgets 131,072 UTF-8 bytes per outstanding terminal or return receipt inside the existing 3,000,000 bytes and 8,800 entries. A single protected emergency entry can unwind all private queues, new unfinished public work and the one pending or loaded industrial shipment. Cancel a merchant booking first using its own reserved slot. Already completed production, paid fees and prior losses remain recorded. Further collection, including returned public inputs, needs its own normal receipt. Finish trading before hitting the cap.
4. A full history is never compacted. The most recent batch and transaction panels are projections. Accounts pages through the complete history and preserves terminal cargo rows after Traders refreshes. Committing in another window or a rejected storage write leaves the stale view unable to publish. Use a single window per pilot. Two offline copies can diverge independently.

[Restore coverage](../evidence/fv-012/enterprise-registry.json) · [Maximum occupancy](../tests/enterprise-capacity.test.js) · [Industrial reference](INDUSTRIAL-EMPIRE-VOYAGE.md)

## Moving to v1.1.0 · optional merchant charter

1. Dock and use **Logbook → Export save** in your current edition. Keep that JSON and your game together. Import the file into a separate profile in v1.1.0. Compare your funds, berth, open orders and fleet before extending it.
2. With the Orbital Network active, confirm **Traders → Join merchants** once. This free, permanent entry creates merchant account version 1 within the existing v3 journal. No passenger, industrial or interstellar shipment changes custody on signing. The commercial day stays still. An inherited Atlas shipment has an unknown departure revision until a fresh consignment replaces it.
3. For current play choose **Export save**. For the unextended career choose **Export Generation I**. That export replays the journal up to the entry immediately before the charter, including earlier transitions and campaigns. It cannot carry later earnings back. Open it in a different profile to avoid a same-captain revision conflict. Preserve the original v1/v2 export separately for those readers.

### Durable boundary

The reader validates and replays the original prefix and the new orders. It compares the receipts and the reconstructed whole journal. An unsigned career keeps its old rules. Opening the desk writes no activation, and no old deliveries are regenerated. Each booking reserves inventory and escrow together. Quitting in flight returns to the last successful checkpoint with those reservations intact. Cancel at the source to unwind them. A fresh key cannot close a completed job. A retried command with the original ticket returns the existing result.

The v3 caps remain 8,800 entries and 3,000,000 UTF-8 bytes. The charter reserves 65,536 bytes per outstanding return, decision or cancellation slot, including an active merchant assignment. Earlier profiles retain the 24,000-byte budget. A near-full journal can refuse new work. Export it and use the reserved room for return or cancellation. Keep the prior copy if the browser cannot write a new checkpoint.

[Migration test](../tests/merchant-log.test.js) · [1,000 migration histories](../evidence/fv-011/merchant-migrations.json) · [Offline two-profile check](../evidence/fv-011/merchant-browser.json)

## Moving to the v1.0.0 candidate

1. In the old game, dock and choose **Independent Pilot → Logbook → Export save**. Keep the original JSON private and unchanged. A local backup lives inside the same browser storage and can disappear with it.
2. Open the extracted game in a fresh browser profile for a trial migration. Choose **Independent Pilot → Logbook → Import file**, select your export and confirm **Restore**. This replaces the active pilot when the file passes verification. Export that slot first if it matters.
3. Check the captain, vessel, credits, current location and open orders. A pilot away from Reach resumes at the remote mooring with **Atlas** and **Logbook** available. Use **Export save** to take the current v3 journal with you. **Export original**, when offered, gives you the original v1 or v2 prefix without subsequent work.
4. Use one active game window per captain. The readers reject stale or conflicting copies of that captain. Keep alternative histories in separate profiles. A changed file path, browser or origin may show a fresh pilot. Import the saved file there. If a dock write fails, keep the arrival screen open, free storage and retry.

The game version and save version are separate. This candidate keeps the v3 slot and its earlier readers. The [career qualification procedure](CAREER-QUALIFICATION.md) uses only public fixtures in temporary profiles.

## Corporate Sovereignty · optional case v1 inside the v3 journal

Before joining, use **Independent Pilot → Logbook → Export save**. Keep the file with the older game. v1 and v2 readers reconstruct their original eras and retain the historical prefix before the v3 expansion. A prior v3 pilot has no case until **Open case** is confirmed. Declining the offer adds no receipt. Use your original export to play an older build in a separate profile. Earlier builds cannot interpret a campaign command.

- The captain ID, seed, original cutovers, equipment by location, regular and heavy serials, pending custody, depleted reserves, current deployment and discoveries remain part of the same journal. The optional case never writes the earlier Story slot.
- Each accepted offer can be stood down. Failure, closing the browser mid-flight and practice leave the last committed entry in place. A verified crossing writes one receipt for both the exhibit and payment. If that write fails, leave the arrival screen open and retry after freeing storage. Otherwise reopen at the previous berth and refly.
- Every third extraction leaves the last exhibit sealed until a separate confirmed decision. A duplicate ticket returns its prior receipt. A different action at that revision or an older or divergent same-captain export fails. Separate offline copies are separate timelines. No online deduplication or tamper-proof signing is claimed.
- The v3 limits remain 8,800 entries and 3,000,000 UTF-8 bytes. A campaign launch budgets up to 310,000 bytes for manual input plus two 24,000-byte entries and the original return obligations. A sealed decision reserves one entry until filed. This reservation covers one flight. A nearly full log may have insufficient room for another sortie. Exporting preserves history and does not free entries.

[Archived migration results](../evidence/fv-007/migration.json) · [Journal and flight checks](../evidence/fv-007/README.md)

The optional [Prospector charter](PROSPECTOR.md) adds an industrial career to v3. Export the current logbook before joining. Older readers cannot open the new receipts.

## Jump Gate · optional charter v1 inside the v3 journal

1. Export your captain before signing. All original readers remain available, including v1 and v2 migration, earlier v3 journals, Orbital Network, Capital Fleet and Prospector. An unchanged pilot can keep using those services without the new charter. A free `jumpCharter` order at Sawtooth Yards adds a versioned account after the historical prefix. Only a newer reader can restore the resulting orders.
2. Reach retains all seven world IDs and its existing markets. The Sawtooth account is shared with ordinary orbital trade. While away, the terrestrial world and `cinderEast` fields remain the home anchor. Use `jump.system` and `jump.deployment.mooring` for the actual remote berth. No local orders, ship swaps or surface launches are available there. A heavy ship's station moves with its active serial. Its retained ship, regular inventory, other serials and stored equipment remain at their recorded ports. Returning to Reach clears the deployment.
3. The current local flight starts from the last published journal revision. Chart changes, guidance, gate admission, emergence and survey observations are volatile. An accepted destination crossing submits a single `jumpFlight` order. Its version, revision, vessel, contract, gate pair, chronology, clearance, collision samples, frame transform, observations, escort and mooring are checked before the journal is written. This is sparse flight evidence. The independent voyage replay additionally recomputes the intervening tick sequence from inputs.
4. Close the game, lose the vessel or abandon at any earlier point to resume at the prior committed berth. Existing purchases and sealed bookings survive. A stale revision or conflicting request cannot overwrite the current slot. A failed write leaves the previous dock recoverable. Retry an unsaved arrival only after restoring storage. Space is reserved for the free return hops, reboarding, descent and outstanding cancellation orders. An exported career is a snapshot of one timeline. Separate offline copies do not share a global account or merge earnings.
5. Ship identity, hull damage, installed equipment, ammunition, cargo, industry and contracts survive the frame transfer. The simulation's flight-local boost reserve crosses the gate without a reset. No persistent fuel purchase is required. The gate toll is charged once on successful arrival. The optional escort uses a dedicated energy defence. Encounter damage on a successful passage affects the active hull only.

### Where each lot and credit goes

Each frontier account starts with 380,000 CR. Its speciality opens with 42 units, local imports with three and other commodities with eight. Charter signing can immediately transfer up to two units per directed lane into funded custody. Source stock falls and the buyer reserves the price. Each commercial day settles that batch once, pays the supplier and credits delivered goods, or returns the escrow and records lost cargo. The physical convoy is the representation of that consignment. An empty lane offers no escort payout. At most four shipments close and four open per day. There is no wall-clock catch-up.

Each new hub produces at most four speciality units toward a stock of 48 and consumes at most three units per local import or industrial material in a day. Production and consumption counters record the changes. Export bins take at most 24 units per material. The exchange rejects an oversized sale or an insolvent purchase. The original reserves, supply pledges and refinery queues remain under the [industrial rules](PROSPECTOR.md).

Dispatch locks one funded contract to a direct gate and the deployed serial. A courier earns 680 CR. Sealed freight earns 840 CR plus 160 CR per unit, up to four units in a regular ship or twelve in a heavy ship, subject to free space and stock. Booking reserves goods and buyer funds. Cancellation releases both. Successful delivery pays the reward and supplier once. First finds and successful protection share the remaining destination treasury. If it runs dry the receipt states the shortfall. A logged find cannot be redeemed twice.

## Moving a captain

Keep your old export. Migration and reopening a migrated captain require Web Crypto for SHA-256. Use the extracted file in a compatible desktop browser, HTTPS or the loopback HTTP server. An insecure HTTP LAN address can disable this API and cause verification to fail. The same browser and origin can read the old primary slot automatically. A file opened from a different folder may have different storage. If you see a fresh captain, choose **Independent Pilot → Logbook → Import file** and select the original export. Check credits, cargo, bookings and ship before flying. File pickers may need a click or key. Local backup and recovery also work with controller input.

## Capital Fleet · optional v3 orders

**Export before your first fleet order.** A returning Orbital Network pilot opens with the same journal. Looking through **Fleet** leaves the save unchanged. Buying your first heavy or completing your first fleet sortie adds `capital.version = 1` and records the prior revision in `capital.through`. An older game cannot replay those new orders. Keep the earlier export separately.

The capital extension lives in the existing v3 slot. The receipt ID is still the captain ID followed by the new revision. A ship gets `capital:v1/<purchase revision>` within that captain's history. The list `capital.ships` stores each serial, model, home station, HP and installed heavy fittings. `capital.active` selects one such serial or is null. The original airframe fields always describe your regular ship. While a heavy is selected, that ship and its cargo remain at the yard and normal departures and purchases are locked. Boarding it again releases the lock without changing your world, station, cargo or either loadout.

Only successful docking publishes the sortie. The departure ticket, vessel, station, scenario, difficulty and receiving aperture accompany any salvage or escort earnings. A fighter normally recovers aboard Dawn Ark. If the carrier or its launch system is lost, the fighter can divert to the yard slip. A heavy must always return to its own yard slip. Both apertures use the same yard account and save to its existing berth. No save depends on a transient NPC remaining alive after reload.

Closing the game, losing the ship or leaving the patrol without docking restores the last checkpoint. Hull damage from a completed sortie persists. The current shields, subsystem damage, tactical ammunition, carrier complement, wing assignments and airborne wrecks belong to that engagement. Reopening a docked save starts the next engagement with a serviced combat load. Stored regular magazines remain unchanged. Academy flights have no payment or export path into a career.

The journal reserves two entries and 48,000 bytes while commanding a heavy, one for returning to the regular ship and one for descending. A heavy launch needs a third entry and a further 24,000 bytes for its return. After a failed write, use the arrival retry or reopen the last saved berth. A retry with the same ticket and payload returns the existing receipt. Any conflicting payload fails. The reader reconstructs the complete history before admitting the checkpoint. This protects consistency in a local game. It cannot authenticate the flight of a user who constructs a different internally consistent journal.

## Orbital Network · optional charter in v3

**Export before joining.** The current game opens an Ascension save at its recorded berth, with the previous markets and receipt stream. Choose **Join network** in the Concourse and confirm **Join for free** to connect that pilot permanently. Previous versions cannot read a chartered save. Keep the older copy separately if you might return to a previous version. The game rejects an attempt to roll an active captain back to an earlier revision.

The free `charter` order occupies one ordinary journal entry. The checkpoint records `network.version = 1` and `network.through` equal to the revision just before the charter. Replay rebuilds the older prefix under its original rules before applying the [fourteen opening balances](ECONOMY.md) at that exact revision. Neither viewing a chart nor flying across a domain boundary creates accounts. A repeated identical ticket returns the original receipt. A second charter at a new revision is invalid. A failed storage write leaves the older checkpoint intact.

The charter preserves the recorded world, location, contract and escrow, day, discovered sites, personal hold, vessel serials, installed and stored equipment, magazines, HP, reputation, balances, pending freight and prior receipts. An active surface contract still requires its booked surface gate. The additional survey and salvage sites use `space|<world>|lens` and `space|<world>|ark`. A claim needs the right kind, world, charter and launch revision. A static site cannot masquerade as a bounty or repeatable wreck.

| Physical checkpoint | Market identity | Flight action | Stored berth |
| --- | --- | --- | --- |
| Surface | Historical surface station | `to` is the surface ID | Absent |
| Ascension service ring | Historical surface hub | `to` is the hub, `outpost` is `orbital:v1/<world>` | Original service ring ID |
| Commercial exchange or yard | New independent station | `to` and `outpost` are the same ID, such as `cinderEast` | Same station ID, domain `orbit` |

The last receipt and 24,000 bytes at any orbital berth remain reserved for a surface return. Booking an orbital job needs three entries and 72,000 bytes available before confirmation. The journal then protects two entries and 48,000 bytes for delivery and descent. An intervening order cannot consume those reserves. If only one entry remains, a chartered pilot can still launch from an orbital yard or exchange and land on the surface. A full log has no automatic rollover.

The [compatibility tests](../tests/orbital-ledger.test.js) load the [actual Ascension export](../evidence/fv-006a/limb-pilot.json), compare all old entries and accounts, connect markets while docked in orbit, restore a booked orbital courier with stored equipment, and reject diverging histories and unchanged-total tampering. The [journal corpus](../scripts/orbital-ledger.js) injects failed writes before both charter and settlement, submits exact and conflicting retries, restores the orbital checkpoint and returns to the original surface hub using synthetic receipts.

## Ascension · optional v3 orbital records

**Export before your first ascent.** Existing v1, v2 and v3 documents retain their original receipts. There is no new slot, fee or migration. Older builds cannot interpret an orbital flight receipt. Keep a pre-flight copy if you plan to reopen an earlier build.

While airborne, closing the game or abandoning a sortie resumes the **last successful dock**. This applies even after a discovery or a descent through the clouds. A flight ending at an outpost records an explicit `outpost` on the flight action and a checkpoint `berth` with domain `orbit` and stable ID `orbital:v1/<world>`. In that checkpoint, `station` identifies the local surface hub responsible for the service account. **Concourse** launches from the recorded outpost. **Logbook → Export save** and **Import file** include the orbital berth. An ordinary surface landing clears the berth.

The journal [replays](../src/galactic-log.js) the outpost ID, world, linked account, services and [discovery receipts](ECONOMY.md) before admitting a checkpoint. A surface hub and its outpost are different physical locations. Only a flight back to its exact starting berth uses the return marker. An accepted local job keeps its assigned surface destination even if the pilot visits space.

Orbital departures from the surface require two available entries and 48,000 bytes of remaining journal capacity. Close to the limit the Concourse offers atmospheric launches only. An outpost save always reserves an entry and 24,000 bytes for a surface return. Repairs and resupply cannot consume that reserve. Browser storage limits apply separately. Export the last save if a browser write fails.

## Alien Horizons · v3

1. Independent Pilot opens **fv.independent.v3** when present. On first use it checks **fv.independent.v2**, then **fv.independent.v1**. It creates a new pilot only if all three primaries are absent. Corrupt data goes to recovery. File import accepts canonical v1, v2 and v3 exports.
2. The [new reader](../src/galactic-log.js) replays a prior captain under the [original](../src/pilot-log.js) and [Shipyard](../src/fleet-log.js) rules at the recorded boundaries. It retains the exact pilot ID and receipt order. Importing v1 applies the Shipyard upgrade before planetary expansion. Importing a v2 pilot with a v1 prefix keeps both cutovers.
3. The source ID, revision count, original SHA-256 and expanded state SHA-256 form the expansion record. An old checkpoint is reconstructed from its prefix for **Export original**. A v1 input recovers v1. A v2 input recovers the exact v2 document including its earlier migration, if any. **Export save** includes new orders too. No browser slot is needed to reconstruct either export from the new one.
4. All legacy station names and IDs keep their original Cinder Reach meanings, including parked vessels and lockers. The old destination sky never proves a journey. Personal balances, ammunition, bookings, freight, stock, treasuries and service history carry forward. New supplies and 18 station treasuries enter once through the [opening endowment](ECONOMY.md). The captain receives no grant.
5. After replay, the entire canonical export must match the supplied bytes. Treat these documents as offline replay evidence. A person able to write a completely new valid command history can also recalculate its digests. This is no anti-cheat service.
6. A booking is one captain ID and expected revision, followed by one durable write. Cancellation before confirmation has no effect. A failed write leaves the pilot, cargo and fare at origin. A successful write restores at destination even after a crash. Repeating the same order at the same revision returns the saved receipt. Reusing the revision with another destination fails.
7. Keep one active window. The game queues writes within a tab, uses Web Locks when available and checks the latest bytes before publication. Without browser locks two concurrent processes cannot be guaranteed serializable. Older builds keep their own primary slots. There is no automatic merging. A conflicting prefix or a rollback for the same current captain is rejected. Export before replacing a captain or clearing storage.

V3 allows at most 8,800 receipts and 3,000,000 UTF-8 bytes, including earlier receipts. It reserves 24,000 bytes for flight settlement. Browser quotas can be smaller, especially when retaining v1 and v2 copies. If a save fails, keep the original, free space or use a separate profile and import an export. The earlier slots remain intact. The local backup command also checks historic backup slots if the new one is empty.

## Shipyard history · v2

The old v2 primary and v1 reader remain available for replay. The following limits and checks describe that earlier boundary.

## What is checked

1. The [old reader](../src/pilot-log.js) replays every command from the original seed and captain ID using the original catalogue ordering, pricing, limits and exchanges. It requires the canonical exported bytes including the checkpoint, every receipt and each revision. A changed balance or truncated log fails.
2. The [upgrade](../src/fleet-ledger.js) copies that verified checkpoint. It promotes the version, assigns one vessel serial, appends six empty magazine cells, creates empty hangar and locker arrays and records current net worth as the opening rank floor. The pilot receives no payment. Cargo, HP, old magazines, station stocks, treasury balances, escrow, transit lots, reputation, discoveries, claims, missions, day and counters survive intact.
3. The migration record stores the operation, source slot, last v1 revision, original SHA-256 and SHA-256 of the resulting v2 player. This metadata consumes no economic revision. The first new order follows the last historical ID. The [new reader](../src/fleet-log.js) reconstructs and verifies the old prefix, repeats the promotion and replays later v2 commands. Only a byte-identical reconstruction is admitted.
4. Screen orders bind the captain ID and departure revision. Repeating the same command at its old revision returns the original receipt. A different command at that identity, a future revision, a changed captain, a shorter or conflicting history for this pilot, or an incompatible ruleset boundary fails. Explicitly starting a new pilot or importing a different pilot replaces the active slot after confirmation. Keep a separate export before doing this.
5. A tab queues writes, observes Web Locks where available, rechecks the saved primary immediately before one storage write and publishes memory only on success. Without Web Locks this does not provide an atomic compare-and-swap across tabs. Use one active window. On quota failure, retry or export the previous save. A corrupt primary never falls through to a silently created replacement. The v2 local backup is separate, with the old local backup available as a fallback. In session-only mode export before closing.

The [entry-count boundary check](../scripts/fleet-endurance.js) moves a full v1 transaction history into v2, stores and retrieves the same fitting, reserves the last slot for docking and retries orders spanning both generations. The v1 limits remain 6,000 entries and 2,000,000 bytes. V2 admits 7,200 entries and 2,400,000 bytes with a 24,000-byte docking reserve. Export before reaching the limit. A full journal has no compaction or automatic rollover. Local validation establishes internal consistency only. A player who constructs a consistent alternative journal controls their own offline game.

## Reproduce

~~~sh
bun test tests/galactic-log.test.js tests/fleet-log.test.js tests/shipyard-corpus.test.js tests/orbital-berth.test.js
bun test tests/orbital-ledger.test.js
bun scripts/orbital-ledger.js
bun scripts/expand-pilot.js /path/to/prior-export.json /path/to/new-copy.json
~~~

The optional offline converter refuses an existing output, replays the source and expanded versions, checks recovery of the exact source bytes and prints the migration and export hashes. Do not commit private pilot files. See [v0.5.1](../evidence/fv-005d/upgrade1/upgrade.json), [v0.5.2](../evidence/fv-005d/upgrade2/upgrade.json) and [v0.5.3](../evidence/fv-005d/upgrade3/upgrade.json) for packaged in-place upgrade probes. Each originates in the older executable with a purchased good and an active courier contract. The probe verifies the checkpoint, source bytes, actual Export v1 download and an uncommitted launch in v0.5.4.
