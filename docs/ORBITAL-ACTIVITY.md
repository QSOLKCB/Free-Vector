# Orbital patrols

At a surface hub, select the orbital outpost in Independent Pilot, choose Frontier and launch. The initial bearing points at the aperture. A fast climb runs through the upper patrols. Watch for a recon contact in front of you and a departing Union packet on one side of the station. You can stay and defend the shuttle, break off to search for the local derelict, fly through a wreck to recover salvage, or head straight for the gate. A return flight from orbit begins near the same traffic lane.

## How encounters work

- The existing director uses the current 120 Hz flight and keeps its squadron and damage state. Flyers use the same continuous patch coordinates as the pilot. Fighters, scouts, guardians and escorts can follow across both altitude boundaries. Fixed surface defences remain attached to their sites. The original surface freight timetable continues independently.
- On an initial climb between 12 and 16 km with upward heading component above 0.25, a scheduled dispatch sends a Wisp probe if there is room to spare. Under pressure it sends assistance and offers a shield cell. Existing threats remain live. This gives the pilot time to recover before the station.
- On first reaching 16 km, one dispatch considers a recon picket ahead. Damaged pilots and full patrol rosters retain recovery and capacity rules. The flight remembers the dispatch through aborted descents and immediate reversals. Later waves draw on Razor interceptors, Anvil superiority patrols, squadron fights, salvage runs and Warden patrols.
- Within 4.2 km of the outpost, a first arrival or perimeter blockade can add a Union shuttle, a Skua escort and a Dominion raider, subject to space and clearance. Two parallel departure lanes pass 1,410 m either side of the station centre. A shuttle carries a physical shield and hull, transits its 5,320 m route and leaves service on arrival. It has no effect on the separate commercial stock ledger. Escorts can engage raiders using their own sightings. Peaceful freelance flights skip combat dispatches, including this defended crossing.
- Active hostile limits remain 4, 8 and 12 in Frontier, Hostile and Warzone. Up to eight Union craft share the local simulation. Live fighters retire beyond 7,800 m, outside the 7,200 m traffic display radius. No flight phase retires a target. An outpost blocks sight and both teams' projectiles via the same physical boxes that stop the player's ship.

## Identity and settlement

Orbital squadrons use the seed, world and monotonic sortie wave. Each pilot shot and each NPC round gets a serial from one counter shared across the two active pools. The pools retain their 48 and 32 round limits. A band crossing changes neither pool. A fired round can remain live after its sender dies.

Pilot kills and physically collected wrecks use separate event subjects scoped by launch revision. The pilot receives no bounty for an escort's kill. The shared salvage pool retains at most 16 drops. The existing freelance leg can record up to 64 events. Rewards remain pending until a successful docking transaction. Crossing an altitude threshold neither pays nor starts a new transaction.

## Checks and limits

Run from the repository root.

```sh
bun test tests/orbital-combat.test.js tests/altitude-combat.test.js tests/squadron.test.js
bun scripts/orbital-patrol.js > /tmp/patrol.json
cmp /tmp/patrol.json evidence/fv-006a/patrol.json
```

The unit fixtures deliberately place pilots and moving contacts on opposite sides of both boundaries, reverse course ten times and fire through a station obstruction. They also follow a genuine interceptor and its bolt through each boundary in either direction.

The patrol script flies seed 49619 with continuous throttle, boost and primary fire in an unmodified Kestrel. It starts fresh at Cinder Reach, buys ordinary transfers for other worlds, physically docks and applies each flight through the transaction API. It repeats Cinder Reach with Classic Atmospheric handling. Times are flight-local ticks. Contact counts are distinct orbital dispatch identities observed alive during the leg. First shots identify actual fire, while first kill and wreck refer to a pilot bounty and a collected drop at or above 16 km. Kill and wreck totals include the atmosphere. These are simulation traces. Enjoyment, controller ergonomics and GPU performance require separate review.

An early experimental approach congested Frontier with four active threats. In one Cinder climb the Warden wave filled the roster at tick 3,600 and no orbital kill or wreck occurred before reaching outpost altitude. Retaining headroom for an ascending contact addressed this case. Even with the revised pacing an escort engagement is conditional. The Pelagos outbound trace has an orbital kill and wreck, with no recorded shuttle attack or escort shot during that leg. Null times preserve these absences.
