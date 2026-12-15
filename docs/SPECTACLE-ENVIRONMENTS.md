# The Spectacle · skies, passages and work lights

The existing terrain, cloud deck, orbital survey and jump backdrop establish scale. The new [environment view](../src/spectacle-environment.js) adds colour, illumination and motion. Watch the horizon during a roll. Shafts and cloud bands follow planetary directions while nearby dust drifts past the cockpit. A fast dive through the upper atmosphere warms the edges of the view. The intensity depends on pitch, indicated speed and altitude.

## A pilot’s field guide

| World | Look for |
| --- | --- |
| Cinder Reach | Sand in slanting light below the rings. Try **First light** or **The storm front** in the showcase. |
| Iskra | Falling ice and a blue haze under the aurora |
| Vesper | Rose dust and violet cloud shadows beneath the moons |
| Aurelia | Amber windblown grit across an ochre sunset |
| Pelagos | Long streaks of rain against a dark jade cloud bank |
| Brimstone | Rising embers, basalt-coloured shadows and a hot red horizon |
| Noctis | Cobalt haze and cool light on the cloud edges |

The paired amber and blue lights below ground follow existing passage spans. Bright orange lamps move with the physical machinery. They remain visible when particles are disabled. Above the atmosphere, blue gantry lamps and mast lights outline the station. Gold glints mark scheduled freighters and convoy traffic.

Look for blue and violet dust lanes over Reach, amber and rose at Lyra and a violet arc against teal at Veil. The selected gate draws six curling strands around its physical rim. The field brightens on approach. Only flight guidance and the existing crossing test determine admission. The light cannot grant clearance. During transit the pulse travels outwards and leaves the aiming centre open. The destination field uses the exit gate's position, normal and radius.

## Controls and limits

| Environment extension | Retro | Classic | High | Ultra |
| --- | ---: | ---: | ---: | ---: |
| Combined visible lamps, entry glows and motes per scene | 0 | 80 | 176 | 304 |
| Maximum additional draws | 0 | 3 | 3 | 3 |
| Sky layer strength | 0 | 0.65 | 0.87 | 1 |
| Fine cloud and secondary stellar detail | Off | Off | On | On |

- Disable effects for the original sky and gate cues. Weather controls the new atmospheric layers, entry glow and suspended motes. Lights controls the lamp batch independently of particles.
- Reduced motion holds the sky and aperture pattern still, suppresses the entry glow and sheet illumination and uses the existing quiet transit veil. Disabling flashes alone removes sheet illumination. A moving aircraft still passes lamps and dust.
- The [sky shader](../src/spectacle-environment-sky.js) draws at the clear depth. Opaque terrain and spacecraft retain their silhouettes. The existing fog supplies aerial perspective. A common horizon calculation aligns the orbital glow with the existing planetary limb. Weather is an artistic approximation with no changes to wind, flight rules, detection or the terrain.
- Each scene owns one repeating 128 × 128 RGBA8 texture (65,536 bytes), three geometries, three materials and one fixed 304-slot instance buffer for matrices and colours (23,104 bytes). The maximum allocation stays fixed when quality changes. A single instanced draw shares the parent view’s glow texture. Lamps add zero point lights. Asteroid colour uses a per-vertex RGB attribute on the existing geometry. The position and normal buffers remain unchanged.
- A private generator seeded with `0x53384656` makes the noise field once. Absolute presentation time and the current camera determine the drift lattice. Skipped frames cannot advance an emitter or drain a simulation random stream. Reset clears visibility and counts. Disposal releases owned geometry, instance buffers, materials and texture once.

Run `bun test tests/spectacle-environment.test.js` for the seven profiles, entry and accessibility switches, moving machinery, all directed jump frames, 1,000 quality changes and resets, resource ownership and asteroid geometry. These checks inspect scene data. Assess visibility and cost in the packaged browser build separately.
