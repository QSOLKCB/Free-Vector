# Trade lanes

The three routes above each world form a triangle. Choose a destination from a chartered orbital berth or cycle to its gate in flight. Fly towards the first illuminated hoop **from the departure side** with boost held. Stay near its centre. Hold the heading until the lane announces engagement. The lane supplies thrust. You can release boost and roll to inspect the convoy below. It charges no fare.

![Travelling in a physical trade lane](../evidence/fv-006b/voyage/sling.jpg)

Steer or brake to break away. Changing the destination also releases the lane. After an early exit you can continue manually or line up again behind a valid entrance. Watch for traffic, solid docks and the amber belt on the tactical chart. The approach lights end **2.5 km before** your destination. Fly through the actual gate. There is no automatic docking.

## Admission and motion

Each route has one world-scoped identity and two directed traversals. Start and end are 2,500 m in from the two gate centres on their connecting line. Admission requires active flight above 16 km, a cleared departure, the correct selected orbital gate, a forward crossing through a disk of radius 180 m, boost, no brake and a forward dot product of at least 0.995 (about 5.73°). The pilot must cross the plane. Spawning near an aperture never starts a lane.

At 120 Hz the lane accelerates at up to 640 m/s² towards 800 m/s. A correction of at most 0.006 radians per tick points the nose back towards the route using 1,200 m lookahead. Throttle remains adjustable. The pilot keeps the same ship, fuel account, equipment, damage, projectiles and career. The industrial hold brake on a fitted ship, a throttle command below −0.1, pitch or yaw beyond 0.1, mouse motion above the small numerical threshold, a gate change or leaving the cylinder disengages. Ordinary acceleration then applies. Passage finishes when the actual travelled path reaches the exit plane. The station gate is an independent check.

The simulation sweeps the ordinary hull and projectiles in patch metres. At 800 m/s a ship moves at most 6⅔ m per tick. The lane never writes a position, changes frames, advances a commercial day or suppresses a hit. Passing a hoop has no settlement effect. The luminous route markers are fields with no structural mass. Shipyard components and the belt use [physical geometry](ORBITAL-GEOMETRY.md).

## Checks

Run `bun test tests/trade-lanes.test.js` for the small fixtures. `bun scripts/network-flight.js` flies a surface leg, all six directed routes and a return for each hull on each world. `bun scripts/orbital-survey.js --metrics dist/survey.json` uses a separate seeded corpus including interruptions and swept impacts. The [review](../evidence/fv-006b/README.md) distinguishes control simulations from the packaged browser voyage. Flight handling and recovery still depend on the chosen ship. Avoid holding the mouse off-centre if a controller is sharing guidance.
