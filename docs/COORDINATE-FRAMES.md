# Ascension · coordinate frames

## Jump Gate · stationary corridors v1

Each jump corridor has its own local origin at the service station. Units are metres, metres per second and 120 Hz ticks. Axes are east, up and south. Local forward is −Z. A station and its gate are 5,000 m apart. These bounded orbital environments are fictional compressed traffic corridors. A star chart gives connectivity, with no physical distance between systems defined by the coordinates.

With source and exit anchors $a_s,a_d$ and outward normals $n_s,n_d$, the right-handed yaw $R$ maps $n_s$ to $-n_d$ and leaves up unchanged. At the sampled crossing the transfer is

$$p_d=a_d+R(p_s-a_s),\qquad v_d=R v_s,\qquad q_d=\operatorname{normalize}(q_R q_s).$$

Retain the fraction of a tick beyond the plane and the full transverse offset. Use the gate's inward side on arrival. No speed reset occurs. Admission bounds speed at 350 m/s. During the fictional 180-tick passage the motion sample is frozen. Afterwards ordinary input and guidance can accelerate or brake. Neither the 600 m exit clearance nor the mooring is a displacement applied by the transition.

All anchors are stationary. INV-016 relates instantaneous frames and includes the angular velocity cross product for a rotating basis. It does not supply a rotating swept-contact algorithm. INV-014 alone is insufficient. No moving frame is admitted here. See [source study](JUMP-GATE-SOURCES.md) and the [independent projection check](../scripts/stellar-corpus.js).

## Contract and scope

`survey:v1/<world>` labels a **planet-fixed representation of one playable patch**. All flight, collisions, damage, ammunition and settlement stay on one 120 Hz simulation in patch coordinates, even in space. Changing altitude changes the environment label. The game never respawns the pilot or reconstructs authoritative positions from displayed values.

- Patch axes in order are east, up and south. The origin is the reference sea-level datum at the patch centre. The authored 128 × 128 km square spans ±64,000 m in each horizontal direction. An altitude is a distance along the fixed up axis. A terrain clearance is a separate vertical reading.
- Survey axes are a planet-centred right-handed triad. +X is the equatorial reference meridian, +Y is east at that meridian and +Z points north. The static origin of each patch is on the equator at a reference radius of 128,000 m. This is an arcade scale. The patch is tangent to the reference sphere, with no spherical remapping of terrain or swept volumes. Distance from planet centre minus reference radius is **not** a valid patch altimeter away from the origin.
- Longitudes are Cinder Reach 0°, Iskra 30°, Vesper 75°, Aurelia 130°, Pelagos 175°, Brimstone 245° and Noctis 315° east. They belong to different bodies. These angles identify the local frame, independent of palette and orbital-network chart layout. A future move to another patch or planet must add a new frame ID and an explicit transform with tests at both ends. No planet-to-system position or velocity has been assigned.
- Near-space and orbital labels refer to altitude bands in this same survey volume. The outpost has a fixed surveyed position relative to the surface. There is no gravitational orbit integration, planetary spin, time dilation or hidden change in metres per unit. Velocities are metres per second, and angular velocities radians per second.
- In [the implementation](../src/frames.js), let c and s be the cosine and sine of the longitude. The rotation R has columns east = (−s, c, 0), up = (c, s, 0), south = (0, 0, −1). East cross up equals south, and R is a proper rotation. R is symmetric for this equatorial convention alone. Survey position is R times (x, y + 128000, z). The inverse applies the transpose and subtracts 128000 from its up component. Directions, velocities, angular velocities and gate normals transform by R alone.
- Unit quaternions store x, y, z, w. Attitude maps pilot axes to patch axes, with the nose pointing down local −Z. Premultiply by the survey rotation for a survey attitude. Relative stick and mouse rotations stay in pilot axes. At each tick the reported angular velocity is the shortest relative rotation from previous attitude to current attitude, expressed in world axes, divided by 1/120 second. The launch sample has zero prior motion. A shortest arc cannot reconstruct extra full rotations between samples. An exact half-turn has an ambiguous signed axis.
- Each survey fix contains a nearby point on a 4,096 m grid and a local offset. This is an alternative position encoding. A change of grid cell is a new static origin tag, with no applied velocity or change of authoritative camera position. The same actor ID, projectile ID, player serial, target, station and tick survive. Collision boxes project as centres, half lengths and orientation. Rotating only the min and max corners would lose the actual axes. The real camera position and orientation are visual samples. The render loop may sample less frequently than the simulator.
- If a future origin has velocity u, position needs the time-dependent offset o + t u and velocity needs u. With a time-varying R, velocity also needs the derivative of R applied to position. In this version the survey origin and orientation are fixed. Neither moving nor rotating physics frames are enabled.

## Qualification budget

These bounds precede the floating-point sweep. They apply to binary64 descriptions of positions within 128 km of the patch origin, speed up to 800 m/s for pilots or 3,600 m/s for shots, finite unit quaternions, and rate samples up to 120π rad/s. Array shape, finite components, a broad 512,000 component overflow guard and unit norm are checked separately. The spatial guard is a diagnostic rejection limit, not an expansion of the playable patch.

| Comparison | Limit |
| --- | ---: |
| Position, camera and box centre, maximum absolute component | 1e-7 m |
| Velocity, maximum absolute component | 1e-9 m/s |
| Angular velocity, maximum absolute component | 1e-10 rad/s |
| Attitude, Euclidean quaternion chord after choosing the closer sign | 1e-12 |
| Swept intersection parameter, transverse cases only | 1e-8 of a tick |
| Identities, integer counters and receipts | exact |

## Independent checks

[INVARIANT PR #20](https://github.com/QSOLKCB/INVARIANT/pull/20) at `a7f19e1f9f1abea05912727d055a8cd84cb60abb` supplied an exact rational reference for constant origin drift under a fixed proper rotation. The [five pinned file identities](../evidence/fv-006a/frames-donor.json) cover its executable, tests, invariant, synthesis and Apache-2.0 licence. The candidate was read-only. No donor code ships with the game.

The [local reference probe](../scripts/frames-exact.py) uses exact complex multiplication of the horizontal pair. It repeats 1,944 forward and inverse examples, including the 3/5 and 4/5 rotation, and 27 constant-velocity examples using the advanced time in the moving-origin term. All agreed with [the pinned reference](https://github.com/QSOLKCB/INVARIANT/blob/a7f19e1f9f1abea05912727d055a8cd84cb60abb/invariants/inv014.py) in a separate run. Four upstream unit tests also passed in an isolated directory. Those checks concern only the exact model. The owner's upstream Python, Bun and Lean results remain independent evidence.

[The game probe](../scripts/frames-check.js) compares against survey basis anchors computed separately at high decimal precision. It builds reference quaternions from the bisector of the two east axes and advances the pilot directly in the survey basis with independently implemented quaternion multiplication. For 1,024 seeded cases it compares the result with a real Free-Vector simulation tick followed by the survey transform. The pilot applies yaw and pitch at zero throttle, either coasting at 65 m/s or braking from 800 m/s. Under those conditions the applicable speed law is identical on both sides. Matching flight in different media with different boost or throttle rules is outside this claim.

[Recorded results](../evidence/fv-006a/frames.json) include all seven frames, 65,536 repeated conversions, 1,024 changes of origin, camera offsets, 1,024 transverse hits on individual outpost boxes and 1,024 nearby misses. The contact comparison uses an independently expressed ray and the oriented face plane. Each simulation step starts from a synthetic clear pose near one of the two new boundaries. Separate [combat and observation tests](../tests/frames.test.js) cross a cell boundary while firing and check the original actor, shot, cargo ledger, navigation and camera. The camera probe uses a known chase offset. These tests do not qualify every trajectory or a moving collision frame.

### Counterexamples

- Identity used as both forward and inverse passes round-trip checks. It disagreed with all 1,024 independent forward anchors.
- On Bun 1.4.5 the Vesper patch point (1, 12000, 0) came back as (1, 11999.99999999997, 0). This meets the numerical budget while reversing a threshold comparison. Domain decisions, swept hits and settlement always use the original local state. The station survey fix resolves once onto an authored grid of integer metres.
- Missing origin drift would report a stationary source at zero speed despite a moving coordinate offset. The exact model includes that term. Converting an offset of one metre through a binary64 origin of 2⁵³ m loses the metre entirely. Production coordinates stay local and reject values that large.

### Reproduce

~~~sh
bun test tests/frames.test.js
bun scripts/frames-check.js
uv run --no-project python scripts/frames-exact.py
~~~

To repeat the optional source comparison, supply a trusted local checkout of the pinned PR revision. This is separate from offline gameplay and normal qualification.

~~~sh
uv run --no-project python scripts/frames-exact.py --reference /path/to/INVARIANT
~~~

Use the published budgets when comparing platforms. Measured residuals describe this finite run. A sign, threshold classification after a hypothetical re-import, or last decimal place may vary on another runtime. No claim of universal floating-point equivalence, global coverage or mathematical novelty is made.

## Orbital Network qualification

No enlargement of the coordinate envelope was necessary. A charter uses the volume above and north of each original relay, leaving the same origin and ceiling. The exchange has a local translation of (−5600, 5000, −34000) metres from that relay. The yard has (+5600, 5000, −34000). The exchange to yard axis is east. Lane progress is the signed dot product of the patch displacement from the entrance with the directed unit axis. Reversing endpoints changes the traversal direction while preserving the physical route ID.

The [survey](../scripts/orbital-survey.js) checks 75,600 forward frame cases in 1,008 layouts using independent meridian constants, with 1e−7 m position and 1e−9 m/s velocity budgets. A separate impact oracle has a 1e−8 fraction budget. Neither tolerance authorises a different gate, lane, reward or collision decision. The Vesper 12,000 m point still reconstructs just below the threshold. All discrete decisions remain in authoritative patch coordinates. Read [geometry and retained failures](ORBITAL-GEOMETRY.md) before moving either endpoint.

## FV-006C · Vessel and aperture frames

A local vector points along the vessel axes. Forward is −Z. Let R rotate the vector into the patch, P and V denote the origin and its velocity, and Ω be the angular velocity expressed in patch axes. At a single instant a local position r and its local derivative u give

    p = P + R r
    v = V + R u + Ω × (R r)

For the inverse, subtract P from p. Subtract V and Ω × (p − P) from v **before** applying the inverse rotation. A stationary deck fitting can have nonzero patch velocity. [The production transforms](../src/carrier.js) supply launch position and velocity as well as the local recovery state. The [carrier report](../evidence/fv-006c/carrier.json) records maximum component errors and the counterexample obtained by omitting angular velocity. This extends the reference work beyond fixed rotations and drift. See [INV-016 and INV-017 reproduction](CARRIER-OPERATIONS.md).

Collision admission requires a stationary service frame. The centre must move from the outside through the gate plane and leave positive radial clearance for the arriving hull. Moving and rotating bases fail closed. The instantaneous derivative tests cannot establish continuous contact under rotation. The Vesper threshold counterexample above still applies. A second [directional shield counterexample](../evidence/fv-006c/turret.json) records a near tie changing sector after survey conversion. Resolve gameplay decisions once in patch coordinates.
