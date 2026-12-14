# Union freight lanes

Choose **Free Flight → Iron Plateau → Frontier** on seed 49619. Meridian 03 approaches Courier Deck from the north, almost directly ahead. Open the tactical map and select a blue cargo contact to see its current origin and destination. The marker follows that ship while it remains active. In the Great Rift, Traverse 05 heads south along the river towards the launch point.

Freighters run in Frontier, Hostile and Warzone. Peaceful disables the network. They pass through the airspace above terminals. Docking, cargo transactions, interception and ship-to-ship collisions are outside this version. Civilian ships cannot be locked, damaged or credited as objectives.

## Services

| Line | Terminals | Route |
| --- | --- | --- |
| Meridian | Courier Deck and Meridian | Short shuttle circuit through the industrial plateau |
| Traverse | Meridian and Courier Deck | Long outward leg via the Ashlands, Rift, Verdant Basin and Glass Desert, with a direct return |
| Relay | Meridian, an eastern colony and Courier Deck | Regional loop to the closest eligible settlement east of 20.5 km and south of −27 km on the Z axis |

Relay operates when the seeded atlas contains an eligible colony. Only permanent pads and settlements act as terminals. The plateaus, valleys and lakes beneath an overflight do not become new trading sites. The timetable does not depend on player position or on which industrial sites remain intact.

## Simulation contract

The [timetable](../src/freight.js) runs offline. For one world and ruleset a ship has a stable ID such as `ship:v1:union/Traverse/5`, a civilian faction `faction:v1:union` and two changing terminal references such as `site:v1:pad`. The corresponding display names can be localised independently. Each service has a fixed set of departures. The seed offsets each departure by less than one control interval. Each tick evaluates the exact position and velocity of up to 15 scheduled ships. The nearest six within 7.2 km are eligible to appear. Moving out of view never pauses, respawns or advances a service. The flight tick stops in photo mode.

Each closed path is a uniform quadratic B-spline. For successive controls A, B and C, a span starts halfway from A to B and ends halfway from B to C. Its tangent matches the next span at the join, including the final wrap. The terminal changes at the middle of the span rounding that terminal. Cargo velocity is the analytic derivative in metres per second.

Routes are prepared once per terrain object, shared across restarts by weak reference and bound to each active game. Tick evaluation performs no terrain queries. The game stores only the active contacts. There is no persistent balance or career state.

## Clearance and checks

A quadratic span stays inside the triangle of its two endpoints and B. Expand that triangle's XZ bounding rectangle by the 50 m ship radius. Check every authoritative 40 m grid knot bracketing the rectangle, including corners outside its edges. Barycentric interpolation cannot rise above the highest enclosing knot. Include the sea plane and the original envelopes of intersecting structures. Each envelope extends 430 m sideways, 270 m fore and aft, and 476 m above its site's centre datum. Keep the intact envelopes even after destruction.

Raise all three controls to at least the resulting ceiling plus 60 m, then apply the line's extra altitude margin. Smoothing the climb only raises controls. This bounds the whole swept sphere against the current catalogue of static structures and terrain. It provides no separation guarantee between moving actors. Recheck the envelopes if site recipes change.

Run `bun test tests/freight.test.js`. The suite follows all three services through a full wrap on seed 49619, compares velocity to centred differences, checks independent clearance sweeps, terminal handovers, culling, restart and cache behaviour, and checks structure envelopes on four seeds. See [performance](PERFORMANCE.md) for the matched Peaceful benchmark, which excludes these services.
