# Looking back at the frontier

Ascension draws the active 128 × 128 km sector in a single Three.js scene. Fly level near the outpost to see the horizon move beneath your nose. Roll and the horizon rotates with the planet. Pitch towards the surface and the charted terrain fills the view. Follow the port marker for the exact path down.

## The view from above

All visual transitions below depend on **camera altitude** in patch metres. The pilot's physical altitude, collision, equipment, rewards and flight domain stay under simulation control. Only Ascension flights enable the orbital renderer.

| Altitude | Presentation |
| --- | --- |
| Above 5,500 m | Begin preparing a relief map of the active world, normally eight rows per frame. A direct launch from an outpost finishes the map before use. |
| 8,000–11,700 m | Distant station lights emerge through the upper haze. The station also fades by range between 11.5 and 16 km. |
| 9,000–10,000 m | Local ground meshes and settlements blend into the haze. They stop drawing at 10 km. |
| 10,000–15,500 m | One moving horizon guides the distant cloud sheet, volume extinction and curved planetary image. The star field, weather and relief blend in. The volumetric pass sleeps at the top of this band. |
| 10,200–16,000 m | Stronger directional lighting, lower ambient light, weaker fog and longer unboosted exhaust plumes. |

The horizon uses a **128 km display radius**. For a grazing view the apparent dip below horizontal has sine `sqrt(1 − (128000 / (128000 + 0.41 h))²)`. The artwork compresses height near the limb to keep curvature in view during level flight. The blend starts at the existing upper-air horizon and eases towards this dip. At steep downward angles the projected radius uses the full camera height. The curved image is an arcade perspective effect. It does not alter the flat playable patch, any bearing, the planet-relative transforms in [Coordinate frames](COORDINATE-FRAMES.md), or the collision of any spacecraft.

A 256 × 256 RGBA8 relief texture samples the local height function at 500 m intervals. Its channels encode height, directional slope and land mask. It reads `mapHeight` directly, leaving the collision cache alone. The active world's rock, water and sky grades colour the relief. Weather drifts over it. Iskra retains its auroras, Vesper its moons and Aurelia its twin suns. The ocean mask on Pelagos and lava on Brimstone follow the current seed. Beyond 51.8 km on either horizontal axis the relief dissolves into cloud and haze, with no mapped detail outside the patch. Use the chart and gate indications for navigation. A visible cloud break supplies no landing clearance.

## Approach and sound

The station has one instanced mesh with one cuboid per simulation box. Its 17 solids include two collector wings, gantries and a central bridge. Painted trusses, windows and reactor bands are procedural surface effects. Twelve beacon sprites, the clearance disk and arrows are projected light. The arrows point towards the docking plane from either side. The ring uses the full three-dimensional normal and radius used by the gate crossing test.

The wind eases away as the **pilot** climbs from 9.2 to 15.1 km. The turbine pitch falls and the existing ambient loops crossfade into a slower, layered cabin sound. The mix reverses on descent. It uses the same effects and music controls and allocates no new audio nodes at the boundary.

## Resource limits and checks

The relief map uses 262,144 source bytes and an estimated 349,524 texture bytes with mipmaps. Its temporary height buffer uses another 262,144 bytes during construction. The view drops the map when the terrain changes or the pilot leaves an Ascension flight. Diagnostics report the raw survey size separately. The texture estimate already includes it.

The view hides the surface meshes before releasing them at 11.5 km. On descent it starts preparing up to three hidden tiles per draw below 11.3 km. A stalled frame or sudden change of course can still require a synchronous build on the first visible frame. Reversing just above 10 km reuses the retained tiles. Simulation collision remains active throughout. The weather texture, cloud volume and bounded render target stay resident for return. No other world's orbital scene runs alongside this one.

Run `bun test tests/orbit-view.test.js` to compare all seven stations' mesh bounds with their authoritative boxes, compare a staged survey with a single build, check the cloud pass over 50 cycles, and exercise terrain release, interrupted preparation and restoration. These checks use Three.js objects and a counting renderer for the cloud pass. They do not measure physical GPU performance or human readability.

An early climbing view showed two horizons around 12.1 km because the upper cloud sheet retained its old edge while the curved image was already visible. The renderer now shares one horizon function across the layers. A useful visual regression check is a shallow dive over Cinder Reach around this height, with the horizon in the upper third of the frame.
