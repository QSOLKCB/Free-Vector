# Squadrons and civilian rescue

The Kestrel still flies under its existing 120 Hz controls. Ruleset 4 adds a second set of decisions for traffic in [squadron.js](../src/squadron.js). Ruleset 3 still calls its original patrol code.

## How to read a fight

| Ship | Behaviour |
| --- | --- |
| Wisp | Signals the patrol, makes a short pass and breaks sharply outwards. |
| Razor | Accelerates through the formation at up to 364 m/s. It cuts past the target and opens space before the next run. |
| Anvil | Holds a broad orbit and sends slower, turning projectiles across it. |
| Warden | Alternates one seeker with two bolts. At half durability it tightens the orbit and shortens the pause between shots. |
| Union Skua | Uses its assigned flight profile to counter Dominion aircraft. Escorts break off pursuit to return to the freighter. |
| Union transport | Follows its route under escort. A distressed pilot can hold position until the rescue releases the flight. |

A Dominion raid favours the transport. Crossing the incoming fire can save that ship. Union aircraft can finish a hostile independently, clearing a required contact without claiming a personal kill for the player. Clearing Dominion aircraft leaves the pilot responsible for ground objectives.

## Formation and visibility

- Every twelve simulation ticks each flight selects the lowest live slot as leader. Wingmen take alternating stations behind it. They separate on approach, stagger their first shots by slot and steer clear of nearby traffic. Escorts beyond 1,550 m of their charge break off to regroup.
- Sensors use the selected encounter preset and the same terrain and structure checks as the player. A squadmate within 1,350 m can relay a direct sighting over one hop. The receiver remembers the last reported position for up to 180 ticks plus the interval until the next decision. Firing requires the shooter's own current line of sight. After both direct and relayed sightings end, the remembered position stays fixed.
- Damaged fighters can retreat once to regain distance. A Dominion scout or damaged wing can request reinforcements in Free Flight. Only the director admits new flights. Spawn registration limits active aircraft to twelve Dominion and eight Union craft, including the rescue transports. Each request checks the terrain, structures and nearby aircraft before admission. A rejected request contributes no objective.
- Each decision uses the same start-of-tick positions. A conservative terrain envelope and swept structure tests check every proposed step. Soft separation lets a transport keep right of way. Close passes do not cause ship-to-ship collision damage. There is no guarantee of rigid separation during a crossing.
- The 32 shared projectile slots include friendly fire against Dominion aircraft, hostile fire against Union craft and incoming shots against the player. Every segment, including the final tick, tests relative movement against opposing contact spheres. Terrain and static geometry win ties. Shots in flight can still arrive after their source has fallen. A destroyed ship cannot make a new decision or fire another shot.

## Reinforcements in Survival and Custom Battle

Each new wave first tries the pilot's heading. Near a corner or the ceiling, several slots can converge. If even one required craft cannot fit, the whole formation tries a level approach from inside the map. Both attempts check the same terrain, structure and aircraft clearances as normal flight.

If both fail, the director tries again after 120 ticks. Until the whole wave fits, the previous roster, encounter records, flight serial, wave number and objective counts stay intact. The pilot hears a warning only when the wave arrives. The clock in timed survival continues to run.

## Arrival contract

An active transport carries ship, cargo, origin and destination identifiers. Its shield contributes to total durability. Overflow removes hull. Every leg must come within 150 m of its waypoint with unobstructed sight to that waypoint. The game checks progress after due explosions and all player and squadron projectiles resolve for the tick. Only survivors can advance a leg or issue an arrival event. This applies to Canyon Pursuit runners as well as transports. Destroying the final runner at the exit starts normal victory settlement. A live runner crossing the same boundary ends the pursuit in defeat. Missions decide separately whether the player also met their escort or rescue conditions.

Only explicitly dispatched ships take part in these battles. The existing Union timetable continues to supply background freight in combat-enabled Free Flight. Its timetable has no damage, delivery or reward events. No career, commodity or account balance is updated by a flight.

Run `bun test tests/squadron.test.js tests/living.test.js` for focused checks of formation command, one-hop visibility, retreat, convoy survival, obstacle clearance, arrival settlement, pursuit and active limits.

The route checks use twelve explicit seeds, including zero and the largest unsigned 32-bit value. Both runners fly every authored leg with the movement layer isolated so that the first escape cannot terminate the slower runner's test. A separate live sortie follows the Rift without firing and verifies failure by escape. The two cargo tests use ordinary secondary input under the flight clock and stop at mission completion or the Story signal phase. A second geometric check uses the exact terrain triangle sweep with vertical clearance and padded structure bounds.
