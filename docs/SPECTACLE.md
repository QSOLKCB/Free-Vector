# Combat in motion

[Combat view](../src/combat-view.js) draws the current sortie from snapshots of confirmed events and the current 120 Hz simulation tick. A frozen photograph can change the viewing angle while the explosion stays at the same stage. No visual component consumes ammunition, inflicts damage, awards credit or removes a collider.

## Reading the scene

A rotating orange core sits inside each target shield. Projectors have four arms, industrial cores and relays have six. The visible sphere follows the target's centre and radius. A confirmed hit ripples its rim for 40 ticks. The core vents smoke after taking damage and turns red at half durability. The shield ripple is a shader effect. The HUD independently signals damage to the player's ship.

| Weapon | In flight | Contact |
| --- | --- | --- |
| Pulse Cannon | Cyan lance with a double taper | Compact cyan burst |
| Ion Blaster | Lime centre and two parallel traces | Short green sparks per bolt |
| Plasma Accelerator | Pink gyroscope with a spiral of shards | Broad magenta flash |
| Fusion Rocket | Three orange vanes with a smoky wake | Orange fireball |
| Hunter Missile | Four golden fins with split light traces | Gold impact ring |
| Shockwave Torpedo | Receding blue hoops | Twin expanding ripples |
| Singularity Cannon | Violet prism and counter-rotating bands | Inward collapsing ring |

Trails indicate instantaneous motion. They shorten near the player and follow the current heading even on a curving path. A spark against terrain gives contact feedback. Only a damage event triggers the shield response. The ring size is an artistic cue and does not measure the affected area.

Supply rings carry camera-facing glyphs above the flight line. Look for green crosshairs for weapon caches, gold bars for ammunition, an aqua plus for shield repair, orange chevrons for fuel, a blue shield for temporary protection and a violet bolt for overdrive. At close range the glyph and orbital plates shrink relative to the ring to keep passing aircraft visible.

## Identifying traffic

[Traffic view](../src/traffic-view.js) builds five original hulls from indexed panels. Every airframe points along the simulation velocity. The bank and pulsing engine flames are visual cues. Thruster wakes can cross the edge of a ship's sphere. Each solid hull fits inside its declared radius. Hostile projectiles have a hot white centre, a single red taper for a bolt and split pink traces for a seeker.

| Contact | Recognition |
| --- | --- |
| Wisp scout | Red gull wings, upturned gold tips and one large engine |
| Razor interceptor | Needle nose with two long red pods and backswept fins |
| Anvil heavy | Broad armoured shoulders, gold bands and four exhausts |
| Warden guardian | Violet and gold crescent with tall dorsal sails |
| Union freighter | High bridge, six freight cassettes and cyan lights |

Dominion craft briefly show the shield sphere on a hit that consumes shield. Subsequent hits on bare hull spark without the shield ripple. At half health a craft vents smoke behind its engines when effects are enabled. Civilian transports follow their scheduled routes independently of rendering. The Union lights help distinguish these ships from combat targets. On the ground, rotating bands identify a sentry, three upright columns mark a silo and armoured side towers mark a battery.

## Destruction and limits

On destruction the simulation retires the target. A site loses its physical structure and the scenery renderer removes its model. The effect draws tumbling panels, sparks, expanding rings and a short-lived light. Any delayed detonation comes from a separate simulation event. Debris is decorative and can pass through scenery. It leaves no invisible obstacle.

Fuel cells throw a tall flame column with dark smoke for up to 27 seconds. Power and relay cores flare blue and vent for up to 16 seconds. Crystal bursts are magenta. Other plumes last up to 20 seconds. Above-water installations leave a fading scorch for up to 48 seconds. This decal follows the terrain knot grid at 12 cm clearance within 1.9 km of the camera. It does not deform the ground. Turning off visual effects removes dynamic lighting, billowing smoke, secondary particles, tumbling debris and ground marks. The basic contact flash, ring and target state remain visible.

The view draws the nearest 32 live targets and 32 supply rings within 6 km, plus up to six active freighters. It retains at most 16 recent impacts or collections and 12 destruction records. A newer event can displace an older one. The brightest active flash drives one point light. Ten instanced batches reuse their buffers, dropping excess cosmetic detail at capacity. Each traffic family adds one instanced batch on first sight. Engine flares, streaks, incoming fire and ground crowns use existing batches. Twelve ground meshes share one generated cloud texture with the fire and smoke. Restart clears counts and history. Disposal releases the batches, meshes, materials and cloud texture. The main view retains ownership of the glow texture.

Run `bun test tests/combat-view.test.js` for shot colours, frozen frames, damage, cascading blasts, terrain marks, hull containment and direction, shield depletion, ground crowns, overload and disposal. These checks exercise Three.js scene data. Real browser screenshots and motion review cover appearance.
