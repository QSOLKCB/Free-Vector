# FV-001 technology review

Free-Vector owns its flight physics, mission state, terrain and controls. The following review covers the exact QSOLKCB snapshots linked below, their root licences, documentation and selected source. The maturity descriptions refer to those snapshots. None of the donor test results count as Free-Vector evidence.

## Technology candidates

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
