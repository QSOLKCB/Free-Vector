# Independent careers and pilot recovery

A new pilot can earn a living without opening Corporate Sovereignty. [Pilot logbook compatibility](CAREER-COMPATIBILITY.md) explains how to carry a personal save forward. Qualification uses public fixtures and temporary storage only.

## Independent paths

[The profession replay](../scripts/release-professions.js) starts two new Kestrels with seed 49619 and uses a separate, clearly labelled [funded test captain](../scripts/capital-fixture.js) for heavy ship access. The first six rows follow one continuous career. The next two use the other pilots. Controls enter the normal 120 Hz simulation. The script submits the resulting orders through the journal, checks exact retries and reconstructs the full checkpoint after each path. It rejects any activation of the campaign.

| Work | Exercise | Reference check |
|---|---|---|
| Commercial freight and trade | Carry four sealed parts to Meridian and trade two personal units | Refuse sale of sealed cargo. Earn 1,880 CR plus 784 CR trading margin |
| Combat and bounties | Return to Courier Deck with Frontier encounters enabled | Two distinct bounty IDs pay 900 CR together |
| Mining | Buy three tools from earnings. Fly to Sawtooth Yards with the [Prospector orbital controls](../evidence/fv-006d/voyage/voyage.json) | Cut and collect nine iron. A repeated landing cannot consume the reserve again |
| Production | Refine steel, expedite a shift, collect and sell | Charge 64 and 40 CR, reject early and duplicate collection, sell one steel for 578 CR and retain seven iron |
| Convoy protection | Cross to Lyra on Frontier and protect a funded shipment | Three defensive contacts. The 460 CR escort reward plus 110 CR for the wreck and a 40 CR toll give a net 530 CR |
| Interstellar commerce | Book fuel, cancel, rebook and return through the gate | Restore custody on cancellation. Deliver four sealed units once for 1,480 CR. Return with 4,898 CR at revision 21 |
| Exploration and surveying | Steer through the assigned beacon on a separate new pilot | Match beacon proof and deliver at the assigned station for 2,150 CR |
| Capital command | Use the public accelerated transaction fixture to buy a Longhaul, fly a Peaceful patrol and recover at the external slip | One registered serial, 200,000 CR paid, no patrol reward, regular vessel and inventory intact after reboarding |

These figures are deterministic reference expectations for the named seed and commands. The [source report](../evidence/fv-010/professions.json) records orders, receipts, balances and checkpoint hashes for each segment. Continuous controls are defined in the replay script and the pinned orbital tape. The legacy tape ends with two key releases on the extraction tick. They release held controls without advancing another simulation tick. The fixture's earlier trade orders model an accelerated economy. They do not demonstrate the time a player needs to afford a heavy ship.

The [stock and cash oracle](../scripts/jump-ledger-corpus.js) counts custody, market inventories, escrow, authorised production and consumption. The orbital and jump charters introduce additional opening accounts. Checks compare subsequent transactions within each accounting period. Industrial material conservation has separate assertions for ore, steel and the remaining hold.

## Historical and browser coverage

- [Migration panel](../scripts/sovereign-migration.js) replays the pinned [118 observations](../evidence/fv-007/foundation/journals.json) across 89 distinct histories. It checks the original prefixes and independent fields through campaign activation, acceptance and stand-down. This covers pre-campaign journals.
- [Offline profile transfer](../scripts/smoke_release_profiles.py) opens the ZIP with the existing manifest validator, runs the packaged HTML in a temporary Chromium profile with networking disabled, and passes only native downloads to a second fresh profile. The harness uses the confirmed **New pilot** command between fixtures. Both profiles start with empty primary slots. It never opens an existing user profile.
- The transfer set includes the v1 fixture recreated by [the original pilot script](../scripts/shipyard-fixture.js), [Shipyard v2](../tests/fixtures/shipyard-v2.json), a surface v3, a miner holding ore, a pilot deployed to Lyra with chartered markets and stored vessels, and [all three completed campaign saves](../evidence/fv-007/playthroughs/). The two legacy formats must reproduce the indexed migrated hash and the original file. All eight downloads must survive import and re-export byte for byte. An inflated balance and a conflicting ending must leave the active journal unchanged.
- Source tests cover interrupted writes, duplicate commands, charter boundaries and stale revisions. A browser restoration proves portability for the selected histories. Full campaign replay, physical controller review, performance and endurance each need their own observations.

### Executed offline check

The [candidate profile report](../evidence/fv-010/profiles.json) records eight matching second downloads, both legacy originals recovered, both invalid replacements rejected and no unexpected requests. Each completed campaign retained 18 receipts, 18 exhibits and six decisions. Chromium used SwiftShader with synthetic keyboard input. The report identifies the exact tested ZIP and HTML.

### Harness observations

The first Observatory trial recovered four cases before an assumption about the home Concourse interrupted the Lyra test. A shared helper expected Concourse after restoration. The frontier mooring provides Atlas and Logbook, so the transfer now checks the Logbook export directly. The initial failure handler also lacked its screenshot map. Both issues were in the test harness. On a repeat of the Observatory package all eight transfers passed, including the remote pilot. This historical result covers only that ZIP.

## Reproduce

Run from the checkout with Bun, uv and a local Chromium executable. Set `CHROME` to its path. Keep output in an empty review directory. The example assumes the candidate package is under `dist/release`.

```sh
set -eu
mkdir -p dist/careers
bun test tests/release-professions.test.js tests/galactic-log.test.js tests/fleet-log.test.js tests/pilot-log.test.js tests/sovereign-ledger.test.js tests/jump-ledger.test.js
bun scripts/release-professions.js > dist/careers/professions.json
bun scripts/sovereign-migration.js > dist/careers/migration.json
uv run --no-project --with playwright==1.62.0 python scripts/smoke_release_profiles.py \
  dist/release/Free-Vector-v1.0.0-Offline.zip --chromium "$CHROME" --out dist/careers/profiles.json
```

Check the process exit status, both rejection records and all eight transfer rows. Match the report's ZIP SHA-256 to the supplied candidate checksum. A successful source replay alone cannot establish a packaged browser result.
