# The Ascension · v0.6.1

The altitude gauge now connects two places you can land. Pick a fight on the way up, follow a damaged contact into space or fly right past the station to look for the research pod. Turn back at any time. The pilot keeps flying until a collision, an excursion beyond the surveyed area, or a physical docking.

[Fly the route](SPACEFLIGHT.md) · [Owner review](../evidence/fv-006a/README.md) · [Sources](ASCENSION-SOURCES.md)

## What changed in flight

The previous 12 km ceiling made the first complete climb impossible. The [baseline routes](../evidence/fv-006a/baseline-climb.json) record the original exits. Ordinary Free Flight, existing scenario starts and historical career command streams keep their old limits. Independent Pilot opts into `ascension:true` on v3 launches with room to save the trip. Free Flight also offers a separate two-leg practice flight with a temporary pilot. Both reuse the same career flight path and 120 Hz loop.

| Altitude above datum | Gameplay |
| --- | --- |
| Through 12 km | Selected FV-004 or Classic Atmospheric speed law. Cloud deck at 2.3–3.5 km, upper air from 5.2 km. Existing throttle, steering and combat controls. |
| 12–16 km | Near space. Ease the speed limits using a cubic with zero derivative at both ends. The ship still accelerates or brakes under its usual rate limits. The hub route crosses a survey probe at 14 km. |
| 16–30 km | Local orbit. Cruise limit 490 m/s times fitted cruise, capped at 610. Boost limit 740 m/s times fitted boost, capped at 800. A staffed outpost at 18.5 km provides a physical destination. |
| Returning | Turn back towards a surface gate. The same blend runs in reverse. The chart and HUD retain the selected destination. Fuel, pending rewards, hull, shield, active threats, cooldowns and ammunition continue to evolve in the same flight. |

All ten current hulls have explicit local admission. The starter Kestrel needs no conversion purchase. The controller profile and normalization pipeline never switch in flight. Thrust follows the nose. There is no coast toggle, gravitational orbit, fuel tax or re-entry heat minigame. A booked surface job keeps its destination and proof conditions if the pilot climbs away. Complete the job or end it at the surface before using orbital service.

## Where the worlds end

Each world has one 128 × 128 km surveyed patch. The supported flight volume lies above its terrain and excavations, inside the original horizontal limits and below 30 km. The curved limb and distant world beyond the chart are visual context. Watch the warnings and turn back. An excursion ends the sortie at the boundary. An abandoned or failed flight returns the pilot to the previous checkpoint. A missed gate leaves room for another pass.

[Survey frames](COORDINATE-FRAMES.md) provide reversible descriptions of the planet-fixed position, orientation, motion and surrounding scene. The patch owns the physical state at all heights. Survey fixes locate the outposts, and local coordinates derived from those fixes feed the shared docking, drawing and collision data. No second authority integrates rounded copies. Keeping a fixed origin within this bounded volume avoids moving terrain meshes and re-quantising contact geometry. The change in propulsion above 12 km is an intentional environmental rule outside the frame-equivalence claim.

## A flight worth bringing home

Every hub points through a limb probe to its outpost. The other ports have their own approach angles. All gates have reversible centre-crossing checks. The central gap is 710 m wide. Avoid the habitats, masts and solar arrays, which share the same 17 physical boxes across display, swept hull tests, visibility and projectile queries. The service disk has a 240 m radius. A chart selection changes a bearing, never the plane or the admission check.

| World | Service gate | Additional survey targets |
| --- | --- | --- |
| Cinder Reach | Beacon Nine | Limb probe, derelict and research pod |
| Iskra | Polar Halo | Independent frozen-world set |
| Vesper | Amethyst Crown | Independent crystal-world set |
| Aurelia | Daybreak | Independent twin-sun set |
| Pelagos | High Tide | Independent ocean-world set |
| Brimstone | Kiln Halo | Independent volcanic-world set |
| Noctis | Midnight Watch | Independent twilight set |

Each set uses the same spatial pattern relative to the local outpost. Its three identities include the world. The western wreck and eastern research pod reward a detour. Every pod holds a different specialist fitting. Live [pickets and escorts](ORBITAL-ACTIVITY.md) patrol the perimeter. Ordinary wrecks come from combat. A destroyed ship, recovered wreck or logged probe cannot be re-created by dipping through the flight boundary.

[Career receipts](CAREER-COMPATIBILITY.md) extend the v3 flight action with an explicit outpost identity at orbital docking. The linked hub funds service and settlement. There is no new treasury. No outer-world stock simulation runs per flight tick. The existing commercial day advances through normal settlement. At an orbital checkpoint, descend to a surface station to access markets, hangars, freight or interplanetary carriers. Keep an export before upgrading.

## Qualification and scope

- [Flight trials](ASCENSION-TRIALS.md) cover direct routes, contact, interruption, synthetic control input and sustained flight. [Frame trials](COORDINATE-FRAMES.md) use independent forward calculations as well as round trips. The rational reference and the game use different representations.
- [Rendering and sound](ORBITAL-VIEW.md) cover the survey texture, lighting, resource lifetime and terrain restoration. Only the current planet is active. Visual quality does not choose the governor, contacts, traffic or mission state.
- The [evidence](../evidence/fv-006a/README.md) distinguishes automated flights from owner assessment. Software rendering cannot establish performance on a dedicated GPU.
- FV-006B can give more ports independent service and freight accounts. A future system frame would need explicit units, epoch and origin motion for each planet. A transfer today is a paid surface transaction. This release implements neither scaled interplanetary distances nor global exploration.
