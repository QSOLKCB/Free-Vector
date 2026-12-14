# Physical entrances and exits

## Fly the opening

Start an Underworld Free Flight on the south approach. Keep the Kestrel level and the mouth centred. All five sites have a northbound express lane at 560 m above datum. The outflow at the far end opens onto the north apron. A pilot can enter from that end, too. Glasswing also has a west-facing relief passage to the freight siding.

Each start on the approach is 1,800 m outside the portal. With no steering, the first pair of moving leaves is another 960 m beyond the south opening. The leaves preserve a central slot at least 164 m across the closing axis. Some operations also place a solid security shutter ahead of that pair. Open it by firing before attempting passage. Use the map and slow down for side routes. See [turning distances](INTERIOR-GEOMETRY.md#space-for-the-kestrel).

## World coordinates

X increases east, Z increases south. All portal centres are at Y = 560 m. All apertures measure 480 m horizontally by 400 m vertically.

| Region key | Facility | Centre X, Z | South entry X, Z | North exit X, Z |
| --- | --- | --- | --- | --- |
| rift | Glasswing Network | 0, 13280 | 0, 16880 | 0, 9680 |
| iron | Helix Deepworks | 7600, −8320 | 7600, −4720 | 7600, −11920 |
| ash | Inferno Complex | −7440, −9520 | −7440, −5920 | −7440, −13120 |
| glass | Blackglass Excavation | 7800, 10240 | 7800, 13840 | 7800, 6640 |
| verdant | The Silent Reservoir | −7800, 10160 | −7800, 13760 | −7800, 6560 |

The Glasswing relief opening is at X = −2400, Z = 14080. The [catalogue](../src/depths.js) records `mouth:v1/<region>/<key>` with a centre, outward normal, dimensions, exterior approach and interior neighbour. Local offsets in the table below are relative to the facility centre. The Y coordinate stays at 560 m.

| Key | Outward normal | Outer node X, Z | Inner node X, Z |
| --- | --- | --- | --- |
| entry | +Z | approach 0, +5400 | gate 0, +2640 |
| exit | −Z | outside 0, −5400 | escape 0, −2500 |
| relief | −X | siding −4200, +800 | depot −1360, +800 |

## Crossing rule

For the previous and current **resolved** craft centres A and B, compute signed distances from the plane along its outward normal. Positive is outside. Zero belongs to the interior. When these classifications differ, the plane intersection occurs at tick fraction `dA / (dA − dB)`. Its horizontal and vertical offsets must lie strictly between the jambs, floor and lintel. A positive start is an entry. Otherwise it is an exit. A step ending on the plane from outside records one entry. The next step into the passage records none. An exact touch followed by retreat can therefore record an entry and then an exit without progress down the passage.

The crossing function only reads positions. It does not move the player, alter orientation or speed, clear shots, heal damage, adjust ammunition, despawn opponents or tick a second clock. The swept craft hull and shot segments still query the [shared solids](INTERIOR-GEOMETRY.md). A centreline intersection is not permission to clip a wing through a jamb. An 800 m/s movement at 120 Hz is under 6.67 m, far shorter than the distance between openings. The function returns the first qualifying opening and is intended for individual ticks.

[The flight loop](../src/underworld.js) exposes a transient crossing for the active facility and emits an event with region, portal key and direction. Room observations use the nearest named node and a 240 m discovery radius inside the excavated space. An observation, an approach waypoint and a physical crossing are different facts. [Mission logic](../src/under-missions.js) checks the relevant progression state before granting extraction. No visit count is a substitute for a unique completion event.

## Reproduce the checks

- `bun test tests/depths.test.js` covers both directions, exact endpoints, reversed sweeps, off-axis walls, hull rotation and projectile contact.
- `bun scripts/depths.js` distributes 1,000 seeds over all eleven openings. It checks both directions using simulated one-tick segments with translation and roll. Each crossing has a blocked off-aperture control. These are geometry fixtures, separate from complete flights.
- `bun scripts/depth-turns.js` steers the manual controller from outside the south portal to beyond the north portal via both optional routes in each facility. It records positions, attitudes and commands in a digest.
- `bun scripts/deep-endurance.js` exercises repeated full transits and restart isolation. The shuttle's instantaneous turnaround command is an endurance fixture outside the mountain.
