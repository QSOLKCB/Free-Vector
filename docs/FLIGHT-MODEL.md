# Kestrel 07 flight mechanics

FV-002 through FV-004B retain the original handling defaults. [Classic Atmospheric](ATMOSPHERE.md) is separately selectable for the 12 km sky and the two new courses. The reference limits below describe fixed handling. **Launch training → FV-001 original range** selects the original 18 km square and centre-only collision rules. The [flight lab](FLIGHT-LAB.md) uses the same response values as a reference while keeping ruleset 2 geography and hull protection. The [baseline record](../evidence/fv-002/baseline.json) identifies the original build.

## The first pass

Launch training and aim along the valley. The first practice drone is already ahead. Hold the pulse trigger long enough for three hits, then turn right and slightly up for the next drone. The remaining drones alternate sides. Reduce throttle before a tight turn. If you overshoot, continue the turn until the objective comes back into view. A second pass costs time but no ammunition.

The five drones are illuminated practice volumes. They interact with pulse shots and let the pilot fly through them. The mission ends when the last drone falls, the 150-second simulation timer expires, shields reach zero or you leave the flight zone. Free flight removes drones and the timer. Terrain and zone boundaries remain active.

## Airframe

[The simulation](../src/sim.js) uses metres and seconds. World Y points up, X points right at launch and the nose initially points along negative Z. Training starts at (0, 215, 3100). Expeditions and regional departures set their own launch positions. The quaternion is stored as [x, y, z, w]. Every tick postmultiplies local yaw, pitch and then roll, normalises the result and moves forward. A positive yaw input turns right, positive pitch climbs from level flight and positive roll lowers the right wing. A roll changes the axes for subsequent turns. There is no pitch clamp, stall speed calculation, gravity term or independent camera steering.

| Control | Response |
| --- | --- |
| Throttle | 80 percentage points per second, retained after release |
| Cruise speed | 65 to 330 m/s, initially 155 m/s |
| Acceleration and braking | 175 and 235 m/s² respectively |
| Afterburner | 440 m/s² towards 620 m/s, irrespective of throttle |
| Fuel | 100 units, 20/s burn, 8/s recovery when idle |
| Full keyboard or stick pitch, yaw, roll | 2.0, 1.8 and 3.4 rad/s respectively |
| Angular input ramp | 100 ms from neutral to full, 50 ms from full to neutral on release |
| Mouse | Relative right and up deltas converted to radians before the simulation step, consumed once |
| Optional roll levelling | Correct at up to 1.6 rad/s while roll is idle. Suspend when the absolute vertical component of the forward unit vector reaches 0.98 |

An empty afterburner needs 25 fuel units before reignition. Holding the control through this interval automatically reignites it. The acceleration figures bound changes in scalar speed. They do not bound lateral acceleration during a turn. A mouse command can rotate up to π radians around each steering axis per tick. Angular rate limits shown for the keyboard do not apply to the mouse.

## Sweeps and feedback

Both rulesets sweep the centre with 8 m of vertical terrain clearance. A banked wing can clip rock under the historical rule. Ruleset 2 also sweeps the [rotating hull](COLLISION.md) against the rock, sea plane and physical structures. Position and orientation stop just before contact. The 4,000 m ceiling and [world boundaries](WORLD.md) apply to the centre. Physical contact wins a tie with a zone exit.

A structure impact, speed over 330 m/s at terrain contact or loss of terrain clearance of at least a quarter of the proposed path length exhausts the shield. A gentler scrape costs 34 points and deflects the nose upward if the shield survives. Ruleset 2 also checks the rebound path. An obstructed rebound ends the attempt.

Each pulse travels at 1,250 m/s for up to 144 ticks. The trigger interval is 14 ticks and at most 11 pulses can coexist. Aim assist can adjust the initial direction towards the nearest unobstructed live drone centre within 4° and 1,500 m. A pulse keeps that heading. Its centre moves along a segment, tested against terrain, any structure boxes and every live drone's 31 m sphere. The earliest intersection wins and obstacles win ties. Only an actual hit removes one of the drone's three health points. The firing event itself carries no damage. The last valid hit on the final timer tick can still win, provided the pilot survived movement that tick.

## Exploring Cinder Reach

The Great Rift Run and Industrial Circuit require forward crossings of the next 120 m radius disk. The Surveyor and Impact Basin require a position within the next 200 m scan radius and an unobstructed line to the site. These checks run every tick. Nearby site discovery is checked at 10 Hz. A [chart waypoint](NAVIGATION.md) steers the instrument cue only. Restart clears the logbook.

## Replay and timing

The clock integrates 120 ticks per second. Fractional ticks carry across frames. A single callback can supply at most 250 ms to prevent a long suspension causing uncontrolled catch-up. Excess time is discarded, so a persistently slow renderer can slow wall-clock play. The timebase for replay and objectives is the tick number.

Run the checks from the repository root.

```sh
bun test tests/sim.test.js tests/hull.test.js tests/expedition.test.js
bun src/replay.js
bun scripts/expedition-replay.js
```

[The original pilot](../src/replay.js) samples a live drone bearing once per second and records throttle, firing and mouse commands. [Ruleset 2](../scripts/expedition-replay.js) records training and all four expeditions with the seed, extent, profile, tick rate and run-length encoded commands. It checks crossing ticks and a separate final-flight digest. Terrain, site and box data are regenerated. The personal waypoint is outside that digest.

SHA-256 covers the compact UTF-8 JSON of each trace or state in emitted field order. See [invariants](INVARIANTS.md) for the same-runtime replay contract. These are scripted verification flights. The game does not upload personal play sessions.
