# Traffic on the orbital network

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
