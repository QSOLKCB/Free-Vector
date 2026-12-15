# Spectacle destruction

The view listens to events already admitted by the 120 Hz simulation. It records copies of positions, velocities and attitudes. Each frame evaluates the effect age from the tick and draws the same shape when given the same event observations, settings and camera. The local integer hash addresses each shard by index using event tick, type, position and available entity, projectile and subsystem identities. Repeating a draw or omitting a frame consumes no flight randomness.

## Reading the effects

| Observation | Presentation |
| --- | --- |
| Armour contact or intercepted seeker | Short gold spray |
| Shield absorption or deflection | Cyan annulus and branching arcs |
| Torpedo | Broad blue wave with a white core and long streaks |
| Disabled component | Local orange crackle and strips of plating |
| Reactor rupture | Blue-white plasma, forks and heated metal |
| Fighter loss | Single tight orange ignition with short-lived spinning panels |
| Capital loss | Up to seven vent ignitions staggered by 23 ticks along the observed hull axis. Alternating vents separate from the central burst. The largest field expands over the original ship scale |
| Fuel or industrial blast | Longer amber flare, sparks and atmospheric soot |
| Ore cut | Green jet and mineral chips directed out of the surveyed face |
| Rock contact | Broken stone spray at a reported rock-face contact or terminal asteroid impact |

Surface torpedo damage can report several affected targets. Each admits a local shock cue. Fleet impacts refer to shot IDs, so the view remembers up to 16 recently observed torpedo launches. If a matching launch has been displaced, the usual contact or shield presentation still plays. These cues cannot apply additional damage.

Atmospheric puffs rise during a burst. Vacuum retains only luminous effects and tumbling fragments. Flash reduction dims the additive pass and suppresses local light pulses. Reduced motion also contracts the burst radius and slows tumbling. A camera at the origin of a hit receives no additive flare. Cockpit diagnostics remain independent.

The longest cosmetic tail lasts 840 ticks, or seven seconds. An observed physical wreck or aircraft salvage drop cuts the plate tail off at the end of ignition. The existing wreck renderer retains custody of physical wrecks. No new target, obstacle, inventory item or persistent save entry is created.

## Bounds per scene

| Tier | Active events | Streaks and arc segments | Glow cards | Rings | Smoke | Total particles | Fragments | Pulse lights |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| RETRO | 4 | 16 | 12 | 4 | 0 | 32 | 4 | 0 |
| CLASSIC | 8 | 72 | 36 | 8 | 12 | 128 | 16 | 1 |
| HIGH | 16 | 200 | 84 | 18 | 32 | 334 | 46 | 1 |
| ULTRA | 24 | 420 | 128 | 32 | 56 | 636 | 90 | 2 |

These limits apply to the new destruction layer. One fixed history of 24 observations and five reusable instanced batches cover every tier. At most 726 matrices and RGB colours occupy 55,176 bytes of instance attributes per fully populated scene. The view lends the soft radial map. No extra texture, simulation callback, animation scheduler or audio context belongs to this layer.

Higher-priority events draw first, with the most recent breaking a tie. Batches stop accepting instances at their tier limits. The history rejects a lower-priority event if all slots carry higher-priority events. Particle suppression empties all five batches. Light and effect suppression also stop the respective local pulses. Reset clears the observation history, lights and instance counts. Disposal detaches the group and releases each instanced mesh, geometry and material once.

## Verification

Run `bun test tests/spectacle-fx.test.js`. The tests cover a real fleet impact, reported extraction and rock contacts, occupied salvage sites, jump resets, tier saturation, copied transforms, repeated renders and 1,000 create, draw, reset and dispose cycles. These exercise Three scene objects and disposal events without a GPU. Browser and hardware measurements have separate evidence requirements.
