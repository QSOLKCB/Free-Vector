# Pilot logbook compatibility

## Moving a captain

Keep your old export. Migration and reopening a migrated captain require Web Crypto for SHA-256. Use the extracted file in a compatible desktop browser, HTTPS or the loopback HTTP server. An insecure HTTP LAN address can disable this API and cause verification to fail. The same browser and origin can read the old primary slot automatically. A file opened from a different folder may have different storage. If you see a fresh captain, choose **Independent Pilot → Logbook → Import file** and select the original export. Check credits, cargo, bookings and ship before flying. File pickers may need a click or key. Local backup and recovery also work with controller input.

The first successful conversion writes a separate **fv.independent.v2** primary. It leaves **fv.independent.v1** intact. Subsequent launches open v2. Older game builds keep using the original slot, so separate play in both versions can create divergent histories. There is no automatic merge. Back up both and use separate browser profiles if you want to keep playing both.

**Export v1** recovers the original checkpoint of a migrated pilot, even after later v2 trades. **Export save** contains the current fleet, receipt history and migration record. A new v2 captain has no earlier v1 checkpoint. New hulls and transactions have no representation in the old game.

## What is checked

1. The [old reader](../src/pilot-log.js) replays every command from the original seed and captain ID using the original catalogue ordering, pricing, limits and exchanges. It requires the canonical exported bytes including the checkpoint, every receipt and each revision. A changed balance or truncated log fails.
2. The [upgrade](../src/fleet-ledger.js) copies that verified checkpoint. It promotes the version, assigns one vessel serial, appends six empty magazine cells, creates empty hangar and locker arrays and records current net worth as the opening rank floor. The pilot receives no payment. Cargo, HP, old magazines, station stocks, treasury balances, escrow, transit lots, reputation, discoveries, claims, missions, day and counters survive intact.
3. The migration record stores the operation, source slot, last v1 revision, original SHA-256 and SHA-256 of the resulting v2 player. This metadata consumes no economic revision. The first new order follows the last historical ID. The [new reader](../src/fleet-log.js) reconstructs and verifies the old prefix, repeats the promotion and replays later v2 commands. Only a byte-identical reconstruction is admitted.
4. Screen orders bind the captain ID and departure revision. Repeating the same command at its old revision returns the original receipt. A different command at that identity, a future revision, a changed captain, a shorter or conflicting history for this pilot, or an incompatible ruleset boundary fails. Explicitly starting a new pilot or importing a different pilot replaces the active slot after confirmation. Keep a separate export before doing this.
5. A tab queues writes, observes Web Locks where available, rechecks the saved primary immediately before one storage write and publishes memory only on success. Without Web Locks this does not provide an atomic compare-and-swap across tabs. Use one active window. On quota failure, retry or export the previous save. A corrupt primary never falls through to a silently created replacement. The v2 local backup is separate, with the old local backup available as a fallback. In session-only mode export before closing.

The [entry-count boundary check](../scripts/fleet-endurance.js) moves a full v1 transaction history into v2, stores and retrieves the same fitting, reserves the last slot for docking and retries orders spanning both generations. The v1 limits remain 6,000 entries and 2,000,000 bytes. V2 admits 7,200 entries and 2,400,000 bytes with a 24,000-byte docking reserve. Export before reaching the limit. A full journal has no compaction or automatic rollover. Local validation establishes internal consistency only. A player who constructs a consistent alternative journal controls their own offline game.

## Reproduce

~~~sh
bun test tests/fleet-log.test.js tests/shipyard-corpus.test.js
bun scripts/migrate-pilot.js /path/to/original.json /path/to/new-copy.json
~~~

The optional offline converter refuses an existing output, replays both versions, checks recovery of the exact source bytes and prints the migration and export hashes. Do not commit private pilot files. See [v0.5.1](../evidence/fv-005d/upgrade1/upgrade.json), [v0.5.2](../evidence/fv-005d/upgrade2/upgrade.json) and [v0.5.3](../evidence/fv-005d/upgrade3/upgrade.json) for packaged in-place upgrade probes. Each originates in the older executable with a purchased good and an active courier contract. The probe verifies the checkpoint, source bytes, actual Export v1 download and an uncommitted launch in v0.5.4.
