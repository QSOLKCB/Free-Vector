# Orbital geography and clearance

## Flying the arc

Use the original relay as a landmark. Look north for the two illuminated transport apertures. The western route leads to a commercial exchange with a skyline of terraced passenger decks. The eastern route leads to a drydock with an overhead crane and twin repair slips. A third lane links these two facilities directly. Follow the lights on your chosen bearing. Leave room to fly the final 2.5 km after lane release. The station gate, marked by the instrumented service ring, is a separate physical crossing.

The two long lanes skirt a field of 64 fragmented rocks. The gap down its middle is a useful approach to a lost hauler. The recorder floats below the broken cargo frame at 23.5 km. Keep the bulk of the wreck overhead. East of the field, bring speed down to 500 m/s or less and pass through the survey point below the dark telescope. Each of these signals has a separate identity on each world.

| World | Commercial exchange | Shipyard | Field |
| --- | --- | --- | --- |
| Cinder Reach | Meridian Exchange | Sawtooth Yards | Knifepoint |
| Iskra | Frostline Exchange | Glacier Works | Blue Moraine |
| Vesper | Iris Exchange | Quartz Docks | Prism Drift |
| Aurelia | Solstice Exchange | Corona Forge | Daybreak Shoals |
| Pelagos | Atoll Exchange | Reef Shipworks | Tidal Reach |
| Brimstone | Cinderblock Exchange | Mantle Foundry | Ashfall |
| Noctis | Eclipse Exchange | Umbra Yards | Black Mirror |

## Local coordinates

[Ascension survey frames](COORDINATE-FRAMES.md) still express a bounded east, up, south patch in metres. All operations remain below the existing 30 km ceiling. The following offsets use the original 18.5 km relay gate as origin.

| Feature | East (m) | Up (m) | South (m) |
| --- | ---: | ---: | ---: |
| Exchange | −5,600 | 5,000 | −34,000 |
| Yard | 5,600 | 5,000 | −34,000 |
| Field centre and lost hauler recorder | 0 | 5,000 | −19,400 |
| Telescope survey | 8,420 | 3,900 | −22,220 |

The two new gate planes use the normalized vectors (±0.55, 0.38, −1), with a negative east component at the exchange. Each gate is a disk of radius 240 m. The longer chords measure 34,818.96 m between station centres. The lateral chord measures 11,200 m. Trimming 2,500 m at either end gives two 29,818.96 m lanes and one 6,200 m lane. Each lane has a 180 m entry radius. Both directions refer to the same ID and the same two authoritative positions.

The chart owns fixed gates, approach geometry, sites and lane endpoints. Seeded field generation uses 16 longitudinal cells per bank and two height strata. Each body has five overlapping solid boxes with stepped facets. Its radius encloses the corners for coarse queries. Final movement and shot tests use the individual boxes. A frozen chart and one recent seeded layout per world bound the cache. An active flight retains its own immutable layout even if another seed replaces the cache entry.

## Rendering and simulation

The station gantries, habitats, photovoltaic wings, antennas, telescopes, derelict structures and rock faces all use the same boxes as the spatial index. The network builds eight instanced batches, one light-point batch and one mesh for projected lanes. Four of the instanced batches cover the asteroid belt in independently culled sections. Materials add surface seams, signal lighting and mineral veins. Lane projections, gate arrows and light halos have no physical mass. Disposing the flight releases the batches and their materials while retaining the renderer's shared glow texture. Geometry visibility has no bearing on physical admission or account settlement.

## Qualification

Run the following from the repository root.

```sh
bun test tests/orbital-layout.test.js tests/orbit-view.test.js
bun scripts/orbital-survey.js --metrics survey.json --cost survey-cost.json
```

- [Candidate survey](../evidence/fv-006b/survey.json) covers 1,008 layouts. Each of 42 oriented routes gets 24 steering fixtures. The fixture uses actual lane entry, steering, interruption and exit rules. It supplies a constant 800 m/s translation at 120 Hz. Separate [integrated flights](../evidence/fv-006b/lanes.json) exercise the complete game.
- A separate segment versus box calculation finds the first overlap under uniform box expansion. It projects on three box normals and three segment cross edge axes. Every expanded half-width adds the expansion times the sum of the absolute axis components. The maximum positive projection gap divided by that sum gives the minimum expansion in metres. A stationary axis with zero norm contributes no constraint. Production interval sweeps independently check the declared clearances.
- For each of 1,008 impacts the fixture flies an axis-aligned ship across an asteroid face. The leading occupied planes give a one-dimensional time of contact, including the collision solver's 0.00001 m static padding. A second query sends a point entirely through the same body in one segment. Terrain, frame and full flight tests provide complementary coverage.
- The forward survey uses independent high precision meridian constants from the Ascension test. Maximum permitted Euclidean error is 1e−7 m for position and 1e−9 m/s for velocity. Contact fraction tolerance is 1e−8. Vesper still maps 12,000 m back to 11,999.99999999997 m in the retained example. Patch coordinates alone own the threshold decision.
- [Timing sample](../evidence/fv-006b/survey-cost.json) reports in-process wall clock timings including garbage collection. The uncached contact sample builds the index for the new orbital boxes. The clear sample reuses it. These measurements cover a synthetic Bun workload.

The [first candidate geometry](../evidence/fv-006b/first-approach.json) left only 101 m of box clearance along a centreline. A 220 m lateral offset hit a legacy station arm [within 250 m](../evidence/fv-006b/aperture.json). Moving the pair north and together gave [265.2 m](../evidence/fv-006b/approach.json) on the limiting new chord. The old Magma approach still has only 134.1 m of centreline clearance. Fly through the centre on that bearing. A clear gate disk does not guarantee an unobstructed continuation in every direction. Tests of sampled paths and seeds cannot certify arbitrary pilot deviations or unrestricted future world geometry.
