# Flying the seven surfaces

The [station guide](PLANETARY-NAVIGATION.md) explains carrier travel. Local flight uses metres east (+X), altitude (+Y) and metres south (+Z). On each new world you can fly to the underground worksite below. Descend above its **south approach** and head north at 560 m. Hold the centre through the moving machinery. The tunnel opens into a hub with a survey cache and a branch to the upper levels. Follow the spine north to return to daylight.

| World | Look for | Subterranean site | South approach X, Z (m) |
| --- | --- | --- | --- |
| Iskra | Glacial trenches separated by steep, folded snow ridges | Polaris Cryolab | −20,400, −6,200 |
| Vesper | Twin winding canyons, pillars, quartz and stone arches | The Hollow Crown | 20,000, 17,720 |
| Aurelia | Parallel dunes below two tiers of sunlit mesas | Dawn Line, also accessible from the west | 21,600, −6,360 |
| Pelagos | Three steep volcanic islands between Tidemark and Kelp Clinic | Tideglass Grotto | −21,400, 16,200 |
| Brimstone | Volcanic cones, broken basalt shelves and rivers of lava | Red Furnace | −22,000, −2,600 |
| Noctis | Impact bowls with raised rims and central rebounds | Null Observatory | 21,200, 11,400 |

Survey in open flight. A successful dock records the discovery. On Brimstone the sea plane is lava. The warning starts at 260 m above lava and the damage threshold is 85 m. Climb or cross onto solid ground before one second of continuous exposure. Cinder Reach retains the [original five excavations](UNDERWORLD.md), routes and commercial districts.

## Generation and collision

A flight selects one 128 km square. Each surface generation has an identity in `src/worlds.js`. For remote terrain, the unsigned pilot seed XOR the world's fixed salt feeds the elevation function, sector layout and excavation. The pilot seed stays unchanged in the journal. Cinder Reach follows its original sampling and route masks. The atlas cache key includes world ID, seed and extent. The excavation cache follows the identity of the base terrain. All seven surfaces use the original 40 m knot grid, two triangles per cell, zero-height sea and continuous sweep. Render quality cannot alter the knots. A 32 × 32 cache of 32 × 32 binary32 knots holds at most 4 MiB of height values per base surface.

Each new surface has its own height function and industry mix. The worlds share a five-region partition for map and encounter selection. Sector placement hashes integer coordinates independently of generation order. Local ports, nearby works and excavation approaches are reserved before admitting other landmarks. The 7,200 m sectors allow at most 2,000 m of centre displacement on each axis. A minimum 3,200 m separates adjacent sector centres. A separate distance check protects the 990 m grading radii of the fixed sites.

New raw heights are capped at 1,780 m. Closed underground structures and their solid caps reuse the established excavation families. The facility's internal region key selects its topology and machinery, while surface position determines the local map district. The highest cap bound is 2,240 m. The new ports share an altitude of 2,700 m. The player can descend to explore, then return to a local ring on either side of its plane. The concourse samples the base terrain and marks the excavation separately. The flight chart uses the graded surface.

Two visible civilian services follow the local ports in opposite directions. Freight uses the existing quadratic path and terrain-clearance calculation. It has no authority over station inventories. Regional patrol leaders favour reconnaissance on Iskra and Pelagos, interceptors on Vesper and Noctis, a mixed response on Aurelia and heavy formations on Brimstone. The upper-atmosphere formation, pressure caps, recovery and dispatch timers remain shared. Peaceful flight skips hostiles.

## Verification

Run `bun test tests/planetary-geography.test.js` to compare all seven definitions with the **same effective terrain seed**, switch worlds without changing the pilot seed, check tunnel and settlement clearances, and exercise actual career launches.

Run `bun scripts/verify_worlds.js` for the [geometry receipt](../evidence/fv-006/geography.json). Each of 144 cases per world builds the atlas, static solids and excavation, sweeps all directed station lanes with 20 m padding, checks the portal links with 90 m padding and compares order, seams and eviction. One 800 m/s step per case crosses an outer sector seam. The independent reference ray intersects the triangles and sea plane directly. The terminal digest covers the two sampled chunks, site list and contact fraction per case in order. It excludes timings.

The 1 km profile samples the same coordinates and pilot seed 49619 on each base surface. Its sea percentage counts samples at zero height and includes ice and molten rock where applicable. Neither this profile nor a finite set of rays proves clearance for every seed. Atlas timing includes placement, structures and static excavation. The two-tile clock covers generating neighbouring position buffers. Maximum resident memory is for the entire Bun process, including the oracle and garbage collection. Browser frame times and physical GPU performance require separate measurements.
