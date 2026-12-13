# First Flight mechanics

## The first pass

Launch training and aim along the valley. The first practice drone is already ahead. Hold the pulse trigger long enough for three hits, then turn right and slightly up for the next drone. The remaining drones alternate sides. Reduce throttle before a tight turn. If you overshoot, continue the turn until the objective comes back into view. A second pass costs time but no ammunition.

The five drones are illuminated practice volumes. They interact with pulse shots and let the pilot fly through them. The mission ends when the last drone falls, the 150-second simulation timer expires, shields reach zero or you leave the flight zone. Free flight removes drones and the timer. Terrain and zone boundaries remain active.

## Airframe

[The simulation](../src/sim.js) uses metres and seconds. World Y points up, X points right at launch and the nose initially points along negative Z. The pilot starts at (0, 215, 3100). The quaternion is stored as [x, y, z, w]. Every tick postmultiplies local yaw, pitch and then roll, normalises the result and moves forward. A positive yaw input turns right, positive pitch climbs from level flight and positive roll lowers the right wing. A roll changes the axes for subsequent turns. There is no pitch clamp, stall speed calculation, gravity term or independent camera steering.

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

Every tick tests the entire centre path against the shared triangle surface and the water plane, with **8 m of vertical clearance** for the ship. The ship has no per-wing damage model. This clearance is measured along world Y, so the visual extremities can clip a steep wall during a bank. The first ground crossing stops travel. Speeds above 330 m/s or altitude loss of at least one quarter of the proposed path length cause immediate shield failure. A gentler scrape costs 34 shield points and deflects the nose upward if a shield remains. The severity calculation uses the proposed segment's endpoint heights. It does not decide whether a crossing occurred.

Flight is bounded to ±9,000 m on X and Z and 4,000 m above the sea plane. A zone exit stops at the boundary. If a zone exit and terrain contact occur together, terrain resolves first.

Each pulse travels at 1,250 m/s for up to 144 ticks. The trigger interval is 14 ticks and at most 11 pulses can coexist. Aim assist can adjust the initial direction towards the nearest unobstructed live drone centre within 4° and 1,500 m. A pulse keeps that heading. Its centre moves along a segment, tested against terrain and every live drone's 31 m sphere. The earliest intersection wins and terrain wins ties. Only an actual hit removes one of the drone's three health points. The firing event itself carries no damage. The last valid hit on the final timer tick can still win, provided the pilot survived movement that tick.

## Replay and timing

The clock integrates 120 ticks per second. Fractional ticks carry across frames. A single callback can supply at most 250 ms to prevent a long suspension causing uncontrolled catch-up. Excess time is discarded, so a persistently slow renderer can slow wall-clock play. The timebase for replay and objectives is the tick number.

Run the checks from the repository root.

```sh
bun test tests/sim.test.js
bun src/replay.js
```

[The reference pilot](../src/replay.js) samples a live drone bearing once per second using an independent inverse-rotation calculation. It records normal throttle, firing and mouse inputs, then replays the run from a fresh state. Each pair in the trace contains a tick count and the command repeated for those ticks. The SHA-256 digests cover UTF-8 bytes of the compact JavaScript JSON representation in emitted field order, separately for the trace and for the final state with the terrain cache omitted. The seed determines terrain. The fixture establishes repeatability within the tested runtime. Cross-engine identity remains unverified. The CLI neither records personal play sessions nor imports files at runtime.
