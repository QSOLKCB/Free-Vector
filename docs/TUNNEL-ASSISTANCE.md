# Tunnel steering

Choose a steering mode in the flight brief. **Manual** is the default. The same Kestrel, handling profile, acceleration and fuel rules apply throughout a flight. [Classic Atmospheric](ATMOSPHERE.md) sets speed limits. **Classic Assist** operates independently of that choice. The separate targeting assist in Settings concerns fictional weapon aim.

| Mode | Correction per axis | Error gain per second |
| --- | ---: | ---: |
| Manual | 0 | 0 |
| Classic Assist | 0.4 rad/s | 1.65 |
| Guided Training | 1.05 rad/s | 3.7 |

The [steering module](../src/bore-assist.js) runs before the ordinary quaternion integrator at 120 Hz. A pilot pitch, yaw, roll or relative mouse command takes priority for the whole tick. The helper can act inside or within 1,700 m of a portal. It leaves free combat turns alone near an arena or secret room without a route cue.

For each link, project the ship onto its centreline. Consider both directions. Reject links more than 400 m away, links whose direction has less than 0.46 alignment with the nose, and endpoints less than 20 m ahead. Prefer low cross-track error, strong alignment and the suggested next link. Look ahead by the larger of 160 m or 0.78 seconds of travel, stopping at the end of the link. Reject aims behind the pilot or obstructed along the sightline with 12 m padding. Apply the capped local yaw and pitch corrections as relative input. Position, bank, propulsion and collision response stay with the simulator.

This helps to centre a pass. It cannot choose a ninety-degree turn from a perpendicular approach, clear a shutter, recover from every offset or brake before a wall. Steer into a branch, release the stick once aligned, and slow to about 155 m/s before a lift. If a supply or hostile is off-axis, keep steering while you line up. Watch wingtip clearance. Use boost on long straight sections.

## Qualification

The [handling measurements](../evidence/fv-005/turns.json) repeat the FV-004B steering fixture. At 155 m/s, yaw takes 92.6 m forward and 87.9 m across to reach 90°. At 330 m/s those figures reach 197 and 187.1 m. The 800 m/s initial-speed fixture covers roughly 475.5 m forward. It resets speed at every tick before normal engine braking. It does not imply an 800 m/s sustained turn through a junction.

- Run `bun scripts/turning-clearance.js` to regenerate those measurements and `bun scripts/depth-turns.js` to fly the optional return circuits using relative commands.
- Run `bun test tests/underworld.test.js` to compare Manual with FV-004B upper-air trajectories on both profiles, fly displaced Classic and Guided entries through both gates, check pilot override and record a Free Flight waypoint and portal crossing.
- Run `bun test tests/under-missions.test.js` to check the laboratory turn cue, re-entry and recorded progression. The [Story notes](STORY.md) retain the three early turn failures.
- In the development flight lab, pause to export a JSON replay. Read it with `replayRecord(text)` from [flight-log.js](../src/flight-log.js) in the same runtime. Configured steering, profile, seed, waypoint changes and input durations travel with the flight. Up to 45 simulation minutes and 60,000 runs fit the recorder. Version 6 keeps the older replay readers intact.

All tests are finite. Precise scripted turns do not measure how early a human pilot sees a turn or how much steering help feels right.
