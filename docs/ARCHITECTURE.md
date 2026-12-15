# Architecture · v0.5.4

## Optional case v1

The Campaign desk projects authenticated career state into briefings and evidence views. It dispatches intent through the same ticket and single-slot writer as trade. The chapter catalogue lives in sovereign-story.js with the inquiry and charter files. sovereign-case.js selects the next operation and validates authority. sovereignty.js validates the local berth, attaches evidence, transfers the award and applies confirmed mandates. Ordinary trade, mining and jump orders can add bounded cross-references after their own validators succeed.

sovereign-flight.js advances the existing fleet simulation at 120 Hz inside a bounded assignment area. sovereign-view.js and sovereign-sector.js present that state using the existing renderer and audio buses. Only quantised commands cross into the journal. The reader executes those commands to regenerate field events and the extraction. A small in-memory cache stores verified results for short identical recordings. The pilot revision, assigned vessel and location are checked on every order. No background conflicts run between dispatches.

## Shipyard

A verified v1 prefix runs under [pilot-log.js](../src/pilot-log.js). [Fleet-log](../src/fleet-log.js) records a deterministic boundary and checks both generations. The dock previews and submits the same pure transaction on a private copy. [Fleet orders](../src/fleet-ledger.js) own storage and exchange. The [catalogue](../src/fleet.js) computes the final fit once per launch. V2 careers use flight ruleset 8. The legacy career path and ordinary Free Flight remain separate.

The [dealer](../src/dealers.js) and chase view share the same local three-dimensional ship builders. [Physical definitions](../src/fleet-geometry.js) carry the newer contact boxes and mount anchors. The [preview](../src/ship-preview.js) owns its render resources and has no access to the economic ledger. A successful flight returns one proposal to the desk. The desk verifies it against the departure revision before saving. See [compatibility](CAREER-COMPATIBILITY.md).

## Universal Pilot

The [device reader](../src/pilot-devices.js) resolves device identity, actions and axes. The [editor](../src/device-panel.js) owns a draft separate from both the live profile and the pilot. A single frame poll routes actions to one screen. The editor also observes raw readings for display without issuing commands. A station redraw or modal changes the context token, even when the screen name is unchanged. The controls adapter owns the bounded command queue. The simulation and replay readers see only the established tick fields.

A controller and pointer invoke the same station buttons. [Confirmations](../src/confirm.js) are bound to the displayed page, with cancellation selected first. The v2 primary is separate from the retained v1 slot. A local backup uses a separate slot and restores via the normal replay and revision checks. Neither focus changes nor a controller profile can submit a flight settlement.

Free-Vector is a static browser application. The source uses ES modules. The [portable build](../scripts/package_offline.py) puts the same entry point, style sheet and local dependencies into one HTML file with a SHA-256 inline script policy. Both paths run without an account or remote service.

## Independent Pilot

The [port screen](../src/port-ui.js) requests orders from the [desk](../src/career-desk.js). It can preview the same pure [transaction rules](../src/career.js) against the docked snapshot. A flight receives its own copy of the equipment and ammunition, plus a destination and the optional assignment. The active captain stays docked until a successful write.

Legacy ruleset 7 initialises an ordinary surface and Underworld flight with the reference profile. The player selects fixed speeds or Classic Atmospheric. [Career flight](../src/career-flight.js) runs after movement, combat and underground settlement. It checks the field task and sweeps the final segment against every available ring. Unbooked flights can change bearing and visit any port, including the origin after departure. A booked assignment narrows admission to its own destination. The desk alone submits that result against the departure revision. The visible gate is projected light. Terrain and installations retain their own collision. The previous six flight rulesets have no access to this save slot.

Open flight uses the ordinary encounter director. Bounties come from confirmed pilot kills. A wreck is a second, physical pickup with its own event. [Geographical discoveries](DISCOVERIES.md) use stable site identifiers. A flight can log 64 pending events. The port reprices them at the actual destination, debits its treasury, applies reputation and records discoveries inside the same transaction as the arrival. A cancelled leg cannot grant the pending credits. A booked leg uses its dispatch reward instead.

The [fleet journal](../src/fleet-log.js) holds the whole ordered history plus a checkpoint in one local storage value. Each ID combines a fresh 128-bit captain identifier and the next revision. Replaying a command at its original revision returns its original receipt. A different command there is a conflict. The desk waits for the write before publishing the new player. A quota failure at the gate offers a retry. The still-docked snapshot remains valid. Web Locks serialise cooperative tabs when available. The fallback compares the old bytes immediately before writing and requires one active window. There is no general cross-device transaction guarantee.

Restore regenerates the initial captain, replays economic orders, checks receipts and compares the entire canonical save byte string. The importer refuses a conflicting history or rollback of the active captain. Backups are exact exported files, including key order and whitespace. This is a local consistency check. A rewritten internally consistent journal cannot prove a flight happened. [Economic accounting](ECONOMY.md) and [flight evidence](PORT-FLIGHT.md) address different questions.

## One continuous world

Ruleset 6 enters through `createGame(seed, 'underworld', options)`. [The coordinator](../src/underworld.js) calls the existing living-world launcher for the accepted flight envelope, installs the graded terrain and closed rock solids, then adds the machines, roster and objectives. Every portal and interior is present in world coordinates before the first tick. Entry never triggers a load. Historical flight modes retain their original geometry and versions.

1. [Machinery](../src/machines.js) translates its solid leaves on integer ticks. [Steering help](TUNNEL-ASSISTANCE.md) may supply relative input before ordinary steering, engines and the swept hull.
2. The movement segment yields a portal event and nearest room. Surface patrols and the [interior pilot](../src/interior-pilot.js) consult the same world solids. Projectiles resolve before guardian transitions and mission settlement.
3. [Objectives](../src/under-missions.js) consume individually named evidence. [The journal](../src/flight-log.js) keeps a bounded command log and saves only valid Story checkpoints. Restore builds a fresh world and verifies the replay before replacing the active flight. An interrupted session may retain its last checkpoint. Story checkpoints are independent of port records.
4. [Rendering](UNDERWORLD-VISUALS.md), [navigation and sound](UNDERGROUND-NAVIGATION.md) consume the published state. A physical box is independent of whether the camera can see it. Launch resets the HUD and view. Audio uses a shared bounded graph.

See [portal membership](PORTALS.md), [geometry](INTERIOR-GEOMETRY.md), [combat](UNDERGROUND-COMBAT.md) and [continuity](CORPOWARS-CONTINUITY.md) for the detailed boundaries.

## Atmospheric flights

[Ruleset 5](ATMOSPHERE.md) adds immutable flight layer and handling choices to the existing simulation. Free Flight and Custom Battle extend [the director and squadron](UPPER-COMBAT.md). The two new expeditions use the existing swept gate test. [Glasswing Bore](CAVERN.md) appends closed solids to a private copy of the flight geometry. The renderer uses the same bounds. Archived rulesets continue to omit the atmospheric block.

[Clouds](../src/clouds.js) are drawn into four bounded colour attachments. The sky owns their lifetime and releases them on return to historical flight. The simulation and NPC vision use world coordinates, independent of graphics quality. No runtime dependency changed.

## One flight

1. [Main](../src/main.js) selects a seed, activity, departure, encounter density, handling profile and optional range durability. The [flight lab](FLIGHT-LAB.md) can apply a different immutable profile on the next launch.
2. [Controls](../src/controls.js) combine [calibrated controller samples](CONTROLLERS.md#input-contract), held keys, two trigger latches, slot commands and accumulated mouse deltas. Acquiring pointer lock consumes the click. The next tick consumes relative motion and selection changes once. Leaving flight clears inputs. Map, pause, [photo mode](CAMERA.md) and results release the pointer and stop simulation time.
3. [Simulation](../src/sim.js) advances at 120 Hz. Each tick turns the ship, updates propulsion, sweeps its motion and processes the active ruleset. [Expedition logic](../src/expedition.js) owns route progress, discoveries and visited regions. Restart creates a fresh flight and logbook.
4. Presentation consumes the events emitted by each tick, including between renders. [View](../src/view.js) derives the camera and model pose from the flight state. A blocked chase path brings the camera to the cockpit. The [chart](../src/chart.js) samples a north-up relief image while paused. Setting a waypoint changes [guidance](NAVIGATION.md) only.
5. [Audio](../src/audio.js) starts on user interaction. Wind responds to speed and height. Regional beds crossfade and nearby machinery, vents and waterfalls use stereo panning. The tracker, engine and [combat cues](COMBAT-AUDIO.md) are synthesised locally.

| Ruleset | Entry | Flight state |
| --- | --- | --- |
| 1 · First Flight | FV-001 original range | Historical 18 km square, five practice drones, centre clearance |
| 2 · The Terraformer | First Flight training, original Peaceful Free Flight and the four original exploration courses | Expanded world, rotating hull, original pulse and exploration rules |
| 3 · The Armoury | Combat operations and FV-003 patrols | Same 128 × 128 km world and handling as ruleset 2, with a fresh combat record per sortie |
| 4 · Hostile Skies | Archived Living World missions, original Free Flight, and Instant Combat presets with unchanged objectives | A local mission record, optional cargo, active wings and collision-checked crossfire |
| 5 · Atmospheric Frontier | Extended Free Flight and Custom Battle, Cloudbreak and Glasswing Bore | Atmospheric flight profile and 12 km ceiling |
| 5 · Defender clearance | Current Arcade, Story, Ground Assault and Guardian Encounter | Original 4 km airspace. Count every deployed fighter and armed site through confirmed destruction. Keep separate win rules for escort, timers and score. |

Free flight and combat briefings default to Frontier in the browser. The Weapons Laboratory always uses Peaceful. Omitting density on the historical free flight API selects Peaceful, preserving earlier callers and historical playback. [Encounter rules](HOSTILE.md) describe traffic, hostile contacts and the hull gauge.

## Living World mission processing

[Living World](../src/living.js) translates bounded menu choices into a sortie. The [director](../src/director.js) schedules new free flights. The [squadron](../src/squadron.js) steers and resolves incoming fire inside the existing combat tick. Its callback uses the same destructive transition as player fire, with separate attribution. The mission then consumes confirmed kills and arrivals. Player loss takes priority. Dialogue and score never steer the craft.

The menu carries a won stage’s verified score into the next launch. [Personal records](../src/records.js) use one optional local value. Restart restores initial stage options. Other modes get no arcade carry. Arcade writes no captain data.

## World authority

[Terrain](WORLD.md) and the [atlas](../src/atlas.js) derive geography from the seed, extent and coordinates. One world record can be reused when seed and extent match. It holds a terrain sampler, frozen site records and [structure boxes](LANDMARKS.md). Physical queries work before the first frame and outside the camera window.

Each 1,280 m chunk has 32 cells per side. Nearby meshes and collision use the same binary32 knots, cell diagonals and sea plane. A point sweep visits every cell and diagonal crossing. Between crossings the gap is affine, so an intervening ridge cannot be skipped by testing only the flight endpoints. Projectiles, visibility and camera checks also intersect closed structure boxes. Rulesets 2 and 3 share a [continuous rotating hull sweep](COLLISION.md). The original range retains its centre-only clearance. The [water and rock materials](MATERIALS.md) change appearance only.

## Combat authority

The [sortie module](../src/sorties.js) builds the [operations](ARMOURY.md) from the existing atlas. Each flight owns its combat record, including magazines, locks, health, queued detonations, pickups and mission counts. Flight movement and route checks run first. The [combat tick](../src/armoury.js) then collects supplies, applies slot commands, resolves due blasts, advances [patrols and incoming contacts](HOSTILE.md), acquires focus, processes triggers and sweeps live projectiles. The simulation checks survival before awarding completion.

At zero durability a site loses all its structure boxes and its atlas display record in this flight. The simulation replaces the two arrays with frozen filtered copies. The shared world keeps the original arrays. A subsequent tick, the next shot in the same tick and the next camera check see the current solids. The view rebuilds the nearby settlement geometry when those array references change and keeps the terrain resident. The [combat HUD](COMBAT-HUD.md) and [effects](SPECTACLE.md) consume results. Neither can change durability or award completion.

[Civilian freight](../src/freight.js) evaluates closed routes from the world seed and flight tick. Leaving view never pauses a service. Each flight receives at most six nearby freighters within 7.2 km. They are separate from the damageable objects and do not take part in target acquisition.

## Identities and future careers

Treat identifiers as local to a ruleset, seed, world extent and sortie configuration. Match the encounter density, handling profile, input trace and range durability for replay. The same departure produces the same initial identities. Replaying or restarting can reuse those identities.

| Record | Example | Scope |
| --- | --- | --- |
| Rescue | `ship:v1:union/Petrel`, `cargo:v1:ship:v1:union/Petrel`, `buoy:v1:rift-9` | Active transport, consignment and rendezvous |
| Wing | `wing:v1:49619/rift/1/D0` | Seed, region, dispatch serial, side and slot |
| Mission | `sortie:v1:hammer` | Activity definition |
| Faction | `faction:v1:dominion` | Allegiance of hostile contacts |
| Cargo flight | `ship:v1:union/Meridian/1` | Timetabled Union freighter |
| Patrol | `patrol:v1:frontier/0/0/0` | Preset, sector and formation slot |
| Airframe | `ship:v1:kestrel-07` | Ship model shared across flights |
| Installation | `arm:v1:site/refinery` | Combat record linked to atlas ID `refinery` |
| Aerial objective | `arm:v1:relay-0` | Authored relay in Great Rift Assault |
| Route | `rift:v1:0` | First directional gate in that sortie |
| Supply | `cache:v1:inbound-0` | Placed supply, or a drop keyed by its source object ID |

The version prefix describes a definition. The [Living Frontier](../ROADMAP.md) programme requires an independent durable occurrence ID for each accepted contract or transaction. A site, display name, tick or replay hash alone cannot identify an award across restarts. Keep the local economy, career save and flight simulation separate. The offline ledger must validate and commit all changes atomically, record the outcome for audit and return the same result for a repeated occurrence. FV-003 writes no career state and issues no financial or inventory transactions. Local preferences hold settings only.

## Resource ownership

| Owner | Bound or lifecycle |
| --- | --- |
| Terrain | 1,024 reusable patches of 1,024 knots, up to 4 MiB of sample data per expanded world. The historical field has a separate bounded row cache |
| Landscape | 81 to 225 active tiles plus at most 48 staged tiles. Distant meshes preserve full border detail. Missing tiles are finished before drawing. Eviction disposes buffers |
| Landmarks | A finite catalogue and collision index per world. Meshes and particle buffers are created near the camera and disposed on eviction or replacement |
| Earlier rulesets | Five drone visuals, 16 bolt visuals and 12 bursts of up to 32 fragments each. At most 11 live simulation pulses |
| Combat state | At most 48 live player projectiles. [Encounter limits](HOSTILE.md) cover hostile fire and traffic. Each static target permits at most one delayed blast and one drop. The [invariants](INVARIANTS.md) bound their catalogue |
| Combat presentation | Ten fixed-capacity effects batches plus at most six instanced aircraft families, 32 nearby cores and 32 nearby rings, 16 recent impacts or collections, 12 destruction records and ground marks, one flash light. Restart clears history. Leaving combat disposes the batches on the next non-combat draw |
| Web Audio | One reusable context, fourteen loops, five resident panners and at most 24 transient voices with at most one additional panner per voice. Page exit closes the graph |
| Ruleset 4 wings | 12 hostile and 8 Union active craft, 6 scheduled freighters, 32 crossfire projectiles, 16 salvage drops and one relief pickup. A new dispatch consumes a fresh serial. |
| UI | Closing the map releases its handlers and raster. Photo controls bind once. PNG downloads revoke their temporary URLs. Restart clears clock debt, input, HUD and effects |

The [observatory](PERFORMANCE.md) reports resource and timing counters. Browser tests observe copied state through `window.flightReport()`. The [invariants](INVARIANTS.md) describe replay scope and evidence. See [technology](TECHNOLOGY.md) and [asset provenance](ASSET-PROVENANCE.md) for reuse boundaries. Tunnel portals stay sealed until an interior geometry system exists.

## FV-006A · Local orbit

[Ascension](ASCENSION.md) extends the altitude envelope for an explicit v3 flight option. `src/orbit.js` registers the selected world's aperture, physical boxes, signals and hull admission. `src/frames.js` projects that same patch to static planet and local survey frames. Combat, terrain and docking continue in the original frame. The other six worlds need no active physics, WebGL scene or second flight loop. The carrier diagram remains independent of survey coordinates.
