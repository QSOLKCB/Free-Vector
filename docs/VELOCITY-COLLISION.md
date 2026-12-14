# Atmospheric flight · collision qualification

The Classic Atmospheric profile can travel **800 m/s**, or 6⅔ m per 120 Hz tick. The earlier FV-004 maximum was 620 m/s. Flight limits apply to the pilot. Pulse and the other six projectiles keep their own world speeds, so the fastest player projectile still travels 1,720/120 m in one tick.

## Why intermediate speeds work

- **Kestrel against solid geometry.** The [rotating hull argument](COLLISION.md) applies over the full 65–800 m/s interval. Positions advance linearly along one tick's actual displacement. The spatial search includes the entire segment with a 9.3 m margin for the craft's shape, including the rotational allowance. The hull solver intersects time intervals over continuous translation. Increasing the displacement changes the cells queried and the slopes of the projected lines. It does not change the rotation bound or introduce a maximum distance between contact samples.
- **Projectiles against solid geometry.** The terrain query splits each segment where it crosses X, Z and diagonal grid lines. Inside each interval the terrain clearance is affine, so a first crossing follows directly from the two endpoint gaps. The water plane and structure slabs have their own analytic intersections. On the last tick of a projectile's life it still sweeps its entire chord. For guided shots each steering update starts a new chord.
- **Projectiles against moving craft.** The moving-sphere test uses the difference of the two trajectories during this tick. For a hit at fraction `t`, the X distance between the shot's start and the craft's end cannot exceed `radius + t × |Δshot| + (1 − t) × |Δcraft|`. This is at most the radius plus the larger step length. The 19 m rejection margin for outgoing fire exceeds 1,720/120 m. The 15 m incoming margin exceeds both 840/120 m for a bolt and 800/120 m for the Kestrel. The fastest current squadron craft travels 364/120 m. Requalify these margins if speeds change.
- **Pickup collection.** The old 6 m X allowance was safe at 620 m/s. At 800 m/s, moving directly away from a pickup 47.9 m from the centre can finish 54.57 m away, outside the old 48 + 6 m admission bound. The atmospheric rules use the actual absolute X displacement. The full sphere-entry test and final visibility check still decide collection.

These are bounds on the declared game geometry and tick path. The 12 m player shield used for incoming shots is separate from the rigid hull used for terrain and structures. Fighter separation is steering, without ramming damage. The speed grid below is a regression sample. It cannot certify every floating-point state.

## Reproduce

Use Bun 1.4.5 on Linux x64 from the repository root.

```sh
bun test tests/atmosphere-collision.test.js tests/hull.test.js
bun scripts/velocity-corpus.js > /tmp/fv-velocity.json
cmp /tmp/fv-velocity.json evidence/fv-004b/velocity.json
```

The [script](../scripts/velocity-corpus.js) checks 1,471 speeds, from 65 to 800 m/s inclusive at 0.5 m/s increments. An unexpected result throws with the case and speed. It hashes the ordered observations with SHA-256. No elapsed times enter the digest. Exact receipt comparison is scoped to the declared runtime.

| Checks | Cases | Independent expectation |
| --- | ---: | --- |
| Hull | 17,652 | Upright and inverted wing contact on an affine slope over a chunk seam. An exactly grazing nose and a 1 mm miss. A rolling tip crosses a pin halfway through a tick at 3.4 rad/s with both endpoint poses clear. |
| Terrain paths | 14,710 | One ship-length chord and nine projectile-length chords per speed. A 3D ray intersects all triangles along the path on either side of a real chunk seam. The test compares first contact and clear paths with the terrain solver. |
| Outgoing fire | 20,594 | A 364 m/s Razor approaches along X. Each of the seven slots must hit at 97.5% of relative travel. A 1 mm plate at 35% of shot travel must block both the direct hit and splash. |
| Incoming fire | 7,355 | A bolt crosses the moving shield 1 cm inside its radius, with both endpoints clear. A 1 cm miss, a seeker and covered variants check relative entry, damage and obstruction. |

The slope check derives contact from the outer wing corner. Its plane coefficients have absolute sum five, so the hull solver's 0.00001 m local padding advances the expected contact by 0.00005 m along the flight axis. The nose graze uses a single face. Contact fractions or coordinates are compared within 1e-8 in their respective units. The pin case allows an early contact from conservative rotation.

Combat checks place actors and final-life projectiles in controlled fixtures between AI decisions. They include deliberate combinations of altitude and speed beyond the normal steady-state throttle curve. The [integration tests](../tests/atmosphere-collision.test.js) also run the complete simulation tick with 800 m/s boost near the surface, a dive in each orientation, a moving pickup exit, a thin plate in front of a target and a climb through the upper flight boundary.
