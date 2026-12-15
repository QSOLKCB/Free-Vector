# Ship finishes and identification

FV-008 adds a view layer over Free-Vector's original ships. In an external view, look for a red port light and a green starboard light. The engine faces show a segmented plasma ring. A damaged drive cools to amber, then loses the new discharge and corona when the drive fails. Look for amber reactor grilles below the hull and blue shield housings above. A fracture follows the affected module through manoeuvres. Its size follows the lost fraction of health and clears on repair.

## Reading the silhouette

The Kestrel family keeps its painted wing codes and recessed nozzles. Swift lights follow the swept tip. The larger civilian frames use their own wing plans and engine banks. Freight cassettes have handling stripes between their existing ribs. Prospecting heads carry amber optics. Assay tenders and freight traffic copy the visual timetable, including the tenders' opposite facing convention.

Close to a capital ship, a painted number identifies the construction plan. The number is common to the class. The fleet register still identifies each owned vessel individually.

| Mark | Structure | Look for |
| --- | --- | --- |
| 14 | Shrike | Forked stern and close-set fins |
| 31 | Longhaul | Two levels of marked freight cassettes |
| 46 | Resolute | Twin flank drives and a cutaway stern |
| 53 | Ironclad | Split prow and deck grilles |
| 60 | Vanguard | Wide hammerhead and dorsal housings |
| 89 | Dreadstar | Three luminous drives and ribbed citadel |
| 02 | Dawn Ark | Four outboard drives and tall command island |
| 97 | External slip | Hazard bands on solid approach rails |

The amber bearing on a turret cap turns with the existing yaw. The original pivot and barrels still show elevation. The cap goes dark on failure. Ships on a passage without a live mount record show a fixed service cover. Carrier recovery and external slip colours retain their existing guidance meanings. All new solid stencils lie on the existing faces, including those surrounding the open channels.

## View budget

Each view allocates its pair of batches lazily. A camera frustum check and distance cutoff precede decoration. The pilot takes priority and remaining ships are served in scene order. When a pool fills, subsequent markings or coronas are omitted until the next frame. The original ship and all gameplay systems remain active.

| Tier | Marking quads | Lamp sprites | Range in hull radii | Fine work in hull radii |
| --- | ---: | ---: | ---: | ---: |
| Retro | 0 | 0 | 0 | 0 |
| Classic | 384 | 64 | 16 | 0 |
| High | 768 | 128 | 26 | 11 |
| Ultra | 1,536 | 256 | 38 | 18 |

- At most two extra colour draws per active view. A single indexed mesh carries the markings. A single instanced plane pool carries the sprites. Neither casts shadows or accepts ray hits.
- The fixed storage per initialised view includes 196,608 bytes of vertex attributes, 18,432 bytes of indices, 19,456 bytes of lamp instance attributes and one 256 × 256 RGBA8 sheet of 262,144 bytes. These counts omit the shared unit plane, driver and object overhead. Only the used ranges are submitted for attribute updates. Retro starts without allocating either batch. After a downgrade the storage stays available for reuse until disposal.
- The original engraved sheet also serves as a relief map on High and Ultra where the ship has one. The satin finish restores the original material values on concealment, downgrade to Retro, reset or disposal. Lamp sprites borrow the view's radial map. The detail layer releases only resources it owns.
- Turn off hull detail to omit the overlay. Lights controls the additional powered faces. Glow controls the soft coronas. Reduced motion leaves the pulsing cues steady. The mechanical bearing continues to show actual mount movement.

## Sources and reproduction

The graphics in `src/spectacle-ships-atlas.js` are original procedural stencils, including the numerals. `src/spectacle-ships.js` uses local Three.js and reads the existing hull plans, frame plans, model transforms, subsystem status and industrial traffic projection. No imported assets, simulation random draws, extra contacts, wreckage or settlement events are needed. The surface view follows the actual displayed transform, including the menu turntable, and honours cockpit concealment.

Run the following checks from the repository root.

```sh
bun test tests/spectacle-ships.test.js tests/spectacle-quality.test.js \
  tests/capital-hulls.test.js tests/capital-combat.test.js \
  tests/network-traffic.test.js tests/jump-scene.test.js
```

The deterministic tender fixture at tick 60 originally expected four lamps at High and observed zero. At roughly 464 metres this tender lies beyond High's 338 metre detail range and inside Ultra's 494 metre range. Both expectations are now explicit. Moving the pilot beyond the original 4,600 metre contact cutoff while leaving the camera in place removes the lights on Ultra as well. This is a presentation check only. Hardware performance and human readability still need separate review.
