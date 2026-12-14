# Independent Pilot and OFFLINE-GAMES

The useful starting point was a captain at a dock. Vagrant Stars already calculates what a pilot owns, what fits in a hold and which equipment survives a hull change. Ironwake adds a repeatable reason to check prices at the next port. Free-Vector uses both ideas in the seven-port Cinder Reach career. It also has to answer a question neither trading game asks. **Where did each unit of freight go?**

## What moved into Free-Vector

The source references below use [QSOLKCB/OFFLINE-GAMES at 2ccc87108316327ff19b622d62952114d555aee7](https://github.com/QSOLKCB/OFFLINE-GAMES/tree/2ccc87108316327ff19b622d62952114d555aee7), tree `e3544b662557b9178989aeb1570866b515a21469`. The [source lock](../evidence/fv-005b/donor-lock.json) records the individual Git blob IDs, byte counts and SHA-256 digests. Line numbers refer to that revision.

| Original file and Git blob | Reuse in FV-005B | Check at the receiving end |
| --- | --- | --- |
| VAGRANT_STARS/js/sim/player.js · `8887c7768182a926c56849439f9b06f7b602fcef` | Adapted captain, hold and valuation calculations (6–30), rank and standing (31–44), trade admission (47–69) and hull exchange (134–158) in the [career rules](../src/career.js). Fitting (72–80) and repair (122–130) informed the checks. Service costs and tier limits are local. The new ledger checks both ends of a trade. | Sealed cargo consumes capacity without increasing pilot wealth. Check rank boundaries, gross and net prices, equipment refunds, compatibility and a too-small replacement hull. |
| VAGRANT_STARS/js/sim/data.js · `8c1f0e4713dfa876815e01a3ca983ffa5cb8456b` | The [local catalogue](../src/career-data.js) takes the first seven goods and base prices (78–85) and 70% resale convention (93). Free-Vector supplies its own port production, local prices, fittings and hull definitions. | Compare integer credits and capacity changes against the local catalogue, including rounding. |
| IRONWAKE/js/sim/data.js · `3bdbf5b43eb6668f1641ca747ab722c9bb4c414d` | The [market](../src/career-data.js) adapts the 32-bit mixer and event selection (111–124) with integer percentages and a fixed [port order](../src/ports.js). | Verify day, station index and seed vectors. Check the empty-event branch, shortage and glut. Reordering ports or commodities changes the mapping and requires a rules revision. |
| VAGRANT_STARS/js/controller.js · `161e0bfb1699d5bbcd8b4b3bffefa77a863f790c` | Adapted neutral arming, press edges, directional repeat and focus traversal (7–58) for [port controls](../src/port-controls.js). Native buttons share the same actions across input devices. | Enter a port with a button held, release and repress, then change tabs and adjust a selection. Synthetic input and a physical controller are separate evidence. |

The [development guide](https://qsolkcb.github.io/OFFLINE-GAMES/HOW_TO_MAKE_OFFLINE_GAMES.md) was read in the [pinned checkout](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/HOW_TO_MAKE_OFFLINE_GAMES.md), blob `2634a3c881eb1666446011b5feecdbd141a52646`. Sections 3–9 inform the small dock-to-dock loop, deliberate checkpoints, ordinary focusable controls and separate input, simulation, presentation and save validation. Free-Vector retains its 120 Hz fixed step, Three.js renderer, Bun suite and Python-built direct-open archive. The donor's example 60 Hz clock, Node site scripts, HTTP-only module launch and service worker stay upstream. There is no runtime fetch of a donor or a requirement to install another game.

## Two working careers, two different trade-offs

Files in this table are relative to each game's `js/`. These observations come from reading the pinned source. The executable checks below cover a smaller set.

| Concern | Vagrant Stars | Ironwake |
| --- | --- | --- |
| Captain and hold · `sim/player.js` | A versioned Sparrow pilot starts with 2,500 credits, hull condition, fittings, consumables, faction attitudes, visited systems and one active assignment. Loaded courier crates count towards the hold. | The 4,000-credit cutter captain tracks mounts, upgrade tiers, station, warrants, mining and capital encounters. Delivery crates also occupy space. |
| Markets · `sim/data.js`, `sim/player.js` | A base's `sells` and `pays` multipliers determine unit value. Unlisted contraband can be refused. `stocks` tests sale eligibility. | A port's `makes` and `wants` affect price. Ordinary goods outside the wants list may be sold by the port. Found-only goods are excluded from the event pool. |
| Affordability and credit | Both purchase and sale change the captain's credits and ordinary cargo. Maximum purchase is limited by hold and cash. | Equivalent pilot-side checks. Sales also increment campaign trade units when a campaign is active. |
| Equipment dealers and hull changes · `sim/player.js` | A base lists specific hulls and equipment. Gun class, slot, shield class and launcher mount constrain fits. The exchange quote credits the old hull and displaced kit. The broker checks rank, occupied capacity and funds. | Batteries are priced across both banks and turrets by mount count. Changing hulls charges for extra mounts and credits removed ones. Yard tier caps shield, deflector, drive and armour upgrades. Armour changes preserve the hull health ratio. |
| Repairs and resupply | Repair quotes round up at 0.9 credits per missing point. Partial repair is possible. Rack, kit and cell purchases are capped. | Repairs use 1.1 per point with partial service. Torpedo purchases respect tube capacity and credits. |
| Reputation and rank | Bounded faction scores influence hostility and docking. Twelve rank bands use cash, base-value ordinary cargo and depreciated hull plus equipment. Sealed crates are excluded. | Similar standing bands from Hunted to Trusted. Ten wealth bands count the fitted battery and turret quantities and all four upgrade categories. |
| Board · `sim/missions.js` | Seed, board counter and base determine offers. Bounties consider local traffic and danger. Couriers favour nearby systems and pay for distance, danger and size. Five authored story steps can appear alongside the random board. | The same seed inputs drive faction-weighted bounties, convoy defence and distance-priced deliveries. Lawful ports can offer the next of four warrants. |
| Progression · `sim/campaign.js` in Ironwake | Story index and level requirements live with missions. | Eight chapters reuse the standard jobs. Specific ports, ordinary sales, mining and rank gate availability. Both chapter index and mission ID must match for advancement. The campaign has its own storage key. |
| Docking · `sim/world.js`, `app.js` | Targeted or nearest interaction checks range and faction access. Docking synchronises the pilot, advances the board and invokes the delivery callback. | Docking checks the nearest station’s range, hostility and horizontal speed, with a ceiling of 80 m/s. It syncs hull and ammunition and emits a dock event. |
| Stations · `ui.js` | Concourse, market, outfitter, yard and contracts use delegated actions and report changes to the app. | Wardroom, day-sensitive market, combined dockyard and contracts follow the same pattern. |
| Saves · `sim/player.js`, `app.js` | A versioned plain captain is saved on port changes. Load checks system and base, equipment IDs, slot count, hold, numeric bounds, mission type and mod state. A recognised gun ID alone cannot establish fit class. | Checks station, hull, equipment tiers, campaign counters, cargo and job shape. A valid snapshot cannot establish how its balances were obtained. |
| Controllers · `controller.js`, `app.js` | Standard mapping, dead zone, neutral after context changes, press edges and focus traversal. Active controller disconnect pauses flight. | Similar menu actions with different flight axes, trigger controls and look. A confirmation dialog protects captain replacement. |
| Extensions · `mod-api.js`, `modding.js`, `MOD_GUIDE.md` at collection root | Statically registered JavaScript packs can add game-specific catalogues, missions, modes, sounds and models. The runtime validates definitions and separates save profiles. | A parallel adapter validates local vessels, batteries and job types. The registry selects a pack and mode by query. These are trusted programs. Free-Vector imports neither mod runtime nor arbitrary pack code. |

## The accounting boundary

In both games a port has a price catalogue and no finite commodity account. A courier reserves space on acceptance and receives a reward on delivery. The origin and destination inventories never move. At `npcArrived` an ordinary Vagrant Stars trader disappears (`sim/world.js` 862–869), as does an untagged Ironwake hauler (673–677). An encounter escort can behave differently. Neither arrival is a stock transfer.

The donor's `completeMission` clears the active assignment. This blocks a second immediate callback. Its low-level `acceptJob` also accepts an old offer object after completion. The distinction matters when replaying saved commands or retrying after an interrupted write.

### Reproducible observations

With clean read-only Git checkouts at the two exact commits, run from the Free-Vector root using Bun and Python through uv.

```sh
uv run --no-project python scripts/verify_donor.py ../OFFLINE-GAMES ../INVARIANT
```

The verifier checks both commits and trees, compares the bytes of 51 files to their Git blobs, verifies the local donor notice and reruns the probes against temporary copies. Use `--emit` to print a candidate receipt for inspection. The command needs no network. The checked-in result used Bun 1.4.5, seed 1, the initial board and each game's first delivery offer.

| Direct API observation | Vagrant Stars | Ironwake |
| --- | --- | --- |
| Starting worth and free units | 6,910 and 18 | 26,820 and 24 |
| Buy two water units at home | 2,456 cr left, 16 free | 3,970 cr left, 22 free |
| Sell both, then take sealed freight | Calder → Brightwater, `c0-2`, 8 units, 10 free | Anchorage → Tinder, `c0-0`, 11 units, 13 free |
| First destination callback | 1,300 cr | 2,700 cr |
| Second callback with no active job | No reward | No reward |
| Re-submit the same old offer to `acceptJob`, then call destination again | Accepted, paid 1,300 cr again | Accepted, paid 2,700 cr again |
| Port catalogue after purchase and after both jobs | Unchanged | Unchanged |

This deliberately bypasses travel and board refresh to test the API boundary. It makes no claim that players can do this through the donor menus. The probe also confirms an initially held D-pad direction is ignored until neutral, then repeats after 400 ms and every 150 ms in both donors. Ironwake's 420-second market days 0–4 at Anchorage produced price percentages 175, 55, 55, no event, no event. The selected goods differ across catalogues. An event changes a price without supplying a single unit.

[INV-012 at 47bec78c46485f98d6b247fa60fce4bb32fc8555](https://github.com/QSOLKCB/INVARIANT/blob/47bec78c46485f98d6b247fa60fce4bb32fc8555/invariants/INV-012.md) supplies the accounting model. Track one good in one integer unit. A dispatch debits the origin and credits transit. Delivery debits that same transit account and credits the destination. Count a sealed hold once, separately from the pilot's saleable property. Reconcile closing stock with opening stock plus recorded production less consumption and any declared loss.

A repeated delivery can balance perfectly. In Free-Vector, the [career rules](../src/career.js) reserve a specific contract's goods and reward at the origin. NPC dispatches have separate in-transit accounts. The [logbook](../src/pilot-log.js) pairs captain identity and revision with the command and resulting receipt. A matching retry returns its receipt. A conflicting payload for that identity is refused. A fresh transaction must still qualify against the current board or active job. Restore replays commands from the seed and compares receipts and closing state. This verifies internal consistency within the saved history. It cannot authenticate a human flight or prevent the owner from making a separate copy.

See [Free-Vector's economic contract](ECONOMY.md) and [independent endpoint checks](../tests/economy-reference.test.js). Reproducing donor observations earns no Free-Vector test passes. The new ledger, save recovery, port input and physical flight paths need their own checks.

### Testing the adaptations

The verifier also imports the current Free-Vector modules under Bun. These comparisons are independent of upstream test results. The `freeVectorChecks` section of the receipt records the following finite cases.

| Property | Scope and outcome |
| --- | --- |
| Valuation and standing | PASS for seven catalogue entries, 840 synthetic combinations of owned and sealed units, 201 integer standings and 33 values bracketing the eleven rank transitions. Changes in hold usage and wealth are compared relative to each game's own starting ship. |
| Market events | PASS for the event percentage, including absence, at five corresponding station indices × four seeds × 128 days. With seven local goods and eight donor candidates, the item index need not match. Free-Vector advances its commercial day on arrival. |
| Controller | PASS for 256 synthetic samples comparing D-pad direction and confirmation edges, including a device change. This covers the sampler only. |
| Settlement | PASS for a synthetic courier payout, rejection of the repeated arrival, and refusal of the old offer after returning to the origin. The receipt tests the command boundary. Physical arrival requires a separate flight check. |
| Resale | PASS for 20,001 nonnegative integer prices through 20,000 against nearest-credit rounding of seven tenths. There were 292 deliberate differences from multiplying by the donor's binary floating-point 0.7 before rounding. For example, 45 credits at 70% is 31.5. The donor calculation gives 31, while Free-Vector pays 32. These are synthetic prices. |

The local [flight adapter](../src/career-flight.js) requires the booked port’s aperture to be crossed by the flight trajectory. The donor nearest-port interactions and Ironwake’s speed cap were unsuitable for continuous arcade cruise. The [port terminal](../src/port-ui.js) uses the docked captain and reports decisions to the career layer. No orbital approach, shared currency across games or background simulation of every visible ship is implied.

## Generation II candidates

| Source | Reusable idea | Boundary to qualify first |
| --- | --- | --- |
| Vagrant Stars `sim/data.js` 111–294, `sim/world.js` 62–128, 352–417, 687–714 | Systems, stations and gate edges form a graph. Breadth-first search returns gate hops. Slingway rings index distance along a path and support early exit. A timed gate transition enters the next sector. | Use route planning separately from physical approach, orbital docking and transitions. A timed sector swap cannot establish continuous atmosphere-to-orbit travel. |
| Vagrant Stars `sim/hazards.js`, `sim/world.js` 70–120, `sim/encounters.js` | Test the swept approach with formation clearance against heat and atmosphere volumes. Generate detours, keep asteroids off lanes, and reserve capacity for raid and distress encounters independent of port contracts. | Verify continuous clearance for the actual hull and every wingman at local speeds, including approach and release. |
| Vagrant Stars `sim/world.js` 496–547, `sim/ai.js` | Three-dimensional positions, orientation, gimballed fire and travel modes support space encounters. | The automatic levelling and cosmetic bank differ from Free-Vector's unrestricted roll. Preserve the accepted handling and evaluate only the encounter rules. |
| Ironwake `sim/data.js` 14–71, `sim/player.js` 56–116 | Progression from cutter through corvette and frigate to dreadnought links larger holds, banks and mount counts to cost, rank and manoeuvrability. Haulers have a commercial role distinct from warships. | Establish cargo ownership and a durable manifest per commercial voyage. Reprice equipment changes before exchanging a fitted ship. |
| Ironwake `sim/world.js` 329–508, `sim/ai.js`, `sim/encounters.js` | Broadside timing, independently tracking turrets, four directional screens, a charge-limited deflector, escort groups and separate roles for heavy ships and fast craft. Mining removes a rock and drops collectable material. | Yaw-only bodies, planar shell tests and four horizontal shield faces leave vertical approaches unresolved. Requalify all geometry in 3D. Account for mining as explicit production or a debit to finite deposits. |

These are future candidates. [Shared definitions and distinct universes](SHARED-UNIVERSE.md) covers names, versioned identities and incompatible units across the five games. Each retains its own world, renderer, rules and saves.

## Licence and custody

OFFLINE-GAMES and INVARIANT have Apache-2.0 root licences. Free-Vector retains its [Apache licence](../LICENSE). The changed modules identify their sources. The [original donor notice](../OFFLINE-GAMES-NOTICE.txt) is retained verbatim in source and embedded in the portable archive’s `START-HERE.txt`. The description of vendoring in that notice refers to the two upstream games.

Both games' `NOTICE.md` files identify Apache-2.0 VANILLAJS at `6b07c63aca143a34f0d3cf29bb2a7c8bc03e0e5e`. The probes use the donor's local math and input modules temporarily. Neither vendored directory is transferred. OPT `7556dd36acd53ed3ed538fd03b1db44e5c1ec869` is credited upstream for design ideas only.

The shared sky dependency's provenance pins GALAXY `f219bb427b3a9b0c93900169d903f48f410ae67a`. Its notices distinguish the MPL-2.0 VORTEX adaptation from Apache-2.0 UFF `596cd732df61587aa1a9801cad1ec13483b1347f`. The entire `shared/vendor/galaxy` subtree is excluded from transfer. The lock preserves identities of the corresponding licences, notices and provenance records in the inspected checkout. It does not independently attest the upstream histories of these nested projects.
