# Independent Pilot · Your first flight

Select **Independent Pilot** on the title screen. A fresh captain starts on Courier Deck with a Kestrel 07, 2,500 credits, an unlimited Pulse Cannon, a fully loaded Fusion Rocket launcher and fourteen spaces in the hold.

For the orbital markets, choose **Concourse → Join network → Join for free**. The charter permanently connects this pilot to 14 commercial stations across all seven worlds. Your berth, ship, cash and current job stay with you. Export a backup first if you want a copy for an earlier game version. You can also join later, even from a service outpost.

## Choose a sky

**System** is the departure board for seven planets. Every surface port accepts carrier bookings to the other six hubs. The selected destination shows the local relief, prices and terrain advisory. **Review passage** shows your current cargo, ship, fare and remaining credits. Cancel to stay put. Confirm to arrive docked and save the receipt. This is an abstract transfer. **First bearing** chooses a local flight on the same planet.

Try **Market → Machine Parts** at Courier Deck. Load five, carry them to Iskra and compare immediate sale at Floe Exchange with flying on to Polar Array. A local flight advances the trading day, so check the bid again on arrival. Return to the port where you stored a ship or a kit to collect it. The [departure board](PLANETARY-NAVIGATION.md) lists all ports. The [field guide](PLANETARY-GEOGRAPHY.md) gives underground approach coordinates.

## Take off and roam

Choose **Take off & roam** to go straight into open flight with Frontier encounters. You can earn your next ship through combat, exploration, salvage or trading. Contracts are optional. Select **Peaceful** to explore without ambient hostiles.

Pick a first bearing on the chart or in the list. Cyan marks your dock and orange marks the selected port. Dotted lines show freight lanes. The animated line is your direct bearing. Press **N** in flight to cycle port markers. You can physically dock at **any** port by crossing the ring from either side. To return home, fly more than 600 m from your departure gate first.

Try a survey from Courier Deck. Select **Reach Observatory**, take off and hold the initial heading at 2,270 m. About 4 km out, fly through the signal. Continue to Reach or turn back and dock to bank the survey. Check **Logbook** for your proceeds and updated standing.

| In open flight | At the dock |
| --- | --- |
| Defeat a hostile aircraft | 450 cr bounty |
| Collect a wreck pickup or find a salvage site | 320 cr |
| Fly through a survey signal | 1,100 cr |
| Find a hidden equipment cache | One free fitting at any port with a compatible ship. If you already have the item installed or waiting, receive its trade-in value instead. |

Use **Rumours** to browse reports from the current world’s ports. **Set bearing** points to the reporting port. The clues include landmarks and altitude. Each named site pays once, and successful visits appear on the chart after you dock. Look for five zones of discoveries across the Iron Plateau, Great Rift, Ashlands, Glass Desert and Verdant Basin.

Your flight can record up to 64 rewards. The selected port's treasury limits its quoted payout. The port you actually dock at pays you and raises your reputation with its faction. Better standing can increase contract rates. **Return to port** in the pause menu restores the previous dock and discards all unsaved flight activity.

## The Meridian run · Optional contract

1. **Market** shows the local price and the current resale quote at the selected port. Leave **Meridian** selected. Buy one unit of **Machine Parts**. The station takes payment immediately.
2. In **Contracts**, accept **Priority freight**. Four sealed units join your own unit in the hold. Payment is reserved for delivery. The contract fixes Meridian as your destination.
3. On the **Concourse**, select **Peaceful** for a quiet crossing. Keep **FV-004 · fixed** selected. Launch. Your ship already faces the destination. Increase throttle with **W** and fly through the centre of the ring 6.3 km ahead. The ship docks automatically.
4. Check your completion receipt. Sell your own Machine Parts in **Market**. The sealed cargo has already been unloaded. Compare your actual sale price to the quote you saw before departure.
5. Visit **Shipyard**. The first successful delivery gives you enough to qualify for a Swift if you haven't spent your credits elsewhere. Check the trade-in price before confirming.
6. Open **Logbook** for your net worth, reputation, recent receipts and scheduled freight. Use **Export save** for an offline JSON backup.

## Contract flights

Accepting a job reserves one route and its payment. Open-flight finds and bounties resume after you finish or cancel the job.

| Contract | What counts before payment |
| --- | --- |
| Courier | Carry the sealed consignment through the destination ring. |
| Survey | Divert to pass through the survey beacon, then dock. |
| Salvage | Fly through the lost recorder, then dock. |
| Patrol | Personally defeat one hostile aircraft, then dock. Accepting a patrol requests combat even with ambient encounters set to Peaceful. |

If you miss the ring, turn around and recross the opening. To change a booked route, cancel the job in **Contracts**. You give up the payment, return any sealed freight and lose up to four reputation with the issuer.

## First orbital trading run

Try this route with a fresh pilot on seed 49619. These are the actual balances in the automated Peaceful run in `tests/orbital-desk.test.js`. Other orders, dockings, encounters and reputation can change your receipts.

| Leg | Action | Balance |
| --- | --- | ---: |
| Courier Deck | Join the network, then buy 5 Machine Parts in **Market** | 1,985 cr |
| Surface to orbit | In **Orbit**, inspect **Meridian Exchange**, choose **Set bearing**, select Peaceful and launch. Keep the initial heading and hold throttle and boost all the way through the gate. | 1,985 cr |
| Meridian Exchange | Sell the 5 parts for 2,840 cr | 4,825 cr |
| Exchange outfitter | Install **Pulsar** for 850 cr. It draws energy for twin shots and falls back to Pulse when low. | 3,975 cr |
| Exchange market | Buy 5 Fuel Cells for 190 cr. Accept **Orbital express** to take another 4 sealed lots. | 3,785 cr |
| Exchange to Sawtooth Yards | Launch straight ahead and boost through the first hoop. Keep flying through the yard's docking ring after the lane releases you. The courier pays 2,090 cr. | 5,875 cr |
| Sawtooth Yards | Sell the 5 Fuel Cells you own for 910 cr | 6,785 cr |

**Meridian** is a surface port. **Meridian Exchange** is the orbital station at 23.5 km. If the four sealed lots won't fit, fly as a freelance trader or sell some personal cargo first. A lane carries you only part of the way. Crossing the final station ring saves the flight.

Use **Orbit** to check a station's faction, current bids, available ships, equipment and your stored property. Choose **Compare all prices** to price the complete load. Local flights have no fare and a physical docking advances the market one day. A quote reserves no stock or payment. The [orbital trade directory](PLANETARY-NAVIGATION.md#orbital-trade-directory) covers all seven worlds.

## Trading and outfitting

| Ship | Hull | Hold | Gear | Dealers |
| --- | ---: | ---: | --- | --- |
| Kestrel 07 | 100 HP | 14 | Tier 1 | Surface ports and orbital shipyards |
| Swift | 130 HP | 24 | Tier 3 | Meridian, Reach Observatory, Vacant Works |
| Atlas | 175 HP | 40 | Tier 2 | Transfer Yard, Water Lab, Cinder Watch |

The Swift accepts any single weapon and has six mounts. Check the combined fitting cost. The Atlas carries sixteen more units and has more hull strength. Its equipment limit excludes the Singularity Cannon. **Outfitter** lists the dealers for each item. Check stockists before setting out.

- In **Market**, change **Trade size** to buy or sell in lots of 1, 2, 5 or 10. Buttons show the whole order cost. **Resale** is the destination's current bid per unit. **Gain** subtracts today's local purchase price. Every docked flight advances the market by a day. Prices and available stock can change.
- **Shipyard** compares hull strength, hold capacity and fitting tier. Compare the cost of an outright purchase against an exchange. Store incompatible fittings before trading down. Level now tracks your highest verified fleet worth since migration. [Dealer guide](DEALERS.md) · [Models and locations](SHIPYARD.md).
- **Outfitter** installs gear with full magazines. Resupply tops up every fitted magazine. Hull repairs and ammunition persist between flights. Serious damage with insufficient repair funds qualifies for an emergency patch to 25 HP.
- **Logbook** shows the last eight receipts. Hover over a line for its transaction identity. The export contains the full ledger. See the [economy rules](ECONOMY.md) for accounting and settlement.

## Controls and saves

Use a pointer, or **Tab** and **Shift+Tab** to move focus and **Enter** to activate a button. **Escape** returns to the title screen. With a browser-recognised standard gamepad, release buttons and centre sticks on entry or after changing tabs. Move up and down through controls using the D-pad or left stick. D-pad left and right change tabs, or change the selected value on a list. The bottom face button activates a button. The right face button or Start goes back. Shoulders also switch tabs while a selector has focus. Confirmations start on Cancel. Logbook offers one local backup and restore slot that works entirely with a controller. OS file pickers may still require a key or click. See the [controller guide](CONTROLLERS.md).

The pilot uses one local slot per browser storage context. File URLs, different browsers and the HTTP edition can use different storage. If the port shows **Session only**, export before leaving the game. Keep an independent backup before using **Import** or **New pilot**. The game checks the receipt chain and rejects conflicting or older history for the same active captain. A v3 logbook holds up to 8,800 transactions subject to a 3 MB save limit. [Recover an older checkpoint](CAREER-COMPATIBILITY.md). Export and start another pilot if the logbook fills.

## Orbital service stops

From a surface Concourse without a contract, choose **Orbit** under **First bearing** and select **Launch to orbit**. Fly through the illuminated opening at 18.5 km to dock. The linked surface hub pays eligible rewards. Each successful docking advances the commercial day, including a return from space. Keep a [portable backup](CAREER-COMPATIBILITY.md) before your first ascent.

At the outpost, **Concourse** offers repairs, ammunition and departures. **Logbook** includes the orbital berth in your save. With a charter, fly on to the exchange or shipyard for trading, equipment and contracts. To visit another planet, choose a surface gate and **Descend**, then book a carrier there. Your parked ships and lockers stay where you left them. See [Spaceflight](SPACEFLIGHT.md) for practice, approach advice and the seven research pod rewards.
