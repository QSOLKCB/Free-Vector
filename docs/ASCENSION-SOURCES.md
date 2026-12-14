# Ascension technology review

On 15 December 2026 in Adelaide, the six main branch heads still matched [the Alien Horizons investigation](HORIZONS-PROVENANCE.md). The checks covered all six commits and trees, with Git blob IDs recalculated for 50 paths at those revisions. A separate check covered five paths at the candidate revision of INVARIANT PR #20, including its unchanged licence. The [source manifest](../evidence/fv-006a/donor-sources.json) lists every path, Git object ID and the local probe results. All donor access was read-only. This review imports no code, art, data or runtime libraries.

| QSOLKCB project | Reviewed revision |
| --- | --- |
| OFFLINE-GAMES | `2ccc87108316327ff19b622d62952114d555aee7` |
| GALAXY | `f219bb427b3a9b0c93900169d903f48f410ae67a` |
| FOUNDRY | `366eeb755ec2dfcaad4fa8af287f48352a447064` |
| VANILLAJS | `a44fba969df9af058d778e92fea87824ffb574f8` |
| OPT | `90ac117a0cf9473b48f8a045bdb02fffce5941c8` |
| INVARIANT · main | `47bec78c46485f98d6b247fa60fce4bb32fc8555` |
| INVARIANT · [PR #20](https://github.com/QSOLKCB/INVARIANT/pull/20) | `a7f19e1f9f1abea05912727d055a8cd84cb60abb` |

## What transfers to local space

I reviewed the [pinned source](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/HOW_TO_MAKE_OFFLINE_GAMES.md) of the [offline games guide](https://qsolkcb.github.io/OFFLINE-GAMES/HOW_TO_MAKE_OFFLINE_GAMES.md). Its site build includes that file. Keep local dependencies and qualify the whole pilot loop through docking and reloading. Free-Vector already bundles modules for direct file launch.

**Vagrant Stars** separates targeted ships, signals and fixed destinations. Its AI steers in body space, staggers perception checks and follows leader-relative offsets until combat breaks formation. Reuse these principles within the existing squadron and selection rules. Projected mouse picking is a display aid. It cannot prove a hit or allow a hidden contact to take damage.

The donor builds a station and approximate solid boxes from common part definitions. A 600-unit grid indexes static colliders. It places seeded rocks away from ports and lanes, checks approach segments against planetary hazards with formation clearance and defers failed placements. For a small outpost prefer direct checks against the same bounded geometry used by the renderer, with a swept service aperture. Validate the entire departure and approach, including the turn back toward the surface. The donor permits docking by range and standing and its `enterSystem` replaces ships and projectiles. Neither operation can stand in for a continuous ascent. Its assisted, drift and cruise presets also have different steering and speed laws.

**Ironwake** offers capital silhouettes from separate length, beam and height, modular mount positions, leader offsets, four shield sectors, rechargeable deflectors and turret scans for light and heavy targets. Reserve these ideas for carriers and large fleets. Its X/Z signal-clearance test and planar broadsides omit vertical separation. A future moving carrier also needs a moving approach frame and relative velocity at the aperture.

**Celestial presentation** in both games uses the same seeded surface baker and reuses textures by palette and seed. GALAXY hashes logical stellar IDs with independent sample lanes and limits resident points. Keep stars and distant curvature in presentation. A sphere texture cannot establish navigable terrain, a descent corridor or the position of a settlement.

**FOUNDRY** measures preview bounds, checks LOD selection using separate approach and departure distances and limits switching by dwell time. Its ownership scope releases shared assets once. Use these ideas for bounded visual detail and resource disposal. Preview fitting and sample error alone cannot qualify hull clearance or certify solid geometry.

**VANILLAJS** provides action and gamepad mappings, assisted rigid bodies, axis-aligned cube sweeps, constant-velocity lead estimates and SI orbit utilities. Preserve Free-Vector's mixed-device sampling, orientation-aware hull, projectile sweeps and 120 Hz arcade rules. Kepler motion would change dynamics. A frame transform by itself must preserve the represented trajectory.

**OPT** gives two tests for proposed optimisations. Require an exact necessary condition before skipping work, such as disjoint vertical intervals for the whole swept hull and a bounded obstacle. Retain failed measurements and remeasure the actual flight including descent. The reference examples establish no speedup here.

**INVARIANT** documents INV-012 as a candidate. Keep integer balancing separate from admission, quantity, destination, revision and duplicate checks. A repeated transfer can balance twice. A frame change must leave every economic account and identity untouched. Test coordinate reconstruction and same-dynamics stepping separately under stated tolerances. No catalogue entry or novelty claim follows from this investigation.

## The separate coordinate reference

[PR #20](https://github.com/QSOLKCB/INVARIANT/pull/20) was open at inspection. Its candidate tree was `fb7b06764a4f734e561d8ac7427f85281827170c`. The contributor's [three-contract discussion](https://github.com/QSOLKCB/INVARIANT/blob/a7f19e1f9f1abea05912727d055a8cd84cb60abb/docs/FLIGHT-REPRESENTATION.md) separates commodity totals, normalised input histories and equivalent spatial representations. This additional investigation focused on INV-014. No upstream test counts contribute to the Free-Vector suite.

Four focused donor tests passed in an isolated directory. A [separate exact arithmetic implementation](../scripts/frames-exact.py) used rational complex multiplication to compare 1,944 position and velocity cases and 27 constant-velocity steps with the pinned Python reference. [The comparison](../evidence/fv-006a/frames-donor.json) covers fixed axes with constant origin velocity. Ascension uses fixed origins, with separate checks on actual floating-point transforms, movement, attitude and collision geometry. [The game measurements](COORDINATE-FRAMES.md) retain an example where a tiny altitude reconstruction error would reverse a threshold decision.

## Independent donor probes

I ran the following isolated checks in Bun 1.4.5. They contribute zero cases to Free-Vector qualification.

- In Vagrant's `js/sim/hazards.js`, place a single star of radius 100 at the origin and no planets. Its exclusion radius is 170 plus 30 clearance. For integers i from −512 through 512, set y and z to JavaScript remainders i % 257 and i % 127. Sweep from (−1024, y, z) to (1024, y, z). Compare `hazardFreeApproach` with y² + z² > 40,000. All 1,025 agreed, with 266 clear and 759 blocked. A separate tangent failed clearance as expected. Starting at the centre produced no route. For opposite endpoints on the x axis, `hazardRoute` found two segments. The least independent supporting-line distance, ‖a × b‖ / ‖b − a‖, was 200.95286577212062.
- Bake sky, ice and violet surfaces twice each with `bakeSurface(kind,49619,undefined,64,32)` from Vagrant's `js/environment.js`. Each repeated RGBA buffer matched its SHA-256. This does not establish GPU performance.
- Register the same fake buffer geometry, texture with a closable image and material referencing that texture twice with FOUNDRY's `resourceScope`. Dispose twice. Each resource reported exactly one release. Real WebGL lifetime still requires browser tests.

## Notices

All six root licences are Apache-2.0. Retain applicable notices and record modifications on future transfers. Both game folders in OFFLINE-GAMES vendor VANILLAJS from `6b07c63aca143a34f0d3cf29bb2a7c8bc03e0e5e` and attribute OPT design work separately. Consult each game’s NOTICE.md, the repository NOTICE and the nested provenance records. GALAXY's VORTEX-derived `galaxy-core.js` and `renderer.js` carry MPL-2.0 notices and corresponding source obligations. No such files ship through this review.
