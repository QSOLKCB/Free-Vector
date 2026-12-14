# Alien Horizons · Seven surfaces in one career

## Where to start

Press **Independent Pilot → System** at a station. Look at the selected world's relief and opening trades, then check the active craft, cargo and fare before booking. You arrive at its hub with your current loadout. Switch to Concourse for a local flight. Choose Peaceful for a survey run or Frontier for ambient patrols. No chapter unlock is involved.

| Pilot | First route | What to try |
| --- | --- | --- |
| Trader | Courier Deck → Floe Exchange | Carry Machine Parts to Iskra. Compare the immediate bid with the next port before you fly. Water Ice sells into the Aurelia industrial network. |
| Scout | Vitreous Quay → Choir Mine | Scan Refraction array and bank the reading. Look for the Hollow Crown near the eastern canyon system. |
| Courier | Sundial → Heliostat Six | Check the local board for a sealed shipment. Keep some hold space for personal freight. |
| Surveyor | Tidemark → Kelp Clinic | Leave the airway for the volcanic islands, then search the Tideglass Grotto. |
| Combat pilot | Kiln Anchorage → Basalt Mill | Fight the industrial patrols, collect wreckage and approach the Red Furnace from the south. Heed the low lava warning. |
| Salvager | Far Signal → Blue Shift | Search for the Silent receiver on the departure line, or head into Null Observatory to recover a prototype. |

A new world has eight permanent signals across three reporting ports. Check Rumours for the initial heading and height. A nearby signal has its own marker. Crossing a field with a clear path to the centre logs the find. A physical docking banks the reward. Open exploration keeps all gates available. Contracts restrict which gate pays and suspend freelance discoveries. Leaving a flight restores the previous docked state. A carrier booking already confirmed at a station survives leaving the next flight.

[Departure board and controls](PLANETARY-NAVIGATION.md) · [Portal coordinates and terrain](PLANETARY-GEOGRAPHY.md) · [Light, sound and heat](FRONTIER-ATMOSPHERES.md) · [Markets](ECONOMY.md) · [Import older saves](CAREER-COMPATIBILITY.md)

## World and flight identity

A world has a stable key, generation label, unsigned terrain salt, authored plates, sectors, port IDs, local labels and an atmospheric theme. The independent pilot keeps the original seed. Generation 9 of career flight uses that pilot's current world before preparing its terrain and collision structures. Historical career generations 7 and 8 retain destination-keyed appearances. All other modes keep their existing handling and gameplay rules.

Only the local surface simulates physics at 120 Hz. An admission check binds the starting berth and the intended destination to that world. The swept two-sided gate still has a 180 m radius. During diversion the original aperture normals and sky remain fixed. Local jobs still require the corresponding contract proof. The world's installations and portals are physical, while service rings and discovery signals are projections. A survey named for a laboratory can be an airborne relay.

Ambient patrols use the existing encounter director. Local leader choices and independent civilian routes carry regional activity. The freight on visible ships has no claim on market cargo. Peaceful travel keeps the existing exception for a pilot who explicitly accepts an interception contract. Travelling outside the active planet advances only the market accounts, once per successful local flight on any world. See the [economic ledger](ECONOMY.md).

## FV-006 design boundary

This table records the v0.6.0 design. [The Ascension](ASCENSION.md) implements the next step with one simulation and reversible survey coordinates. The carrier chart remains schematic.

| Domain | v0.6.0 contract | Future boundary |
| --- | --- | --- |
| Planet identity | World key and surface generation select a 128 km local map. | Keep identity independent of presentation, station order and orbital elements. |
| Local atmosphere | Metres east, up and south in one flight frame. Positions repeat on other worlds. | Keep the simulation in a nearby local frame. |
| Planet-relative | The current game only needs a surface patch identifier and local position. | Define a planet-fixed reference, patch origin and invertible attitude, position and velocity transforms before leaving a patch. |
| Orbit | No orbital coordinates are assigned. | During FV-006A qualify continuity, authority handoff, re-entry and failure recovery on both sides of the boundary. |
| System | The diagram orders fare bands. Its layout has no physical scale. | Give orbital infrastructure independent identities in FV-006B. Qualify larger hulls and ports in FV-006C. |
| Transport | One revision transfers the active vessel between berths. A transfer has no flight ticks and no intervening state. | Preserve old ticket replay even when flying the journey becomes possible. |

The package uses the existing offline renderer and vendors. [Source investigation](HORIZONS-PROVENANCE.md) records pinned donor files and independent probes. [Qualification](../evidence/fv-006/README.md) records which routes were flown and which hardware was used.
