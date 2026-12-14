# Reading the combat HUD

Launch **The Weapons Laboratory** for a short practice flight. Every slot is available there. In the other combat sorties, fly through lime rings to bring new slots online. First Flight and the peaceful expeditions keep their original instruments.

## Loadout and supplies

The lower right panel shows the primary (PRI) and secondary (SEC) selections. The filled key is primary and the underlined key is secondary. Dim numbers are locked. A coral zero means the selected magazine is empty. Both triggers share ammunition for the same weapon. Slot 1 always has unlimited Pulse energy.

| Default input | Action |
| --- | --- |
| 1–7 or wheel | Select or cycle primary |
| Hold X with 1–7 or wheel | Select or cycle secondary |
| Left click or Space | Fire primary |
| Right click or F | Fire secondary |
| M | Pause on the tactical map |
| H | Toggle the flight instruments |
| P | Pause in photo mode |

A click to acquire the pointer is consumed. Click again to fire. Turn off **Secondary indicator** in Display to hide the SEC row and underline while keeping the secondary controls active.

Collected supplies appear below the objective card. The GUARD and POWER timers above the shield gauge show remaining simulation seconds. GUARD blocks blast damage for 12 seconds. Terrain and structures still pose a collision hazard. POWER doubles the damage of projectiles launched during its 12 seconds.

## Aim and navigation

Amber brackets and the bearing card guide you to the next gate or the closest remaining required target. In The Great Rift Assault the gate and relay counts are separate. Cross the gates in order, then follow the remaining target marks. A cyan waypoint takes priority until you clear it, collect the marked supply or destroy the marked object.

The contact card tracks the current visible target near your nose within 3.6 km. Its range and remaining HP can differ from the navigation objective. Hold focus for 54 simulation ticks (0.45 s) to turn the chevrons mint and reach **LOCKED**. Hunter requires this lock to launch. A lock makes no promise of a hit. The four amber strokes around the reticle appear only when the simulation confirms damage. A **DOWN** message identifies a destroyed object, including optional ones. Only required targets advance the mission counter.

The radar is heading-up. The map is north-up and opens on an 8.19 km local view in combat. Coral circles indicate optional contacts, amber marks objectives and mint crosses show supplies at spans up to 48 km. Hover for names or durability. A cross beside a core can indicate a supply directly above it. Clicking its offset symbol marks the supply at its actual altitude. Drag to pan, scroll to zoom and choose **WORLD** for an overview. Bearings are horizontal, while displayed range includes altitude. Check the terrain before following a bearing.

## Encounters

In Frontier, Hostile and Warzone, the radar expands the inner 2 km to separate nearby contacts. Its outer limit is 6 km horizontally. The panel below the radar gives the preset, faction counts within that radius and the nearest hostile's role, bearing and range. The map can also show contacts beyond radar range.

| Symbol | Contact |
| --- | --- |
| Red inverted triangle | Dominion patrol or armed installation. An amber ring marks a required objective. |
| Blue square | Union ship. Hover on the map for scheduled freight routes or live squadron and escort durability. Friendly ships cannot receive a target lock. |
| Cyan outline | Personal waypoint. Click either type of ship on the map to follow its position while it remains active. |

When a hostile has focus, the left card shows faction, role and current behaviour. A patrol's HP includes its remaining shield, shown separately. The lower left **HULL** gauge belongs to your own Kestrel. Once shield protection is gone, incoming damage can end the flight by exhausting the hull.

**INCOMING** shows the closest live Dominion bolt or seeker aimed at your ship and closing relative to it. The bearing points to the projectile. A passing shot can trigger the warning and miss. Crossing fire directed at another Union ship can still hit you without this warning. Watch the separate terrain and structure warnings when turning.

The HUD reads current simulation state. Notices expire against the simulation clock and reset on restart. Disabling **Camera motion** suppresses the shield ripple. Disabling **Particles and light** also removes the impact border. Neither option changes damage.

## Hostile Skies

In Arcade, Instant Combat, Story and populated Free Flight, read the current order below the compass. A terrain or boundary warning temporarily takes its place. A timed challenge shows the remaining time on the left of the compass. Arcade shows the stage at upper left, the cumulative run score on the right of the compass and the optional bonus under the order.

- **Pink downward chevron** identifies a Dominion aircraft. The amber brackets may already be tracking it.
- **Cyan upward chevron** marks a Union fighter. Look for forward-swept wings and twin blue engines on the Skua. Union shots have cyan trails. The amber reticle flashes only on player damage.
- **Blue square in flight** marks a freighter. During an escort, check the separate shield and hull panel below the traffic report. Blue brackets and an ALLY prefix guide you to a protected ship when it is the current objective. You can still lock a hostile ship.
- **Radio** appears below the reticle with the speaker's name. Priority transmissions have a coral stripe. The subtitles use the flight clock, so pausing or freezing a photo also pauses the message.

Objective markers in Display control the extra aircraft symbols too. The symbols use the actual camera, skip the centre of the sight and omit craft behind terrain or structures. Radar still shows contacts outside the field of view.

The browser report's `stats.combat.inFrame` counts rendered aircraft whose centres project inside the viewport and have an unobstructed segment from the camera through the terrain and structure model. Its `union` and `dominion` fields count fighters, and `cargo` counts both live transports and scheduled civilian freight. These counts exclude installations and synthetic title traffic. They do not measure individual visible pixels, occlusion by other ships, legibility in haze or HUD coverage.
