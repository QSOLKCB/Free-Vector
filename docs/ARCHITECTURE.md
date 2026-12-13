# Architecture

Free-Vector is a static browser application. The source and portable builds have the same entry point. The portable build places the style sheet and Bun browser bundle inside the document, with an inline-script SHA-256 policy. It needs no service worker, installed interpreter, HTTP server or remote requests.

## One frame

1. [The application](../src/main.js) owns menus, lifecycle and a monotonic animation clock. Only the flying screen advances the game. Map, pause and results clear controls and release pointer lock.
2. [Controls](../src/controls.js) sample standard gamepad axes, held keys and accumulated relative mouse motion. A press latch preserves a click between simulation ticks. A capture attempt returns before the trigger can latch. The next tick consumes mouse movement once. Bindings and presentation preferences belong to [settings](../src/settings.js).
3. [The fixed clock](../src/sim.js) executes zero or more 1/120 s steps. A step turns the quaternion, updates thrust and fuel, tests the full proposed path, resolves shots and settles the mission. Gameplay reads no canvas, graphics preset, camera or audio state. Presentation consumes events immediately after each step, including between two renders.
4. [View](../src/view.js) derives the cockpit or chase transform from the current ship orientation. A swept test removes the chase offset when terrain intervenes. Camera motion, shake, glows and trail length affect presentation alone. The HUD projects the next live objective, and the compass and radar show the horizontal bearing. The flight map samples terrain north up.
5. [Audio](../src/audio.js) starts on a user gesture. A fixed Web Audio graph mixes three looping sources with capped transient voices. The tracker score, engine harmonics and noise buffers are generated locally. Thrust, altitude and boost drive the engine mix. The renderer and audio graph survive a restart.
6. `window.flightReport()` returns copied, read-only observations in the sense that changing the returned object cannot alter live game state. There is no interface for setting objective state or teleporting the player. The script never sends these readings off-device.

## Terrain authority

[Cinder Reach](../src/terrain.js) computes each grid knot from a 32-bit seed and integer world coordinates. Forty-metre cells use a common diagonal. Each 1,280 m chunk includes both borders. The rendered bed, analytic height function and segment walk use the same float32 heights. The water shader projects the same triangles onto sea level, clipping fragments above the bed's shoreline. Surface height is the greater of bed elevation and zero.

A path becomes a sequence of straight segments in triangle coordinates. The sweep visits all changes of X cell, Z cell and diagonal. The signed height difference is affine between crossings, so checking interval endpoints and solving the first zero includes crests missed by checking the original endpoints alone. The water plane is tested independently. The craft has an 8 m vertical clearance reference at its centre. This is a deliberate arcade approximation. A wing tip may overlap a steep face. See [Flight model](FLIGHT-MODEL.md) for rebound and damage rules.

## Resource bounds

| Resource | Bound and ownership |
| --- | --- |
| CPU terrain cache | At most 1,024 rows of 1,024 float32 knots per terrain, allocated lazily. Uncached sampling outside the apron |
| Terrain geometry | 9×9 through 15×15 tiles, each 32×32 cells. A wet tile shares its buffer with its sea layer. Eviction disposes geometry. A seed change disposes the old landscape |
| Visual detail | Frustum culling, mipmapped material detail, preset-specific fog and draw radii. No decimated near-ground collision proxy or geometry LOD switch |
| Flight effects | Five drone visuals, 16 visual bolts and 12 burst slots with at most 32 fragments each. Authoritative shots peak at 11 |
| Audio | One reusable graph, three loops and at most 24 active transient voices. Pause mutes and retires voices. Page exit closes the graph |
| Restart | New mutable flight, zero clock debt, cleared input state, HUD and visual effects. Seed-equivalent render geometry can be reused |

## Extension boundaries

The route, flight limits and pulse rules are data in the simulation module. There is no save format or general campaign loader yet. Future encounters should provide bounded, deterministic state transitions and events. Future caves need an explicit interior geometry query. A single-valued heightfield cannot represent passages beneath a ceiling.

The [technology review](TECHNOLOGY.md) explains why the renderer comes from a verified local mirror and why the helicopter, ground shooter and driving controllers remain separate.
