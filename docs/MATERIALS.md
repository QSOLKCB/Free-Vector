# Cinder Reach materials

Launch Free Flight in the Verdant Basin for an immediate view of Veil Falls. Look beneath the curtains for expanding ripples. Follow a shoreline to see foam split around the banks. In the Great Rift, fly beside the canyon walls to see the rock joints resolve at close range.

## Water and rock

The expanded world reuses the land mesh for its water pass. Interpolated bed depth and two moving patterns break up the foam line at the shore. The Great Rift also has streaks on deeper water. The apparent current comes from scrolling texture coordinates. It has no effect on flight. The lake at Veil Falls has a local ripple field centred on the three sheets, 68 metres south of the Verdant hub.

On steep terrain, a dark mineral joint and pale edge share the existing cellular texture. Screen derivatives soften the edge at grazing angles. The extra relief fades between 155 and 750 metres. The added shoreline detail fades between 310 and 1,850 metres. These effects use the existing texture samples and add fragment arithmetic. The FV-001 landscape omits them.

## Veil Falls

Each curtain bends back at the lip, widens towards the foot and uses an accelerating texture phase. All three stay within the original conservative collision boxes. There can be a small visible gap before contact near the upper lip. The new profiles add 96 vertices and 192 triangles across the whole waterfall in the existing site batch.

The existing 54 spray points now follow short arcs with at most 38 metres of lift. They recycle in the vertex shader. Foam and spray are cosmetic. They use the same presentation clock as the curtains and require no new draw passes, textures or per-frame particle buffers. Evicting the site disposes both the site mesh and its spray geometry.

## Checks

Run `bun test tests/materials.test.js tests/structures.test.js tests/geography.test.js`. The tests check pool alignment, shared geometry and textures, 1,000 frozen updates, clock resumption, disposal and triangle containment. To assess readability and motion, inspect the flight in a WebGL 2 browser. The Bun tests do not compile shaders or measure GPU cost.
