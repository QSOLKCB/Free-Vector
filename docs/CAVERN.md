# Glasswing Bore

Choose **Expeditions → Glasswing Bore**. Launch facing north, hold the nose level at 300 m above sea level and keep the amber gates centred. The first shaft has blue guide lights. The wider crystal gallery has glowing mineral seams. Green lights mark the way out. Cross the seventh gate in open air. Use W to increase throttle, Shift to boost and V to switch to cockpit view. A strike on the structure ends the run.

This FV-004B experiment tests a continuous flight through a solid enclosure in the Great Rift. It adds a rock and industrial shell *above* the existing valley floor for this expedition only. The original Sealed Bore 07 stays closed. Excavation beneath the terrain surface, branching and curved passages, moving hazards and underground encounters remain future work for FV-005.

## Geometry

Coordinates are world metres. North decreases Z. The flight line runs from (0, 300, 2660) to (0, 300, −2150). There are no portals that relocate the ship, changes of scene or steering aids. Both ends are physically open. Only northbound crossings of the next gate count.

| Section | Z interval | Interior width | Floor to ceiling |
|---|---|---:|---:|
| Intake | 1600 to 560 | 224 m | 204 to 396 m |
| Crystal gallery | 560 to −560 | 616 m | 126 to 566 m |
| Spillway | −560 to −1600 | 224 m | 204 to 396 m |

These dimensions describe the structural shell before fittings. Adjacent shells meet on closed planes at Z = ±560. The smaller bores' side walls, lower slabs and upper slabs seal the shoulders of the gallery. The frames, overhead lights, guide rails and mineral columns extend inward and also block movement. The nearest solid lies 76 m from the flight line. The 66 m gate radius plus the 9.3 m hull broad-phase radius fits inside that clearance. This ensures a straight path through every gate, including during rolls. Steering wide between gates can still hit a wall.

At the central Rift the original valley function caps every terrain knot under the traversable interior at 103 m. The 40 m grid puts the gallery's outermost supporting knots at X = ±320 m, inside the valley cap. Triangle interpolation cannot exceed the highest knot. The gallery floor at 126 m therefore clears terrain by at least 23 m.

## Physics and rendering

The site ID is `glasswing-v1`. The first launch builds a fixed assembly of 626 immutable axis-aligned solids. Each sortie gets new site and collision lists that append this assembly without changing the shared world. The same solids feed ship sweeps, Pulse segments, line-of-sight queries and one disposable mesh with 7,512 triangles. The mesh uses all eight corners of each box with no bevel or vertex motion. Lights and mineral patterns use the existing local settlement shader. Rendering distance and quality settings never change collision. The HUD terrain clearance and atmospheric speed curve reference the original height field, so use the gates and lights to judge clearance inside.

Run `bun test tests/cavern.test.js tests/structures.test.js`. The checks include both handling profiles under boost and continuous roll, 72 independent Three.js ray intersections, direct inspection of the mesh corners, four-sided collision probes at the section boundaries, a Pulse blocked by the roof, ship impact, site disposal and isolation from historical modes. They cover this specific axis-aligned construction. Future curved geometry will need its own collision and clearance proof.
