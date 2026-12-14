# Technology review

## FV-005D · The Shipyard

The [current read-only source investigation](SHIPYARD-SOURCES.md) pins both OFFLINE-GAMES games and the FOUNDRY, VANILLAJS, 4XGAMES and OPT comparisons. The fleet extends the existing dealer, control and transaction adaptations. Geometry, bounded collision, previews and persistence use native project code. No new runtime dependency.

## FV-005C · Controller research

[Controller sources](CONTROLLER-SOURCES.md) pins VANILLAJS and OFFLINE-GAMES down to the files consulted. We retained the existing menu adaptation, adapted in-page confirmations and added an independent mapper for multiple devices. No new runtime dependency. [INVARIANT issue 18](https://github.com/QSOLKCB/INVARIANT/issues/18) is the question tested in [Input equivalence](INPUT-EQUIVALENCE.md). All three repositories remain read-only.

## FV-005B · Career convergence

The [OFFLINE-GAMES assessment](OFFLINE-GAMES-CONVERGENCE.md) and [source inventory](../evidence/fv-005b/donor-lock.json) pin Vagrant Stars, Ironwake and INV-012. Free-Vector adapts parts of four game files. Its own [economic corpus](../scripts/economy-corpus.js) compares transfers against an independent integer calculation. An additional [donor verifier](../scripts/verify_donor.py) checks the original files and measures differences in the adapted logic. The [shared-universe note](SHARED-UNIVERSE.md) records definitions, units and conflicts across the five projects.

## FV-005 · Interior geometry, activity and performance

Checked the six QSOLKCB default heads below on 14 December 2026. The 12 linked files and six root licences were fetched by exact commit. For each, hashing the UTF-8 content with its Git blob header reproduced the object ID in the corresponding tree. All six root licences match Apache-2.0 blob `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64`. This verifies file identity. Donor builds and tests were **NOT RUN**. The review requires no new code, art, sound, runtime library or build tool from these projects. Future imports would require checking per-file rights and nested dependencies, retaining applicable notices and recording changes.

### FOUNDRY · `366eeb755ec2dfcaad4fa8af287f48352a447064`

[`docs/LOD.md`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/docs/LOD.md#L25-L45) compares static model levels against the original and adjacent levels. [`docs/QUALIFICATION.md`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/docs/QUALIFICATION.md#L7-L33) separates sampled error, usage, visual approval and redistribution. This fits a future authored machinery asset. A good silhouette from selected views cannot establish tunnel clearance or prove the absence of a thin protrusion. Generate the physical envelope first and keep mesh detail independent of the flight query.

### BlackSector · `4914276742188da1e317b0b99a84ef904a3e0461`

[`src/game/occlusion.js`](https://github.com/QSOLKCB/BlackSector/blob/4914276742188da1e317b0b99a84ef904a3e0461/src/game/occlusion.js#L1-L22) and the [`src/render/occlusion.js`](https://github.com/QSOLKCB/BlackSector/blob/4914276742188da1e317b0b99a84ef904a3e0461/src/render/occlusion.js) re-export use an upright actor and a floor-to-ceiling occluder. A view along a shaft can see over a wall with the same horizontal projection. That shortcut would hide valid targets. [`src/audio/industrial.js`](https://github.com/QSOLKCB/BlackSector/blob/4914276742188da1e317b0b99a84ef904a3e0461/src/audio/industrial.js#L1-L49) separates presentation noise from layout randomness and synthesises complementary loops. Keep this separation for machinery sound while preserving Free-Vector’s own audio lifecycle.

### Vehicular-Warfare · `1c1085ba2edae2e78cb77f67794c1e110da3e08c`

[`sim/terrain.js`](https://github.com/QSOLKCB/Vehicular-Warfare/blob/1c1085ba2edae2e78cb77f67794c1e110da3e08c/sim/terrain.js#L49-L61) uses a single-valued surface for sight. [`sim/world.js`](https://github.com/QSOLKCB/Vehicular-Warfare/blob/1c1085ba2edae2e78cb77f67794c1e110da3e08c/sim/world.js#L144-L160) shortens a moving target's displacement to the fraction of a tick occupied by a clipped trace, then orders contacts. Matching time intervals matters around moving doors. A ground-only sight test cannot detect partitions or cover in a room with a ceiling.

### VANILLAJS · `a44fba969df9af058d778e92fea87824ffb574f8`

[`modules/collision/index.js`](https://github.com/QSOLKCB/VANILLAJS/blob/a44fba969df9af058d778e92fea87824ffb574f8/modules/collision/index.js#L166-L208) subtracts translation from a segment step before testing an axis-aligned box. This is a useful independent reference for a rigidly translating shutter. It assumes fixed extents and linear translation over that interval. It cannot by itself establish coverage for a rotating wing or blade.

### OPT · `90ac117a0cf9473b48f8a045bdb02fffce5941c8`

[`optimizations/OPT-REDUCE-001-early-working-set-reduction.md`](https://github.com/QSOLKCB/OPT/blob/90ac117a0cf9473b48f8a045bdb02fffce5941c8/optimizations/OPT-REDUCE-001-early-working-set-reduction.md#L35-L53) requires moving a filter earlier to preserve membership, ordering and observable events. Distance and frustum tests may trim draw work. Suppressing off-camera alarms, collisions or mission events would change the simulation. [`optimizations/OPT-OBS-001-retain-unsuccessful-measurements.md`](https://github.com/QSOLKCB/OPT/blob/90ac117a0cf9473b48f8a045bdb02fffce5941c8/optimizations/OPT-OBS-001-retain-unsuccessful-measurements.md#L15-L45) distinguishes retained failed attempts from successful measurements. Keep the prior software-renderer results beside new measurements. A cheap render on a different workload cannot establish an improvement.

### INVARIANT · `47bec78c46485f98d6b247fa60fce4bb32fc8555`

[`proofs/Invariant.lean`](https://github.com/QSOLKCB/INVARIANT/blob/47bec78c46485f98d6b247fa60fce4bb32fc8555/proofs/Invariant.lean#L53-L68) requires a sufficient cache key and a correct stored value. A facility ID can identify a static layout only within its world and generation rules. A sight result across a shutter also depends on its movement state. [`invariants/INV-012.md`](https://github.com/QSOLKCB/INVARIANT/blob/47bec78c46485f98d6b247fa60fce4bb32fc8555/invariants/INV-012.md#L24-L39) gives a counterexample to using conservation alone to detect duplicate transfers. Apply the same caution to mission credit. Check the identity of the settled event separately from totals. No economic ledger or Lean proof of game behaviour follows from the review.


Free-Vector owns its flight physics, mission state, terrain and controls. The following review covers the exact QSOLKCB snapshots linked below, their root licences, documentation and selected source. The maturity descriptions refer to those snapshots. None of the donor test results count as Free-Vector evidence.

## FV-004 · Reuse within Free-Vector

No external import or new runtime dependency. The new rules use the existing atlas, continuous contact queries, airframe meshes, combat state, CSS menus, generated sound and offline builder. The browser and input replay pilots are test utilities. Three.js stays at r180 with its existing notices and lockfile. The [matched flight study](PACING.md) tests preservation on this project’s own code.

## FV-003 · Destruction and presentation

On 14 December 2026 the three default branch heads still matched the earlier study. For each source cited below and all three root licences, the Git blob ID calculated from the downloaded UTF-8 bytes and Git header matched the pinned tree. The root Apache-2.0 licences share blob `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64`. This review covers design ideas. No additional donor code or assets are required. Any later import must preserve applicable licence and attribution notices, identify modified files and check third-party terms separately. Donor tests were **NOT RUN**. See the [Free-Vector checks](../evidence/fv-003/) for this build.

### [BlackSector](https://github.com/QSOLKCB/BlackSector/tree/4914276742188da1e317b0b99a84ef904a3e0461) · `4914276742188da1e317b0b99a84ef904a3e0461`

[`src/render/sector-fx.js`](https://github.com/QSOLKCB/BlackSector/blob/4914276742188da1e317b0b99a84ef904a3e0461/src/render/sector-fx.js#L92-L141) tracks each shutdown by object and death tick. Six retained bursts feed instanced fragments, sparks and textured plumes. [`tests/sector-fx.test.js`](https://github.com/QSOLKCB/BlackSector/blob/4914276742188da1e317b0b99a84ef904a3e0461/tests/sector-fx.test.js#L25-L84) exercises repeated and skipped draws, replay isolation and capacity. Tick-based ageing suits a paused photo view. The room floor, short effect distances and 60 Hz timing would give incorrect results over Cinder Reach. Use local terrain and 120 Hz flight time.

### [Vehicular-Warfare](https://github.com/QSOLKCB/Vehicular-Warfare/tree/1c1085ba2edae2e78cb77f67794c1e110da3e08c) · `1c1085ba2edae2e78cb77f67794c1e110da3e08c`

RIDGEFIRE separates the digest of all events from a 96-event history in [`sim/world.js`](https://github.com/QSOLKCB/Vehicular-Warfare/blob/1c1085ba2edae2e78cb77f67794c1e110da3e08c/sim/world.js#L51-L70). Its [`game/view.js`](https://github.com/QSOLKCB/Vehicular-Warfare/blob/1c1085ba2edae2e78cb77f67794c1e110da3e08c/game/view.js#L107-L122) draws recent impacts within a fixed vertex budget. [`game/tracers.js`](https://github.com/QSOLKCB/Vehicular-Warfare/blob/1c1085ba2edae2e78cb77f67794c1e110da3e08c/game/tracers.js) preallocates its dynamic buffer. This is a useful capacity model. The renderer and helicopter controls are specific to that game. Authoritative secondary damage must survive any visual event eviction. The donor damage function also relies on its callers to exclude dead targets, so it cannot establish single settlement by itself.

### [FOUNDRY](https://github.com/QSOLKCB/FOUNDRY/tree/366eeb755ec2dfcaad4fa8af287f48352a447064) · `366eeb755ec2dfcaad4fa8af287f48352a447064`

[`foundry/preview-resources.js`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/foundry/preview-resources.js#L4-L27) uses identity sets and idempotent cleanup for shared meshes, materials and textures. [`sdk/three.js`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/sdk/three.js) ties cleanup to the lifetime of an imported asset. The same ownership principle applies to reusable debris batches. The SDK handles imported models and provides no runtime fracture simulation. An authored wreck would need its own geometry and rights checks under [`docs/QUALIFICATION.md`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/docs/QUALIFICATION.md). Procedural parts can keep their existing physical identity without a new GLB loader or build dependency.

## FV-002 · The Terraformer

On 14 December 2026 the default heads of all five projects below still matched the FV-001 revisions. The checks focused on the new world, solid landmarks and distance-based detail. All twelve files linked here and the five root licences matched their Git tree entries after independently hashing the downloaded UTF-8 bytes with the Git blob header. The root licences share Free-Vector’s Apache-2.0 blob `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64`.

### [Vehicular-Warfare](https://github.com/QSOLKCB/Vehicular-Warfare/tree/1c1085ba2edae2e78cb77f67794c1e110da3e08c) · `1c1085ba2edae2e78cb77f67794c1e110da3e08c`

RIDGEFIRE builds its complete valley and computes one global slope-based clearance in [`sim/terrain.js`](https://github.com/QSOLKCB/Vehicular-Warfare/blob/1c1085ba2edae2e78cb77f67794c1e110da3e08c/sim/terrain.js#L21-L61). Its [`game/scenery.js`](https://github.com/QSOLKCB/Vehicular-Warfare/blob/1c1085ba2edae2e78cb77f67794c1e110da3e08c/game/scenery.js) samples ground separately at the crossing lamps and masts. Its [`sim/world.js`](https://github.com/QSOLKCB/Vehicular-Warfare/blob/1c1085ba2edae2e78cb77f67794c1e110da3e08c/sim/world.js#L145-L159) orders terrain and box intersections by time. Free-Vector anchors the parts of each site to the shared field and resolves the earliest obstruction, but keeps its own swept, rotating [Kestrel hull](COLLISION.md). One offset based on the steepest slope across the whole world would penalise every low pass.

### [FOUNDRY](https://github.com/QSOLKCB/FOUNDRY/tree/366eeb755ec2dfcaad4fa8af287f48352a447064) · `366eeb755ec2dfcaad4fa8af287f48352a447064`

FOUNDRY’s [`scripts/foundry_blender.py`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/scripts/foundry_blender.py) reduces a supplied static GLB and resizes textures. [`scripts/lod.py`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/scripts/lod.py) can generate levels or assess supplied candidates. The [landmarks](LANDMARKS.md) here start as seeded parts with physical extents. Generating the visual mesh from those same parts keeps the geometry auditable without an intermediate model export.

For a future authored model, [`docs/LOD.md`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/docs/LOD.md#L35-L52) compares each level against both the original and its neighbour in metres, including surface samples and silhouettes. [`foundry/lod-policy.js`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/foundry/lod-policy.js#L43-L59) previews distance changes with dwell and error limits. Sampled distances cannot prove hull containment. [`docs/WORKSHOP.md`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/docs/WORKSHOP.md) and [`docs/QUALIFICATION.md`](https://github.com/QSOLKCB/FOUNDRY/blob/366eeb755ec2dfcaad4fa8af287f48352a447064/docs/QUALIFICATION.md) separate processing, visual review and redistribution. FV-002 checks terrain borders and landmark containment locally. FOUNDRY GLB qualification and Blender generation were **NOT RUN**. There is no new GLB in this distribution.

### [OPT](https://github.com/QSOLKCB/OPT/tree/90ac117a0cf9473b48f8a045bdb02fffce5941c8) · `90ac117a0cf9473b48f8a045bdb02fffce5941c8`

[`optimizations/OPT-CACHE-001-working-set-aware-cache-capacity.md`](https://github.com/QSOLKCB/OPT/blob/90ac117a0cf9473b48f8a045bdb02fffce5941c8/optimizations/OPT-CACHE-001-working-set-aware-cache-capacity.md) is a proposed measurement policy. Apply it by looking at time, eviction and residency together. A high hit rate alone cannot establish faster flight. The [terrain implementation](../src/terrain.js) keeps up to 1,024 reusable patches per world and evaluates missing samples independently of camera visibility.

### [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS/tree/a44fba969df9af058d778e92fea87824ffb574f8) · `a44fba969df9af058d778e92fea87824ffb574f8`

[`modules/terrain/index.js`](https://github.com/QSOLKCB/VANILLAJS/blob/a44fba969df9af058d778e92fea87824ffb574f8/modules/terrain/index.js#L1-L46) splits a cell on the same diagonal but copies a dense field into float64 storage and caps either axis at 128 cells. At 40 m spacing the two trials need 1,600 and 3,200 cells per axis. A per-patch adapter would duplicate storage and require cross-patch tracing. The existing native sampler stays in use.

### [INVARIANT](https://github.com/QSOLKCB/INVARIANT/tree/a6a96ad9404faf25bdec37422140d72c27f4921b) · `a6a96ad9404faf25bdec37422140d72c27f4921b`

The `cache_hit_sound` theorem in [`proofs/Invariant.lean`](https://github.com/QSOLKCB/INVARIANT/blob/a6a96ad9404faf25bdec37422140d72c27f4921b/proofs/Invariant.lean#L53-L68) requires sufficient keys and a correct stored result. Matching a slot index alone is insufficient. Each Free-Vector cache belongs to one seed and extent. Access checks both signed patch coordinates and the requested local knot. A replacement clears all old samples. This is an executable design check, with no claim of a Lean proof for the game.

### Independent validation and licences

- **PASS** on Bun 1.4.5. Nine focused Free-Vector checks covered terrain seams and staging, landmark geometry and disposal, the 620 m/s wing regression, rigid hull coverage and structure intersections. Reproduce the broader suites with `bun test tests/geography.test.js tests/structures.test.js tests/hull.test.js`.
- **PASS** on both trial widths. At seed 49619, cycle through the four knot pairs from X ∈ {−492, 532} and Z ∈ {−491, 533}. The keys alias the same slot. After priming it, each of 1,000 reads forced an eviction and matched a separate world’s uncached surface height at the same grid knot.
- **PASS** for `uv run --no-project python scripts/verify_vendor.py`. The existing MIT three.js modules and notice match the [per-file lock](../vendor/three/lock.json). No additional source, data or assets were copied. The reuse boundaries below still apply.

## FV-001 · Technology candidates

### [BlackSector](https://github.com/QSOLKCB/BlackSector/tree/4914276742188da1e317b0b99a84ef904a3e0461)

`4914276742188da1e317b0b99a84ef904a3e0461` · Apache-2.0

BlackSector v1.0.0 ships an offline game. Its `scripts/package_offline.py` combines a local browser entry, notices, member hashes and a ZIP with fixed metadata. Borrow the distribution approach. The shooter’s level topology, model recipes and imported assets remain outside this project.

### [FOUNDRY](https://github.com/QSOLKCB/FOUNDRY/tree/366eeb755ec2dfcaad4fa8af287f48352a447064)

`366eeb755ec2dfcaad4fa8af287f48352a447064` · Apache-2.0

FOUNDRY’s AF-010 release candidate separates local resource admission in `sdk/runtime.js` from its Three.js adapter. It can check embedded GLBs, compare simplified geometry, prepare LODs and package reviewed assets for runtime use. Its `vendor/lock.json` pins the upstream renderer. The first ship and landscape are generated in code. Defer the GLB pipeline until it has a concrete asset to qualify. Revisit the original mesh, simplified silhouette and package size together. Keep collision authority in the game.

### [Circuit-Overdrive](https://github.com/QSOLKCB/Circuit-Overdrive/tree/d30154efc285318a9ffa781d7dbc0e33df83d21e)

`d30154efc285318a9ffa781d7dbc0e33df83d21e` · Apache-2.0

Circuit Overdrive has a browser racing game, controller mapping and multiple replay generations. `scripts/replay-drive.mjs` bounds input size, looks up the revision and selects a compatible replay path. Retain the practice of identifying the rules and input trace together. Its Node CLI, track progress and recovery assumptions would add a second runtime or unrelated game rules.

### [FPSJS](https://github.com/QSOLKCB/FPSJS/tree/f0cc54bb5b9df01b3a65ea1c90f3cbedb43050e12c1107b0c112890bff8862e7)

`f0cc54bb5b9df01b3a65ea1c90f3cbedb43050e12c1107b0c112890bff8862e7` · Apache-2.0

The FPSJS v1 SDK has a playable reference mission and same-runtime replay verification. Its `docs/SDK.md` describes a standing footprint and routes on an XZ floor, with a one-metre movement limit. Those queries cannot establish clearance for an inverted dive through a triangle heightfield. Use game-specific swept tests. The full 64-digit commit is intentional for this SHA-256 Git repository.

### [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS/tree/a44fba969df9af058d778e92fea87824ffb574f8)

`a44fba969df9af058d778e92fea87824ffb574f8` · Apache-2.0

VANILLAJS includes an established six-axis rigid body and a cockpit lab. In `modules/flight/index.js`, `lookFlight` clears roll and clips pitch short of vertical. `integrateBody` models angular inertia and delegates contacts to box-based sliding. A forward-cruise arcade model with continuous loops and triangle terrain needs different semantics. Keep the camera and sight derived from a single ship orientation, a useful separation illustrated by `docs/COCKPIT_PHYSICS_001.md`.

### [Vehicular-Warfare](https://github.com/QSOLKCB/Vehicular-Warfare/tree/1c1085ba2edae2e78cb77f67794c1e110da3e08c)

`1c1085ba2edae2e78cb77f67794c1e110da3e08c` · Apache-2.0

RIDGEFIRE has helicopter missions, vehicle replays and an experimental voxel view. Its `docs/ARCHITECTURE.md` specifies a 120 Hz simulation and a shared triangle heightfield for rendering, visibility and projectile impacts. Preserve the single ground definition and the read-only camera contract. Its hover and collective controls, separate sight elevation and WebGL 1 presentation do not fit this ship. In particular, a vertical-offset trace only protects the clearance model it defines. It cannot certify contact for a full wing or an arbitrary rigid hull.

### [OPT](https://github.com/QSOLKCB/OPT/tree/90ac117a0cf9473b48f8a045bdb02fffce5941c8)

`90ac117a0cf9473b48f8a045bdb02fffce5941c8` · Apache-2.0

OPT publishes executable reference algorithms and contract boundaries. `optimizations/OPT-ID-001-semantic-identity-before-reuse.md` demonstrates the risk of equating cases by name or count. Apply this to terrain caches and replay checks. A reused chunk must mean the same seed, spatial region and sampling rule. Benchmark on the target renderer before claiming a gain.

### [INVARIANT](https://github.com/QSOLKCB/INVARIANT/tree/a6a96ad9404faf25bdec37422140d72c27f4921b)

`a6a96ad9404faf25bdec37422140d72c27f4921b` · Apache-2.0

Generation I has an executable catalogue and a scoped Lean development. In `proofs/Invariant.lean`, `equal_steps_equal_histories` assumes equal transition functions. Here the practical check is to run the same tick commands under different render schedules and compare authoritative state. The theorem alone says nothing about the browser’s floating-point behaviour.

### [PROVENANCE](https://github.com/QSOLKCB/PROVENANCE/tree/2db834540e2f585ceda3be7ff7e46286c15d8b6c)

`2db834540e2f585ceda3be7ff7e46286c15d8b6c` · MPL-2.0

PROVENANCE has an independently verifiable evidence format. `docs/BUNDLE.md` separates manifests, content identities, events and custody. Use SHA-256 to bind the playable ZIP to a review record, with source identities recorded separately. These receipts establish byte identity only. They carry no signature or PROVENANCE bundle conformance claim.

## Reuse boundaries

The game retains its original Apache-2.0 licence. The Apache projects share those terms at repository level. Imported files still need individual provenance, notices, change markings where appropriate and a check of nested dependencies. PROVENANCE uses file-level MPL-2.0 terms. Its source stays separate. No game artwork, sound, maps or mission data were taken from these repositories.

Three.js r180 is the single borrowed rendering library. The core, WebGL module and MIT licence come from the FOUNDRY snapshot above. All three files also matched the bytes and Git blob IDs fetched independently from [the upstream commit](https://github.com/mrdoob/three.js/tree/0af9729d0c143a86a1d725d6e2c3ad83301f3f34). No FOUNDRY SDK, examples or loaders are included. [The local lock](../vendor/three/lock.json) records the original revision, byte counts and file hashes. Run `uv run --no-project python scripts/verify_vendor.py` to check these bytes offline.

See [asset provenance](ASSET-PROVENANCE.md) for the shipped inventory.

## Local fleet operations

See the [FV-006C study](FLEET-PROVENANCE.md) for the read-only donor revisions, file records, licences and boundaries of reuse. The [carrier study](CARRIER-OPERATIONS.md) separates rational reference observations from native floating-point and serial lifecycle tests. The new systems run on the existing 120 Hz flight clock.
