![Free-Vector — Freedom has a velocity](assets/banner.svg)

[![Flight checks](https://github.com/QSOLKCB/Free-Vector/actions/workflows/flight.yml/badge.svg)](https://github.com/QSOLKCB/Free-Vector/actions/workflows/flight.yml)
[![Licence Apache-2.0](https://img.shields.io/badge/licence-Apache--2.0-15818c)](LICENSE)
[![Release v2.0.0](https://img.shields.io/badge/release-v2.0.0-15818c)](https://github.com/QSOLKCB/Free-Vector/releases/tag/v2.0.0)
[![Bun 1.4.5](https://img.shields.io/badge/tests-Bun%201.4.5-253242)](GETTING_STARTED.md)

# Free-Vector

**v2.0.0 — THE LIVING FRONTIER · Generation II · Released 16 December 2026**

An offline, single-player spaceflight sandbox from QSOL-IMC. Start with a Kestrel at Courier Deck and decide what kind of pilot you want to become. Fly through mountain passages, patrol hostile skies, mine an asteroid, escape into orbit, command a carrier wing or cross a jump gate. Build a trading network, manufacture parts, hire captains, construct installations and supply regional operators — all in the same persistent career.

**[Play Free-Vector](https://qsolkcb.github.io/Free-Vector/)** · **[v2.0.0 release](https://github.com/QSOLKCB/Free-Vector/releases/tag/v2.0.0)** · [Getting started](GETTING_STARTED.md) · [Pilot’s guide](docs/PLAYER-GUIDE.md) · [Full changelog](CHANGELOG.md)

Seven playable planetary surfaces · 25 surface ports · 14 orbital exchange and shipyard markets in Reach · three star systems · 120 Hz reference flight simulation.

## Start playing

- **Online:** launch the game on [GitHub Pages](https://qsolkcb.github.io/Free-Vector/). No account or installation required.
- **Offline:** build the portable `Free-Vector-v2.0.0-Offline.zip` from the [released source](https://github.com/QSOLKCB/Free-Vector/tree/v2.0.0) using the [development instructions](#development). Extract the whole ZIP and open `Free-Vector/index.html` in a desktop browser with WebGL 2 and hardware acceleration. The renderer, assets and audio run locally without a network connection.
- **Returning pilot:** dock and export your current save from **Logbook** before changing game folders or browser profiles. Import it in the new edition. The current game retains full career exports and version-labelled checkpoints; earlier exports intentionally omit progress after the corresponding compatibility boundary.

![Cinder Reach and the original Industrial Empire title screen, v1.2.0](evidence/fv-012/menu.jpg)

## Choose your career

| What do you feel like flying? | Start here |
| --- | --- |
| Learn to fly | **Training academy**. Take off immediately or open the optional **First flight guide**. |
| Fly one quick sortie | **Instant combat**, **Arcade** or **Story**. Try **The Underworld** for industrial tunnels. |
| Explore | **Free flight** or **Expeditions**, then planetary, orbital and interstellar travel in Independent Pilot. |
| Build a career | **Independent Pilot**. Choose Peaceful and try a [first delivery](docs/PLAYER-GUIDE.md#first-paid-flight). The campaign is optional. |
| Mine and manufacture | **Industry → Survey**, then **Enterprise → Properties and Production**. [Run your first batch](docs/INDUSTRIAL-EMPIRE.md). |
| Follow a shipment | **Independent Pilot → Traders**. Try the [Meridian run](docs/MERCHANT-VOYAGE.md). |
| Command a fleet | **Enterprise → Fleet Command**. Dispatch crewed ships, freight or escorts; **Fleet Academy** teaches heavy-ship handling. |
| Build an installation | **Enterprise → Development**. [Construct your first core](docs/COLONIST.md). |
| Support a region | **Enterprise → Regions**. [Choose a funded tender](docs/SOVEREIGN-FRONTIERS.md). |
| Manage everything | **Enterprise → Flight plan**. Review the fleet, works, projects and tenders without losing the freedom to fly. |
| Watch or measure a flight | **Showcase** offers ten cinematic flights; **Observatory** offers fourteen fixed workloads. |

**Settings → Display** offers Retro, Classic, High and Ultra. Use **Reduce motion and flashes** for a quieter ride. Under **Audio**, lower engine noise independently of the radio or turn off adaptive music.

[Controls and flight](#fly-with-your-own-controls) · [Generation II professions](#the-living-frontier) · [Planets and orbital travel](#seven-planetary-frontiers) · [Combat and missions](#choose-a-flight) · [Verification and development](#release-qualification)

## The Living Frontier

**From independent pilot to industrial and fleet commander.** At Sawtooth Yards, send a truss on a crewed freighter. Watch its progress, see what the buyer paid and decide whether the next truss should become a berth of your own. If a repair office needs it first, check Regions for a funded offer.

In **Independent Pilot**, join the Orbital Network, then Industry and Traders. Open **Enterprise → Flight plan** to inspect real ships, property, cash, construction and outstanding orders. You can leave the charters unsigned and keep flying under the earlier career rules. No management system or campaign is mandatory.

### Generation II — the complete released progression

| Release | Milestone | What it adds |
| --- | --- | --- |
| [v1.1.0 · FV-011](https://github.com/QSOLKCB/Free-Vector/pull/23) | The Merchant Network | Named carriers, cargo, shortages, delivery receipts, escort and salvage. |
| [v1.2.0 · FV-012](https://github.com/QSOLKCB/Free-Vector/pull/24) | The Industrial Empire | Property, warehouses, production lines, funded supply and industrial freight. |
| [v1.3.0 · FV-013](https://github.com/QSOLKCB/Free-Vector/pull/25) | The Fleet Admiral | Persistent crew, vessel assignments, provisioning, freight, escort, patrol and recovery orders. |
| [v1.4.0 · FV-014](https://github.com/QSOLKCB/Free-Vector/pull/26) | The Colonist | Six installation classes, reserved materials, construction, upgrades and local services. |
| [v1.5.0 · FV-015](https://github.com/QSOLKCB/Free-Vector/pull/27) | Sovereign Frontiers | Regional operators, commercial standing, funded tenders and observable trade conditions. |
| [v2.0.0 · FV-020](https://github.com/QSOLKCB/Free-Vector/pull/28) | The Living Frontier | Integrated Flight plan, improved desk navigation, full career restore and end-to-end Grand Voyage. |

### The Grand Voyage

The [reference voyage](docs/LIVING-FRONTIER.md) connects the professions in 17 simulated flight legs and 68 actions. Recover nine iron, manufacture two trusses, commission a Pathfinder freighter and a Shrike escort, construct an orbital platform, deliver a funded regional repair and travel Reach → Lyra → Veil → Lyra → Reach. Restore the complete pilot in a clean profile and finish an ordinary flight back to Meridian.

This is a reproducible reference route, not a required campaign. Use the guide to try individual activities or replay the full voyage.

### Career continuity and boundaries

Markets, production, crew orders, construction and regional services use finite cash, stock, fuel, custody and event-driven commercial days or industrial shifts. Pausing, viewing a chart or closing the browser does not earn income or advance the economy. Export the full save to keep current progress. Use earlier version-labelled exports only when deliberately returning to an older reader.

The three systems are Reach, Lyra and Veil. Seven physical surfaces remain in Reach; interplanetary carrier transfers connect those worlds. Rime and Ione are orbital destinations without surface landing. Player-led heavy vessels can cross Reach–Lyra, but Lyra–Veil excludes heavy vessels. Crewed freight serves paired orbital markets with one industrial consignment at a time. Construction shares existing service gates and collision envelopes; autonomous interstellar freight and free placement of new stations are outside this release.

[Grand Voyage and owner trial](docs/LIVING-FRONTIER.md) · [Architecture](docs/GENERATION-II-ARCHITECTURE.md) · [Qualification](docs/GENERATION-II-QUALIFICATION.md) · [Invariant audit](docs/GENERATION-II-INVARIANTS.md) · [Save compatibility](docs/CAREER-COMPATIBILITY.md)

## Sovereign Frontiers

Three independently funded regional operators serve the Reach, Lyra and Veil networks: Rivet Mutual, Brass Relay and Night Register. Open **Enterprise → Regions** to inspect confirmed arrivals, losses, standing, claims and services. The Atlas distinguishes observed events from influence estimates and faction claims.

Take a recovery, protection or distribution tender while its identified cargo is eligible. The issuer reserves the payment; fulfil the actual delivery or protection condition to settle it. Withdrawal or loss releases the corresponding deposit. Registration is voluntary and does not change ownership, force allegiance or rewrite the endings of Corporate Sovereignty.

[Regional operator guide](docs/SOVEREIGN-FRONTIERS.md) · [Recorded scenarios and qualification](qualification/015)

## The Colonist

Choose **Enterprise → Development**, secure a development right at an owned or leased property and build with materials actually in its warehouse. Six installation classes are available:

| Installation | Core benefit |
| --- | --- |
| Mining outpost | Lower refining cost |
| Surface compound | Additional production line |
| Commercial warehouse | Extra storage |
| Research installation | Lower processing cost |
| Orbital logistics platform | Fleet refuelling |
| Frontier service station | Pilot repairs |

A core requires a dock truss, 180 CR in labour and two shifts. Add up to three distinct modules for storage, processing, crew refuelling or repair. Suspend work, resume it or cancel to recover the reserved part; spent labour is not refunded. Completed facilities appear at their host compounds, using the original docking approach.

[Installation and construction guide](docs/COLONIST.md) · [Recorded construction checks](qualification/014)

## The Fleet Admiral

**Put your stored ships to work.** Buy a second hull at an orbital shipyard, park it, recruit a captain and assign the crew at the same berth. Deposit operating funds, buy fuel and pay maintenance and wages. Regular ships require a captain; a heavy watch requires a licensed officer and two ratings.

In **Enterprise → Fleet Command**, order a ship to hold, dock, return home, rendezvous, transport, sell or purchase freight, form up, patrol, escort or recover a stranded industrial lot. Crew assignments lock the hull until stand-down. Orders missing funds or fuel queue; funding and refuelling trigger rechecks. A rendezvous keeps the destination captured when issued, even when the pilot moves elsewhere. Cargo and payment settle against the original reservation, not a second copy of the shipment.

[Command a fleet](docs/FLEET-COMMAND.md) · [Recorded command checks](qualification/013) · [Capital Fleet flight academy](docs/CAPITAL-FLEET.md)

## The Industrial Empire

**Will the next shipment pay for a bigger warehouse?** Start with a 120 CR lease at Courier Deck. Recover real ore, keep enough space for the finished batch and choose whether to sell locally or take the goods into orbit. Through Enterprise you can run six kinds of facility, sign a funded supply agreement and fly alongside your own cargo. An idle factory pays nothing.

![Three registered works beside the original Courier Deck approach](evidence/fv-012/geometry/works-1150.jpg)

[Run your first batch](docs/INDUSTRIAL-EMPIRE.md) · [Escort two dock trusses](docs/INDUSTRIAL-EMPIRE-VOYAGE.md) · [Audit the receipts](docs/INDUSTRIAL-EMPIRE-FOUNDATION.md) · [Resume FV-012](docs/INDUSTRIAL-EMPIRE-CHECKPOINTS.md)

## The Merchant Network

**Meridian needs eight machine parts. How many will you carry?** Dispatch a packet from Sawtooth Yards, load six sealed lots and accompany the other two through the rings. Dock and compare the two delivery slips with the receiving market. On the return run, a disabled hauler can leave part of a shipment stranded. Fly its watch or pick up a recovery contract.

Back up in **Logbook** first. Join the Orbital Network, then choose **Traders → Join merchants**. You can leave the charter unsigned and keep flying under Generation I rules. The commercial day advances when you complete a flight. You can set the game aside for months and return to exactly the same shortage.

![A Kestrel pilot at Meridian Exchange can see which carrier supplied each of eight parts](evidence/fv-011/desk/receipts.jpg)

[Fly the recorded voyage](docs/MERCHANT-VOYAGE.md) · [Follow the accounts](docs/ECONOMY.md) · [Recover a pre-charter pilot](docs/CAREER-COMPATIBILITY.md) · [Generation II audit](docs/GENERATION-II-FOUNDATION.md)

## The Spectacle and Flight Observatory

Fly with the Retro, Classic, High or Ultra display presets, atmospheric lighting, cinematic cameras, combat effects, adaptive music and configurable audio. **Showcase** plays ten repeatable scenes with temporary pilots; watching them does not alter your career.

**Observatory** provides fourteen fixed flight workloads, live counters, frame-time comparisons and JSON export without spending career credits. Use it to compare the same workload and quality across exact builds. The game advances at a fixed 120 Hz reference simulation rate independently of rendering speed; a replay or a successful browser smoke test does not guarantee a target frame rate.

[Display and sound](docs/SPECTACLE.md) · [Flight Observatory](docs/FLIGHT-OBSERVATORY.md) · [Physical hardware procedure](docs/OBSERVATORY-HARDWARE.md) · [Known performance limitations](docs/PERFORMANCE.md)

## Corporate Sovereignty

![The freight offer at Courier Deck](evidence/fv-007/campaign/offer.jpg)

**Who signed away a crew?** Take a routine steel order from a shift checker on Cinder Reach. Follow a disputed signature through the refinery queue, the last call of a missing convoy and a hearing at the far end of the gate network. By the time you return, three parties will want custody of your evidence.

Open **Independent Pilot → Logbook** and export a backup. Choose **Campaign → Open case → Take assignment**. The starter ship can finish all six chapters. Fly manually or use the copilot, bring a wing or set off alone, and choose Peaceful for a civilian route. Work the markets between assignments. **Decline for now** keeps the whole sandbox available.

Every one of the 18 operations ends with a physical recovery. A previous choice can outweigh your last vote. Read the three resolutions in the [pilot’s guide](docs/CORPORATE-SOVEREIGNTY.md#outcomes--spoilers) or discover one yourself. Your career stays open after the hearing.

[Owner trial and route](docs/CORPORATE-SOVEREIGNTY.md) · [Save compatibility](docs/CAREER-COMPATIBILITY.md) · [Offline verification](GETTING_STARTED.md#verify-and-build) · [Three recorded journeys](evidence/fv-007/playthroughs/README.md) · [Implementation record](docs/CORPORATE-SOVEREIGNTY-CHECKPOINTS.md)

## The Jump Gate

![Leaving Sawtooth Yards for Lyra](evidence/fv-006e/jump/outbound-gate.jpg)

**Fly beyond Cinder Reach.** Export your pilot in Logbook, join the Orbital Network and fly to **Sawtooth Yards**. Buy Hull Alloys. In **Atlas**, sign the free charter, plot Lyra and select the Rime sounder. Launch with Auto and centre the controls. Watch the violet aperture, survey Rime, dock at Spindle Refinery and sell your cargo. Fuel Cells are in demand one jump farther out at Vault Array.

**L / L3** toggles guidance. **M / View** opens the tactical chart. The destination dock saves your journey. A trip home costs no gate toll. The two new systems have orbital exploration, trade and service stations. Capitals have an external mooring at Spindle. Take a regular ship to Veil.

[Fly the full loop](docs/JUMP-GATE.md) · [Verify the offline ZIP](GETTING_STARTED.md#verify-and-build) · [Inspect the recorded voyage](evidence/fv-006e/README.md) · [Jump Gate history](docs/JUMP-GATE-CHECKPOINTS.md)

## The Helmsman

**Try the external slip.** Choose **Fleet Academy → Peaceful → Knife range**. Fly out 400 m. Turn with the mouse, **Q / E** or the left stick. Press **L** or click the left stick to request guidance to the green ring. For a manual return, hold **U** or both shoulders to slow down and fine-tune the approach. The panel explains a missed crossing. [Playtest all three ships](docs/HELMSMAN.md) · [Before and after](evidence/fv-006d-hf1/README.md) · [Resume work](docs/HELMSMAN-CHECKPOINTS.md)

## The Prospector

![Working a mineral face in the Knifepoint belt](evidence/fv-006d/voyage/orbital-cut.jpg)

**Bring home your first load.** Back up your save in **Independent Pilot → Logbook**. Join the Orbital Network, then sign the free charter under **Industry**. Fit the 400 CR field cutter to your Kestrel and mark a nearby seam in **Survey**. Launch without an ordinary contract. Hold **U** to brake, **I** to scan, **K** to cut and **O** to collect. Cross a service ring to save your cargo and the new reserve.

**Run a workshop.** Sell raw lots or queue a batch at the works. Turn iron into steel, deliver a supply order or build a dock truss for a better buyer. The Seeker, Excavator, Mule and Harvester come with mining tools. Each of the seven worlds has four surface seams and twelve ore-bearing asteroids.

[Offline start](GETTING_STARTED.md) · [Pilot guide and recipes](docs/PROSPECTOR.md) · [Qualification](evidence/fv-006d/README.md) · [Owner flight review](docs/PROSPECTOR.md#owner-review)

## The Capital Fleet

![A frigate in the Fleet Academy exercise The outer line](evidence/fv-006c/voyages/battle.jpg)

**Fly from Dawn Ark.** Choose **Fleet Academy → Cadet → Cut the drive**. Press **G** for an escort and **J** to close on the picket. Hold **Space** to fire. When the corvette comes into view, select it with **T** if necessary and press **R** to target its engines. Recover its wreck with **Z** and follow **L** back through the carrier mouth. Open **M** for wing orders and a paused view of the battle.

**Command your own ship.** Back up the pilot in Logbook, finish any current job and dock at an eastern orbital yard. Open **Fleet** at Sawtooth Yards to fly for the carrier or buy a Shrike, Longhaul or Resolute. Try all three without spending credits in the Academy. Heavy vessels use external moorings, including the new Lyra route from Sawtooth Yards. Board the fighter you kept at that yard to resume normal trade, lane travel and atmospheric flight.

[Offline guide](GETTING_STARTED.md) · [Fleet Academy and owner checklist](docs/CAPITAL-FLEET.md) · [Ship prices](docs/SHIPYARD.md) · [Carrier operations](docs/CARRIER-OPERATIONS.md) · [Wing commands](docs/SQUADRON-COMMANDS.md) · [Evidence](evidence/fv-006c/README.md)

## The Orbital Network

![Kestrel 07 approaching Meridian Exchange during the offline trading voyage](evidence/fv-006b/voyage/meridian.jpg)

**Try a first trade run.** In **Independent Pilot**, export your save from **Logbook**. Choose **Join network** on the Concourse and confirm the free charter. Buy five Machine Parts at Courier Deck. Open **Orbit**, set a bearing for Meridian Exchange, then climb on the launch heading. Hold **W** and **Shift**. Fly through the lit ring at 23.5 km and sell your cargo.

Take the express contract east to Sawtooth Yards. Boost through the first lane aperture, watch for raiders and fly the last 2.5 km to the service gate. Stay for a new ship, chase a signal in the Knifepoint field or descend to the surface. **Peaceful** keeps commerce and exploration open without pirate attacks.

[Play on GitHub Pages](https://qsolkcb.github.io/Free-Vector/) (merged build) · [Start offline](GETTING_STARTED.md) · [First voyage](docs/ORBITAL-NETWORK.md) · [Flight evidence and review card](evidence/fv-006b/README.md)

For a practice flight without changing your career, use **Free Flight → Ascension · Practice**. Climb through the limb probe, dock at Beacon Nine and choose **Practise re-entry**. The commercial network is available in Independent Pilot.

## Seven planetary frontiers

Start **Independent Pilot** and open **System** at any port. Load five Machine Parts on Cinder Reach, compare their selling price on Iskra and check the carrier fare. Fly north-west from Floe Exchange to Polar Array to scan a glacial research signal. Buy a Cold sink with the proceeds or head for a second world with a hold full of Water Ice.

| Iskra · ice fields | Pelagos · island chain | Noctis · impact basins |
| --- | --- | --- |
| ![Iskra in flight](evidence/fv-006/iskra.jpg) | ![Pelagos in flight](evidence/fv-006/surfaces/pelagos.jpg) | ![Noctis in flight](evidence/fv-006/noctis.jpg) |

Seven physical surfaces, 25 ports and 83 persistent finds share one career. Carriers transfer your active vessel and personal cargo instantly. Other hulls and locker contents stay at their own ports. A charter connects seven service relays, seven exchanges and seven shipyards above those maps. Orbit adds 35 persistent discoveries. Stay within the 128 km square and below 30 km. Interplanetary journeys still use the carrier.

**Returning pilot** · Export your current logbook before changing game folders. The Save compatibility guide records the earlier v1/v2/v3 migration and optional charter boundaries. Use **Logbook → Import file** when the browser cannot see your previous save; retain a full current export as well as your original pilot.

[How to fly](GETTING_STARTED.md) · [System chart](docs/PLANETARY-NAVIGATION.md) · [World guide](docs/ALIEN-HORIZONS.md) · [Compare the fleet](docs/SHIPYARD.md) · [Save compatibility](docs/CAREER-COMPATIBILITY.md) · [Alien Horizons record](evidence/fv-006/README.md)

## Fly with your own controls

Connect a standard pad, press and release a button and centre the sticks. The D-pad moves focus, the bottom face button confirms, the right one goes back and the shoulders switch tabs. Start **Independent Pilot** to take a contract or just fly. Release buttons between screens. Crossing the ring docks your ship.

**Settings → Controllers** shows live inputs. Combine two sticks, add a throttle or pedals, remap flight and menu buttons, adjust the response curve and carry your settings in a separate JSON file.

[Compatibility matrix](docs/CONTROLLERS.md#compatibility-matrix) · [Control setup](docs/CONTROLLERS.md) · [Input equivalence](docs/INPUT-EQUIVALENCE.md) · [Review flights](evidence/fv-005c/README.md)

| Calibrating a rudder | Trading with a controller |
| --- | --- |
| ![Raw and calibrated axes](evidence/fv-005c/rig/calibration.jpg) | ![Controller focus at the commodity exchange](evidence/fv-005c/universal/market.jpg) |

## Independent Pilot

Use **Concourse** for local flights. **System** compares distant hubs. At Vesper, look for the twin canyons below the violet mesas. On Brimstone, stay above 85 m over lava. Listen for the surf as you pass the offshore rigs of Pelagos. Check **Rumours** for signals to survey and caches to recover.

| Check local prices | Review cargo and fare |
| --- | --- |
| ![System chart](evidence/fv-006/horizons/system.jpg) | ![Transfer confirmation](evidence/fv-006/horizons/transfer.jpg) |

Start on Courier Deck with a Kestrel 07 and 2,500 credits. Choose **Independent Pilot → Take off & roam** to launch directly into Frontier patrols. Earn bounties, collect wreckage and hunt for 35 discoveries across Cinder Reach. **N** cycles port bearings. You can fly off course and cash in at any service ring.

For a first find, set your bearing to **Reach Observatory** and launch without a contract. Stay level for the turquoise survey signal about 4 km out. Dock at Reach, check your standing and open **Rumours** for the next lead.

![The Independent Pilot route chart and trading desk](evidence/planetary-skies/career/courier-deck.jpg)

**For a trade run**, choose **Independent Pilot → Market**. Buy one unit of Machine Parts. In **Contracts**, accept **Priority freight**. Launch and fly straight through the illuminated service gate. Your fee arrives on docking. Open Meridian’s market to sell your own cargo. **Logbook → Export save** keeps a portable backup.

[First voyage](docs/PORT-GUIDE.md) · [Finding hidden equipment](docs/DISCOVERIES.md) · [Docking and patrols](docs/PORT-FLIGHT.md) · [Economy](docs/ECONOMY.md) · [OFFLINE-GAMES reuse](docs/OFFLINE-GAMES-CONVERGENCE.md) · [Review flights and evidence](evidence/planetary-skies/README.md)

![Approach to Meridian in the offline build](evidence/planetary-skies/career/approach.jpg)

## The Underworld

The sky was only the beginning. Fly into Helix Deepworks, break the security shutter and follow the lights into the mountain. Bring down the generator and race the pistons back to daylight.

![Industrial Assault at the Helix gate](evidence/fv-005/industry-entry.jpg)

**Start with The Underworld → Industrial Assault → Launch**. Hold Space and advance with W. The central lane is clear once the shutter falls. Slow down before turning into a branch. For the new Story choose **The Missing Manifest**. To explore at your own pace choose **Free flight · Mountain approaches**.

[Flight board](docs/UNDERWORLD.md) · [Facility charts](docs/UNDERGROUND-NAVIGATION.md) · [Tunnel assistance](docs/TUNNEL-ASSISTANCE.md) · [Guardian encounters](docs/UNDERGROUND-COMBAT.md) · [Story](docs/STORY.md) · [Owner review](evidence/fv-005/OWNER-REVIEW.md)

![Kestrel 07 in the upper atmosphere over Cinder Reach](evidence/fv-004b/upper.jpg)

Fly the Kestrel 07 across **128 × 128 km** of Cinder Reach. Five regions, seven original weapons, four combat operations and an independent exploration programme share one continuous world. The game runs locally in a WebGL 2 browser. It uses native JavaScript, three.js and Web Audio.

## Take off

**Portable ZIP** · Extract the archive and open `Free-Vector/index.html` in a desktop browser with WebGL 2 and hardware acceleration. All game resources are local. No installation or account is required.

**From source** · Run the following in the repository root, then visit [the local game](http://127.0.0.1:8000/).

```sh
uv run --no-project python -m http.server 8000 --bind 127.0.0.1
```

**Above the clouds** · Choose **Expeditions → Cloudbreak** for the nine-gate ascent and dive. For immediate high combat, choose **Free Flight → Upper air**. Keep the default FV-004 handling or pick **Classic Atmospheric** to trade high-altitude speed for faster valley runs. The expanded flight boundary is 12 km above sea level.

[Flight profiles](docs/ATMOSPHERE.md) · [Cloud and upper combat](docs/UPPER-COMBAT.md) · [Measured pacing](docs/VERTICAL-PACING.md) · [Enclosed trial](docs/CAVERN.md)

**Fastest start** · Choose **Instant Combat → Dogfight**. Two Razors are already turning in. Use the mouse or arrows to steer. Hold **Space** to fire and press **F** when the Hunter locks. Press **Escape** to pause, then choose **Restart** for another pass.

| Mode | Where to start |
| --- | --- |
| Showcase | Watch ten repeatable flights from sunrise to interstellar transit. |
| Independent Pilot | Trade, mine, upgrade ships, command crewed vessels, manufacture goods, build installations and travel between Reach, Lyra and Veil. Take on a six-chapter case or stay independent. |
| The Underworld | Fly through eleven entrances across five regions. Choose four Story chapters, a second five-stage Arcade episode, six Instant Combat scenarios and four expeditions. |
| Story | Follow Mara’s distress call in *A Signal in the Rift*. Stay close to Petrel after clearing its attackers. |
| Arcade | Five linked stages from First Contact to the Guardian. Clear a stage to bank your local best and choose Next. |
| Instant Combat | Dogfight, Survival, Convoy Defence, Ground Assault, Fleet Battle, Canyon Pursuit, Guardian Encounter or Custom Battle |
| Free Flight | Pick any region. Patrol with Union escorts, find raids already in progress or choose Peaceful. |
| Expeditions | Try two new flight trials, explore the four original courses or open Combat operations for the original FV-003 sorties. |
| Training Academy | Try the practice drones, Weapons lab or original FV-001 range. |
| Settings | Tune controls, assistance, camera, graphics and audio. |

[Mission guide](docs/LIVING-WORLD.md) · [Squadrons](docs/SQUADRON.md) · [What the pilot sees](docs/PACING.md) · [Radio and score](docs/SOUND.md)

**Clearing a sector** · In Iron Hammer, Firestorm, the Guardian stages and the Story finale, follow the marker until all assigned defenders are down. Ground Assault includes the armed mine. The counter updates when guards arrive. Convoy Defence, timed survival and team score retain their own objectives.

**Try the six Shipyard presets or the original seven weapons** · Choose **Training Academy → Weapons lab**. Set 200 HP for long practice passes or 4 HP to see a quick breakup. Try charging a Hunter lock, then press **P** just after firing to photograph its arc. **Armed free flight** also starts fully equipped.

**Explore at your own pace** · Choose **Free flight → Peaceful** and pick a departure. Press **M** for the [world chart](docs/NAVIGATION.md). Scroll to zoom, drag to pan and click a site to set a waypoint. The original exploration expeditions and training routes stay clear of patrols.

| Encounters | What changes |
| --- | --- |
| Peaceful | Quiet survey flights or the combat objectives alone |
| Frontier | Two-ship dispatches, escorts, defended sites and relief flights |
| Hostile | Larger formations, closer dispatches and faster reactions |
| Warzone | Overlapping wings with up to twelve active opponents |

Select **Traffic → FV-003 patrols** to fly the [previous rules](docs/HOSTILE.md). Graphics settings never set difficulty.

| Input | Action |
| --- | --- |
| Mouse or arrow keys | Pitch and yaw |
| W / S | Increase / reduce throttle |
| A / D | Roll left / right |
| Q / E | Yaw left / right |
| Left mouse or Space | Fire primary |
| Right mouse or F | Fire secondary |
| 1–7 or wheel | Select primary, hold X for secondary |
| Left Shift | Afterburner |
| V | Cycle chase, cockpit and cinematic |
| P / H | Pause for a photograph / toggle the HUD |
| M | Pause on tactical map |
| Escape | Release pointer and open pause menu |

Throttle holds when released. The minimum speed is 65 m/s. With default handling full throttle reaches 330 m/s and boost reaches 620 m/s. The first click to capture a free mouse never fires. See [Getting started](GETTING_STARTED.md) for bindings, controller mapping, settings, verification and packaging.

## Choose a flight

| Activity | Objective |
| --- | --- |
| Cloudbreak | Cross nine gates through the cloud deck and return from upper air |
| Glasswing Bore | Cross seven gates through an experimental 3.2 km enclosure and crystal chamber |
| Operation Iron Hammer | Break three industrial cores and escape the fuel-cell cascade |
| Ashlands Strike | Hunt the geothermal spindle and two defended installations |
| The Great Rift Assault | Cross five gates in order and knock out three relays |
| The Weapons Laboratory | Try four durability settings against three projectors |
| Great Rift Run | Cross 9 directional gates along the river and under open spans |
| Industrial Circuit | Fly 11 gates through a freight corridor on the Iron Plateau |
| The Surveyor | Reach 5 scan locations across the Verdant Basin and Ashlands |
| Impact Basin | Inspect 4 sites around a desert impact crater |
| Training | Destroy 5 practice drones within 150 seconds. Hold Space for three hits on the first target straight ahead |
| Free Flight | Depart from any region. Approach a site within 950 m to log it |

![A fuel cascade over the Iron Plateau](evidence/fv-003/detonation.jpg)

[The seven weapons](docs/ARMOURY.md) · [Combat instruments](docs/COMBAT-HUD.md) · [Photo mode](docs/CAMERA.md) · [Cargo routes](docs/FREIGHT.md) · [Effects](docs/SPECTACLE.md) · [Sound](docs/COMBAT-AUDIO.md) · [Water and rock](docs/MATERIALS.md)

**Training Academy → FV-001 original range** selects the historical 18 km range, flight rules and centre clearance. The expanded world keeps the original handling defaults and protects the wings, nose and tail with a [swept hull](docs/COLLISION.md). Leave room around rounded structures. Existing sealed bore gates remain solid. Glasswing Bore is a separate constructed passage in its own expedition. The optional Corporate Sovereignty campaign and Living Frontier career systems are both included in v2.0.0. Independent Pilot saves recovered salvage and remaining hull on docking.

### Historical qualification records

Trent approved [First Flight](evidence/fv-002/baseline.json), [The Terraformer](evidence/fv-003/baseline.json) and [The Armoury](evidence/fv-004/baseline.json). The [FV-004 authorisation](evidence/fv-004b/baseline.json) records the exact accepted baseline. Trent approved [FV-004B](evidence/fv-005/baseline.json) for The Underworld and [FV-005 for progression](evidence/fv-005b/baseline.json). [Independent Pilot](evidence/fv-005b/README.md) merged in PR #8. Trent [accepted Independent Pilot with seven skies](evidence/fv-005c/baseline.json) after PR #9. Trent [approved FV-005C](evidence/fv-005d/baseline.json) for progression after PR #10. Trent [approved The Shipyard](evidence/fv-006/baseline.json) after PR #11. Trent [approved Alien Horizons](evidence/fv-006a/baseline.json) after PR #12. Trent [approved The Ascension](evidence/fv-006b/baseline.json) after PR #13. Trent [accepted The Orbital Network](evidence/fv-006c/baseline.json) after PR #14. Those records describe their own accepted baselines. Later implementation and progression are recorded on the [roadmap](ROADMAP.md), [Generation I report](docs/GENERATION-I-REPORT.md) and [Generation II record](docs/GENERATION-II-ROADMAP.md). Historical GPU measurements and owner trials apply only to the exact measured packages.

## Release qualification

The published [v2.0.0 tag](https://github.com/QSOLKCB/Free-Vector/releases/tag/v2.0.0) identifies the released game. Generation I evidence remains preserved alongside the separate Generation II qualification records.

| Check at the released commit | Result |
| --- | --- |
| [Post-merge Flight checks](https://github.com/QSOLKCB/Free-Vector/actions/runs/49725352480) | 20/20 PASS |
| [Pages build and deployment](https://github.com/QSOLKCB/Free-Vector/actions/runs/49725352442) | 2/2 PASS |
| Bun regression | 783 tests passed · 449,276 assertions |
| Python regression | 115 tests passed |
| Portable archive | Byte-identical independent reconstruction |
| Generation II replay | Four 1,000-history corpora, four voyage checks and exact compatibility-prefix checks |
| Historical evidence | 1,986 tracked files preserved |

**Released commit:** `219dd96bb6bf2419ed5b791c5069d81fb4f639e6`

**Released tree (before this documentation update):** `4ed955eaa7d2e08ed306d476bafb3b95fe28bc1e`

**Offline archive SHA-256:**

```text
d68fcba83ce362515bf52391f1f34b609548e94f6ed167c8d4f3bf5d4c4d081d
```

See the [pinned checksum](qualification/020/Free-Vector-v2.0.0-Offline.zip.sha256), [release audit](qualification/020/audit.json), [Generation II qualification](docs/GENERATION-II-QUALIFICATION.md) and [historical evidence](evidence/).

**Qualification scope:** Automated checks establish deterministic replay, accounting and save invariants, archive identity, offline browser behavior and recorded regressions. The historical software-rendering performance failures remain documented. Physical GPU performance at 1920 × 1080 High, the 60 FPS target, physical controller ergonomics and real-time endurance are separate outstanding qualification items. Publication of the release does not turn those unmeasured properties into a PASS.

## Development

Free-Vector uses native HTML, CSS and JavaScript, locally vendored three.js r180 (WebGL 2), and Web Audio. No service backend, Node.js installation or npm dependency tree is required to play. For development, use Bun 1.4.5, Python 3.12 and uv. The portable archive inlines the reviewed game and ships with its licences and checksum manifest.

In a clean, full Git checkout of the release, run:

```sh
git checkout v2.0.0
bun test
uv run --no-project python -B -m unittest discover -s tests -p 'test_*.py'
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py
ZIP=dist/Free-Vector-v2.0.0-Offline.zip
uv run --no-project python scripts/package_offline.py --verify "$ZIP"
(cd dist && sha256sum -c ../qualification/020/Free-Vector-v2.0.0-Offline.zip.sha256)
uv run --no-project python -B scripts/qualify_frontier.py "$ZIP" --extended --out dist/review
```

After extracting, run `sha256sum -c SHA256SUMS` inside the Free-Vector folder to verify its files. For browser automation, hardware measurements and historical replay procedures, see [Getting started](GETTING_STARTED.md#verify-and-build) and [Generation II qualification](docs/GENERATION-II-QUALIFICATION.md).

Use [the flight lab](docs/FLIGHT-LAB.md) for temporary handling profiles and [the observatory](docs/PERFORMANCE.md) for live counters, world-size comparisons and endurance checks.

[World generation](docs/WORLD.md) · [Landmark guide](docs/LANDMARKS.md) · [Navigation](docs/NAVIGATION.md) · [Architecture](docs/ARCHITECTURE.md) · [Flight model](docs/FLIGHT-MODEL.md) · [Invariants](docs/INVARIANTS.md) · [Technology review](docs/TECHNOLOGY.md) · [Reference study](docs/REFERENCE-STUDY.md) · [Asset origins](docs/ASSET-PROVENANCE.md) · [Changes](CHANGELOG.md)

## Project history and next steps

Generation I established flight, combat, terrain, seven worlds, orbital navigation, capital ships, mining, the optional campaign, audiovisual presentation and reproducible observatory checks, culminating in [v1.0.0 — The Free Vector](https://github.com/QSOLKCB/Free-Vector/pull/22). Generation II extends that foundation into connected professions in the released v2.0.0.

[Complete roadmap](ROADMAP.md) · [Generation I report](docs/GENERATION-I-REPORT.md) · [Generation II roadmap and review history](docs/GENERATION-II-ROADMAP.md) · [Generation III research proposals](docs/GENERATION-III-ROADMAP.md)

Generation III outlines possible research only, not promised implementation or an authorised release. Preserve the verified offline foundation while investigating new possibilities.

QSOL-IMC · [Apache-2.0](LICENSE) · [three.js r180 MIT notice](vendor/three/LICENSE)
