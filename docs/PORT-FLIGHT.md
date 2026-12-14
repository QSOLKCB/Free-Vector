# Independent Pilot · Flying Cinder Reach

See the [port guide](PORT-GUIDE.md) for the first Meridian delivery and the [economic rules](ECONOMY.md) for pricing, cargo and settlement.

## Flying the approach

The seven ports use sky transfer points 2,270 m above sea level, just below the cloud deck. Each departure launches level, facing the chosen destination. On a straight run, keep the reticle inside the amber brackets. Accelerate with **W** or hold **Shift** to boost. The service gate is a blue projection with a white inner rim. Fly through its centre at any speed to dock. No separate key is required.

Missed the gate? Bank around or yaw through a half turn. The same opening accepts either approach. A thin edge means you're nearly parallel to the gate. Give yourself room to line up on its face. The upper left display shows the next objective, bearing and range. **M** opens the chart. On the surface layer the broken line connects your position, any outstanding field assignment and the gate. A custom waypoint takes priority in the HUD. Clear it to recover the objective bearing.

## Open flight

Without a contract you may dock at **any service gate**, even one you never selected. Press **N** to cycle the bearing or click a circle on the surface chart. These controls clear any personal waypoint and keep the ship on its current heading. To return home, first get more than 600 m from the departure point. The launch gate then reappears. Each ring faces the original departure station. The home ring faces the initial destination. Vacant Works operates its transfer point east of the ruins to keep the Meridian approach clear of Courier Deck.

Choose **Frontier** for the default ambient encounters. For a first run, head from Courier Deck towards Reach Observatory and fly through the turquoise reading 4 km along the route. Hold **Space** against the first incoming fighter. A confirmed air kill earns a bounty. Approach the wreck pickup for a second, separate salvage credit. You can break away at any time to chase an aircraft, visit other regions or explore the tunnels.

The HUD shows the pending credits available at your selected gate. The projected payment changes with the receiving port's treasury. Actual settlement occurs when you fly through a gate. Landing elsewhere pays according to that port's reserves. The first 64 events on one leg can earn rewards. Dock when **Log full** appears to bank those events and open a new leg.

| Open flight signal | How to recognise and claim it |
| --- | --- |
| Survey | Turquoise field around a crystal. Fly within 180 m. |
| Salvage | Gold field around a crate. Fly within 110 m. |
| Rare cache | Violet field around a many-sided capsule. Fly within 90 m. Redeem the kit at a dealer after docking. |
| Downed aircraft | Recover a supply pickup within 48 m. Wrecks also appear on the tactical map. |

The nearest unclaimed fixed signal appears within 2.5 km. Follow its bearing and height difference on the left display, or mark its diamond on the map. The sensor checks the swept path and clear sight to the centre. Each fixed location pays once per career. Combat wrecks have separate identities and use the existing pool of at most 16 airborne salvage pickups. The nearest unclaimed wreck within 1.8 km appears on the left display when no fixed signal is in range.

A gate is a transfer signal. The settlement below still has physical collision. Port service takes place on the concourse. Runway landings and orbital docking remain outside this version.

## Booked routes

A contract reserves one destination and its own payment schedule. Freelance event earnings and fixed signal discovery are suspended until you complete or abandon the contract. Only the reserved gate grants docking.

| Booking | Physical requirement | Flight advice |
| --- | --- | --- |
| Courier | Cross the booked gate | Courier Deck to Meridian is 6.3 km due north. Sealed freight is already loaded at departure. |
| Survey | Enter the 150 m radius survey field, then cross the gate | Turn right towards the amber beacon. After Dispatch confirms the reading, turn left for the new bearing. |
| Salvage | Enter the 100 m radius recorder field, then cross the gate | Turn left to recover the black box. Line up on the gate after the radio call. |
| Patrol | Personally defeat one hostile aircraft, then cross the gate | Start firing **Space** on the initial approach. The Wisp comes straight down the lane. If another pilot downs it, pursue another hostile. |

Survey and salvage have different flight paths. Both markers sit 44% along the direct line, offset to opposite sides by 8.5% of the leg length, capped at 620 m. Both use the existing swept sphere entry test. An overflight without the assignment leaves the gate dim and closed. A confirmed assignment changes the objective to the destination without paying the reward early.

**Peaceful** disables ambient opposition. Choosing Patrol still requests one Wisp under normal Frontier squadron rules. In populated skies a confirmed hostile aircraft kill anywhere on this leg fulfils the order. Allied kills, ground installations, shots and flybys do not count. Air traffic with historical Union flight IDs remains ambient. Market shipments have separate ledger identities and advance on the commercial day.

## Handling and equipment

The original career uses ruleset 7. V2 uses ruleset 8. Both start on the same Cinder Reach terrain and subterranean geometry as Free Flight. Each reuses the [120 Hz handling](FLIGHT-MODEL.md), manual tunnel controls, sky director and swept spacecraft hull. Select fixed FV-004 or Classic Atmospheric before departure. The development Flight Laboratory cannot override a career flight. There is no automatic steering or speed change near ports.

Kestrel 07, Swift and Atlas retain their stock envelopes with distinct artwork. See [ruleset 8](FLEET-FLIGHT.md) for the expanded roster. The Swift wears cyan with the number 24 and Atlas wears gold with 40. They differ in armour, cargo space and fitting tier. Your ship launches with its last docked hull integrity, fitted magazines and a fresh shield. Pulse Cannon is always available. An ordinary supply pickup for an uninstalled weapon becomes ammunition for fitted gear. Rare discoveries earn a separate dealer entitlement. Only a dockside transaction changes the fit. The inventory rule applies equally to caches placed at launch and those dropped in combat.

## Flight to ledger

1. [Launch](../src/sim.js) validates the seed, departure, world size and profile. [The leg](../src/career-flight.js) checks the booking and snapshots the installed weapon IDs, ammunition and hull. The pilot may retry a discarded leg from this same port state.
2. Each tick runs motion, collision, encounters, projectiles and facility updates before checking docking. For the vertical aperture, let `u` and `v` be the signed distances of the previous and current ship centres to the plane through the destination, normal to the line from departure to the gate. Require `u ≠ 0` and `u × v ≤ 0`. At fraction `u / (u − v)` of that step the centre must lie within 180 m of the gate centre. The final position stays at the end of the tick. This definition includes the rim and excludes travel within the plane.
3. Each open flight earning is identified by the departure revision, event kind and subject. A kill originates from the fatal combat event. Recovery requires its own pickup event. Fixed location IDs survive across legs in the captain’s discovery list. The same-port receipt requires a recorded departure and at least 153 ticks, the conservative time bound for 1,020 m at 800 m/s.
4. An eligible crossing by a surviving ship produces one flight action with destination, tick count, confirmed air kills, surviving hull HP rounded up, fitted ammunition and the exact contract ID if booked. A lost or discarded flight produces no docking action. The pilot log receives the action against the departure revision. The persistent receipt records the economic result. Per-tick flight input stays outside the log. The local ledger is designed for recovery and consistency, with no anti-cheat guarantee.

The gate, field and sign are locally generated in [port-view.js](../src/port-view.js). One renderer owns at most one active projection set, with a fixed number of meshes, one shared dial texture and up to seven sign textures and no per-frame geometry allocation. A change of leg disposes its resources. The sign and aperture cull beyond 8.7 km. Geometry in the renderer cannot trigger a dock.

## Reproduction

Run `bun test tests/career-flight.test.js`. Seed 49619 exercises all 42 ordered direct routes under fixed handling and the four board assignments from each of seven origin fixtures under Classic Atmospheric. The fixture starts each origin with a fresh ship. Each flight then uses ordinary simulation inputs. The board steering test sends up to four horizontal mouse pixels at 60 Hz with default sensitivity. The same-port test permits five pixels at 60 Hz. Neither test edits the pose in flight. The Frontier test uses the direct route to Reach Observatory and compares the paid manifest to actual kill and pickup identities. A separate sensor fixture isolates repeated cache contact. The suite also checks gate edges, rejected crossings, loss on arrival, installed gear and repeat settlement. These are finite checks on the stated seed. They do not establish equivalent timing on every browser or pilot enjoyment.

For an optional patrol check, use a fresh extracted archive through the browser harness. Supply the ZIP and the path to your Chromium executable.

```sh
uv run --no-project --with playwright==1.62.0 python scripts/smoke_career.py Free-Vector-v0.5.4-Offline.zip \
  --chromium /path/to/chromium --out patrol-review --quality classic --patrol
```

The harness uses Playwright with an offline context and the game clock. It accepts the first board's patrol, holds the primary trigger, verifies the unpaid intercept, flies through Transfer Yard's gate and checks a single payout. Screenshots and `patrol.json` go to the output folder. The CLI requires the browser testing tools described in the [launch guide](../GETTING_STARTED.md).
