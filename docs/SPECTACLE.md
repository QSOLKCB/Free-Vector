# The Spectacle · pilot guide

Open the extracted **Free-Vector/index.html**. Select **Showcase** on the title screen. Choose a scene with a mouse, arrow keys and Enter, or a configured controller. Each scene uses a fixed sequence of orders through the normal 120 Hz simulation. Scenes advance automatically and loop. Press **V** to compare chase and cockpit views, **H** for an unobstructed frame or **Esc** for playback controls. The camera and HUD keys follow your bindings. Use **Restart** to repeat a shot with another preset. Playback never opens the captain's journal.

## Suggested owner flight

1. Listen in stereo at a comfortable level. Select **First light**. Look for a well-defined horizon, separate engine rings and terrain detail under the haze. Change to **The storm front**, then **Night shift**. Compare the sealed interior to the open sky.
2. Select **Knifepoint** to see a cut and the returning collector. Follow **Deck watch**, **First contact** and **The outer line**. A shield flare, a fighter breaking up and a heavy ship losing its reactor should look and sound distinct. In cockpit view the port strip reads the weakest shield arc. The opposite strip reads available reactor health, energy or burner reserve. HOT comes from the existing overheat flag.
3. Use **Beacon Nine** for a physical station approach, then **Between stars** and **A signal in Veil**. Watch the gate rim, the emergence corridor and the local lighting. CLEAR gives priority to departure clearance. OFFSET and AXIS refer only to lateral alignment. The flight HUD carries full speed, direction and clearance diagnostics. The strip never admits a docking or a jump.
4. For manual control, leave the recorder. Try **Fleet Academy** in Peaceful difficulty and fly out beyond 400 m before requesting recovery. Check the aperture in cockpit and chase views. Reopen an existing pilot through **Independent Pilot** and try the campaign archive. Back up the journal before moving between browser storage origins. No save migration or new career field is required.
5. In **Settings → Display** repeat the heavy encounter at each tier. Test reduced motion, bright flashes off, shake off, a 50% render scale and a clean HUD. Try independent engine and radio levels, then mute, switch tabs and return. Use a fresh key press or click to resume sound.

## Choosing a display

| Bound per active view | Retro | Classic | High | Ultra |
| --- | ---: | ---: | ---: | ---: |
| Internal height cap in pixels at full scale | 320 | 720 | 1080 | 1800 |
| New marking quads / lamp sprites | 0 / 0 | 384 / 64 | 768 / 128 | 1536 / 256 |
| Environment motes and lights | 0 | 80 | 176 | 304 |
| Concurrent impact events | 4 | 8 | 16 | 24 |
| Particle instances / fragments | 32 / 4 | 128 / 16 | 334 / 46 | 636 / 90 |
| Impact point lights | 0 | 1 | 1 | 2 |
| Local shadow maps, opt-in | 0 | 0 | 1 | 1 |
| Background voice admission | 6 | 10 | 13 | 16 |

**Retro** keeps pixel edges and the original sky. **Classic** adds nearby metalwork and atmospheric depth. **High** and **Ultra** add colour grading and glow. Ultra carries more small detail further into the distance. The HUD uses its own canvas. **Render scale** affects the scene only. **Exposure** adjusts midtones from 70–130%. Try turning off bloom before raising exposure. **Local hull shadows** uses a 512 × 512 map, off by default. It casts from solid ship meshes only. No ship silhouette, hit volume or target coordinate is derived from a shadow.

One optional finishing pass uses an RGBA8 framebuffer copy, up to 6,500,000 pixels or 26,000,000 bytes. It includes an exposure-only pass on lower tiers when requested. Unsupported copies fall back to the ordinary frame. WebGL 2 remains necessary for the base game. The display transform compresses highlights by the remaining headroom. There is no HDR requirement. Colour grading and original engine glow have independent switches. **Visual effects**, **Hull details**, **Weather overlays** and **Particles** govern separate layers. Turn off colour grading and restore exposure to 100% as well to bypass the finish. **Reduce motion and flashes** overrides camera motion, shake and bright flashes. Disable **Cockpit indicators** to remove the extra rails.

The mixer allows 24 transient voices in one context plus up to 21 continuous sources. In space, exterior sound is a deliberate cockpit translation of telemetry. See [audio](SPECTACLE-AUDIO.md) for levels, reflections and the listening demonstration. See [materials](SPECTACLE-SHIPS.md), [weather](SPECTACLE-ENVIRONMENTS.md), [effects](SPECTACLE-DESTRUCTION.md), [shot list](SPECTACLE-SHOWCASE.md), [source study](SPECTACLE-VISUAL-DESIGN.md), [tick comparison](SPECTACLE-INVARIANT.md) and [performance](PERFORMANCE.md) for limits and reproduction. The [local comparison viewer](../evidence/fv-008/captures/index.html) works from an extracted review directory.

## Combat in motion

[Combat view](../src/combat-view.js) draws the current sortie from snapshots of confirmed events and the current 120 Hz simulation tick. A frozen photograph can change the viewing angle while the explosion stays at the same stage. No visual component consumes ammunition, inflicts damage, awards credit or removes a collider.

### Reading the scene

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
