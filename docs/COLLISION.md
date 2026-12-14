# Kestrel contact model

FV-002 keeps the 8 m vertical clearance beneath the ship's centre. It also protects the nose, fuselage, canopy, engines, fins and wings throughout a turn. A wing can hit a cliff even with plenty of clearance on the altimeter. A pilot can pass under the open spans of an arch or bridge.

The [historical configuration](FLIGHT-MODEL.md) uses the original centre test alone. The following rules apply to ruleset 2. See [hull.js](../src/hull.js) for geometry and [sim.js](../src/sim.js) for the movement response.

## Physical shapes

The Kestrel uses a union of 14 closed boxes in the rigid model's own coordinates, in metres. Each box rotates with the craft. The centre of flight is the model origin, +Y is up and −Z points along its nose. Rigid panels including the lights span approximately ±7.30 m across X, −0.98 to +3.00 m on Y and −8.35 to +5.97 m on Z. Exhaust ribbons and lens effects have no mass.

A [geometry test](../tests/hull.test.js) builds the actual model with canvas painting stubbed out. It splits each of the 1,804 rigid triangles into convex polygons along a set of local planes. Every polygon must fit inside at least one box. Convexity then covers the whole polygon, including the interior between its vertices. This argument would fail if the test checked each vertex against a different box.

For the reverse bound, the test divides the boxes into cells with sides of at most 0.5 m. For every cell, distance from its centre to a witness mesh vertex plus half its diagonal must be below 1.80 m. The triangle inequality bounds the distance of **every point** in the cell to the rigid mesh. These checks apply to the current model and require requalification after changes to geometry, scale or pose.

The land surface uses the same float32 knots and local X + Z diagonal as the near terrain mesh. Each triangle is solid from its surface downwards. Water and molten channels share the plane at zero metres. [Physical structures](../src/structures.js) consist of closed axis-aligned boxes. Rounded profiles may leave visible space inside their box corners. Architectural gaps are passable where the physical boxes leave room. Decorative effects, checkpoint rings and practice projections do not form walls.

## Sweeping a rotating frame

For a simulation step of 1/120 s, the centre follows the line between the initial position and the proposed position. The steering calculation determines the final quaternion. Between the two orientations, the physical path uses the shortest spherical interpolation (SLERP) of the normalised quaternions. For an exact half-turn the implementation follows the sign convention of Three.js SLERP. The intermediate yaw, pitch and roll products used to compute the endpoint do not define additional movements.

1. First check the original 8 m centre segment against the terrain. Find all triangle prisms and structure boxes overlapping a 9.3 m margin around the line. The terrain lookup uses the authoritative grid even for cells outside the current render set. A 256 m spatial index includes every bucket touched by each immutable structure box. Each frozen world array owns its index through a weak key. Small lists, mutable lists and long queries use direct iteration.
2. All box corners are within radius `R = 9.1 m` of the origin, which also bounds every interior point. Split a rotation of angle `θ` into `N = max(1, ceil(θ / 0.02))` equal intervals, at most 158. Freeze each interval's orientation at its midpoint. A rotating point moves at most `2 R sin(θ / (4 N))` from the corresponding midpoint orientation at the **same centre position**. This is the chord length for a rotation through half an interval.
3. Expand each midpoint box by that displacement plus 0.00001 m on every local face. The expanded box contains the rotating piece for the whole interval. Its maximum radius is below `9.1 + √3 × 0.09101 < 9.3 m`, validating the initial margin.
4. Sweep these fixed-orientation boxes continuously over their respective translation intervals. On a separating axis, each endpoint of a moving box's projection varies linearly in time. Solve the two inequalities for overlap with the obstacle projection and intersect the resulting time intervals. The tests include face normals of both solids and cross products of their edges. For a downward prism, the projection extends indefinitely in the direction of the projected downward edge. The sea needs just the vertical axis. Touching counts as contact. The first nonempty intersection over all piece and obstacle pairs competes with the centre test.

This is conservative continuous protection for the declared path in real arithmetic. In JavaScript it uses finite inputs, normalised orientations, double precision arithmetic and a small guard on the hull. It is tested within ±64 km horizontally, with scalar speeds 65–620 m/s and at most 5.167 m of translation per tick. There is no claim of a machine-checked floating-point proof.

## Earlier contacts and damage

The rotation approximation can add at most `(1 + √3) × 0.09101 < 0.249 m` relative to a true oriented box. This accounts for both the box expansion and the displacement back to the actual orientation at contact. Thus a hull contact can occur with up to 2.049 m between the rigid mesh and the **declared obstacle**. This bound excludes the independent centre clearance, artwork inside structure boxes and the small separation applied when stopping. A near miss can count as a collision. No equivalent bound in seconds holds for tangential motion.

Movement stops just before the conservative contact fraction. Orientation also stops at that fraction. A structure strike ends the flight. Hard terrain impacts exhaust the shield. A glancing scrape spends 34 shield points and tries an upward deflection. This secondary movement gets its own hull sweep. An obstructed rebound ends the flight. The flight-zone and ceiling limits apply to the centre.

Pulses and sight lines keep point geometry. The [shared obstacle query](../src/expedition.js) compares the terrain segment against a closed-slab intersection with the same structure boxes. A pulse must reach a target strictly before hitting an obstacle. Padding for the chase camera expands structure boxes along world axes and raises the terrain contact height. It does not change projectile geometry.

## Regression cases

Run `bun test tests/hull.test.js tests/sim.test.js`. At seed 49619, start at `[415, 105.84429408750573, 1780]` with identity orientation and fly one tick north at 620 m/s. The original centre query stays clear while the aft starboard wing sample ends 0.50 m below the rock. A [second vertex](../evidence/fv-002/fv001-wing-miss.json) 1.30 m further forward penetrates 2.043 m. The new hull reports contact at about 0.3973 of the tick. The tests also include a narrow ridge with clear endpoints on a chunk seam, a moving half-roll through a gantry, inverted dives, a grazing plate at each integer speed from 65 to 620 m/s, an independent corner calculation on 128 affine slopes, indexed ray comparisons and a barrier that stops both a pulse and the ship.

## FV-005D career airframes

The three original frames retain the same 14-box contact template, 9.1 m rotation radius, 9.3 m search margin and original camera offsets. Swift now carries a narrower wing and additional ventral ports. Atlas carries cargo pods and a lower tail. In both cases we fitted the new artwork to the historical template. The seven additional airframes use the same rotating sweep and independent centre clearance, with their own box unions in [fleet-geometry.js](../src/fleet-geometry.js).

Dimensions below measure the actual rigid meshes in local axes, excluding the exhaust effects. Values in metres are rounded for display. The simulation uses the unrounded radii.

| Airframe | Width × height × length | Rigid triangles | Boxes | Rotation radius |
|---|---:|---:|---:|---:|
| Kestrel 07 | 14.60 × 3.98 × 14.32 | 1804 | 14 | 9.10 |
| Swift | 12.75 × 3.98 × 14.32 | 1988 | 14 | 9.10 |
| Atlas | 14.60 × 3.25 × 14.32 | 2328 | 14 | 9.10 |
| Peregrine | 12.80 × 3.54 × 17.40 | 1442 | 18 | 10.25 |
| Nomad | 18.00 × 3.21 × 12.90 | 2440 | 24 | 9.64 |
| Vindicator | 16.40 × 4.44 × 16.71 | 2450 | 22 | 9.88 |
| Spectre | 20.24 × 2.14 × 10.62 | 1414 | 17 | 11.55 |
| Leviathan | 19.20 × 4.99 × 21.00 | 4156 | 28 | 12.05 |
| Wraith | 14.80 × 3.20 × 15.40 | 1536 | 21 | 10.21 |
| Sovereign | 22.60 × 5.78 × 19.60 | 3546 | 30 | 13.48 |

For each new design, the body and wings are lofted between sections. A box encloses each adjacent pair of sections. Additional boxes cover engines, fins, cockpit, ports and specialist components. The farthest corner of any box gives the rotation radius R. With the unchanged 0.02 radian maximum arc, the search margin is now `1.018 R + 0.0001` m on these seven frames. This exceeds `R + √3 × (2 R sin(0.005) + 0.00001)`. Terrain, fixed structures, moving mechanisms and rebound checks all use the selected hull. Incoming combat fire retains the arcade spherical target, with radius raised from 12 m to R only if R is greater.

Run `bun test tests/fleet-geometry.test.js tests/hull.test.js tests/shipyard-arsenal.test.js` to check the following.

- Every rigid triangle of a new design fits entirely within a single box. The historical template uses the clipping check described above. The fixture checks the artist's geometry directly, with canvas paint commands stubbed.
- The 0.9 m witness-cell test bounds the distance from the contact volume to a mesh vertex by 3.55 m on new frames and 2 m on the original family. The original, tighter Kestrel check also runs. Rotation conservatism on new frames adds less than 0.383 m for R below 14 m. A grazing pass can therefore report a hit in a visually open corner of a component box. These bounds exclude the separate centre clearance, incoming fire target and scenery artwork.
- All dealer hardpoints have distinct local anchors within 7 mm of a rigid triangle. The six Shipyard devices use these anchors, with an obstruction check from centre to port. Original devices preserve their historical shot origins.
- Tests compare full-speed contact against an independent thin-plate calculation at 800 m/s, upright and inverted. Mixed-turn cases place a point on a rotating box corner at a known time. Each sweep must register by that time.
- The default chase offset scales by R / 9.1 on the new frames. Projection checks cover rigid vertices at 16:9 and 48°, 62°, 95° and 110° vertical fields of view. They exclude camera effects, customised lab offsets and external obstructions. The separate dealer stand checks 24 yaw angles, with additional margin in the UI. Its shared offscreen renderer keeps one active inspection model. Closing the stand or changing the selection releases model resources. The fixture counts disposal events for all 15 model-owned geometries, materials and textures. It does not measure GPU memory reclamation.

An early coverage run found 28 exposed Swift triangles and 24 exposed Atlas triangles. The Swift tip extended behind the stepped aft envelope and the Atlas spar crossed the canard limit. We clipped the design by moving wing stations forward or inward. The original collision template remained unchanged.
