# Finding your way across Cinder Reach

## Campaign bearings

The **Campaign → Frontier** chart marks the case destination and the restrictions in effect at each terminal. **Briefing** shows the required local berth and the next available travel control. Change bearing through the ordinary charts. A case offer grants no passage. Reach surface work starts from Cinder ports, orbital work from Sawtooth Yards. Spindle and Vault require actual [jump crossings](JUMP-GATE.md) with a regular ship for the last link to Veil.

The yellow case marks belong to the local dispatch. Read their limits and let the dwell indicator finish, or keep formation during a convoy watch. The final marker points to a recovery aperture. It cannot be used for interstellar travel. [All 18 assignments](CORPORATE-SOVEREIGNTY.md#route-and-assignments)

## Violet apertures and gold signals

In an [Atlas passage](JUMP-GATE.md), **M / View** pauses the corridor and opens the tactical chart. Selecting a signal changes the bearing. Docking, survey contact and gate admission have different geometry. A site can never be used as a departure gate. The charts below serve local planetary flights.

## Local charts

## Fly to a landmark

1. Start Free Flight and press **M**. The tactical map pauses the flight and releases the pointer. North is up. The cyan aircraft points along your current heading.
2. Select a regional name to see its surroundings. **Pilot** centres the map near the Kestrel. **World** restores the full chart. These controls move the chart only.
3. Scroll over a valley to zoom around the cursor, or use **+** and **−** to zoom at the chart centre. Drag to pan. The chart stays inside the world limits.
4. Hover over a diamond to see the site's name. Click it to set your waypoint. A click on open terrain sets a custom mark 150 m above that surface. Zoom in to separate nearby sites.
5. Press **M** again or **Escape**, then choose **Resume**. Turn toward the cyan cue. Match **HDG** (your heading) to **BRG** (the destination bearing). Follow the distance and altitude readouts while choosing a safe approach.
6. A green diamond identifies a discovery. The map counts sites and records the regions visited on this flight. Use **Clear waypoint** to restore guidance to the next active objective. Restart clears the logbook and your mark.

A waypoint indicates direction. Its straight line can run through a mountain or installation. A site mark sits 180 m above the ground at bridges and arches and 350 m above other sites. Fly within 950 m of the mark with a clear line of sight to log a discovery. A mission's scan volume can be offset from that point. For a survey, approach the displayed scan volume in the requested order. A click on the map cannot earn a scan or pass a gate.

## Read the instruments

| Indicator | Meaning |
| --- | --- |
| Cyan triangle or diamond | Aircraft or personal waypoint. The dashed cyan line connects them on the chart |
| Pale diamond | Located site awaiting discovery |
| Green diamond | Site discovered this flight |
| Amber circle | Active or upcoming objective. The larger circle marks the next one |
| Amber dashed line | Remaining course in required order |
| ALT and AGL | Altitude above the sea plane and vertical clearance from the craft centre to terrain or water, in metres |
| Radar | Heading up. Nearby sites show within 6 km in exploration modes. The active destination stays on the rim beyond range. Training keeps the shorter flight range scale |
| Structure and terrain warnings | Straight-ahead probes over 1.4 seconds at the present speed. A low pass also triggers the warning below 36 m AGL |

Bearing is measured clockwise from north. It is undefined directly above or below the destination. Distance includes the altitude difference. AGL does not account for wing clearance, bridges or towers. The advisory probes complement the [physical collision model](COLLISION.md). Turning or rolling changes the actual flight path.

Toggle **Objective markers** in display settings to show or hide the projected course cue. A personal waypoint keeps priority until cleared. Radar, mission progress and the map remain available.

## Chart behaviour

[The chart](../src/chart.js) converts the current square view to a north-up projection in world metres. The east axis is +X and the south axis is +Z. Each grid division is one eighth of the displayed width. The smallest view spans 2,048 m. A 224 by 224 relief raster samples the nearest heightfield knots with a regional tint and directional shading. The overview is approximate, particularly around narrow ridges. The flight simulation always uses its full terrain and structure queries.

The expanded world's map samples do not displace terrain cache entries. A drag pans the existing raster and fills the newly exposed area on release. Redrawing hover feedback reuses that raster. Closing the map cancels pending callbacks, releases pointer capture, detaches handlers and drops the raster. The historical FV-001 range has drone focus controls in place of the regional logbook.

Run `bun test tests/chart.test.js` to check site selection, projection, pan bounds, zoom, bearings, waypoint isolation and the map's resource lifecycle. The [offline browser check](../scripts/smoke_explore.py) also selects Veil Falls, checks two custom marks after zooming and panning, clears the waypoint and verifies that the flight stayed paused.
