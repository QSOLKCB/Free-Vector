# Reading the mountain

At a mouth, look for the split delta, paired signal pylons and a backlit facility sign. The inside edge of the frame follows the real opening. Warning stripes on a moving slab indicate machinery. A marked security shutter stays shut until destroyed. The small luminous arrows on the gallery walls point along the main axis. The chart, objective marker and steering cue identify which branch or shaft to take. In a guardian chamber a paired cyan halo means a supporting field is still active. During evacuation look for red warning lights, green running lights and the EXIT sign.

The freight tramways of Glasswing have blue guidance strips between rails and occupied service windows. The pale pressure panels at Helix surround concentric docking lines. The orange Inferno channels run beneath heat exchangers. The lower workings of Blackglass refract purple light along mineral fractures. The reservoir has green rippling spillways and water streaming down the vent walls. These effects are original procedural material treatments, including the apparent water reflections. They do not move a floor or create a second liquid simulation.

## Where the visible surfaces come from

- `src/depths.js` and `src/girders.js` supply closed axis-aligned solids in world metres. Each approach pylon, truss and equipment bank belongs to that list. The exterior terrain uses the landscape renderer with the excavated knots.
- `surfaces(f)` in `src/depth-view.js` walks the six oriented faces of each solid. For each face it finds opposing faces at the same plane, subtracts their projected rectangles and triangulates the remaining rectangles with outward winding. This removes internal coincident surfaces, including partial overlaps, without approximating the chamber from a centreline. The derivation relies on disjoint solid interiors and axis-aligned cuts. A new geometry family would need a new admission rule.
- Exposed faces bordering dug air use industrial materials. The outer wall and summit use weathered rock. Signs, emissive strips, grilles, fans, mineral veining and fluid effects are paint on the physical surface. A rotating fan texture does not define rotating collision. The underlying turbine carriage translates.
- The moving machinery, destructible shutters and guardian sockets share one instanced box mesh. Each frame the instance matrix uses the current physical centre and the full axis lengths. Reducing motion can freeze cosmetic pulse effects. It cannot freeze a moving hazard. Destruction removes the solid from the simulation list and consequently from the next rendered batch.
- Camera clearance in ruleset 6 includes the perspective near-plane corners. Chase falls back to the pilot's eye on obstruction. Photo orbit shortens the camera arm. The sweep checks the same obstacles used by flight, without moving the pilot.

## Bounded work

One static mesh per mountain is built on demand, up to five in a world. Preparation starts 500 m before the distance threshold. An initial load or high-speed turn may still expose shader compilation cost. There is no physics streaming dependency. The scene keeps each built mesh until the terrain changes, then disposes of the mesh, material, signage atlas and machinery. The existing landscape owns the shared rock texture.

The following counts use seed 49619. The last column counts typed arrays for position, normal, material selector and index only. It excludes GPU driver overhead, shared textures, procedural actors, machinery and atmosphere.

| Mountain | Static solids | Triangles | Array bytes |
| --- | ---: | ---: | ---: |
| Glasswing | 530 | 4206 | 260772 |
| Helix | 550 | 4220 | 261640 |
| Inferno | 535 | 4022 | 249364 |
| Blackglass | 581 | 4550 | 282100 |
| Reservoir | 515 | 4010 | 248620 |

Reproduce the table in the repository with Bun.

```js
import { facilitiesFor } from './src/depths.js'
import { surfaces } from './src/depth-view.js'
for (const f of Object.values(facilitiesFor(49619))) {
  const g = surfaces(f)
  const bytes = Object.values(g.attributes)
    .reduce((n, a) => n + a.array.byteLength, g.index.array.byteLength)
  console.log(f.id, f.boxes.length, g.index.count / 3, bytes)
  g.dispose()
}
```

The static draw checks the facility bounds with a 200 m allowance for the approach pylons. When the camera is strictly in an air cell and every mouth rectangle lies outside the frustum, an exterior sightline would need to cross a solid. Only in that case may the sky pass and atmospheric cloud pass be skipped. The common straight-through view can see a distant exit and still pays the atmospheric cost. This is conservative frustum rejection, without a recursive portal renderer. The renderer continues updating nearby terrain and settlements. Detail settings change the presentation range, material treatment and optional steam and spark effects. Geometry and encounter admission do not depend on them.

A shared 1024 × 1024 canvas holds the two-colour facility signs. One machinery batch holds at most 96 instances. The HELIX and Inferno models, steam sprites and emergency debris use existing bounded combat pools. A saturated pool may omit cosmetic particles. These visual effects may overlap a surface and have no damage authority.

## Qualification

Run `bun test tests/depth-view.test.js tests/depths.test.js tests/combat-view.test.js`. The renderer checks compare 1,000 Three.js triangle rays with simulation sweeps, compare transformed machine corners with the actual bounds before and after removal, and count mesh identity and disposal across 1,000 alternating camera poses. Those are deterministic CPU tests. They do not measure hardware frame rate, prove all pixel visibility, or constitute flight approval. The offline browser campaign exercises WebGL and the UI separately. Photographic quality and legibility during manoeuvres remain owner review items.
