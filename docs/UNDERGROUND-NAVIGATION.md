# Navigating below Cinder Reach

## First pass

Select **The Underworld → Tunnel Run**. Keep the south portal in front of the Kestrel. The amber corners track a destination, while the smaller chevrons show weapon focus. In a bend, **VIA** gives an intermediate bearing. A straight line to an objective can still hit rock. Look through the next opening and allow room to turn. The HUD reads the actual ship pose and simulation ticks.

Inside the facility, the upper left panel shows the nearest station and selected steering assistance. The lower left names the facility and gives relative target elevation. A large difference adds ASCEND or DIVE. On the right, **FLOOR** measures vertical distance from the ship centre down to terrain or the first physical box. This reading says nothing about wing clearance or ceiling distance. Keep clear of machinery even with ample room below you.

- **Objective markers** in Display toggles projected brackets and guide lighting. An explicit map waypoint remains available. Use **Clear waypoint** to return the HUD to mission guidance.
- A shielded guardian displays **FIELD ACTIVE** and the remaining links. A deflection never gives a confirmed hit. Follow the new target when reserve defenders arrive.
- Alarm time uses the absolute mission deadline and the current simulation tick. The red evacuation route on the chart takes precedence over a map pin. Clear old pins for an unobstructed escape bearing in flight.
- Security calls and narrative exchanges appear as subtitles at the bottom. Radio sounds are short generated cues. The subtitles carry the full words.

## The two map layers

Press **M** to pause and open the map. Press **M** or **Esc** again to return to the pause menu. A route or an interior automatically opens the facility view. From the surface chart choose **Facility map**. You can inspect any of the five installations without changing the aircraft's position.

The **surface** shows the exterior relief with square portal markers. Hover to identify the mouth and click to set its exact world coordinates. Click open ground for a conventional pilot mark above the sampled roof or terrain. The map suppresses interior contacts on this layer. A portal mark alone cannot guarantee a safe approach angle.

The **facility schematic** projects the connection graph with exaggerated lateral spread and a diagonal altitude offset. Distances in the sidebar are straight-line 3D ranges, not remaining flight distance through the graph. The path uses minimum link count. It may cross a closed shutter or a live machine. Plan for those gates using the physical scene and warnings.

| Sign | Meaning |
| --- | --- |
| Square | Surface mouth, usable in both directions |
| Violet passage and arrows | Major elevation change. Hover over either endpoint to see altitude and relative climb |
| Green station | Surveyed on this flight |
| Unknown signal | Unidentified branch. Discover it by flying to the upper room |
| Amber bar | Machine position along the route |
| Diamond | Current mission mark |
| Red dot or green cross | Hostile object or supply |
| Cyan pilot | Heading in the horizontal plane |

Click a station circle or portal square to set a waypoint. **Free Flight** routes a local station pin through the facility graph. In missions, a pin is a manual bearing aid. It leaves objective order and steering goals intact. Panning, inspecting other regions, entering the lab or moving the cut plane leaves the simulation paused.

## Inspect a flight

Open `index.html?lab=1` and start an Underworld sortie. Press **M** and select **Facility map → Lab / Cut**. This layer uses a north-up horizontal section with equal X and Z scales. Step the cut by 50 m or return to pilot altitude. The section starts at rounded pilot altitude. Compare a cut at the lower lift with a cut at the shaft crown.

- Blue-grey rectangles are intersections of the selected plane with physical boxes. Current leaves and their complete travel envelopes appear in amber when they intersect the plane. Slice the assembly at a few heights to see a vertical shutter.
- The inspector reports station link, volume, box, local unit and global projectile counts. The pilot's floor gap, steering setting and current guide refer to the live flight even when viewing another facility.
- Mouth coordinates use X, Y, Z in metres. MOUTHS LOS counts unobstructed pilot-to-mouth centre rays. This is a diagnostic sample. Actual rendering uses the camera frustum and rectangular openings.
- Pink lines project AI patrol or transit lists. White segments project half a second of current projectile velocity clipped to the first present obstacle. These projections span all altitudes and omit future guidance, target motion and damage.
- Use the pause menu's **Export replay** in the lab for repeatable inputs. Browser diagnostics expose renderer counters through `flightReport().stats`. The chart keeps no separate entity registry, physics world or event history.

## Sound

The audio panel separates master, effects, music, radio/PA and environment levels. Old preferences inherit their effects setting for the two new levels. Machinery, water, deep volcanic sounds and the panned reactor use the environment bus. Siren, movement warning and filtered weapon and engine reflections use effects. The interior tracker part shares the original downbeat. Caverns have a stronger reflection mix than corridors. The alarm changes the arrangement and adds a rising siren.

One flight audio context lazily creates one stereo convolver and four interior loops. Its locally synthesised 850 ms response has four early reflections, a diffuse tail and a low-pass input. Gain ramps change the mix across portals without recreating the signal graph. The common pool still caps one-shot voices at 24. Pausing fades the master and releases transients. These are acoustic approximations. There is no ray-traced sound propagation.

## Reproduce

Use the existing Playwright validation environment and a local WebGL 2 Chromium or headless shell. The game itself needs neither for packaging.

```sh
bun test tests/under-navigation.test.js tests/hud.test.js tests/chart.test.js tests/sound.test.js
uv run --no-project python scripts/smoke_depth_audio.py --chromium "$CHROMIUM"
uv run --no-project python scripts/smoke_depth_chart.py dist/Free-Vector-v0.5.0-Offline.zip --chromium "$CHROMIUM" --out /tmp/fv-chart
```

The audio probe imports the source module offline and drives synthetic acoustic transitions. It tests native graph construction and signal levels separately from the gameplay run. The chart probe reads the packaged HTML, flies into the Silent Reservoir with automated keys and checks waypoint selection, map switching and paused state. It uses software rendering and the RETRO preset. Neither test measures sound quality, human navigation or hardware frame rate.
