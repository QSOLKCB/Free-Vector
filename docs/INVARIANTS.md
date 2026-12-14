# Invariants and evidence · FV-002

The deterministic contract covers identical code, ruleset, world configuration, handling profile and tick inputs on Bun 1.4.5, Linux x64. Browser events may arrive on different ticks. No cross-runtime bitwise identity is claimed. The [FV-001 evidence](../evidence/README.md) remains historical. Its [owner decision](../evidence/fv-002/baseline.json) applies only to the recorded First Flight candidate.

| Contract | Check and scope |
| --- | --- |
| Time | Integer 120 Hz ticks. Replay the five [mission traces](../evidence/fv-002/replay.json) at 30, 60, 144 and 165 Hz. A callback supplies at most 250 ms of simulation time |
| Flight | Full loops, inversion, roll, levelling and mixed-axis inputs retain finite unit quaternions. Horizontal limits are ±64 km, ±32 km for the comparison world and ±9 km for the legacy range. Ceiling 4 km. [Speed](FLIGHT-MODEL.md) stays within 65–620 m/s |
| Geography | The [corpus](../scripts/world-corpus.js) exercises 1,000 seeds, opposite generation orders, shared boundaries, cache eviction and regeneration. Each cache belongs to a single seed and extent. A miss resolves synchronously |
| Terrain | Compare 1,000 boost-speed boundary sweeps with independent triangle and sea-plane intersections. Near meshes use authoritative knots. [Distant detail](WORLD.md) and predictive preparation affect rendering alone |
| Landmarks | Verify stable IDs, bounds, placement, open spans and solid gates. [Structure tests](../tests/structures.test.js) check mesh containment and lifecycle. Sorted visit order is unnecessary |
| Hull | [Coverage tests](../tests/hull.test.js) clip all rigid ship triangles into enclosing solids and exercise inverted dives, grazing, mid-roll contact, steep faces, a seam ridge and the [FV-001 miss](../evidence/fv-002/fv001-wing-miss.json). See [conservative limits](COLLISION.md) |
| Damage | An obstacle wins ties against a target. Blocked shots cannot damage a drone. Five drones require 15 accepted hits. Firing alone awards nothing |
| Exploration | Only the next gate or scan can advance a route. A waypoint grants no progress. [Activity tests](../tests/expedition.test.js) cover order, visibility, mission completion and 1,000 resets. After settlement, ticks stop and subsequent steps emit no events |
| Resources | [Endurance checks](../tests/endurance.test.js) exercise both widths and teardown. The [audio probe](../scripts/smoke_audio.py) checks bounded voices and regional transitions. [Performance notes](PERFORMANCE.md) distinguish buffer estimates from total memory |
| Input and distribution | Exercise capture without firing, rapid clicks, focus changes, restart and actual missions from the extracted offline package. Verify licence inventory, script integrity, member digests and a byte-identical rebuild. Gamepad fixtures cannot establish physical controller feel |

## Reproduce both replay generations

Run from the repository root. The first comparison retains the approved historical training trace. The second verifies ruleset 2, including checkpoint or destruction ticks and final-state digests.

```sh
bun test
bun src/replay.js > /tmp/fv-001-replay.json
cmp /tmp/fv-001-replay.json evidence/replay.json
bun scripts/expedition-replay.js > /tmp/fv-002-replay.json
cmp /tmp/fv-002-replay.json evidence/fv-002/replay.json
```

The [review commands](../GETTING_STARTED.md) cover packaging and browser verification. Keep the [FV-002 observations](../evidence/fv-002/) distinct from the earlier receipts. A detached review record binds the commit, tree, ZIP SHA-256 and evidence without embedding a commit's own identity inside its tree. Record PASS, FAIL or NOT RUN against each check. Handling, visual readability and the milestone decision remain **OWNER VALIDATION REQUIRED** for this candidate.
