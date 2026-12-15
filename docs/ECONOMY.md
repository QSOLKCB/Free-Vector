# Independent Pilot • Surface and orbital markets

## Enterprise v1 · receipts and counterparties

A deed moves actual cash between the pilot and the local port. Funding the operating float transfers personal credits, with the reverse transfer for withdrawal. A processing fee, shift, upgrade or repair credits the servicing port. The account records local product sales separately from deliveries to a remote buyer. Every posting appears on the corresponding journal revision. The price on a shelf never enters revenue.

A sale reserves industrial demand and debits the buyer's treasury. Procurement sets aside enterprise cash and withdraws real material from the supplier. Recallable supplier units remain in its price basis so cancelling a reservation cannot improve a later bid. A private transfer has zero purchase price. All three reserve transport cost, pay it once at loading and use the same timed packet as Traders. Releasing a deposit and posting the actual purchase are offsetting entries against the original reservation. Only a delivered packet can recognise sale proceeds. The supplier receives the input payment on successful procurement. The source port receives transport charges. A recall after loading leaves those charges paid.

See [clock and warehouse rules](INDUSTRIAL-EMPIRE.md), [independent recipe accounting](INDUSTRIAL-EMPIRE-FOUNDATION.md) and the [funded voyage](INDUSTRIAL-EMPIRE-VOYAGE.md). The reference business settled 2,524 CR, paid 911 CR to lease, process, move and expedite, then accounted for 2,100 CR in title purchases and 240 CR in extra shelving. The first transaction cycle had a 1,613 CR operating surplus and a 727 CR total cash shortfall. One remaining iron lot was valued at 145 CR. The separate personal escort award and equipment purchases stay outside the enterprise result.

## Merchant Network · follow one lot

The optional **Traders** charter extends a v3 career after the Orbital Network opens. At Sawtooth Yards with eight Machine Parts and an empty Meridian Exchange, dispatch two first. The supplier now has six, the packet has two and Meridian has yet to receive any. The board offers at most six more. A full-size booking removes these from Sawtooth and reserves the price plus your 1,170 CR fee from Meridian. [Fly both receipts](MERCHANT-VOYAGE.md) and compare the stock transitions 0 → 2 → 8.

### Clock and supply

A successful regular, capital or jump flight settlement advances the commercial day once. Wall time, departure, charts, paid carrier relocation, industrial shifts and cancellations leave that clock alone. The original market, industrial and jump clocks retain their own rules. The extra settlement runs inside the same journal transaction, after the existing daily updates. Earlier consumption can change opening stock before your delivery.

- Each of seven Reach worlds has a yard and an exchange. Each direction targets eight units of the partner's requested import. Subtract current stock and committed incoming lots, floor the remainder at zero, then cap an automatic packet at two units, available stock and affordable whole units at catalogue price. One departure per direction can be live. A pilot may dispatch it early at the source. The established market pricing rules still determine bids.
- The buyer escrows value at departure. Cargo goes into transit immediately. On the next commercial day the scheduler closes inbound depot lifts, then local packets, then the pilot booking. It can dispatch the next packets and schedule the next depot lifts. When the depot has at most three lots, a designated producing surface port can send up to two from real surplus above twelve. The depot must be able to pay. The supplier selection prefers the same world. Lifts are off-screen and have no physical escort. Selling to an empty depot can restart trade.
- The existing Atlas ledger owns up to four funded interstellar consignments. The Traders desk reads its receipts before the next cycle. A Longhaul uses Reach–Lyra and a regular Titan uses Lyra–Veil. Wreckage, campaign craft, player cargo, works shipments and passing traffic keep their own authorities. See [the physical handoff](ORBITAL-TRAFFIC.md#bonded-shipments).

### Who accepts the risk?

Offers are keyed to captain, revision, route, work and good. The listed destination faction issues the order. The buyer reserves the full sum at booking. An unaffordable offer cannot be booked. Fly a regular ship with no conflicting assignment. Your available hold determines freight size. Repair and resupply remain available. The next completed leg closes the booking, or cancel it at the source without advancing time.

| Work | What travels | Pilot payment on success |
| --- | --- | --- |
| Emergency supply | Sealed lots against a shortage of at least five | 180 + 165 CR per lot |
| Priority freight | Sealed lots for smaller shortages | 180 + 110 CR per lot |
| Convoy escort | Two formation crossings for the specified packet and docking at the buyer | 480 CR, or 1,150 CR on an emergency watch |
| Recovery | A stranded lot held at the source, subject to remaining demand | 390 + 90 CR per lot |
| Refinery supply | Up to six held units against the receiving works' real demand | Quoted material price times units, plus 260 CR |
| Long-distance freight | Atlas contracts and routes | Existing [Atlas terms](JUMP-GATE.md) |

On west depot departures a mechanical incident is due when elapsed charter days modulo three equal one. On east departures it is due at remainder three modulo four. This risk is disclosed and works in Peaceful. Formation through both swept rings before tick 1,516 can prevent it. A watch returning to the source can save the packet but earns no fee. Observation alone cannot protect a shipment. A due failure wins over arrival. It refunds the buyer, pays no supplier and writes off the cargo except for one possible stranded unit from a two-unit load. Only one pending or assigned recovery per direction is allowed. A later recovery has its own escrow and links to the original consignment.

### Reconcile a commercial day

For the local charter, including lifts and pilot freight, the cumulative counters obey

```text
loaded = packets + lifts + sealed lots + stranded + delivered + returned + lost
reserved credits = open escrow + supplier payments + pilot fees + refunds
```

Recovery moves an existing stranded unit into sealed custody. Recovered units are a subset of delivered units. An escort carries zero separate units. Refinery inputs remain in the industrial hold until delivered to the buyer's works stock. A cancelled freight booking restores the supplier, a cancelled recovery restores its cache and a cancelled supply pledge unlocks the material. Each refunds escrow. The jump accounts remain separate. The latest 33 statements fit one maximum day of 14 packets, 14 lifts, four Atlas consignments and one booking. Earlier events remain in the replayable journal.

[Implementation](../src/merchant.js) · [Independent checks](../scripts/merchant-corpus.js) · [Limits and prior research](GENERATION-II-FOUNDATION.md)

## The investigation trust

A single optional case has a declared endowment of 12,000 cr. Basic grants across all eighteen operations total 6,585 cr. An admitted supporting record can add 15 cr once per operation. A trusted counterparty can contribute a 25 cr supplement through the same finite account. The player receives exactly the amount deducted from that account. Mandates pay nothing. Restrictions on sponsorship expire after three recovered operations. They do not freeze independent trade.

An audit of a disputed furnace booking creates documentary evidence. The separate Prospector system owns every actual batch, ore unit and stock change. Actual interstellar shipments use Jump Gate custody and destination settlement. Escorted tactical vessels have no second saleable stock. [Recorded freight and industrial route](../evidence/fv-007/playthroughs/README.md)

The optional [Prospector charter](PROSPECTOR.md) adds an industrial career to v3. Export the current logbook before joining. Older readers cannot open the new receipts.

**Launch without a contract to fly wherever you want.** Every port on your current world accepts a freelance flight. Pick a heading and fly, pursue hostiles, look for wreckage, follow a local rumour or carry your own goods. The next successful dock settles that flight. A contract reserves a specific route and replaces freelance awards with the agreed fee. All these activities work from a new captain without playing Story.

For a first trading run from Courier Deck, buy five Machine Parts, book **Priority freight** and launch for Meridian. Both loads fit in the starting Kestrel. The four sealed crates occupy space but belong to the dispatcher. Flying through Meridian's ring pays 1,880 credits and releases those crates. Sell the five personal units at the new day's price. The sale is a separate decision. The opening route also works without any speculative purchase.

The player starts with 2,500 credits, 14 cargo spaces, full hull and one fitted Fusion magazine. Pulse energy is unlimited. A direct first courier job alone takes net worth from 7,120 to 9,000, just enough for rank 2 and the Swift exchange. Historic v1 follows current net worth. V2 and v3 retain a rank earned since migration.

## Fleet duty and freight reservations

**Fleet** at any eastern orbital yard offers local work without a Story requirement. Complete or abandon an existing booking first. Personal cargo, sealed freight and your regular equipment never become capital fittings or freight reservations. A heavy stays at the yard where you bought it. See [ship prices and service limits](SHIPYARD.md#external-moorings--capital-fleet).

| Career operation | Pilot cash flow | Counterparty |
| --- | --- | --- |
| Buy a heavy or install a fitting | Pay the listed price | The local yard |
| Sell a heavy fitting | Receive 70% of its price | The local yard, subject to available funds |
| Repair a heavy | Pay 6 CR per missing HP | The local yard |
| Recover an eligible wreck and dock | Request 2,400 CR per unique pickup | The local yard |
| Complete a convoy escort and dock | Request 5,000 CR plus 30 CR per reserved heavy lot | The local yard |

**Convoy escort.** Join the defence and score a hit before the freight ship arrives. A safe crossing after at least 3,000 ticks qualifies the contract. If the freighter is lost, or you leave before the crossing, there is no escort fee. Peaceful offers an unopposed flight without combat income. The basic 5,000 CR applies to a regular ship. A heavy provides additional reserve capacity as part of the assignment. A Longhaul reserves 168 lots, earning up to 10,040 CR. A Freight cradle raises this to 252 lots and 12,560 CR. This pays for availability. The visible shipment has tactical consequences only. It cannot debit, deliver or duplicate a scheduled market consignment.

**Wreckage.** Eligibility belongs to the original raider roster for the sortie. Each wreck identifies its launch revision and source ship within one captain's journal. The pickup requires a physical encounter with the wreck, including if an ally destroyed that ship. Re-entering the area cannot create another claim. Fighters deployed from a carrier have no brokerage value. A broker purchases the recovered components on arrival. No trade lots enter the pilot's inventory.

The yard transfers the smaller of its remaining cash and the combined claim. There is no debt carried forward. The single flight receipt records the departure revision, model-independent serial, yard, receiving aperture, named recoveries, escort result and actual credit delta. A successful landing advances the ordinary commercial day once. The [ledger](../src/capital-ledger.js) checks the eligible identities and amounts. The [simulation](../src/capital.js) supplies physical crossing and participation evidence. The [accounting corpus](../evidence/fv-006c/capital-ledger.json) independently checks both sides of the payment, the pilot's existing stock and the scheduled market accounts across all seven worlds.

### Acquisition study

The [historical Kestrel](../evidence/fv-006b/voyage/traded.json) has 19,438 CR at Sawtooth Yards. On that seed, alternating Flight recorder bookings with full trades in Hull Alloys and Fuel Cells first funded the Shrike after 30 additional legs, the Longhaul after 42 and the Resolute after 60. The proposed 550,000 CR entry price would have taken 126. These are separate affordability thresholds without intermediate purchases. They motivated a lower entry price and continued access to fleet combat from a regular ship.

The automated [funded pilot](../scripts/capital-fixture.js) extends that same v3 log with 90 synthetic trade and recorder legs, ending at revision 373 with 403,725 CR. Every trade, fee and market day uses the ordinary transaction rules. The synthetic flight receipts skip human travel and combat. The separate 1,000-history stress corpus uses short synthetic bounty sequences for funding. Neither method measures a human playthrough or awards funds to an installed game.

Run from the repository root with Bun 1.4.5. Each price argument gives a separate unspent target at the eastern yard. The generated file is a public test captain. Use an isolated browser profile to avoid replacing a personal save.

```sh
mkdir -p dist
bun scripts/capital-fixture.js > dist/funded.json
for price in 150000 200000 275000 550000
do
  bun scripts/capital-fixture.js "$price" > "dist/target-$price.json"
done
bun scripts/capital-ledger.js | cmp - evidence/fv-006c/capital-ledger.json
```

## A first orbital trade

1. Export a backup. Choose **Join network → Join for free** in the Concourse. This records one permanent charter for this captain. Your credits, location and commercial day stay the same.
2. At Courier Deck buy a few lots of Machine Parts. Leave at least four spaces free for a full courier booking later. Choose **Meridian Exchange** in orbit. The surface port **Meridian** is a different destination.
3. Fly there directly or dock at Beacon Nine first. The service ring can repair the ship. The exchange buys your Machine Parts. Check the current price on arrival. A successful landing advances every market by one day.
4. At the exchange sell the parts. Buy Fuel Cells for Sawtooth Yards and take **Orbital express** if the yard still needs fuel. Only the personal lots are yours to sell. Cross the yard's physical gate for payment, then sell the remaining personal fuel at the new day's price. A return run with Hull Alloys serves the opposite market.

At seed 49619 on day zero, one Machine Part costs 103 credits at Courier Deck. With a direct landing, the exchange pays 568 on day one. The trip costs no fare. A shortage, glut or empty treasury can change the next trade.

### Commercial ports and deliveries

The charter adds an exchange to the west and a yard to the east on each planet. The exchange buys the yard's output, and the yard buys the exchange's output. The last two columns identify additional goods each facility consumes. Their own planet's surface markets supply these imports.

| World | West makes | East makes | West imports | East imports |
| --- | --- | --- | --- | --- |
| Cinder Reach | Fuel Cells | Hull Alloys | Machine Parts | Raw Ore |
| Iskra | Med Gel | Machine Parts | Water Ice | Fuel Cells |
| Vesper | Quantum Circuits | Fuel Cells | Phase Crystals | Raw Ore |
| Aurelia | Hull Alloys | Provisions | Fuel Cells | Machine Parts |
| Pelagos | Water Ice | Quantum Circuits | Reef Cultures | Med Gel |
| Brimstone | Machine Parts | Med Gel | Hull Alloys | Raw Ore |
| Noctis | Phase Crystals | Fuel Cells | Quantum Circuits | Machine Parts |

Orbital jobs connect the two commercial gates on the same world. A delivery uses a sealed lot. A calibration or recorder job needs a sweep of a separate field 620 m off the lane. The escort sweep requires a credited hostile kill and offers an encounter even under Peaceful. All four require an actual arrival at the booked destination. A lane entry, a menu selection or a death cannot pay the fee. The fee includes 120 credits per complete 5 km of straight-line separation and six per point of standing with the issuer. The issuing factions are Union Freight at five exchanges, Reach Survey at Iskra and Noctis, and Foundry Guild at all seven yards.

### Network charter v1 accounts

The [charter](../src/orbital-economy.js) grants each new market 750,000 credits. Total expansion cash is **10,500,000 credits**. The captain and existing 25 markets receive none. Use the table order above, West then East, and the ten v3 commodity keys in catalogue order. For each stock draw `hash(seed, 400 + 10 × marketIndex + goodIndex)` with zero-based indices. The port opens with 36 plus draw modulo 10 for its own product, 3 plus draw modulo 4 for its partner's product, zero premium imports, and 8 plus draw modulo 9 otherwise. This endowment happens once, even if the pilot has outstanding surface freight. It does not advance the calendar. Daily market events use indices 25–38.

Each new lane follows the existing daily dispatch limits. A lot has the ID `freight:orbit1/seed/day/from/to/good` inside its captain's history. The total limit rises from 25 to 39 outstanding scheduled lots. Ambient ships have separate combat and encounter identities. Destroying a visible freighter does not destroy a market lot or debit the captain's sealed cargo. Destroyed or interrupted player flights revert to the last dock. An explicit cancellation returns the entire sealed lot and fee to the sponsor. Partial delivery, destroyed aggregate stock and NPC settlement of identified consignments remain outside this version.

## Local orbital service

At a surface Concourse choose **First bearing → Orbit** without a contract. From Courier Deck, hold throttle towards Beacon Nine for a first survey. Crossing the probe's signal at 14 km logs 1,100 credits pending. The first successful docking pays the claim once, capped by the receiving treasury. Each world has a probe, a derelict and a research pod. These add 21 permanent discoveries to the existing 83. Each key includes the world and kind, for example `space|cinder|survey`. Re-entering space cannot reset a claim. Patrol bounties and actual wreck pickups retain their separate flight-scoped IDs. The shared limit is 64 pending events per freelance flight.

The seven service rings have **no new treasury or stock**. Docking at one pays from that world's existing hub account and uses its faction standing. Repairs and magazine refills pay back into the same treasury at surface rates. Trade, contracts, ship changes, lockers and equipment fitting require a surface dock or a chartered commercial station. Carrier bookings require a surface dock. Personal cargo stays with the pilot. Nothing changes the commercial day during ascent, descent, a service order or an interrupted save. A committed landing advances it once, including a landing back at the same physical berth.

A freelance pilot may head straight back down after a discovery. A contract pilot may fly through space but must land at the assigned gate to settle. The [journal](CAREER-COMPATIBILITY.md) checks that an orbital receipt allows enough ticks at 800 m/s for the straight segments through any ordered orbital signals. This conservative bound subtracts the endpoint radii on each segment. Only the simulation checks the swept gate crossing, flight path and actual pickup contacts.

## The station carrier

At seed 49619, a new captain can buy five Machine Parts at Courier Deck for 515 credits. Transfer to Iskra with those five lots for 120 credits. Sell them for 2,840 credits at Floe Exchange. That leaves **4,705 credits**, enough for a Cold sink to improve energy recovery and a Signal comb to extend survey range. The starting Kestrel can use both. Another option is to launch from Floe Exchange, look for the ice lens survey on the way to Polar Array and sell there. Check the new day's quote on arrival.

Any surface port can book another world's hub. The carrier takes the active craft with its equipment, hull condition, ammunition and personal hold. Hangared ships and stored fittings stay where you left them. Finish or abandon an active contract before travelling. Cancel the dialogue to leave the current logbook untouched.

A transfer costs 100 credits plus 10 per fare band and 2 per lot in the hold. Count the shortest path around the published order Cinder Reach → Iskra → Vesper → Aurelia → Pelagos → Brimstone → Noctis → Cinder Reach. These are tariffs. Every trip is direct.

The departure station collects the fare. One receipt pays, moves the active ship and records arrival. There is no separate arrival claim, pending cargo account or flight reward. An ordinary flight can dock only on its own planet. The **commercial clock advances on an actual flight settlement**, never on carrier travel. Repeated transfers cannot refill a market, retire a shipment or reroll prices.

## The 25 surface ports

The seven historical Cinder Reach routes continue unchanged. Each row below is a closed local freight route. Each station makes the listed good for the next station in its row, and the last station supplies the first. The same route supplies local courier contracts.

| World | Hub and export | Second port and export | Third port and export |
| --- | --- | --- | --- |
| Iskra | Floe Exchange · Water Ice | Polar Array · Fuel Cells | Blue Ice Cut · Raw Ore |
| Vesper | Vitreous Quay · Phase Crystals | Choir Mine · Raw Ore | Lenticular · Provisions |
| Aurelia | Sundial · Fuel Cells | Heliostat Six · Machine Parts | Anvil Crossing · Provisions |
| Pelagos | Tidemark · Reef Cultures | Kelp Clinic · Med Gel | Deepwater Rig · Provisions |
| Brimstone | Kiln Anchorage · Hull Alloys | Basalt Mill · Raw Ore | Vulcan Probe · Fuel Cells |
| Noctis | Far Signal · Quantum Circuits | Umbra Works · Machine Parts | Blue Shift · Raw Ore |

All ten goods use an indivisible lot of one cargo space. The three additions have their own producer, local buyer and premium import market.

| Good and key | Base credits | Source | Local buyer | Premium import buyers |
| --- | ---: | --- | --- | --- |
| Phase Crystals · `crystals` | 315 | Vitreous Quay | Choir Mine | Far Signal |
| Reef Cultures · `cultures` | 158 | Tidemark | Kelp Clinic | Kiln Anchorage |
| Quantum Circuits · `circuits` | 420 | Far Signal | Umbra Works | Heliostat Six and Transfer Yard |

Importers also pay a premium for Machine Parts at Floe Exchange and Polar Array, Hull Alloys at Vitreous Quay, Water Ice at Sundial, Fuel Cells at Tidemark and Med Gel at Umbra Works. Fly ice to Aurelia in bulk to cover the carrier fare. Read the destination price before buying. Every buyer has a finite treasury.

### V3 opening balances

[The network](../src/network.js) applies the `horizons:v2-to-v3` endowment once per upgraded captain. New v3 careers start with that same endowment. Each new station receives 1,000,000 credits. The captain receives no credits or goods from the expansion. All seven earlier accounts, outstanding freight and sealed orders persist. Their three new stock keys open at zero. The new goods' cumulative production and consumption counters start at zero.

Remote ports use the table order above and the original seven commodity keys followed by crystals, cultures and circuits. The stock draw is `hash(seed, 100 + 10 × portIndex + goodIndex)` with zero-based indices. Each new producer opens with 36 plus the draw modulo 10, each local buyer with 3 plus the draw modulo 4. Premium imports and unrelated new goods start at zero. Other goods start with 8 plus the draw modulo 9. Each arrival reads existing accounts even on the first visit.

## Four ways to finance another ship

Start with an empty hold at Courier Deck. The Swift costs 4,150 credits after exchanging the Kestrel, and requires rank 2. Without repair or resupply costs, the starting captain needs at least 1,880 more credits to meet **both** requirements. These are alternative paths to that first upgrade.

| Career | What to try | Gross freelance payment |
| --- | --- | ---: |
| Exploration | Cross two different survey signals. The first lies on the heading from Courier Deck to Reach Observatory. | 2 × 1,100 |
| Combat | Destroy five hostile aircraft yourself. Assists alone do not earn a bounty. | 5 × 450 |
| Salvage | Fly through six wreck pickups or abandoned lots. Collecting a wreck is distinct from the kill. | 6 × 320 |
| Trade | Take personal Machine Parts from Courier Deck to Meridian. Sell enough to earn 1,880 credits after buying costs. | Depends on quotes and quantities |

These opportunities can span multiple flights. A bookable courier job is a fifth route. Check the treasury at your intended landing port. Freelance payouts come from that port up to its remaining balance. An empty treasury cannot pay the difference. Selecting another port changes the pending quote. The final gate determines the payer.

An independent leg can return to its launch port. The ship must first move more than 600 metres from that port, then physically cross its gate again. Both surface and orbital return sensors require a return flag and a minimum of 153 simulation ticks. The 240-metre orbital aperture retains the same arming delay as a surface port. This follows from 600 metres outbound and at least another 420 metres back to the 180-metre gate, at most 800 m/s and 120 ticks per second. Flight sensors establish the actual crossing. The minimum alone cannot do so.

### Recoveries and receipts

Each independent leg admits up to 64 distinct events. The [flight observer](../src/career-flight.js) emits each identity as `v1/revision/kind/subject`. The log binds that list to the captain and the revision at departure. Stale and duplicate events reject the entire command. The bounty count cannot exceed the confirmed kill count. A destroyed opponent and its recovered wreck are two separate events. A new flight starts a new set of combatants. Wreck pickups are brokered as scrap on arrival and do not create any market goods.

[Named sites](../src/discoveries.js) persist by subject across flights. A survey, abandoned lot or cache can pay once per captain. The ledger checks the site's actual kind and refuses a second claim even with a fresh revision. A recovered kit can wait for a compatible airframe. Install it once, free of charge at a surface port or chartered commercial station. A cache containing a kit already fitted or waiting for installation pays its 70% resale value instead. Aborting before docking discards the flight's pending discoveries and credits.

Bounties and salvage each add one standing point with the receiving port's faction. Surveys and caches each add four. Freelance earnings count actual paid credits after any treasury limit. V3 adds [eight sites per new planet](../src/signals.js) to the 35 Cinder Reach sites (25 in v1). Ascension adds three signals per world. The charter adds an abandoned hauler and a telescope per world, bringing the total to 118. Slow to 500 m/s or below to scan the telescope. The ledger checks each static claim against the current world, kind and subject. New aircraft and their recoverable wrecks can continue to appear after the last named discovery.

## Cinder Reach and the commercial clock

Each of the original seven goods has a producer and an industrial or civilian user on Cinder Reach. Base value is the accounting value of one cargo space, in credits.

| Good | Base | Producer | User |
| --- | ---: | --- | --- |
| Machine Parts | 260 | Courier Deck | Meridian |
| Provisions | 48 | Meridian | Water Lab |
| Water Ice | 22 | Water Lab | Cinder Watch |
| Fuel Cells | 95 | Cinder Watch | Vacant Works |
| Raw Ore | 60 | Vacant Works | Transfer Yard |
| Hull Alloys | 130 | Transfer Yard | Reach Observatory |
| Med Gel | 210 | Reach Observatory | Courier Deck |

Each port has its own stock for each good. On Cinder Reach, initial stock for the original seven is seeded between 36 and 45 units at a producer, 3 and 6 at a user, and 8 and 16 elsewhere. The shop debits one balance and credits its counterparty for both cargo and credits. A purchase requires stock, cash and space. A sale requires personal inventory and enough port funds.

One successful flight advances **one commercial day** across all worlds. Pauses, quick retries, menus and real time leave all markets stationary. For each good, after player delivery the following operations happen in order.

1. Unload the previous day's freight into the receiving port. Clear the completed in-transit account.
2. Produce up to four units at the source towards a stock of 72. A surplus from a player sale survives intact. Consume up to three units at the user.
3. Send up to three remaining source units towards a target stock of 18 at the user. Debit the source now. Only the next docking credits the destination.
4. In v3 each premium importer consumes up to four units from its import stock. Only goods actually held there can be consumed.

A Cinder Reach freight lot uses the identity `freight:v1/seed/day/good` within one career. The 18 additional lanes use `freight:v3/seed/day/from/to/good`. Each day retires all prior lots and can issue at most 39 new ones with the charter, 25 before the charter or seven in v1 and v2. The model is an aggregate schedule. A ship sighted in the separate 120 Hz civilian traffic system cannot manufacture, destroy or duplicate a market lot. The schedule never assumes that a rendered freighter reached a port. There is no freight loss mechanic in this version.

## Reading a price

The posted quote applies to the entire requested lot. The next order uses the new stock level.

- Start with 42% of base value at a producer, 220% at a local user, 250% at a premium importer or 100% elsewhere.
- Discount by one percentage point for every six units in stock, capped at ten points.
- Apply the port's daily shortage (175%) or glut (55%) to the affected commodity only. A quiet day uses 100%.
- Multiply the three integer percentages and base value, add 500,000, then take the floor after dividing by 1,000,000. This rounds the purchase price to the nearest credit, ties upward. The port pays the floor of seven eighths of that price for a sale. Both prices have a one-credit minimum.

The market display compares today's quotes. A flight changes the day before the next sale. The opening route has enough margin to remain profitable even at opposing price extremes while Meridian has funds. The port and commodity key order is part of the version 1 market-event rule. Cinder Reach keeps its seven-good calendar. Additional surface markets use indices 7–24 and orbital markets use indices 25–38 with the ten-good calendar.

## Contracts and progression

A vacancy on the board is a quote. Acceptance recomputes the board from the current revision and accepts only a matching ID. A courier offer reserves up to four units, limited by space, source stock and destination shortfall. Survey, salvage and patrol use seeded routes on the surface or the paired terminal in orbit. They need no free cargo space. The sponsoring port must be able to fund the reward. If its treasury runs low, trade there or visit another port.

| Job | Required flight evidence before payment |
| --- | --- |
| Courier | Carry the accepted sealed lot through the destination gate |
| Survey | Cross the survey beacon and then the destination gate |
| Salvage | Recover the marked recorder and then cross the destination gate |
| Patrol | Receive credit for a hostile aircraft kill and cross the destination gate |

The recorded assignment ID contains the seed, origin, issuing revision, kind and destination. Its scope is the captain's log. Only one job can be active. Acceptance moves credits from the origin to escrow and any sealed freight out of the origin's stock. There are no intermediate stops. Cancellation at the origin restores both accounts, lowers local faction standing by four and retires the old offer. Successful docking with the active ID pays escrow to the captain, transfers sealed goods to the named port, clears the assignment and raises standing by eight. The flight observer supplies the matched ID only after the required gameplay events. Lost or discarded flights resume the previous docked state. No insurance payment or cargo deduction occurs.

Standing runs from −100 to 100 for each of the three contracting factions. Each point changes that faction's next offer by six credits. Distance adds 120 credits per full 5 km. Surface fees start at 960 plus 200 per courier unit, 1,550 for survey, 1,870 for salvage or 2,550 for patrol. Orbital fees start at 1,050 plus 200 per courier unit, 1,700 for survey, 2,150 for salvage or 2,600 for patrol. The trade statistic counts personal units sold. Earnings count gross sales, contract fees and paid freelance rewards. Neither is a profit figure.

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

All historical surface ports carry the Kestrel. The table describes original dealer availability. Only commodities use finite stock accounts. Full repairs cost four credits per missing point above a free emergency floor of 25 HP. A captain below that floor who cannot afford a full repair can still obtain the patch. Resupply charges per missing unit of each installed magazine. Shipyard, equipment and service payments all move credits to or from the current port. Equipment and service availability are outside the commodity stock model.

## Correctness boundary

For each commodity independently, the disjoint accounts are all port stocks (39 with the charter, 25 before the charter or seven in v1 and v2), the personal hold, a sealed courier consignment if any, and outstanding freight. With total stock `S` over those accounts, `S + cumulative consumption − cumulative production` must always equal the seeded endowment. Production and consumption change only at docking. There is no implicit loss sink. Port credits, captain cash and escrow must separately sum to **35,502,500** credits with a charter, **25,002,500** credits before the charter or **7,002,500** credits before planetary expansion. Hull resale estimates and cargo valuations are never cash balances.

[INV-012](https://github.com/QSOLKCB/INVARIANT/blob/47bec78c46485f98d6b247fa60fce4bb32fc8555/invariants/INV-012.md) establishes the additive identity for a properly guarded transfer. A second well-balanced payment would still conserve those totals. The separate safeguards are significant.

- [Career rules](../src/career.js) build a private draft from a generated captain. A rejected transaction returns the exact starting captain. A success increments the revision once. State counters and closing balances must be non-negative safe integers. Market generation uses fixed-width integer hashing. At the largest catalogue price and price factors the quote numerator including rounding is at most 1,838,000,000. Even 8,800 arrivals at four units per day on all 39 lanes would add at most 1,372,800 units across all commodities.
- [Galactic log](../src/galactic-log.js) binds an order to the captain and expected revision. Matching retries return the prior receipt. Conflicting payloads are rejected. The station board cannot submit a flight action. An already paid or abandoned job cannot settle even under a new transaction ID.
- Recovery rebuilds the complete ordered journal from its seed and compares the receipts and checkpoint. Imports are local backups. Replay validates their internal consistency and cannot prove that a human flew a claimed trajectory. The log is an offline single-player record with no external authority.
- The [current journal](CAREER-COMPATIBILITY.md) permits 8,800 entries and 3,000,000 UTF-8 bytes. V2 allows 7,200 entries and 2,400,000 bytes. The v1 journal has limits of 6,000 entries and 2,000,000 UTF-8 bytes. Export a copy before starting another captain. Economic replay depends on the exact v1 catalogue, command and settlement rules. Preserving prior flight rulesets alone would be insufficient to migrate this log.

## Reproducing the checks

Run from the repository root.

```sh
bun test tests/career.test.js tests/fleet-log.test.js tests/shipyard-corpus.test.js
bun scripts/fleet-progression.js
bun scripts/economy-corpus.js
bun tests/galactic-ledger.js
bun test tests/galactic-ledger.test.js tests/orbital-berth.test.js
bun scripts/berth-check.js
bun test tests/orbital-ledger.test.js
bun scripts/orbital-ledger.js
bun test
```

The [charter ledger check](../scripts/orbital-ledger.js) uses its own commodity table, orbital account grants, BigInt hash and price arithmetic, shipment endpoints and contract payment calculations. Each synthetic history connects the two markets on one planet and returns to a surface port. The [receipt](../evidence/fv-006b/ledger.json) hashes complete final journals, each followed by a newline, in seed order. The [tests](../tests/orbital-ledger.test.js) separately check preserved inventory, escrow, recorded berth and authority to spend. These synthetic transactions cannot establish actual flight clearance.

The [Ascension orbital corpus](../scripts/berth-check.js) uses synthetic arrival receipts for 1,000 deterministic histories across seven worlds. It checks independent cash and stock totals, individual hub transfers, freight identities, service costs, claim identities, failed writes, retries and restores. The [results](../evidence/fv-006a/berth.json) hash each final canonical journal followed by a newline in scenario order. The [berth tests](../tests/orbital-berth.test.js) also fly a Kestrel through both gates with fixed simulation inputs and preserve a migrated fleet across export and return.

The [v3 oracle](../tests/galactic-ledger.js) checks 1,000 seeded histories beginning with a v2 pilot and outstanding freight. It uses the public event calendar and independent tables, BigInt quote arithmetic, tariff calculations, endpoint balances and freight identities. The [regression cases](../tests/galactic-ledger.test.js) include a deliberately misdirected fare and a duplicated freight identifier. Both corruptions preserve aggregate totals. The endpoint and identity comparisons catch them.

The [earlier corpus](../scripts/economy-corpus.js) independently computes prices and account endpoints using BigInt. It exercises 1,000 seeded economic histories and a separate 1,000-day route. The [four career paths](../tests/freelance-reference.test.js) are also checked against independent opening balances, receipt retries and same-total conflicts. These tests use synthetic arrival receipts. Flight, journal, extracted browser and controller measurements have their own evidence scopes. The [reuse assessment](OFFLINE-GAMES-CONVERGENCE.md) identifies the original source files and links to the independent donor probes.
