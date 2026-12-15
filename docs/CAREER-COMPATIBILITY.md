# Pilot logbook compatibility

The optional [Prospector charter](PROSPECTOR.md) adds an industrial career to v3. Export the current logbook before joining. Older readers cannot open the new receipts.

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
