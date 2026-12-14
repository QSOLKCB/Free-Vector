# Combat above Cinder Reach

Choose **Free Flight → Living world**, then select an airspace and a flight profile. Take off on the surface for a continuous climb, or start in the cloud deck at 2,900 m or upper air at 7,600 m. **Instant Combat → Custom Battle** offers the same starts with a fixed roster and victory rule. **Peaceful** remains available in Free Flight.

Airspace and handling are separate. Either FV-004 fixed speeds or Classic Atmospheric v1 can fly the extended sky. Selecting the FV-004 original airspace keeps the older director, airframe ceilings and encounter timing.

## Reading a contact

| Pilot altitude above sea level | Living World encounters |
| --- | --- |
| Below 2,300 m | The regional patrols, transport raids and settlement scrambles continue. Surface structures still block incoming fire. |
| 2,300 to below 3,500 m | A cloud departure opens with an ambush at about 760 m. Watch for flanking contacts. The director alternates ambushes, freight raids and patrols, with later approaches around 1,160 m. |
| 3,500 to below 5,200 m | The region again determines the patrol. Fighters can pursue a target across the cloud top. |
| 5,200 m and above | A high departure opens with a Razor about 1,250 m ahead and a lower Anvil. Further wings approach around 1,850 m. Look above and below during interception, fleet fights and salvage runs. |

These ranges describe clear approaches. The director adjusts bearings and clearance near slopes and the flight boundary. Damage, nearby action, requests for support and Warden visits can change the next assignment. Custom Battle keeps the pilot's choice of aircraft and wave sizes.

High fighters alternate the vertical direction of their breaks. A fighter closing along a nearly vertical line can break sideways. The approach calculation keeps a lateral axis even when the pilot points straight up. Near the top of a climb it bends incoming formations inward to leave separation. The upper boundary is 12,000 m. Each NPC centre stays at least its own collision radius below it.

## Cloud cover

Every twelve ticks a squadron checks for a fresh sighting. The portion of the line between observer and target inside the deck reduces the observer's normal acquisition range towards 1,400 m. This applies to both factions and to ground positions. A 2,200 m vertical line from 1,800 m to 4,000 m spends 1,200 m in cloud. A Frontier observer with a normal 2,450 m range then sees only about 1,877 m, so it cannot open fire on that pass.

[Squadron memory](SQUADRON.md) still permits a brief pursuit of a previous position. A new shot requires the shooter's own sighting. The cloud layer does not stop projectiles. The Kestrel's radar, targeting assistance and seeker tracking retain their normal geometric checks. Optical range uses the fixed altitude band. Individual rendered cloud patches can look clearer or denser without changing the simulation.

## Pacing through a climb or dive

The [director](../src/director.js) still controls dispatch in Living World. Every half second it checks for two reasons to bring a scheduled flight forward.

- A vertical change of at least 2,100 m since dispatch can request contact after four seconds.
- If no active hostile aircraft is within 2,600 m and about 37° of the nose, a new contact can be requested after 10, 7 or 6 seconds on Frontier, Hostile or Warzone. This inexpensive heading check ignores terrain occlusion. The [observatory](VERTICAL-PACING.md) independently checks actual sight lines and measures the gaps.

The usual population and pressure checks still apply. A healthy pilot with several close pursuers behind can receive one forward scout if there is room. A damaged pilot can receive help or supplies. Living World keeps its existing retirement radius and identity rules. Crossing an altitude band does not move, restore or replace an existing flight. The archival scheduled freight network continues on its original routes.

## Verification

```sh
bun test tests/altitude-combat.test.js tests/squadron.test.js tests/living.test.js
```

These checks include tracking through the cloud deck, exchanges of fire at both elevated starts, uninterrupted boosted climbs, vertical and near-ceiling placement, and a full eight-Guardian wave at a world corner. See the [vertical trial](VERTICAL-PACING.md) for matched routes and endurance.
