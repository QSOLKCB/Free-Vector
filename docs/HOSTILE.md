# The hostile world

Select **Free flight → The Great Rift → Frontier**. Watch for a Wisp closing over the river. Its bright discharge can still reach you after the ship breaks apart. Follow a blue transport on the chart or turn back to meet the next patrol. Use **Combat → Armed free flight** to start with all magazines full. At the Iron Plateau, red contacts include the defences of Twelve Stacks and Helix Refinery.

## Encounters

| Preset | Nearby Dominion ships | Flight size | Nominal sector spacing | Acquisition limit | Shortest fire interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Peaceful | 0 | 0 | — | — | — |
| Frontier | 5 | 1 | 4.20 km | 2,450 m | 224 ticks |
| Hostile | 9 | 2 | 3.65 km | 3,070 m | 159 ticks |
| Warzone | 12 | 3 | 3.25 km | 3,680 m | 118 ticks |

These are caps. Cover, patrol movement and destroyed ships all affect what you see. The live settings also enable [civilian cargo](FREIGHT.md). Free flight and the three field operations default to Frontier in the menu. Selecting Peaceful on Free flight gives the FV-002 survey experience. The laboratory, original range, training and the four expeditions remain clear. In code an omitted density selects Peaceful to preserve existing callers. A restart keeps the selected preset and begins a new sortie.

**Identification.** Dominion craft have red lamps. Wisp scouts are small, Razor interceptors can overtake a ship at full cruise and Anvil heavy fighters launch seeking rounds. Warden guardians patrol near the regional centres and selected outlying sectors. They have the largest hulls and shields. Union freighters use blue lighting. You can follow them with a waypoint. They cannot be locked or damaged.

| Craft | Shield | Hull | Maximum speed | Field radius |
| --- | ---: | ---: | ---: | ---: |
| Wisp | 1 | 3 | 191 m/s | 24 m |
| Razor | 3 | 5 | 364 m/s | 32 m |
| Anvil | 6 | 10 | 212 m/s | 43 m |
| Warden | 10 | 17 | 256 m/s | 60 m |

Mines and fuel depots have industrial sentries. Stations, power installations and arrays use battery turrets. Radar and defence sites can launch seekers. These systems are mounted on the destructible core and share its health. Their range is limited to the smaller of 2,700 m and the preset limit. The three field missions arm the designated installations. Open flight arms eligible sites across the entire map.

## How a patrol works

- Every half simulation second, consider the 25 sectors near the pilot. Seeded sectors assign a home, region, aircraft family, patrol phase and formation slots. Flights in the Ashlands and on the Iron Plateau favour heavy leads. The Glass Desert favours interceptors. The opening Rift scout and the regional guardians have authored assignments.
- A sector enters consideration inside 4,900 m horizontally. Spawn height clears a square around the craft using the highest surrounding terrain knot, then rises past any structure. A craft cannot enter within 550 m of the pilot. Groups patrol with offsets. Once they see the pilot each pilot flies independently.
- Every 12 ticks a ship checks visibility and range. It pursues the last visible position for at most 198 ticks after losing sight. Inside 1,920 m it can attack. At close range it breaks away, climbs and turns. After disengaging it returns to its patrol anchor. Pursuit is limited by a 3,400 m tether. Return to base means flying back to the local patrol area. There is no landing sequence.
- Steering looks ahead for terrain and buildings. Every actual move checks a swept square against the highest vertices of overlapping triangles and a padded segment against the physical boxes. A blocked craft climbs or holds. This bound can cause early avoidance. It does not account for collisions between aircraft. They can pass each other or the Kestrel.
- Beyond 6,600 m an active craft retires. The sortie retains its remaining HP under its formation identity. A survivor can rejoin from a clock-derived patrol phase, with a fresh sensor state. Distant dogfights are not simulated. Destroyed identities stay dead. Each density has a finite set of sectors clipped to the map and at most three identities per sector. At most 16 salvage records are retained, preferring to evict collected records. No loot or faction change carries into another flight.

## Combat rules

The [simulation](../src/hostile.js) and [armoury](../src/armoury.js) use the same map as the Kestrel. An enemy can fire only with current line of sight. A seeker can turn only with visibility. Each incoming segment stops at the first terrain or structure intersection. Against the pilot it uses relative motion and a spherical 12 m field. The hostile pool holds at most 32 live shots. Ordinary bolts cost 9 shield points and seekers cost 17. Remaining damage passes through to a 100-point hull. Guard absorbs incoming hits and blast damage, while terrain and structure collision rules are unchanged. A dead craft cannot launch another shot. Existing shots continue independently.

Player aim assistance covers 4° on stationary targets and 8° on moving ships with a short lead. Hunter requires a lock. All seven projectiles test relative motion against each live patrol shield for the full tick. A locked shot can miss. Incoming and outgoing motion uses straight segments between ticks. Shield hits count against the total shown on the HUD. Scavenged supplies are fly-through pickups.

## Reproduce

Run `bun test tests/hostile.test.js tests/freight.test.js tests/combat-replay.test.js`. The [patrol corpus](../scripts/patrol-corpus.js) launches 1,000 seeded free flights, checks independent grid samples and the entire box catalogue, then flies 15 preset and region combinations. Its final cases accept ordinary play losses, recording the reasons. The [offline browser flight](../scripts/smoke_hostile.py) uses keyboard and mouse events against the packaged edition. See [the evidence](../evidence/fv-003/) for exact scopes and open owner checks.
