# The Living Frontier · what a freighter carries

At Meridian Exchange a pilot can see a packet under attack, buy Fuel Cells and take an express delivery to Sawtooth Yards. In Generation I those are three different activities. Shooting down the packet ends its local journey. The port's scheduled lot still arrives and the pilot's sealed cargo still takes up hold space. On the passage to Lyra, however, the convoy already represents a buyer-funded consignment. Treating every passing hull as a second inventory would duplicate real freight.

**FV-011 starts with the missing link.** An optional merchant manifest identifies a carrier, a quantity in custody, the party paying for it and the condition for delivery. A pilot should be able to trace a change at the receiving port back to one shipment. Unmodified careers retain the historical distinctions below.

## Recoverable foundation

| Generation I record | Identity |
| --- | --- |
| [PR #22](https://github.com/QSOLKCB/Free-Vector/pull/22) reviewed head | `2c226188683303fa7d86080ca02f98daf197af2c` |
| [Main after merge](https://github.com/QSOLKCB/Free-Vector/commit/e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af) | `e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af` |
| Shared Git tree | `da6140f86050fb8b841da8fa79d35d38532e934a` |
| [Offline ZIP SHA-256](../evidence/fv-010/Free-Vector-v1.0.0-Offline.zip.sha256) | `9863a4d55ecc1c6776da606fe411aa5778a28fb415c0720146b076f210608dfe` |

Trent separately authorised Generation II development on the merged source. At foundation review no v1.0.0 tag or published release was observed. Recover the candidate from its exact commit and verify the resulting archive. Keep the [historical qualification matrix](GENERATION-I-REPORT.md), [failed software timings](../evidence/fv-010/MEASUREMENTS.md) and [physical and human review gates](FINAL-QUALIFICATION.md) intact. Progression grants no hardware certification, publication permission or finding of Generation I completion.

From a full repository clone, use a new sibling worktree and Bun 1.4.5.

```bash
set -eu
git worktree add --detach ../fv-010-reference 2c226188683303fa7d86080ca02f98daf197af2c
cd ../fv-010-reference
test "$(git rev-parse 'HEAD^{tree}')" = da6140f86050fb8b841da8fa79d35d38532e934a
uv run --no-project python scripts/package_offline.py
(cd dist && sha256sum -c ../evidence/fv-010/Free-Vector-v1.0.0-Offline.zip.sha256)
bun test tests/{network-traffic,orbital-ledger,jump-ledger,industry}.test.js -t 'a destroyed packet|same totals cannot|a real Ascension|cutover only|freight holds real|saturation retires|no buyer credit|saturated freight dispatch|extraction contract|IRONWAKE|partial hold'
```

**Executed baseline check.** The focused Bun selection above passed 11 tests with 630 assertions at the reviewed head. It exercises a destroyed packet, duplicate identities with balanced totals, historical restoration, insolvency and shortage boundaries, escrow cancellation, saturated dispatch and partial collection. The two donor resource-loss examples remain permanent [regression fixtures](../tests/industry.test.js). This selection measures historical behaviour. New merchant histories require separate qualification.

## What Generation I already delivered

| Original proposal | Existing behaviour | Boundary for FV-011 |
| --- | --- | --- |
| Ports, vessels and ownership | [Shipyard](SHIPYARD.md) separates hull model, serial, fitted equipment and local lockers. The [orbital charter](ORBITAL-NETWORK.md) adds 14 commercial berths to 25 surface markets. | Seven relays use their sponsoring hub's treasury. Reach's jump terminal uses the existing Sawtooth account. Never add these again when totalling the network. A carrier serial and its cargo manifest have distinct lifetimes. |
| Freight and markets | [Local commerce](ECONOMY.md) already has production limits, consumption, funded purchases, stock-sensitive prices and scheduled freight. [The Jump Gate](JUMP-GATE.md) adds two frontier markets, direct bookings, fees, losses and escort payments. | Local scheduled transfers carry goods without reserving buyer funds. A merchant service needs its own explicit funding and custody boundary. One consignment must never enter two schedules. |
| Work, risk and standing | The port board already offers courier, survey, salvage and patrol work. [The Prospector](PROSPECTOR.md) has finite seams, real recipes, work bins and funded supply pledges. [Fleet duty](CAPITAL-FLEET.md) pays for tactical outcomes. | A recorder is evidence, a tactical wreck can earn a brokerage fee and a recovered commercial lot has a physical quantity. Reuse each rule only in its own domain. An ordinary job must remain available independently of campaign allegiance. |
| Local career ledger | [Pilot history](CAREER-COMPATIBILITY.md) replays v1 and v2 records, preserves expansion boundaries and commits v3 commands against a captain and revision. | Keep the exact pre-activation prefix and export it for the old build. Count committed receipts once after restoration. Separate offline copies are independent histories. |
| Spaceflight studies | [Lanes](ORBITAL-NETWORK.md), [mining](PROSPECTOR.md), [heavy command](FLEET-FLIGHT.md) and three connected systems already operate at 120 Hz. | Heavy passage remains Reach ↔ Lyra. Lyra ↔ Veil requires a regular craft. Rime and Ione offer orbital service only. Continuous interplanetary travel belongs to a later study. |

## Initial commercial routes

Start with Cinder Reach's two chartered orbital markets. Meridian Exchange produces Fuel Cells and imports Machine Parts. Sawtooth Yards produces Hull Alloys and imports Raw Ore. Their scheduled outbound products already travel in opposite directions. A funded import service must draw the requested good from an actual supplier, respect existing stock and hold limits and leave those original commitments intact. Each commercial leg takes one settled day.

Qualify that pair before extending the design to Iskra, Vesper, Aurelia, Pelagos, Brimstone and Noctis. The [orbital catalogue](../src/orbital-economy.js) identifies the partner and requested import for each market. Retain the four funded jump routes, with Hull Alloys from Reach to Lyra, Fuel Cells from Lyra to either neighbour and Quantum Circuits from Veil to Lyra. A current quote can change before the pilot arrives.

### FV-011 implementation result

The [custody study](../evidence/fv-011/merchant-corpus.json) and [physical replay](../evidence/fv-011/merchant-actors.json) exercise the pilot route, then all fourteen directed orbital routes and all four funded gate directions. Each materialised carrier derives its position from the departure and admitted tick. Regional lifts remain scheduled, and commercial custody never depends on a mesh existing. [Settlement rules](ECONOMY.md) distinguish source inventory, escrow, a reported incident, recovery and the next departure.

## Which clock owns a delivery?

The inspected code below is pinned to the merged game. A commercial day starts on one committed flight settlement. Browsing markets, paying for a planetary carrier transfer, changing cameras, pausing or reopening a pilot months later cannot advance it.

1. [Local market day](https://github.com/QSOLKCB/Free-Vector/blob/e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af/src/career.js) advances the industrial clock if chartered, unloads earlier freight and invokes the surface and orbital schedules. Each of up to 39 lanes produces at most four units towards 72, consumes up to three at the user and dispatches at most three towards a target of 18. Premium import consumption is separate.
2. [Industrial shifts](https://github.com/QSOLKCB/Free-Vector/blob/e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af/src/industry.js) retire prior works shipments into recorded consumption and send at most 16 lots of up to three units. A paid extra shift can advance industrial deadlines and shipments independently. It must never provide a free ordinary market day. Two iron and a 64 CR fee make one steel in one day. Account for input and output in their own units.
3. [Interstellar settlement](https://github.com/QSOLKCB/Free-Vector/blob/e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af/src/jump-ledger.js) retires up to four prior consignments, advances frontier supply and demand and can reserve up to two units on each directed connection. The jump charter can also issue its first dispatch without moving the clock. Buyer escrow pays the supplier on delivery or returns to the buyer on loss. Dispatch bookings reserve a separate cargo and reward.

These operate on a private draft. A receipt, changed market and new location become durable together. A pilot who wants to audit a change should compare opening stock, deliveries, local use, production and outgoing reservations. For example, two delivered units and three consumed units can leave the destination with one fewer unit on the day. A net decrease alone cannot establish a loss.

### Which ship did I see?

| Generation I representation | Accounting authority |
| --- | --- |
| [Orbital packet or patrol](ORBITAL-TRAFFIC.md) | A timetable and local combat director. The ship can die without moving a scheduled lot. |
| [Survey tender or works freighter](../src/industry-traffic.js) | A tender illustrates an assay. The freighter can display a real works shipment. Its drawing code cannot close the industrial account. |
| Fleet or campaign convoy | A sortie objective. The yard or case can pay its own award. Its tactical cargo has no second saleable quantity. |
| [Jump convoy](https://github.com/QSOLKCB/Free-Vector/blob/e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af/src/jump-flight.js) | The destination encounter selects an existing funded route shipment. A local contact after emergence provides no proof of a heavy hull crossing a restricted aperture. |
| Pilot freight and personal goods | Sealed lots occupy space but belong to the booking. Only the captain's own inventory can be sold. |

The [shared-universe comparison](SHARED-UNIVERSE.md) distinguishes common names, local catalogue keys, sites, shipment IDs and live vessels. A matching label provides no authority to exchange saved ships, commodities or units between games.

## Research candidates for the merchant ledger

**Custody.** Expand one funded consignment of quantity Q into Q indexed units for a small independent oracle. Each index belongs to one account at each admitted step. If salvage is available, count recoverable units separately from final losses. On recovery debit the recoverable account before crediting the next custodian. Sum stock by good, reconcile funds independently and check endpoints. A duplicated balanced payment would escape an aggregate cash check.

**Observation.** Start from the same journal prefix and rules. Fix the ordered departures, commercial days, valid interceptions, losses, recoveries and intervention decisions. Compare custody, balances, obligations and receipts after each step with no views, one persistent view and repeated actor replacement. Compare the first differing entry, including IDs. A camera change is never an intervention. A defence action accepted by the simulation can change the event stream.

**Falsification cases.** Try swapping two equal-value destinations, delivering after a terminal loss, recovering the same unit twice and submitting a fresh transaction ID for a completed contract. Try both event orders at a contested arrival. The declared precedence must leave one authorised terminal result. Restore before and after that boundary and try again. These are local test obligations. No independent research admission is claimed.

### Read-only source records

These snapshots are Apache-2.0. The investigation transfers ideas only. It adds no donor code, network service, assets or shared save format. See the [Generation I evidence boundaries](GENERATION-I-INVARIANTS.md) and [Observatory study](OBSERVATORY-OPT-PROVENANCE.md).

**[QSOLKCB/INVARIANT](https://github.com/QSOLKCB/INVARIANT/tree/eeaffa40ff2243c8350b72304ec45f6e3d502802) · `eeaffa40ff2243c8350b72304ec45f6e3d502802`.** The [catalogue](https://github.com/QSOLKCB/INVARIANT/blob/eeaffa40ff2243c8350b72304ec45f6e3d502802/CATALOG.json) lists INV-001 through INV-005. INV-003 covers reuse with a sufficient semantic key and records a historical donor key counterexample. Its conditional formal model cannot establish equivalence for these merchants. The four later [individual records](https://github.com/QSOLKCB/INVARIANT/tree/eeaffa40ff2243c8350b72304ec45f6e3d502802/invariants) below explicitly await owner admission.

| Record under `invariants/` | Reference argument and limit |
| --- | --- |
| `INV-012.md` | Equal integer debits and credits conserve one closed good. Production, consumption and conversion need separate entries. |
| `INV-013.md` | Identical admitted commands and other inputs under one deterministic transition give matching histories. Merely viewing the same scene cannot guarantee equal input. |
| `INV-015.md` | Remembering a stable pair gives serial at-most-once admission. Payment also needs atomic persistence and an eligible event. |
| `INV-017.md` | Guarded moves preserve a partition of serials. Splitting a cargo quantity additionally needs disjoint sublots or indexed units. |

**[QSOLKCB/OPT](https://github.com/QSOLKCB/OPT/tree/90ac117a0cf9473b48f8a045bdb02fffce5941c8) · `90ac117a0cf9473b48f8a045bdb02fffce5941c8`.** The [catalogue](https://github.com/QSOLKCB/OPT/blob/90ac117a0cf9473b48f8a045bdb02fffce5941c8/CATALOG.md) links each inspected record under `optimizations/`.

- **OPT-ID-001, OPT-INV-001 and OPT-FAN-001.** Derive displays from a single authoritative lot. Reuse a projection only when its complete inputs agree. Never key persistence by a mesh slot, route label or fleet size.
- **OPT-INV-005.** Omit off-screen presentation work where no required state depends on it. Dropping settlement because the actor is absent would violate the record's endpoint assumption.
- **OPT-HYBRID-001 and OPT-OBS-001.** Retain serial execution for the bounded ledger. Additional workers would add coordination and transfer cost. Compare like-for-like runs, include setup and teardown, and retain slow or failed measurements. No donor timing establishes a Free-Vector speedup.

## Continuation · FV-012

The [industrial investigation](INDUSTRIAL-EMPIRE-FOUNDATION.md) identifies which title, bins and credits the Merchant Network can carry for a private operator. The [Generation II roadmap](GENERATION-II-ROADMAP.md) distinguishes accepted development scope, the current candidate and future decisions.
