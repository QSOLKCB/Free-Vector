# Invariants and evidence · FV-005D

## Corporate Sovereignty

For a fixed opening journal and ordered admitted commands the next state is a deterministic reduction. The assignment, custody and vote are separate events. The last sample must come from physical extraction. Chapter decisions consume the matching sealed file once. The sum of paid grants and the investigation balance stays at 12,000 credits. Unsuccessful flights never submit a payment. An interrupted write never publishes the new state. [Replay and counterexamples](../evidence/fv-007/README.md) provide executable tests. A formal theorem and external identity authentication remain outside this test.

## FV-005D · The Shipyard

- Journal reconstruction binds the exact v1 byte prefix, upgraded state, receipt IDs and revision boundary independently of balance conservation. [Interrupted writes and replay](../tests/fleet-log.test.js) exercise refusal and idempotence.
- A vessel has one location. A fitting moves with its magazine. One active hull must carry all personal and sealed cargo. Slot compatibility, ammunition, rank, dealer, treasury and revision checks must all hold before publication. [Independent purchase corpus](../scripts/shipyard-corpus.js) · [Progression](../scripts/fleet-progression.js).
- [Rigid geometry](../tests/fleet-geometry.test.js) and [flight checks](../tests/fleet-flight.test.js) cover the declared contact bounds and both stock profiles. [Range checks](../tests/shipyard-arsenal.test.js) cover separate energy, ammunition and collision settlement. [Packaged flight](../scripts/smoke_shipyard.py) observes an actual browser sequence. No finite route set proves arbitrary clearance or device support.

## FV-005C · Input equivalence

Under matched initial conditions and all other authoritative inputs, [identical ordered tick commands](INPUT-EQUIVALENCE.md) give equivalent transitions in the declared deterministic runtime. The [retained negative control](../evidence/fv-005c/input-history.json) shows why equivalent gestures cannot be assumed to produce the same history. [Transition tests](../tests/pilot-devices.test.js) check reconnects, identity changes, bounded calibration and edge consumption. [Controller-only browser flights](../scripts/smoke_universal.py) check individual receipt identities at the station. Physical testing remains separate.

The deterministic contract covers identical code, ruleset, world configuration, departure, activity, encounter density, range durability, handling profile and tick inputs on Bun 1.4.5, Linux x64. Browser events may arrive on different ticks. No cross-runtime bitwise identity is claimed. The [FV-001 evidence](../evidence/README.md) remains historical. Its [owner decision](../evidence/fv-002/baseline.json) applies only to the recorded First Flight candidate. The [FV-004 record](../evidence/fv-004b/baseline.json) identifies the exact accepted baseline for the atmospheric work.

| Contract | Check and scope |
| --- | --- |
| Free Flight protection | [Reference inputs](../scripts/free-flight-contract.js) hash 57,600 ticks across 16 flights from the accepted tree. Compare pilot pose, motion, live squadrons, shots and events. This finite same-runtime check leaves qualitative judgement with the owner. |
| Unbooked progress | [Continuous voyage](../scripts/career-voyage.js) uses flight inputs and port orders to reach all seven ports without an assignment. Every arrival is reopened and retried. [Independent checks](../tests/freelance-reference.test.js) separate bounty, salvage, survey and trade income. |
| Flight and docking | [Direct and assigned routes](../tests/career-flight.test.js) exercise both handling profiles, gate planes including an unselected destination, field events, permitted loadouts and post-arrival quiescence. Career flights retain 120 Hz. |
| Finite goods | Per commodity, opening stock plus recorded production equals all station holdings, personal cargo, sealed freight, scheduled transfers and cumulative consumption. [Independent endpoint calculations](../scripts/economy-corpus.js) also check credit and escrow movements. |
| Settlement identity | A repeat at the same captain and revision must return the original receipt, a different payload must fail, and a stale contract cannot pay under a fresh revision. [Journal tests](../tests/pilot-log.test.js) also exercise write refusal, replay and import conflicts. |
| Time | Integer 120 Hz ticks. Replay the five [mission traces](../evidence/fv-002/replay.json) at 30, 60, 144 and 165 Hz. A callback supplies at most 250 ms of simulation time |
| Flight | Full loops, inversion, roll, levelling and mixed-axis inputs retain finite unit quaternions. Horizontal limits are ±64 km, ±32 km for the comparison world and ±9 km for the legacy range. Rulesets 1–4 have a 4 km ceiling and 65–620 m/s speed bounds. [Ruleset 5](ATMOSPHERE.md) adds a 12 km ceiling with optional 65–800 m/s handling for atmospheric flights. Clearance-only missions retain the historical envelope. |
| Geography | The [corpus](../scripts/world-corpus.js) exercises 1,000 seeds, opposite generation orders, shared boundaries, cache eviction and regeneration. Each cache belongs to a single seed and extent. A miss resolves synchronously |
| Terrain | Compare 1,000 boost-speed boundary sweeps with independent triangle and sea-plane intersections. Near meshes use authoritative knots. [Distant detail](WORLD.md) and predictive preparation affect rendering alone |
| Landmarks | Verify stable IDs, bounds, placement, open spans and solid gates. [Structure tests](../tests/structures.test.js) check mesh containment and lifecycle. Sorted visit order is unnecessary |
| Hull | [Coverage tests](../tests/hull.test.js) clip all rigid ship triangles into enclosing solids and exercise inverted dives, grazing, mid-roll contact, steep faces, a seam ridge and the [FV-001 miss](../evidence/fv-002/fv001-wing-miss.json). See [conservative limits](COLLISION.md) |
| Training damage | An obstacle wins ties against a target. Blocked shots cannot damage a drone. Five drones require 15 accepted hits. Firing alone awards nothing |
| Exploration | Only the next gate or scan can advance a route. A waypoint grants no progress. [Activity tests](../tests/expedition.test.js) cover order, visibility, mission completion and 1,000 resets. After settlement, ticks stop and subsequent steps emit no events |
| Resources | [Endurance checks](../tests/endurance.test.js) exercise both widths and teardown. The [audio probe](../scripts/smoke_audio.py) checks bounded voices and regional transitions. [Performance notes](PERFORMANCE.md) distinguish buffer estimates from total memory |
| Input and distribution | Exercise capture without firing, rapid clicks, focus changes, restart and actual missions from the extracted offline package. Verify licence inventory, script integrity, member digests and a byte-identical rebuild. Gamepad fixtures cannot establish physical controller feel |

## Ruleset 3 · Combat

[Armoury tests](../tests/armoury.test.js) cover all seven slots, short magazines, duplicate collection, timed effects, structure removal, a 65-object cascade and 1,000 combat restarts. See the [pilot guide](ARMOURY.md) for controls and objectives.

[Encounter rules](HOSTILE.md) cover live traffic, hostile fire, hull damage and their separate resource limits. The projectile and supply bounds below describe the Kestrel and the base sortie.

**Resource accounting.** Both slots read the same magazine for a given weapon. Pulse uses a zero sentinel for unlimited supply. The [combat tick](../src/armoury.js) accepts each other launch only with a positive balance, including each bolt in a burst. Lock failure and a full 48-shot pool spend nothing. Refills clamp to the declared capacities. A 48 m pickup checks the ship centre segment and visibility, then sets its taken flag once. The historical 6 m early-out allowance exceeds 620/120 m per tick. Atmospheric flights use absolute X displacement for the whole tick, including steps above 6 m. Timed effects end at their expiry tick. Overdrive is captured on launch and Guard is evaluated on blast or incoming contact.

**First contact.** Each player projectile is a point moving along one straight segment per tick, including the final lifetime tick. Guidance changes velocity before the sweep. An obscured or dead target permanently ends guidance on that projectile. The fastest segment is 1,720/120 m, and the fastest approaching aircraft travels at most 364/120 m. Their sum fits inside the 19 m early-out allowance beyond the target radius. Compare the [terrain sweep](WORLD.md), [closed structure slabs](../src/hull.js) and [live shield spheres](../src/contact.js). Within a segment fraction of 1e−10, prefer terrain, then a structure, then a sphere. A hit on any solid part of a destructible installation damages that site. An unrelated wall blocks direct damage. Stationary shield volumes intercept projectiles but do not obstruct the spacecraft.

The [independent comparison](../tests/occlusion.test.js) constructs triangle faces and separate ray and sphere tests for 1,000 final-tick cases. It checks sea, terrain, buildings, shields and clear paths, plus targeted cases for coincident surfaces, a guided arc under a thin beam, lost sight, blast cover and lifetime expiry. These checks cover the declared piecewise-linear path. Glowing trails and the apparent radius of a rendered effect have no physical extent.

**Blast cover and destruction.** Splash originates just before contact. It tests centre distance and line of sight against current terrain and structures. It excludes the direct victim. The simulation selects all recipients before applying that wave, so removing a damaged wall cannot expose another core to the same wave. A terrain impact may still cause splash on the near side. Later shots and later waves use the remaining solids. Only positive damage to a live target emits a hit. Reaching zero HP clears focus on that object, removes any associated site boxes and model from the sortie and increments the appropriate counts once. [Visual debris](SPECTACLE.md) cannot collide or cause damage.

Fuel schedules a secondary event 27 ticks later. Mine and power targets schedule one 43 ticks later. The simulation drains a detached queue, so a new blast cannot recurse in that pass. Each object can generate at most one delayed event and one drop. The [atlas](../src/atlas.js) contains 18 destructible anchors and at most 264 outlying sectors. With N eligible sites, Peaceful Armed free flight has N targets and at most 2N + 3 supply records, including spent ones. That gives upper bounds of 282 objects, 282 queued events and 567 supplies. Each scored sortie in Peaceful has at most five objects and ten supplies. Active encounters can add contacts outside those counts.

**Completion.** Only required destruction increments the mission count. All directional gates must also be complete. A scored sortie can settle once, after at least 100 further ticks, with an empty blast queue and a surviving pilot. A fatal outcome takes precedence. Armed free flight has no required count and never auto-completes. Restart rebuilds all [sortie records](../src/sorties.js), including fresh magazines, pickups, target health, route, sites, cooldowns, effects timers and pending events. [Stable definitions](ARCHITECTURE.md) do not carry rewards or destruction across restarts.

**Presentation.** Camera choice, HUD, sound and visual quality do not feed the simulation. [Photo mode](CAMERA.md) runs no flight ticks. A direct resume preserves the clock remainder and excludes elapsed photo time. It clears held controls, so recorded inputs after resume must still match for replay equivalence. [Input tests](../tests/camera.test.js) check secondary capture, slot commands and controller safety. [Combat view tests](../tests/combat-view.test.js) check frozen matrices, simulation isolation, capacity and disposal. [Audio tests](../tests/sound.test.js) check bounded voice use. The packaged [armoury](../scripts/smoke_armoury.py) and [sortie](../scripts/smoke_sorties.py) probes exercise the game in a browser.

## Ruleset 4 · Hostile Skies

| Contract | Evidence |
| --- | --- |
| Protected handling | [Identical pre- and post-change inputs](PACING.md) at five departures hash 1,007 ticks per flight plus initial state. FV-005B adds livery selection while preserving Kestrel dimensions and the reference physics. |
| Missions | [Living World tests](../tests/living.test.js) cover the legal next stage, loss and abandonment, confirmed delivery, story sequence, timer, custom options, wave reset, personal score and UI-independent playback. [Record tests](../tests/records.test.js) check storage failure and isolation. |
| Contacts | [Squadron tests](../tests/squadron.test.js) cover leader changes, sight limits, escape, ground obstruction, relative motion, convoy damage and delivery. Decisions run at 10 Hz. Bodies and projectiles sweep at 120 Hz. Separation is steering. Aircraft have no physical ram damage. |
| Lifecycle | The 1,000-seed [observatory](../scripts/living-observatory.js) compares restarted encounters and measures active craft, terrain cache, shots, queues and salvage. A serial only advances. Active traffic beyond 7.8 km leaves permanently at the half-second retirement check. Scheduled cargo has separate IDs. |
| Rendering | Instruments, effects, [model instances](../tests/formation-view.test.js), [audio](SOUND.md) and local records read state without deciding winners or issuing simulation rewards. The live [browser harness](../scripts/smoke_living.py) uses the visible menu, flight inputs and read-only snapshots. |

An ally's confirmed destruction of a required opponent counts for a team objective. It cannot add personal kill points or a pilot hit marker. Convoy arrival occurs on a clear final approach within 150 m after damage resolution. Only living craft can arrive, and the destination flag prevents repeated deliveries. Saving Petrel also requires the proximity and signal checks in the [chapter guide](LIVING-WORLD.md). A pilot loss preempts a win. A terminal game ignores later input. Restart reconstructs every battle record. Only a won Arcade stage can advance the menu and commit a local best.

The v4 [receipts](../evidence/fv-004/replay.json) include five linked stages, Story and eight quick scenarios. Independent playback rechecks recorded inputs, subsequent events, final state, next-stage carry and terminal tick at alternate rendering rates. The browser pilot samples on different frame schedules and may earn a different score. The guarantee is identical tick inputs on the same declared runtime.

## Reproduce historical replays

Run from the repository root. The first comparison retains the approved historical training trace. The second verifies ruleset 2, including checkpoint or destruction ticks and final-state digests. The third recreates the [seven combat traces](../evidence/fv-003/replay.json) at seed 49619, including four Peaceful flights and the three field operations on Frontier. Each [v3 receipt](../scripts/combat-replay.js) records the configuration and run-length encoded tick inputs, plus SHA-256 hashes of the trace, tick-stamped event sequence and final state. The last digest includes the remaining site IDs and box count. It omits terrain buffers, individual boxes, the guidance waypoint and presentation state. Geometry has separate tests. The hashes support comparison and do not authenticate the author.

```sh
bun test
bun scripts/living-replay.js > /tmp/fv-004-replay.json
cmp /tmp/fv-004-replay.json evidence/fv-004/replay.json
bun src/replay.js > /tmp/fv-001-replay.json
cmp /tmp/fv-001-replay.json evidence/replay.json
bun scripts/expedition-replay.js > /tmp/fv-002-replay.json
cmp /tmp/fv-002-replay.json evidence/fv-002/replay.json
bun scripts/combat-replay.js > /tmp/fv-003-replay.json
cmp /tmp/fv-003-replay.json evidence/fv-003/replay.json
bun -e "import {play} from './scripts/combat-replay.js'
import receipts from './evidence/fv-003/replay.json'
for (const flight of receipts.flights) for (const hz of [30,60,144,165]) play(flight,hz)"
```

The [review commands](../GETTING_STARTED.md) cover packaging and browser verification. Keep [FV-003 observations](../evidence/fv-003/) separate from the [FV-002 receipts](../evidence/fv-002/). A detached review record binds the commit, tree, ZIP SHA-256 and evidence without embedding a commit's own identity inside its tree. Record PASS, FAIL or NOT RUN against each check. Handling, visual readability and the milestone decision remain **OWNER VALIDATION REQUIRED** for this candidate.

## Ruleset 5 · Defender clearance

The [clearance tests](../tests/clearance.test.js) run six archived input streams through their original win ticks. The historical runner must settle each win. The current game must keep the flight active, leave the countdown unset and mark a survivor. The pilot then clears the remaining defenders through normal controls. [Fresh recordings](../evidence/fv-004b/clearance.json) also verify all five linked Arcade stages, Story, Ground Assault and Guardian Encounter at 24 and 165 FPS.

An aircraft or armed site on the hostile roster participates from successful placement until confirmed destruction. A blocked reinforcement contributes nothing. Flux cells and friendly units cannot hold the stage open. The result requires the destruction tally, an independent scan for live defenders, the 85-tick survival interval and an empty detonation queue. The browser checker compares observed and final identities, health, death ticks and counts. Convoy arrival, custom time and custom team score retain their own victory rules.

## Ruleset 5 · The Atmospheric Frontier

- [Flight checks](../tests/atmosphere.test.js) compare the reference controller tick for tick and hash a 720-tick trajectory against the independent FV-004 merge checkout. Cloud boundaries change no position, orientation or fuel state. Above the 12 km ceiling the existing boundary sweep settles a loss.
- The [velocity corpus](VELOCITY-COLLISION.md) exercises swept hull, terrain and projectile queries at 0.5 m/s increments. Analytic bounds explain the intervals between samples. [Cavern tests](../tests/cavern.test.js) independently check structural faces, rails, projectile occlusion and full traversal.
- [Pacing trials](VERTICAL-PACING.md) compare 90 expanded flights with 15 original ones. A combat opportunity is an unobstructed geometric condition. The trials separately count directed shots and damage.
- [Ten new traces](../evidence/fv-004b/replay.json) cover a continuous climb and dive, two courses and two Custom Battles under each handling profile. Each runs again at 24 and 165 FPS. Only flight inputs drive playback. The [verifier](../scripts/verify_evidence.py) also reproduces the original four generations.

## Ruleset 6

The [accepted baseline](../evidence/fv-005/baseline.json) and historical traces remain separately identified. The new replay includes the scenario, seed, flight profile, tunnel assistance, departure and tick commands. The two recorded schedules exercise the same authoritative 120 Hz steps. Graphics, audio, culling, map rendering and diagnostic overlays cannot issue objective credit. Selecting a waypoint is recorded as pilot input.

| Contract | Evidence and boundary |
| --- | --- |
| Solid space | Outside the [graded footprint](INTERIOR-GEOMETRY.md) retain the old terrain knots. Inside use the graded foundation plus the complement of passage volumes. Validate graph connectivity and a swept 90 m margin for mandatory links at admission. Fail on a broken link. |
| Continuity | Portal classification examines one movement segment. Identity, pose, speed, clock, supplies and shots stay in one simulation. [Paired controls](../scripts/depths.js) cross the opening and strike the jamb. [Hull tests](../tests/depths.test.js) include 800 m/s and moving-leaf contact. |
| Windows | The two translating leaves keep at least 164 m open. A separate solid gate needs verified destruction. Emergency retraction cannot eliminate the safe lane. [Tests](../tests/underworld.test.js) exercise manual equivalence, both steering options, a closed gate and live fire in transit. |
| Combat | Moving projectiles and the hull test relative translation. Visibility and area checks conservatively include machine movement. Defeated units stop acting. Guardian damage depends on named power links and reserves. [Combat tests](../tests/under-combat.test.js) exercise those conditions. |
| Identity | Each named target, escort event, objective step and completion has its own key. A second observation cannot substitute for a missing key. A sector requires all assigned receipts and a clear final roster. A timed escape additionally requires the designated outward crossing. This applies the INV-012 distinction between conserved totals and unique claims. |
| Progression | Only a won, ordered chapter can extend the completed prefix. Practice and abandonment cannot award a chapter. Replay reconstruction must match the checkpoint tick and fingerprint before resume. [Negative cases](../tests/under-missions.test.js) include stale evidence, false portals and an overdue extraction. |
| Resources | Five frozen layouts per flight, 20 translating solids, bounded actor/effect pools and a finite journal. [Endurance](../scripts/deep-endurance.js) checks restart identity and collection counts through repeated transit. Separate renderer and sound tests check resource reuse. Counts cannot establish a bound on external driver allocations. |

The [review record](../evidence/fv-005/README.md) separates calculations, executable fixtures, observed browser flights and the outstanding owner decision. Finite coverage gives no universal proof of all seeds, pilot trajectories or frame times.

## FV-006A · Representation and flight

A [static change of frame](COORDINATE-FRAMES.md) preserves discrete identities exactly. Test forward coordinates, rates, attitude, contacts and local motion against independent references within the published budgets. Keep layer tests on the physical patch values. A changed speed governor is a change of dynamics. [Flight tests](ASCENSION-TRIALS.md) exercise actual commands and reversals separately. No coordinate, altitude or target selection event posts to the ledger. Only a physical service crossing ends the live leg successfully. Journal retries, flight event uniqueness and the hub account balance have separate checks.
