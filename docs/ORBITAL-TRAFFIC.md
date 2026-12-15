# Traffic on the orbital network

Choose the service you want to follow. [Bonded shipments](#bonded-shipments) carry reserved goods. The original passing services below remain available with or without the Merchant Network charter.

## Generation I passing services

On a chartered Independent Pilot flight, leave the relay for a commercial berth. Look just below the lane. Most crews fly about 320 m beneath it and 120 m to starboard of their route. If you follow the lane at speed, you'll overtake the haulers. To fly escort, leave the lane and match their 200 m/s cruise.

**Listen for a mayday.** The Cutters fly rust-red, hooked Shrikes. A raider may go after a real passing ship while its wingman intercepts you. Skua escorts and customs patrols can fight without you. The Veil fly forked, violet Jackals. Look for them in the belt. Hauling three or more lots, including sealed cargo, draws more Veil intercepts on alternate combat dispatches. This affects the kind of encounter within the existing budget.

Keep flying if you want to leave the fight. In freelance play, the usual bounty and wreck rules apply. A wingman's kill earns you no kill credit. Fly through the pickup to claim salvage and dock to bank it. Answering a mayday is voluntary. There is no automatic payment for hearing one or crossing a lane. **Peaceful** shows up to six passing services without attacks or loot.

## What the simulation tracks

- Each of the three station pairs has service in both directions. The game evaluates the timetable at the current simulation tick, with a seed-specific phase and one departure per direction every 32 seconds. Six indexed slots per direction cover the longest run of under 168 seconds. Each slot waits 192 seconds before reuse. Longspur and Foundry Lift haul bulk cargo, Union Packet carries a shuttle service, Mica Survey and Wayfarer carry research and exploration crews, and Latch operates salvage tugs.
- In combat flight, the director can admit up to two simultaneous services near the pilot, between 650 and 5,600 m away. A clear path, room in the friendly budget and at least 450 m to the handoff are required. Each service has a unique combination of seed, world, departure revision, direction and serial. Thirty-six counters prevent a destroyed or retired departure from returning during the flight. Escort orders name the ship being protected. Survey and salvage craft use the same transit behaviour as the haulers.
- Merchants have shields, hull, route and destination. The simulated handoff is within 150 m of an approach buoy, short of the station. Shots resolve first. Death prevents arrival. Distant departures are timetable entries without combat. An active crew that leaves the 7.8 km simulation neighbourhood retires for that leg. No distant victory, delivery or payment follows.
- Combat uses the existing squadron movement, line of sight, projectile and damage rules. Patrols replace selected director waves in the orbital lane and belt area. Frontier, Hostile and Warzone keep their respective caps of four, eight and twelve active airborne enemies, with up to eight friendly ships. Away from the belt, every third, fifth or seventh commercial dispatch respectively can become a watch interval without new attackers. Existing pressure and relief checks run first.
- A service manifest identifies a traffic actor only. The station ledger remains the sole owner of aggregate consignments. A visible packet never reserves, delivers, destroys or refunds ledger stock. Its loss can affect a local battle. Only actual pilot activities can produce pending flight rewards. See [the economy](ECONOMY.md) for settlement.
- The new models use original procedural geometry in `src/traffic-view.js`. The four new hull batches are allocated on demand. Lights and exhaust share the existing transient pools. Combat markers follow the selected active contact until it arrives, dies or leaves the area.

## Reproduce the observations

Run from the repository root.

```sh
bun test tests/network-traffic.test.js
bun scripts/network-traffic.js --metrics /tmp/fv-traffic-cost.json > /tmp/fv-traffic.json
cmp /tmp/fv-traffic.json evidence/fv-006b/traffic.json
```

The [deterministic receipt](../evidence/fv-006b/traffic.json) records a new captain buying one machinery lot and taking the charter, then flying Courier Deck → Beacon Nine → Meridian Exchange → Sawtooth Yards → Courier Deck on Frontier. Fixed control inputs drove all four legs through physical gates. On the first commercial leg, nine service crews, seven escorts, two customs ships and ten pirates were seen over time. Pirates fired 15 shots aimed at service ships. Escorts fired 30 at pirates. These figures count launches. A shot may miss. A pirate wreck was collected on the return to the surface.

A separate branch from the saved Meridian berth flew for 72,000 simulation ticks, ten simulated minutes. It recorded 40 commercial crews, seven arrivals and two losses. At peak, four enemies and eight allies were active, including at most two merchants. The branch remained airborne and settled nothing.

The [cost receipt](../evidence/fv-006b/traffic-cost.json) samples that branch every 7,200 ticks in Bun, without a renderer. The mean measured step was 0.203 ms. The harness also records step plus checks, retained JavaScript heap after forced collection, and process RSS. RSS ranged from 103.2 to 114.3 MB, including the independent observer retaining 117 actor references by the end. Timings and memory use depend on the host and concurrent workloads. This bounded run does not establish long-duration endurance, frame rate, human enjoyment or physical hardware qualification.

## Bonded shipments

**Optional since FV-011.** At a commercial orbital berth, open **Traders → Join merchants**. Use **Convoys** to match the shipment ID on your instruments to the cargo, carrier and destination. For a reproducible first trip see [Eight parts for Meridian](MERCHANT-VOYAGE.md).

1. Choose an outbound packet. If none is scheduled, check **Freight → Dispatch local convoy**. The supplier needs actual stock and the buyer needs enough funds. A dispatch reserves both even if you stay at port.
2. Under **Freight** book **Convoy escort** or **Emergency escort**. The latter faces a scheduled failure even in Peaceful. You can also follow without booking, but only a booked watch can prevent a loss or earn the escort fee.
3. Launch towards the partner station. In the Kestrel or Excavator hold **W** and **Left Shift** straight ahead from launch. Fly through both lane rings in one uninterrupted run. Leave the throttle up through the exit. This watch requires formation flying, so ignore the earlier advice about slowing to 200 m/s.
4. Look for **Escort confirmed** and fly through the receiving aperture. Docking at the destination earns your fee. A successful watch followed by a return to the origin protects the packet but forfeits the fee. Breaking formation can leave a threatened shipment lost even if you dock safely.
5. Open **Traders → Receipts** at port. A mooring or a burst of debris in flight is provisional. Only a successful flight settlement changes the commercial day. Closing or abandoning the sortie retains the last successful checkpoint. A recoverable lot, when available, appears in a separate depot recovery offer.

### What carries across a handoff

The two commercial stations in each of seven orbital networks share an 11.2 km route. Up to two bonded packets can appear locally, one per direction. Each has two pilot drones that carry no stock. The packet follows a fixed path offset inside the lane. It reaches the entry at tick 428, the exit at 1,358 and the station service plane at 1,790. Its position can be reconstructed directly at any flight tick. Outside 7.2 km of the pilot or below 16 km pilot altitude the projection disappears. A return to scope draws the same shipment.

The watch records the pilot's actual swept ring intersections, within 1 km of the packet at each ring and before the hazard at tick 1,516. The receipt checks the assigned shipment, station pair, ring geometry and reachable timing. These two samples cannot reconstruct every steering input. Live lane events detect an early release. A local packet is a projected service with a declared hazard. It adds no collision body, combat target or collectible wreck. Leaving the camera off, pausing or reloading a view cannot issue another payment.

With the jump charter and a matching funded interstellar lot, watch for a Longhaul between Reach and Lyra or a regular Titan between Lyra and Veil. The service is already outbound at launch. It must cross its own authorised gate aperture. The stationary frame map carries its offset, velocity and attitude across the 180-tick transit. A fast pilot can see the carrier still approaching the rendezvous. A slow pilot meets it holding there. The existing arrival defence window and combat receipts still determine losses.

A surviving carrier crosses the destination service plane on its scheduled approach. If the pilot docks first, the same final swept crossing is evaluated off screen at settlement. A cancelled approach or rejected pilot crossing cannot settle by itself. Remote deliveries use the commercial scheduler. No distant spacecraft is integrated continuously between visits.

### Reproduce the merchant checks

```sh
bun test tests/merchant-traffic.test.js tests/merchant-voyage.test.js
bun scripts/merchant-actors.js | cmp - evidence/fv-011/merchant-actors.json
```

The [actor receipt](../evidence/fv-011/merchant-actors.json) covers 1,000 projection and disposal histories, fourteen directed local routes and four directed gate passages. It compares pilot receipts with the same inputs without the extension. Times above use the 120 Hz simulation clock. They establish no wall-clock frame rate, physical controller result or hardware endurance claim.
