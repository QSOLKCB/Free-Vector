# Reading the skyline

Follow the river north through Needle Arch and below the lit rails of Siphon Aqueduct. Both spans cross the route from west to east. Aim through the middle of the gap. At the edge of the Rift, the red cross on a bore marks a sealed excavation. The gate is solid. Underground flight belongs to FV-005.

## Field guide

| Landmark | How to recognise it |
| --- | --- |
| Research station | Enclosed transfer tubes, laboratory pods and solar collectors |
| Mine | An orange headframe with a suspended grab beside the ore silo |
| Communications array | Three curved receivers with tall feed masts |
| Industrial settlement | A terraced skyline of illuminated workshops linked by skywalks |
| Power plant | Two waisted cooling stacks, vapour and a control cabin |
| Fuel depot | A battery of capped vessels joined by a pipe manifold |
| Landing platform | A marked circular deck and control tower. No docking or landing mode |
| Radar | A pale faceted radome between antennae |
| Lost carrier | Oxidised spine, torn wings, a single remaining fin and dark drive housings |
| Ancient structure | Four inscribed pylons around a luminous mineral core |
| Bridge and aqueduct | Blue-lit parapets above an open flight corridor |
| Planetary defence installation | Eight shield pylons around a dormant watch post |
| Bore | Hazard bands around the red, closed shutter |
| Stone arch | Stepped rock shoulders support a weathered capstone |
| Mineral outcrop | Tall turquoise and violet crystals in a tight radial cluster |
| Waterfall | Three animated cascades and drifting spray along the shore |
| Geothermal field | Red fumaroles among dark basalt columns |
| Grove | Broad green, ribbed crowns on slender stems |

## Construction and contact

[The atlas](../src/atlas.js) places named sites along authored routes and creates additional sites in distant sectors. Each [recipe](../src/structures.js) uses the site's ID and world seed for its own sequence of variations. Details such as mine handedness, tower height, dish elevation, mineral growth and livery do not depend on visit order. Graded benches and shorelines belong to [the authoritative terrain](../src/terrain.js).

Each part declares a closed world-aligned box in metres. Bounds round **outwards** to multiples of 1/256 m, representable in binary32 throughout the flight zone. The ship, pulses, visibility checks and chase camera query the same physical boxes, even outside the rendered area. An arch or bridge leaves a 350 m central corridor clear of structure up to at least 345 m above its centre datum. Terrain and wing clearance still apply.

[The renderer](../src/settlements.js) builds rings of vertices inside each box and stitches adjacent rings into indexed triangles. Chamfers, tapered supports, dish bowls, domes and irregular rock faces leave some visible space inside their conservative boundaries. **Near a corner the craft or a pulse can touch a box before the visible surface.** Give masts, rock shoulders and crystals room. Waterfalls count as solid at the cliff. Steam, airborne spray, light patterns and surface ripples add no collision volume. The [ship clearance analysis](COLLISION.md) bounds the hull relative to these declared obstacles.

## Rendering and checks

A site uses one solid mesh and optionally one particle cloud. Nearby sites share two shader materials. The shaders generate panel joints, illuminated bays, hazard stripes, rock grain, mineral bands, foliage veins and water motion. No extra textures, imported models, loaders or runtime downloads are needed.

The camera requests sites within 4.8, 6.0, 7.38 or 8.66 km according to preset. A 700 m retention band prevents repeated allocation while hovering near the visibility threshold. The scene manager checks again when the sum of the absolute X and Z displacements reaches 160 m, or immediately on a preset change. Meshes use frustum culling. Eviction releases solid and particle geometry together. Nearby detail uses the same silhouettes on every preset.

Run `bun test tests/structures.test.js` for the following checks.

- Reverse recipe order, regenerate the smaller atlas, compare shared site records and check that an independent seed can change the model.
- Check four seeds for approach clearance, physically connected footings, coordinate precision, open spans and closed bore gates.
- Visit every site in seed 49619, switching display tiers and counting allocations and disposal events. Check each rendered solid triangle for nonzero area and containment of **all three vertices in one physical box**. Convexity of that box then covers the entire face. This is a geometry check on the exercised catalogue. It does not certify appearance, driver memory usage or frame rate.

The procedural mesh tests operate directly on Free-Vector's indexed buffers. No donor asset, donor test result or model-conversion runtime is required. See [technology review](TECHNOLOGY.md) and [asset provenance](ASSET-PROVENANCE.md).
