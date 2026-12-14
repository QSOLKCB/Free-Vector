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
