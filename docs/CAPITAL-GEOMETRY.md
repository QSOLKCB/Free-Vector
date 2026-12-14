# Capital geometry and clearance

The local origin is the vessel reference point. Width runs along X, the dorsal axis is +Y and the nose points down −Z. All lengths use metres. For scale the Kestrel envelope extends from −8.38 to +5.99 along Z, about one eleventh the length of a Shrike.

| Design | Structure visible on approach | Width | Length | Solids | Turrets |
| --- | --- | ---: | ---: | ---: | ---: |
| Shrike | Forked stern with swept fins | 77.8 | 156 | 39 | 2 |
| Longhaul | Twenty external freight cassettes in two tiers | 127.5 | 238 | 57 | 2 |
| Resolute | Split broadside rails and three drives | 167.5 | 302 | 47 | 4 |
| Ironclad | Paired forward lances | 175 | 346 | 43 | 4 |
| Vanguard | Hammerhead with tall end plates | 272.1 | 420 | 47 | 6 |
| Dreadstar | Ribbed armoured citadel | 328.6 | 590 | 67 | 8 |
| Dawn Ark | Through hangar and starboard command island | 404 | 701.5 | 54 | 8 |

The [hull plans](../src/capital-hulls.js) place armour, drive faces, sensors, turret bases, outlets, apertures and target points. The [renderer](../src/capital-view.js) partitions each of the six faces of every solid into indexed plates with metre-scaled texture coordinates. Subsystem IDs index the vertices that darken on a disable. Each ship owns its damage colours. The moving aim indicators, navigation glow, plumes and particles carry no collision mass. Losing a visual effect to the instance limit cannot remove a shot or a salvage record.

IRONWAKE's construction of hardpoints alongside the model informed the design. The source studied was `IRONWAKE/js/sim/models.js` at OFFLINE-GAMES commit `2ccc87108316327ff19b622d62952114d555aee7`. The Free-Vector plans, skin and contact code are original. All three coordinates survive a local-to-world conversion. Following the FOUNDRY emphasis on metric validation, qualification reads the generated vertex buffers and independently computes distances to physical faces. No imported ship model, baked image, external asset loader or additional dependency is required.

## Where to fly

The Dawn Ark guidance circle has radius 65, centred at local (0, 0, −350). Approach from negative Z and head towards positive Z. The deck starts 67 metres below centre. Its opposing roof and the two forward jambs also leave at least 67 metres of clearance. A fighter entering on centreline passes through the trench. The launch module lies above the aperture. A shot through the middle cannot hit it.

Heavy craft use the external slip with a radius of 275 at local (0, 0, 0). The two structures have separate service rules. A centred Longhaul can geometrically pass down the Ark trench in a level attitude but cannot receive carrier docking service. A Resolute clips the sides. Never use this passage to judge berth compatibility. Follow the assigned approach.

## Contact contract

A segment against a translating hull uses the previous and current centres and a common orientation. Each local slab interval is closed. First entry wins and an exact tie uses plan order. A margin expands all six faces. The world rejection bound includes the half-diagonal of the rotated padding cube. Aperture and hardpoint placement tests use zero pad.

For two vessels, `shipsContact` rejects distant bodies and ribs before testing the remaining oriented box pairs. The separating axes comprise three face normals from each body and their nine nondegenerate pairwise cross products, at most fifteen in all. The implementation intersects the permitted time intervals on those axes during the tick. It ignores cross products of squared length at most 10⁻²⁴ and adds a 10⁻⁸ metre projected tolerance. At fixed orientation the test includes intermediate translational contact, even when both endpoints are clear.

The battle loop adds each radius times its angular speed divided by 120 as an excursion margin. This is a conservative approximation when those speeds bound the turn. It can reject a close pass. The quarter-turn oracle below checks fixed orientations. It establishes neither general rotating-body time of impact nor permission to dock on a turning carrier.

## Repeat the checks

```sh
bun test tests/capital-hulls.test.js
bun scripts/capital-geometry.js > dist/geometry.json
cmp dist/geometry.json evidence/fv-006c/geometry.json
```

The [observation](../evidence/fv-006c/geometry.json) records the following measurements.

- All seven hulls and the slip form connected assemblies. Every box corner appears in the metal buffer at Float32 precision. The largest measured distance from a metal or marking vertex to a bounded face, rounded up in micrometres under the maximum-coordinate norm, is 11. The assertion limit is 50.
- Each target centre was visible from at least one cardinal direction. Each outlet clears the parent hull along its normal, with a matching backstop within four metres. An early Dreadstar placed lateral turrets inside the raised ribs. The final mounts stand on the rib faces and the tangent test fires forward from every turret.
- An independent quarter-turn oracle uses signed permutations of corners, exhaustive pairs and three world-axis intervals. Of 1,024 seeded translating pairs, 489 made contact and 535 cleared. Both argument orders agreed. Focused tests add oblique rotation, relative translation and tangency cases.
- The fourteen fighter envelopes cleared the Ark centreline both ways. The three purchase candidates cleared the external slip both ways. Each intersected a side rail when displaced 30 metres beyond its assigned circle radius. These probes establish geometry only. Service admission also requires the correct vessel, direction, clearance and operational state.
