# Alien Horizons · Owner flight card

**OWNER VALIDATION REQUIRED** · Compare the candidate commit, tree and ZIP against the detached FV-006 review receipt before recording your decision. The [baseline](baseline.json) records Trent’s separate PASS for The Shipyard. This candidate has no hardware sign-off.

## First review flight

1. Back up a current save before changing game folders. Open the extracted Free-Vector/index.html and import the old save under **Independent Pilot → Logbook**. Check the original port, credits, fleet, lockers and accepted job. Export the original file and compare it byte for byte.
2. Finish any booking. Fight on the way to Courier Deck, collect a wreck and cross the service ring. Compare the flight with the earlier build. Check the sale screen for Machine Parts.
3. Buy five units. On **System**, choose Iskra. Check cargo, fare and remaining balance. Cancel the first time. Open the confirmation again, release the button and confirm once. Check the arrival port and ship.
4. Fly from Floe Exchange to Polar Array on your starting bearing. Pass the Ice lens signal. After docking, check the credit and the Rumours chart. Sell the five units. Try a Cold sink if it fits.
5. Visit Aurelia. Launch from Sundial toward Heliostat Six, fly a contract or climb into a patrol, then dock. Export the current pilot. Close the game, reopen it and restore that file. Fly again. Confirm that you can still retrieve stored assets on return to the original port.
6. Fly Vesper's twin canyons and Noctis's crater rims. Cross the island chain on Pelagos. On Brimstone watch the heat warning and climb before sustained exposure. Try the [underground approaches](../../docs/PLANETARY-GEOGRAPHY.md) in Manual and one assisted mode.

Please report the world and port, seed, hull, handling profile, density, control device and graphics quality. Particularly useful feedback includes what made a route memorable, whether the map led you to a facility, visibility under fire, discovery difficulty, encounter spacing, trade margins and whether choosing a specialist dealer was worth the flight.

## Evidence for this build

| Check | Status and scope |
| --- | --- |
| [Qualification](qualification.json) | PASS · 388 Bun tests, 274,071 assertions, two Python tests, local vendor verification and a byte-identical rebuild |
| [Terrain](geography.json) | PASS · 1,008 worlds across seven generators, 33,264 seam vertices, 1,008 independent ray comparisons, 11,232 directed corridor checks and 6,912 portal links |
| [Flights](flight.json) | PASS · 3,791,562 ticks. 402 direct flights, 60 flights through facilities and 18 detours ended at physical gates. 66 additional patrol trials ended after confirmed combat. All 48 planetary finds were recorded at docking. |
| [Commerce](ledger.json) | PASS · 1,000 starting histories, 9,000 accepted orders, 4,000 refusals, 2,000 transfers, 2,000 synthetic arrivals, 50,000 aggregate dispatches |
| [Controls](browser.json) and [HTTP](http.json) | PASS · local Chromium and SwiftShader. The extracted game blocked external requests. A separate test used the project path on loopback HTTP. |
| [In-place upgrades](../../scripts/smoke_pilot_upgrade.py) | PASS · [v0.5.1](upgrade1/upgrade.json), [v0.5.2](upgrade2/upgrade.json), [v0.5.3](upgrade3/upgrade.json), [v0.5.4](upgrade4/upgrade.json). Each checkpoint had personal cargo and sealed freight. The old primary and exported source bytes matched. |
| [Flight sounds](audio.json) and [interior audio](depth-audio.json) | PASS · browser source probes. Listening quality requires review. |
| [Surface survey](planets.json) | PASS · Seven physical launch and arrival pairs with peaceful input. Compare the gameplay frames below. |
| [Voyage](horizons/horizons.json) | PASS · Controller-driven carrier bookings and normal flight with Frontier activity. The synthetic v2 source has a real journal of prior simulated flights. The native import picker uses a keyboard action. |
| RTX 5060 Ti, hardware endurance, physical controllers | NOT RUN. The old FV-004B results do not measure this candidate. |

| Cinder Reach | Iskra | Vesper |
| --- | --- | --- |
| ![Rings](cinder.jpg) | ![Glaciers](iskra.jpg) | ![Crystal wastes](vesper.jpg) |
| Aurelia | Pelagos | Brimstone |
| ![Twin suns](aurelia.jpg) | ![Reef chain](pelagos.jpg) | ![Eclipse](brimstone.jpg) |

![Noctis in flight](noctis.jpg)

## Surface descents

The additional [CLASSIC run](surfaces/surfaces.json) uses synthetic mouse pitch under real pointer lock. Each pilot drops below 2,260 m, then returns to port through the pause menu. Each aborted flight must preserve the paid ticket and leave the captain at exactly the arrival checkpoint. This is separate from the seven completed routes above.

| Iskra | Vesper | Aurelia |
| --- | --- | --- |
| ![Ice](surfaces/iskra.jpg) | ![Violet canyons](surfaces/vesper.jpg) | ![Arid ridges](surfaces/aurelia.jpg) |
| Pelagos | Brimstone | Noctis |
| ![Coast](surfaces/pelagos.jpg) | ![Lava](surfaces/brimstone.jpg) | ![Cobalt](surfaces/noctis.jpg) |

## The three-world run

The [synthetic captain](../../tests/fixtures/shipyard-v2.json) started with 25 valid receipts, a Peregrine, a parked Kestrel and a stored kit. The pilot flew from Vacant Works to Courier Deck, bought five Machine Parts for 515 credits, booked Iskra for 120 and sold the cargo at Polar Array for 2,840. That is a net 2,205 before the next fitting. A Cold sink cost 2,200 credits. The pilot flew again on Aurelia. Seven kills, three wreck recoveries, a prototype and two surveys were recorded across all three flights. Export at revision 33 carried 15,675 credits. The restored bytes matched in a second browser context and flight resumed there. Gamepad inputs were synthetic. The browser file picker used Enter.

## Measurement boundaries and counterexamples

- The 402 direct lanes comprise all 42 ordered Cinder port pairs in a Kestrel and all six ordered local routes per new world with ten airframes. Airframe and departure fixtures are synthetic. Only tick inputs move the craft after launch. The minimum observed centre clearance on these direct runs was 647 m at Cinder and 1,094 m elsewhere. These figures do not qualify every seed or manoeuvre.
- In a short Iskra test, 3,200 ticks ended before the first upper-air bounty. A 15-second straight Noctis run scored 12 hits without a kill. The final upper-air test allows 90 seconds. The lower patrol test tracks the HUD contact with bounded steering. [Reproduction](../../scripts/horizons-flight.js).
- An early Cinder service flight obscured the horizon. Thin local cloud presentation and a longer RETRO horizon improved the v3 views. A flat Pelagos departure led to a volcanic reef chain. An early System screenshot clipped the header at 720p. [Revised view](horizons/system.jpg). The historic software-rendering performance failures still stand.
- Performance data in [geography](geography.json) includes CPU generation distributions and peak process RSS under concurrent workloads. The [earlier comparison route rerun](observatory.json) includes Cinder cache disposal. The seven level approaches and three-world voyage use RETRO to keep software rendering tractable. Fifteen animation-frame intervals at each departure include shader startup, automation and other workloads. They cannot establish sustained frame rate.
- All new worlds reuse the five-way regional partition and established industrial families. Each has one regional underground layout derived from a qualified excavation. Transfer is instantaneous between ports. There is no orbital flight, reconciliation of visible ships to freight lots, live offworld physical simulation or scripted campaign expansion.

## Reproduction

Use [Getting Started](../../GETTING_STARTED.md) for tool versions, archive commands and browser probes. The extended verifier replays retained evidence contracts, generates the v2 fixture again from its v1 predecessor, reproduces all planetary route and ledger results and compares deterministic terrain fields. Repeat hardware and browser measurements separately. The detached receipt binds the archive, Git identity and every file in this directory without a self-referential commit.
