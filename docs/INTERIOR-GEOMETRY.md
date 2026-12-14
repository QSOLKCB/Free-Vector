# Excavation and collision

## What changes in the world

Ruleset 6 overlays five mountains on the existing 128 km Cinder Reach map. [The builder](../src/depths.js) takes the existing terrain instance and retains the same seed, region classifier, world coordinates and 40 m lattice. It leaves the old instance available to historical rulesets. Positions use metres, +Y up and −Z north. The existing Glasswing Bore is separate from the new Glasswing Network.

A heightfield alone cannot distinguish a roof from a floor. Each mountain therefore has a low, graded foundation and a set of explicit closed rock solids above it. Passage space is removed **when building the solids**. Collision queries never ignore terrain simply because a pilot, projectile or target is classified as underground.

| Local X and Z extent in metres | Change to the old terrain knots |
| --- | --- |
| ±2,400 by ±3,600 | Bed beneath the rock. At least 80 m inside the edge its height is capped at 30 m |
| ±3,360 by ±4,560 | Collar with a tapered shoulder blending back to the landscape |
| ±960 by ±6,100 | Graded south and north approaches |
| Glasswing west only, X from −4,680 to 0 and Z within 960 of +800 | Graded approach to the freight siding |

These are overlapping limits measured from each [facility centre](PORTALS.md). The two outer approach strips taper to zero correction. Where site masks intersect, the first site in catalogue order owns the knot. Outside the masks the original knot is returned unchanged. As before, interpolation extends a modified knot's influence to its incident triangles. The physical sea stays at Y = 0. The chart and freight planner conservatively reserve Y = 2,240 above the rock and exterior pylons. That bound is **not** the physical surface. The downward clearance display checks both the graded height and a vertical ray against the actual solid list.

The triangle split, barycentric ground evaluation and continuous surface sweep all use the same [surface constructor](../src/terrain.js). Overflight, passage flight and approach flight query that terrain plus the boxes. Using terrain height alone misses the roof. Using chart height alone fills the passages.

## Building the solid set

Each named room is a rectangular air volume. A graph defines junctions, portal approaches, vertical links and inclined passages. The curves use ten stepped sections along each half of a smooth lateral and vertical dogleg. Diagonal branches enclose eight sub-chords with a margin on each side. Axis-aligned passages take one section. These are faceted corridors with real corners. The visible wall and the collision wall have the same steps.

The builder clips the air boxes to a 4,800 × 7,200 m footprint. For each slab between consecutive Z faces, split X where an active air box starts or ends. In each open XZ rectangle, membership of a vertical line in the air boxes is constant. Merge its sorted vertical air intervals and emit their complement between −80 and 1,640 m. Join matching adjacent solids horizontally and add 400 m wide summit terraces. Shared solid faces are closed. The overlapping air boxes open the intersections without a second partition wall. Full-height ribs, equipment and mouth supports from [girders](../src/girders.js) add separate solids.

The layout seed mixes the world seed with the site's coordinates. The generator advances a local 32-bit linear congruential sequence for the bend, shaft offset, upper level, secret room and skyline. The five secondary routes are authored independently.

| Facility | Distinct connection |
| --- | --- |
| Glasswing Network | West freight portal and siding with separate links to the hub and transfer vault |
| Helix Deepworks | Prototype bays and elevated registry route from intake to Sentinel hall |
| Inferno Complex | Climb to the upper condenser, descend through the steam well and rejoin the outflow |
| Blackglass Excavation | A low mine at Y = 410 and a rising drift to the separator |
| The Silent Reservoir | A broad flood basin and weir bypass leading back to the outflow |

All sites also have a lower lift, a vertical shaft, a hidden upper room and a descending bypass. With the same seed and runtime, entering from a different direction creates the same rooms. The immutable catalogue is cached for one terrain instance and seed. A restart creates independent machine and combat state. Generation rejects an open cap, unregistered flank opening, disconnected node or static graph edge obstructed at 90 m padding. No regeneration loop substitutes a different seed. Breadth-first routing breaks equal-length ties by edge order. The upper route from the hub deliberately prefers the lift over backtracking through the arena.

## Space for the Kestrel

The FV-004B steering fixture measured the first keyboard turn reaching 90 degrees, starting from neutral axes. Forward and lateral travel are in metres.

| Initial speed | Yaw forward | Yaw lateral | Pitch forward | Pitch vertical |
| --- | ---: | ---: | ---: | ---: |
| 65 m/s | 38.8 | 36.9 | 35.2 | 33.0 |
| 155 m/s | 92.6 | 87.9 | 84.0 | 78.6 |
| 330 m/s | 197.0 | 187.1 | 178.7 | 167.3 |
| 620 m/s | 370.2 | 351.5 | 335.8 | 314.4 |
| 800 m/s | 475.5 | 451.5 | 431.3 | 403.8 |

The fixture resets speed at the beginning of each tick to isolate steering. The 800 m/s case includes the controller's braking within each tick. This is a clearance reference, not an assertion of sustainable underground speed. At full keyboard input the nominal steady yaw radius is speed divided by 1.8 rad/s. That alone underestimates travel during input ramp-up.

The through lane is 480 m wide and 400 m high before equipment. The seeded dogleg preserves a straight line down the centre at Y = 560. The hub is 1,000 × 650 × 900 m and the combat hall 1,760 × 900 × 1,640 m before supports. The 620 m/s quarter turn needs most of a hub half-span. Reduce throttle before taking a branch or reversing course. At 155 m/s the yaw travel fits well inside the 185 m lateral and 175 m vertical half-spans of a branch. A 90 m static graph sweep certifies clearance along a straight edge, not an arbitrary turn between edges. A pilot still needs to line up, avoid machinery and open any security shutter.

## Time-dependent contact

[The existing hull model](COLLISION.md) bounds the Kestrel in every orientation. Its continuous separating-axis tests subdivide rotation and pad the midpoint pose conservatively. At 800 m/s a craft moves about 6.67 m per tick. The tests cover the whole motion segment, including between end poses. Static ray contact uses closed slab intersection.

Each rigid [machine leaf](../src/machines.js) stores tick-end bounds, displacement Δ and a permanent travel envelope. The 256 m spatial buckets index the envelope. At tick fraction t the leaf's box is the end box shifted by −(1−t)Δ. For a world path from A to B, solving against the end box therefore uses start A+Δ and end B. [Hull and point contact](../src/hull.js) apply this transformation to the translating leaf only. Rendering reads the actual end pose. This derivation assumes rigid linear translation during each tick. It does not qualify a spinning or deforming collider.

Camera, visibility and padded navigation queries use the containing box of the two leaf poses. A sightline may remain blocked for part of one extra tick as a shutter opens. The clearance instrument can likewise see the prior leaf footprint. This conservative choice avoids a clear sightline through an occupied portion of the swept region. The index is attached to the frozen solid array via a weak key. Removing a destructible shutter produces a new array and thus a new index.

## Evidence and its limits

Run `bun test tests/depths.test.js` for surface, static overlap, branch, portal, high-speed hull, projectile and moving-leaf checks. Run `bun scripts/depths.js` for seeds 0 through 999. The script checks static graph links against the surface, verifies atlas site heights and compares production point contact to a second calculation. The reference splits each segment at every possible air-box or pier face, classifies the open intervals and reports the first blocked interval. It uses neither the production rock decomposition nor the slab algorithm. The comparison covers non-tangent chords inside the mountain below its cap. Closed endpoint and exact plane cases have explicit unit tests.

The trace digest covers seed, facility ID, generated nodes, static boxes and paired query results. The report retains failing seeds and exits nonzero on any failure. These finite checks do not prove every possible input, airborne manoeuvre, hazard phase or framerate. Mission flights, resource endurance and owner handling review are separate checks.

### Optional route flight check

[The turn pilot](../scripts/depth-turns.js) rounds each corner with a 110 m radius circular arc in the plane of the two adjoining edges. For turn angle θ the two tangent points are each 110 tan(θ/2) metres from the junction. If adjacent turns would consume the same length of a segment, the fixture fails. The controller samples the rounded route at 155 m/s, transforms the desired direction into the current craft frame and issues mouse deltas rounded to 0.002 radians. It never overwrites the simulated position, attitude or speed.

[Ten recorded flights](../evidence/fv-005/depth-turns.json) traversed the lift and the regional side route at every facility on seed 49619. All crossed both portals and kept full shields with machinery active. The largest path error was under 0.0042 m. The peak combined mouse command reached 1.935 rad/s. Keyboard steering has a ramp and separate axis limits. These flights demonstrate one attainable path with frequent precision mouse corrections in peaceful manual flight. They do not establish the same tracking accuracy for a human pilot, a keyboard, assisted steering, hostiles or a high-speed turn. Slowing early is particularly important at the freight depot and reservoir weir where the local route changes heading by over 120 degrees.
