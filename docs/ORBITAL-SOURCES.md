# Orbital Network source review

The [source manifest](../evidence/fv-006b/donor-sources.json) records 82 verified file and revision pairs. For each entry the commit and path identify a source file and the blob identifies its bytes. To reproduce a check in a donor checkout, compare `git rev-parse <commit>^{tree}` and `git rev-parse <commit>:<path>` with that entry. For a separate raw copy use `git hash-object --no-filters <file>`.

## Revision check

GitHub main revisions inspected on 15 December 2026, Adelaide. The first five match [Ascension](ASCENSION-SOURCES.md). The 4XGames pin matches [Alien Horizons](HORIZONS-PROVENANCE.md).

| QSOLKCB repository | Main commit |
| --- | --- |
| OFFLINE-GAMES | `2ccc87108316327ff19b622d62952114d555aee7` |
| GALAXY | `f219bb427b3a9b0c93900169d903f48f410ae67a` |
| FOUNDRY | `366eeb755ec2dfcaad4fa8af287f48352a447064` |
| VANILLAJS | `a44fba969df9af058d778e92fea87824ffb574f8` |
| OPT | `90ac117a0cf9473b48f8a045bdb02fffce5941c8` |
| 4XGames | `214827c22daa06b223386990ddd6885d9c22c342` |
| INVARIANT | `3c61c5fbbfc5e29037fea07dd637b731950818f4` |

These are read-only design references. The recommendations below require independent Free-Vector tests. No source, model, soundtrack or test result is transferred by this review. The root licences are Apache-2.0. GALAXY's adapted VORTEX browser files including `galaxy-core.js` and `renderer.js` retain MPL-2.0. Leave these upstream. OFFLINE-GAMES has project and individual game notices, including its vendored VANILLAJS modules and OPT attribution. Preserve matching licences, notices and change records if code is ever ported. Existing Free-Vector notices still apply.

## VAGRANT STARS

The [development guide](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/HOW_TO_MAKE_OFFLINE_GAMES.md) favours testing one complete local trade and recovery loop before multiplying jobs. Keep command sampling, simulation, presentation and save validation separable. Below, paths start at `VAGRANT_STARS/js/sim/`.

- **Station design.** In `models.js`, station specifications drive the model and `stationBoxes`. Spindles, yards and depots have distinct structures. Adapt this shared part description to the existing Three.js renderer, using physical metres. Treat approach lights as navigational cues. The donor rock base collides against a central box with a 0.62 scale factor. Its silhouette cannot certify a Free-Vector gate clearance.
- **Routes.** `world.js` lines 61–120 builds lanes from pairs in `data.js`, asks `hazards.js` for a viable path, trims both station ends and includes every bend as a ring. The layout rejects short legs and excludes rocks by distance to each segment. Apply the same checks to approach and departure legs. Endpoint tests alone miss a rock halfway along a lane.
- **Flight.** Lines 396–417, 496–499 and 688–696 track a signed distance along the path, support voluntary release and forward a stale entry target to the far destination. The donor accelerates to 2,600 distance units per second, writes the sampled position directly and returns before the usual flight collision step. Keep Free-Vector's physical flight authority and swept checks. A pilot entering off-centre must never snap onto a centreline. A lane exit still needs a separate docking event.
- **Asteroids.** `scatterRocks` uses a seeded radial disc sample weighted by the square root of a uniform variate, thickness taper, radius and model index. Six cached meshes have two levels of detail. Adopt bounded variant reuse. Keep persistent rock identities independent of rendering order and detail. A swept broad phase must cover the entire displacement plus the craft envelope.
- **Traffic.** `world.js` around line 810 weights outlaws near lairs and downweights them near patrolled ports. `encounters.js` distinguishes an ambient limit of 18 and a reserve of four. `ai.js` distinguishes trader behaviour and rejects an in-lane target. Reuse weighted risk and budget separation as design principles. Exact caps, lane immunity and crew behaviour need local pacing tests. A generated cargo drop from a trader loot table is insufficient evidence of a ledger shipment.
- **Boards and dealers.** `missions.js` keys jobs to seed, board and base, and checks the courier destination on docking. `player.js` checks mount class, capacity and price. Retain these distinctions. Donor sales and mission awards change pilot funds without a matching debit to a finite local treasury. Keep the Free-Vector journal, stock, escrow and receipt rules for all transactions.

## IRONWAKE and the capital fleet boundary

In `IRONWAKE/js/sim/models.js`, `capitalModel` separates vessel geometry from mount positions and engines. Its station parts also supply the collision boxes. `world.js` groups escorts around a leader, refreshes light and heavy target choices on a bounded schedule, and allocates incoming damage to one of four horizontal shield sectors. Its plan-view geometry and docking at y = 0 cannot directly model vertical approaches or a manoeuvring carrier.

For FV-006C keep a capital vessel's persistent serial independent of its formation and moving docking frame. Identify hangar slots and ports relative to their parent. During launch or recovery include parent velocity and rotational motion at the slot. A recovered fighter must occupy exactly one berth or one active flight. Require separate qualification for carrier-relative clearance, escort orders, tracking, dorsal and ventral coverage, and carrier, cruiser, battleship, corvette and bulk-freight roles. No heavy command system is inferred from a mesh or a station visit.

`data.js` derives a shortage or glut from seed, day and station **index**. Reordering stations would change the result. Prefer durable station identities. The rock drop in `world.js` samples ore or crystals and expires pickups after a timer. A future mining system needs explicitly depleted deposits, stock custody and independent loss accounting. Keep that work in FV-006D.

## Supporting technology

| Reference | Decision |
| --- | --- |
| GALAXY | Seeded logical star IDs and bounded render samples are useful presentation patterns. Keep sky samples separate from physical contacts. Preserve the existing local renderer. |
| FOUNDRY | `glb.js`, `lab-budget.js` and `lod-policy.js` validate resource budgets, including simultaneous preview costs. Preview normalization in `model-bounds.js` scales and translates geometry. It would change physical station clearances. The private benchmark hashes in `catalog.js` supply no redistributable models. |
| VANILLAJS | Inspect `modules/collision` for moving sweeps, `modules/geometry` for box batching and frustum tests, and `modules/gamepad` for release checks. The space lab's range-and-speed docking test and SI orbital integration serve different rules. Retain the existing normalized controls, full gate crossing and fixed local frame. |
| OPT | REDUCE-001 supports pruning distant candidates before exact queries. Compare all hits and tie order against exhaustive sweeps. PRUNE-001 requires a valid exclusion bound. CACHE-001 requires measured working-set evidence. Keep unsuccessful frame measurements under OBS-001. No performance result transfers. |
| 4XGames | `js/content.js` checks hull and faction restrictions and `js/core.js` separates facilities and diplomatic trade income from rendering. Adapt content validation. Its empire income per relationship would bypass finite station treasuries. Retain local faction identities and commercial accounting. |

## Independent checks required

[INVARIANT PR #20](https://github.com/QSOLKCB/INVARIANT/pull/20) merged with head `a7f19e1f9f1abea05912727d055a8cd84cb60abb`. The three specification files, three Python reference files and flight representation note have identical blobs on current main. The older Ascension main pin `47bec78c46485f98d6b247fa60fce4bb32fc8555` is retained separately.

- **INV-012** transfers a nonnegative integer between distinct fixed accounts. Check each commodity, in-transit custody, supply changes, treasury debits and retry identities separately. A balanced transfer to the wrong destination still conserves stock.
- **INV-013** compares a finite trace given identical normalized inputs and all other inputs. Exercise release, reconnect and command edges at a gate and across the station UI. Synthetic histories cannot establish physical compatibility.
- **INV-014** uses exact rational rotations with a drifting origin. Check forward coordinates independently, then test inverse error and the original patch decision. The [Vesper counterexample](COORDINATE-FRAMES.md) reconstructs 12,000 m as 11,999.99999999997 m. Keep thresholds in original patch coordinates.
- Current main also contains a draft **INV-015** seen-pair admission rule marked pending owner admission. A repeated observation can be suppressed by a stable event and recipient identity. Save restoration, payload conflicts, authorisation, settlement and abandonment need additional checks. This observation does not add an admission claim or modify INVARIANT.
