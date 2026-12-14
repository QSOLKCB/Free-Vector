# Reading the sky and the ground

For Independent Pilot v3, a carrier ticket determines the physical world. The bearing of the first booked gate frames the sky on departure. The scene stays fixed in world space during the flight, even when the pilot diverts, rolls or enters photo mode. The two earlier career versions continue to select their visual theme from the original local destination.

| World | Visual cues | Environmental sound |
| --- | --- | --- |
| Cinder Reach | Ringed giant, sandstone and the five original districts | Existing regional mix |
| Iskra | Aurora curtains, exposed blue ice, snow on shallow slopes and fixed fractures in frozen lakes | High glacial wind and ice chimes |
| Vesper | Two moons, contour-following amethyst bands and angle-dependent glints | Lower resonances and distant machinery |
| Aurelia | Binary sunset, rolling dust and dune crests. The smaller sun fills the shaded side of ridges | Industrial pulse and gusts |
| Pelagos | Jade shelves deepen to blue, foam follows the shore, sand gives way to a green canopy | Surf and calls from the canopy |
| Brimstone | Eclipsed sun, dark volcanic shelves, incandescent channels and cooling plates | Geothermal bass, stronger near active heat |
| Noctis | Star clouds above blue crater rims, reflective mineral seams and cool fill lighting | Slowed crystalline echoes |

The material grades use the existing procedural stone atlas, shared triangle topology, normals, horizon probes and lighting. Water, ice and lava render at the same zero-metre plane used by the flight sweep. The full-detail mesh near the player interpolates the bed depth on the same triangles. Distant terrain uses the existing coarser visual approximation. The ripples, mineral seams, shifting crust and cloud density never enter the damage calculation. Rendering the sky does not simulate or advance orbital positions.

The audio mixer reuses six continuous loops. Planet-specific playback rates, two underlying layers and altitude attenuation leave room for positional site sounds. The normal rate returns on Cinder Reach. No new sources need to start on a transfer.

## Thermal safety

On Brimstone, **stay at 85 m altitude or above over lava**. A chime and HUD advisory start at or below 260 m over the molten surface. The chime has a two-second cooldown. The bright lava plane is dangerous even where a dark patch of crust passes. Glowing streaks on dry slopes do not radiate damage.

Each consecutive second below 85 m directly above the sea-level lava plane costs eight shield points. Residual damage after the shield is modified by hull plating. A temporary guard absorbs a pulse. The 120 Hz simulation samples the centre of the ship each tick. Returning to 85 m, crossing land or entering an enclosed facility clears the exposure count. Short dips are permitted. Reaching zero hull ends the flight before a docking claim can be made. This environmental rule applies on peaceful flights too.

## Visibility and resource limits

An early RETRO flight showed a featureless grey lower horizon from the 2,270 m Cinder Reach gate. The original Shipyard departure from that gate had used the distant Iskra colour grading on its way to Meridian. Using Reach grading everywhere exposed its strong surface fog at that altitude.

In v3, station and terrain haze now thin together at the high gates. A clearer lower cloud layer keeps the 2,700 m remote departures visible. The denser cloud interior returns by 3,100 m on those worlds. On Cinder Reach, the gate adjustment blends in above 1,720 m and is gone at 2,550 m. No handling or collision threshold depends on this appearance.

For these flights, RETRO retains its 320-pixel vertical target and adds one ring of coarse terrain, from 81 to 121 visible-window tiles. CLASSIC, HIGH and ULTRA retain 121, 169 and 225 tiles respectively. The predictive cache stays capped at 48. Free Flight, historical journals and the other original modes retain the previous budgets.

Run `bun test tests/frontier-weather.test.js tests/planets.test.js tests/sound.test.js tests/materials.test.js` to check exposure timing, resource disposal, distinct environmental mixes, palette selection and historical gates. A CPU material inspection cannot demonstrate shader compilation or sky readability. Inspect the packaged browser flights and repeat at the intended hardware settings for visual acceptance.
