# Cinder Reach

Cinder Reach is one north-up coordinate system with a 128 km × 128 km flight zone. Positive X is east, positive Z is south and Y is altitude in metres. The cockpit, map and avoidance systems use the same coordinates. Flying from one region to another needs no transition or loading screen. A departure choice sets the initial condition for a new flight.

## Geography for pilots

| Region | Landmark to look for | Terrain |
| --- | --- | --- |
| Great Rift | Needle Arch along the river north of the training range | A winding fault, branches and river channels between sandstone towers |
| Ashlands | Ember Wells, north-west | Clinker ridges, cone fields, crater rims and animated molten channels |
| Iron Plateau | Courier Deck, north-east | Terraces cut by a freight route, power works, tanks and an elevated crossing |
| Glass Desert | Opal Teeth, south-east | Rippling dunes, scattered impacts, gem outcrops and the great crater centred at (14 km, 14 km) |
| Verdant Basin | Veil Falls, south-west | Lakes, planted terraces and a lagoon beneath the cascades |

The rift crosses the entire planet sector. Bands around the fault and across the low latitudes mix the adjacent terrain functions. The material recipe uses the same four continuous fractions, with the remainder assigned to sandstone. The regional name follows the largest fraction. Labels can switch while the ground is still blending. Low areas reflect a sky approximation, with the same Y=0 collision plane beneath lava and water. The lava crust and light, moss bands and sand ripples are surface effects. There is no fluid dynamics, heat damage or underground access.

## Authority and placement

[Terrain](../src/terrain.js) evaluates seed and integer lattice coordinates. The 40 m cell spacing and triangle diagonals are unchanged from First Flight. The legacy field remains available through `createTerrain(seed)`. The expanded `createWorld(seed, extent)` uses an extent of 64,000 m in either direction or 32,000 m in the smaller experimental configuration. These corners contain different terrain. Enlarging the bounds adds new sectors at the same spatial frequency. In the central training corridor the original elevation function is retained, including the slope that exposed the wing-tip gap. The [geography tests](../tests/geography.test.js) compare this field against the original sampler.

The [atlas](../src/atlas.js) locates named installations and courses. Additional sectors use independent seed and coordinate hashes. Site names and identifiers survive visitation in any order. At the default seed the smaller zone contains 88 sites and the larger contains 296. The local terrain work is indexed by chunk, in atlas order. It grades foundations, clears launch approaches, cuts the race channels and places a lagoon at the falls. Each influence fades before its indexing limit. Arch shoulders leave an open span. The freight course follows graded benches with a 580 m ceiling on the centreline and the river run stays at or below 103 m. A named gate is still an objective the pilot must cross. The geography tests sample the centre and both sides of each course, while mission and collision checks cover the actual flight and structures.

A knot is rounded once to binary32. Rendering, collision, terrain height and projectile sweeps share the resulting surface. The overview map queries a rounded, uncached knot for each sample to avoid replacing the flight cache. A map pixel is a navigation aid, never a clearance query. The physics surface uses full-resolution barycentric interpolation and segment traversal, with the same Y=0 reference plane throughout the world.

Each world owns a 32 × 32 table of patches of 32 × 32 knots. Both signed coordinates must match before a slot can be reused. On a collision the old values are invalidated and the array is recycled. A missing knot, including one outside the visible window, is calculated synchronously. The 4 MiB bound covers the float arrays. The index, atlas and JavaScript object overhead are additional. The camera, graphics quality and population order can affect cache hit rates but have no influence on the value of a knot. The collision service has no renderer dependency.

World coordinates stay in JavaScript numbers. All 40 m grid coordinates through the outer apron are exactly representable as binary32. The largest spacing below 65,536 m is 1/256 m. Across one million subcell coordinate samples, the largest single-value conversion error was about 1.95 mm. This is a bound on position conversion, not on a complete GPU transform or depth buffer. At this size the coordinate precision test supports retaining the existing origin.

## Rendering and streaming

[Landscape](../src/landscape.js) maintains an active square centred on the camera tile. High face counts in the following table describe the full resident bed. The water pass can reuse the same buffers. Actual issued triangles and draw calls depend on the frustum and visible water.

| Preset | Active tiles | Inner exact tiles | Distant tiles | Bed triangles | Active array bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Retro | 81 | 25 | 56 | 90,176 | 2,958,000 |
| Classic | 121 | 25 | 96 | 118,016 | 3,918,000 |
| High | 169 | 49 | 120 | 183,872 | 6,043,440 |
| Ultra | 225 | 81 | 144 | 266,112 | 8,685,360 |

All geometry inside the inner square uses every knot, with at least 2,560 m of full detail in any horizontal direction from the camera. Distant tiles use two-cell steps internally, preserving every outer edge knot and joining the border with triangle fans. A distant tile contains 413 vertices and 696 triangles. A near tile has 1,089 vertices and 2,048 triangles. Every common edge keeps the same normal, horizon, material weights and position. The distant interior is an approximation. Minor ridges and shorelines can change silhouette on promotion. The bed and water use the renderer’s standard bounding-sphere frustum test with separate sphere centres for water.

The renderer projects velocity 1.75 seconds ahead. One anticipated tile per frame may be built off scene, up to 48 total. This includes changes in detail level. Straight High flight normally needs 27 preparations per border. An abrupt turn or delayed frame can leave the prediction incomplete. At a transition, all remaining tiles are built synchronously before drawing. Wrong predictions cost work or a slower frame, without opening an empty tile. Replaced and abandoned meshes release their geometry. Active and staged sets are both cleared at teardown. The counters report typed array bytes, not total driver memory.

## Reproduction

Run these commands at the project root in Bun 1.4.5.

```sh
bun test tests/terrain.test.js tests/geography.test.js
bun scripts/world-corpus.js > /tmp/fv-geography.json
cmp /tmp/fv-geography.json evidence/fv-002/geography.json
```

The [corpus receipt](../evidence/fv-002/geography.json) covers 1,000 seeds split between the two bounds. It compares tiled generation in reverse order, forces a slot conflict and regenerates each patch. The digest covers each forward pair of native float32 position buffers followed by the UTF-8 JSON of that seed’s sites, in order. Checks compare 1,000 full-boost boundary segments against explicit ray intersections with both triangle grids and the zero plane. This is a point-query oracle for terrain. Airframe tests have a separate scope. The receipt targets the recorded Bun/Linux x64 runtime. No cross-engine bitwise guarantee is made.
