# Independent Pilot • Cinder Reach exchange

**Launch without a contract to fly wherever you want.** Every port accepts your flight. Pick a heading and fly, pursue hostiles, look for wreckage, follow a local rumour or carry your own goods. The next successful dock settles that flight. A contract reserves a specific route and replaces freelance awards with the agreed fee. All these activities work from a new captain without playing Story.

For a first trading run from Courier Deck, buy five Machine Parts, book **Priority freight** and launch for Meridian. Both loads fit in the starting Kestrel. The four sealed crates occupy space but belong to the dispatcher. Flying through Meridian's ring pays 1,880 credits and releases those crates. Sell the five personal units at the new day's price. The sale is a separate decision. The opening route also works without any speculative purchase.

The player starts with 2,500 credits, 14 cargo spaces, full hull and one fitted Fusion magazine. Pulse energy is unlimited. A direct first courier job alone takes net worth from 7,120 to 9,000, just enough for rank 2 and the Swift exchange. Historic v1 follows current net worth. V2 retains a rank earned since migration.

## Four ways to finance another ship

Start with an empty hold at Courier Deck. The Swift costs 4,150 credits after exchanging the Kestrel, and requires rank 2. Without repair or resupply costs, the starting captain needs at least 1,880 more credits to meet **both** requirements. These are alternative paths to that first upgrade.

| Career | What to try | Gross freelance payment |
| --- | --- | ---: |
| Exploration | Cross two different survey signals. The first lies on the heading from Courier Deck to Reach Observatory. | 2 × 1,100 |
| Combat | Destroy five hostile aircraft yourself. Assists alone do not earn a bounty. | 5 × 450 |
| Salvage | Fly through six wreck pickups or abandoned lots. Collecting a wreck is distinct from the kill. | 6 × 320 |
| Trade | Take personal Machine Parts from Courier Deck to Meridian. Sell enough to earn 1,880 credits after buying costs. | Depends on quotes and quantities |

These opportunities can span multiple flights. A bookable courier job is a fifth route. Check the treasury at your intended landing port. Freelance payouts come from that port up to its remaining balance. An empty treasury cannot pay the difference. Selecting another port changes the pending quote. The final gate determines the payer.

An independent leg can return to its launch port. The ship must first move more than 600 metres from that port, then physically cross its gate again. The receipt carries a return flag and a conservative minimum of 153 simulation ticks. This follows from 600 metres outbound and at least another 420 metres back to the 180-metre gate, at most 800 m/s and 120 ticks per second. Flight sensors establish the actual crossing. The minimum alone cannot do so.

### Recoveries and receipts

Each independent leg admits up to 64 distinct events. The [flight observer](../src/career-flight.js) emits each identity as `v1/revision/kind/subject`. The log binds that list to the captain and the revision at departure. Stale and duplicate events reject the entire command. The bounty count cannot exceed the confirmed kill count. A destroyed opponent and its recovered wreck are two separate events. A new flight starts a new set of combatants. Wreck pickups are brokered as scrap on arrival and do not create any of the seven market goods.

[Named sites](../src/discoveries.js) persist by subject across flights. A survey, abandoned lot or cache can pay once per captain. The ledger checks the site's actual kind and refuses a second claim even with a fresh revision. A recovered kit can wait for a compatible airframe. Install it once, free of charge at any port. A cache containing a kit already fitted or waiting for installation pays its 70% resale value instead. Aborting before docking discards the flight's pending discoveries and credits.

Bounties and salvage each add one standing point with the receiving port's faction. Surveys and caches each add four. Freelance earnings count actual paid credits after any treasury limit. A 35-site catalogue (25 in v1) gives exploration a finite endpoint. New aircraft and their recoverable wrecks can continue to appear after the last named discovery.

## Where the goods go

Every good has a producer and an industrial or civilian user. The seven ports also buy and sell one another's exports. Base value is the accounting value of one cargo space, in credits.

| Good | Base | Producer | User |
| --- | ---: | --- | --- |
| Machine Parts | 260 | Courier Deck | Meridian |
| Provisions | 48 | Meridian | Water Lab |
| Water Ice | 22 | Water Lab | Cinder Watch |
| Fuel Cells | 95 | Cinder Watch | Vacant Works |
| Raw Ore | 60 | Vacant Works | Transfer Yard |
| Hull Alloys | 130 | Transfer Yard | Reach Observatory |
| Med Gel | 210 | Reach Observatory | Courier Deck |

Each port has its own stock for each good. Initial stock is seeded between 36 and 45 units at a producer, 3 and 6 at a user, and 8 and 16 elsewhere. The shop debits one balance and credits its counterparty for both cargo and credits. A purchase requires stock, cash and space. A sale requires personal inventory and enough port funds.

One successful docking advances **one commercial day**. Pauses, quick retries, menus and real time leave all markets stationary. For each good, after player delivery the following operations happen in order.

1. Unload the previous day's freight into the receiving port. Clear the completed in-transit account.
2. Produce up to four units at the source towards a stock of 72. A surplus from a player sale survives intact. Consume up to three units at the user.
3. Send up to three remaining source units towards a target stock of 18 at the user. Debit the source now. Only the next docking credits the destination.

A freight lot uses the identity `freight:v1/seed/day/good` within one career. Each day retires all prior lots and can issue at most seven new ones. The model is an aggregate schedule. A ship sighted in the separate 120 Hz civilian traffic system cannot manufacture, destroy or duplicate a market lot. The schedule never assumes that a rendered freighter reached a port. There is no freight loss mechanic in this version.

## Reading a price

The posted quote applies to the entire requested lot. The next order uses the new stock level.

- Start with 42% of base value at a producer, 220% at a user, or 100% elsewhere.
- Discount by one percentage point for every six units in stock, capped at ten points.
- Apply the port's daily shortage (175%) or glut (55%) to the affected commodity only. A quiet day uses 100%.
- Multiply the three integer percentages and base value, add 500,000, then take the floor after dividing by 1,000,000. This rounds the purchase price to the nearest credit, ties upward. The port pays the floor of seven eighths of that price for a sale. Both prices have a one-credit minimum.

The market display compares today's quotes. Arrival changes the day before the next sale. The opening route has enough margin to remain profitable even at opposing price extremes while Meridian has funds. The port and commodity key order is part of the version 1 market-event rule. Changing either would change old logbooks.

## Contracts and progression

A vacancy on the board is a quote. Acceptance recomputes the board from the current revision and accepts only a matching ID. A courier offer reserves up to four units, limited by space, source stock and destination shortfall. Survey, salvage and patrol use other seeded routes and need no free cargo space. The sponsoring port must be able to fund the reward. If its treasury runs low, trade there or visit another port.

| Job | Required flight evidence before payment |
| --- | --- |
| Courier | Carry the accepted sealed lot through the destination gate |
| Survey | Cross the survey beacon and then the destination gate |
| Salvage | Recover the marked recorder and then cross the destination gate |
| Patrol | Receive credit for a hostile aircraft kill and cross the destination gate |

The recorded assignment ID contains the seed, origin, issuing revision, kind and destination. Its scope is the captain's log. Only one job can be active. Acceptance moves credits from the origin to escrow and any sealed freight out of the origin's stock. There are no intermediate stops. Cancellation at the origin restores both accounts, lowers local faction standing by four and retires the old offer. Successful docking with the active ID pays escrow to the captain, transfers sealed goods to the named port, clears the assignment and raises standing by eight. The flight observer supplies the matched ID only after the required gameplay events. Lost or discarded flights resume the previous docked state. No insurance payment or cargo deduction occurs.

Standing runs from −100 to 100 for each of the three contracting factions. Each point changes that faction's next offer by six credits. Distance adds 120 credits per full 5 km. The remaining fee is 960 plus 200 per courier unit, 1,550 for survey, 1,870 for salvage or 2,550 for patrol. The trade statistic counts personal units sold. Earnings count gross sales, contract fees and paid freelance rewards. Neither is a profit figure.

### Current fleet accounts

Each active or parked hull, installed fitting and locker item contributes its individual 70% resale value rounded to the nearest credit, ties up. Add cash and ordinary cargo at base prices. Vouchers, escrow, sealed freight and loose ammunition contribute zero. The maximum recorded after migration determines rank. A price or trade-in quote cannot spend that valuation as cash.

An exchange credits only the active hull against the list price. All existing fittings and ammunition must transfer intact. The dealer refuses incompatible combinations. Paying full price parks the old craft at this station. Switching swaps active and locally parked records for free. A locker movement carries the exact magazine and a sale forfeits it. The station takes the opposite credit entry for every purchase, refund or service. The same commercial stock and escrow checks still apply. See the [dealer examples](DEALERS.md) and [fitting rules](SHIPYARD.md).

### Preserved v1 exchange and catalogue

These historical rules apply while replaying the original journal prefix. The v2 dealer above takes over at the migration boundary.

Net worth counts cash, ordinary goods at base value and 70% of the listed ship and installed equipment. Escrow and sealed cargo never raise the pilot's rank. The shipyard trades the previous airframe and any incompatible higher-tier equipment at 70% each, using integer tenths with ties up. The buyer must meet the rank requirement and fit **all** cargo, including sealed freight. Retained equipment keeps its remaining ammunition. Displaced equipment loses its magazine. A new fit arrives full. Each existing weapon has one dedicated slot.

| Airframe | Required rank | List price | Hull | Hold | Highest equipment tier |
| --- | ---: | ---: | ---: | ---: | ---: |
| Kestrel 07 | 1 | 5,500 | 100 | 14 | 1 |
| Swift | 2 | 8,000 | 130 | 24 | 3 |
| Atlas | 3 | 16,000 | 175 | 40 | 2 |

The Swift can fit the tier 3 Singularity Cannon. The Atlas carries 16 more cargo units and has an extra 45 hull points but cannot keep that installation. Moving from one to the other automatically trades incompatible equipment. The three airframes use the same protected flight envelope.

| Port | Additional airframe | Local equipment |
| --- | --- | --- |
| Courier Deck | — | Ion, Plasma, Fusion |
| Meridian | Swift | Ion, Hunter |
| Transfer Yard | Atlas | Plasma, Fusion, Shockwave |
| Reach Observatory | Swift | Hunter |
| Water Lab | Atlas | Ion |
| Cinder Watch | Atlas | Plasma, Shockwave |
| Vacant Works | Swift | Fusion, Singularity |

All ports carry the Kestrel. The table describes dealer availability. Only the seven commodities use finite stock accounts. Full repairs cost four credits per missing point above a free emergency floor of 25 HP. A captain below that floor who cannot afford a full repair can still obtain the patch. Resupply charges per missing unit of each installed magazine. Shipyard, equipment and service payments all move credits to or from the current port. Equipment and service availability are outside the commodity stock model.

## Correctness boundary

For each commodity independently, the disjoint accounts are the seven port stocks, the personal hold, a sealed courier consignment if any, and outstanding freight. With total stock `S` over those accounts, `S + cumulative consumption − cumulative production` must always equal the seeded endowment. Production and consumption change only at docking. There is no implicit loss sink. Port credits, captain cash and escrow must separately sum to **7,002,500** credits. Hull resale estimates and cargo valuations are never cash balances.

[INV-012](https://github.com/QSOLKCB/INVARIANT/blob/47bec78c46485f98d6b247fa60fce4bb32fc8555/invariants/INV-012.md) establishes the additive identity for a properly guarded transfer. A second well-balanced payment would still conserve those totals. The separate safeguards are significant.

- [Career rules](../src/career.js) build a private draft from a generated captain. A rejected transaction returns the exact starting captain. A success increments the revision once. State counters and closing balances must be non-negative safe integers. Market generation uses fixed-width integer hashing. At the largest catalogue price and price factors the quote numerator including rounding is at most 1,001,500,000. Even 7,200 successful arrivals add at most 28,800 units to any single commodity.
- [Fleet log](../src/fleet-log.js) binds an order to the captain and expected revision. Matching retries return the prior receipt. Conflicting payloads are rejected. The station board cannot submit a flight action. An already paid or abandoned job cannot settle even under a new transaction ID.
- Recovery rebuilds the complete ordered journal from its seed and compares the receipts and checkpoint. Imports are local backups. Replay validates their internal consistency and cannot prove that a human flew a claimed trajectory. The log is an offline single-player record with no external authority.
- The [current journal](CAREER-COMPATIBILITY.md) permits 7,200 entries and 2,400,000 bytes. The v1 journal has limits of 6,000 entries and 2,000,000 UTF-8 bytes. Export a copy before starting another captain. Economic replay depends on the exact v1 catalogue, command and settlement rules. Preserving prior flight rulesets alone would be insufficient to migrate this log.

## Reproducing the checks

Run from the repository root.

```sh
bun test tests/career.test.js tests/fleet-log.test.js tests/shipyard-corpus.test.js
bun scripts/fleet-progression.js
bun scripts/economy-corpus.js
bun test
```

The [corpus](../scripts/economy-corpus.js) independently computes prices and account endpoints using BigInt. It exercises 1,000 seeded economic histories and a separate 1,000-day route. The [four career paths](../tests/freelance-reference.test.js) are also checked against independent opening balances, receipt retries and same-total conflicts. These tests use synthetic arrival receipts. Flight, journal, extracted browser and controller measurements have their own evidence scopes. The [reuse assessment](OFFLINE-GAMES-CONVERGENCE.md) identifies the original source files and links to the independent donor probes.
