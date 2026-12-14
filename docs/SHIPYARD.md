# The Shipyard · Independent Pilot

**Pick a job for your next ship.** At every surface concourse you can inspect the whole fleet, compare your installed build to a bare airframe, and see where to buy it. No story chapter or contract unlocks the dealers.

The table lists Cinder Reach dealers. Each remote hub has its own stock. **System** lists the locations of parked hulls and stored kits. Carriers accept every hull in the roster with a legal personal load. Only the active hull travels. A vessel parked at Floe Exchange remains there when another vessel travels to Brimstone.

| Ship | Manufacturer | Rank | Credits | Hull | Hold | Points | Mounts | Gear / shield tier | Cell | Dealers |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Kestrel 07 | Reach Aeroworks | 1 | 5,500 | 100 | 14 | 10 | 3 | 1 / 1 | 80 | All seven ports |
| Swift | Reach Aeroworks | 2 | 8,000 | 130 | 24 | 15 | 6 | 3 / 2 | 100 | Meridian, Reach Observatory, Vacant Works |
| Atlas | Tern Industrial | 3 | 16,000 | 175 | 40 | 16 | 5 | 2 / 2 | 115 | Transfer Yard, Water Lab, Cinder Watch |
| Peregrine | Vector Forge | 3 | 23,000 | 112 | 10 | 12 | 3 | 2 / 2 | 110 | Vacant Works, Meridian |
| Nomad | Far Lantern | 4 | 34,000 | 142 | 32 | 18 | 4 | 2 / 2 | 130 | Reach Observatory, Water Lab |
| Vindicator | Bastion Works | 5 | 52,000 | 225 | 16 | 22 | 5 | 3 / 3 | 145 | Cinder Watch, Transfer Yard |
| Spectre | Far Lantern | 6 | 74,000 | 122 | 20 | 19 | 3 | 3 / 2 | 155 | Reach Observatory, Vacant Works |
| Leviathan | Tern Industrial | 6 | 105,000 | 260 | 76 | 24 | 4 | 2 / 3 | 125 | Transfer Yard, Water Lab |
| Wraith | Vector Forge | 7 | 158,000 | 154 | 12 | 24 | 4 | 3 / 3 | 180 | Vacant Works, Cinder Watch |
| Sovereign | Bastion Works | 9 | 250,000 | 315 | 26 | 30 | 6 | 3 / 3 | 175 | Cinder Watch |

## Beyond Cinder Reach

| World | Dealers by location, in addition to Kestrel 07 at every surface port |
| --- | --- |
| Iskra | Floe Exchange sells Nomad. Polar Array sells Swift and Spectre. Blue Ice Cut sells Atlas. |
| Vesper | Vitreous Quay sells Peregrine. Choir Mine sells Wraith. Lenticular sells Swift. |
| Aurelia | Sundial sells Atlas and Leviathan. Heliostat Six sells Vindicator. Anvil Crossing sells Swift and Peregrine. |
| Pelagos | Tidemark sells Nomad. Kelp Clinic sells Atlas and Swift. Deepwater Rig sells Leviathan. |
| Brimstone | Kiln Anchorage sells Vindicator. Basalt Mill sells Sovereign. Vulcan Probe sells Leviathan and Atlas. |
| Noctis | Far Signal sells Spectre. Umbra Works sells Wraith. Blue Shift sells Nomad and Peregrine. |

Choose **Shipyard** to compare a model with the active vessel and check its rank and fitting requirements. **Outfitter** shows local equipment. V3 preserves existing loadouts, ammunition and fleet serials. The [route trials](../scripts/horizons-flight.js) include every model at each new port and a manual pass through each new facility.

## Flight capability in Ascension

All ten airframes can fly atmospheric, ascent, near-space, local orbital and re-entry legs on the current world. The starting Kestrel 07 can climb immediately without a conversion. Installed equipment, loaded magazines and cargo accompany the active vessel. Existing acceleration, turn response and boost differences still apply. At a service ring, **Concourse** offers repairs, resupply and departure. To fit recovered kits, switch to a parked ship or book interplanetary transport, return to the appropriate surface station. See [spaceflight](SPACEFLIGHT.md) and [career saves](CAREER-COMPATIBILITY.md).

## Three flights to try

- **Courier Deck to Transfer Yard.** Fly freelance on your departure heading. A Lumen Thread cache lies about 1.8 km out. Dock to bank it, then visit a dealer once you have a tier 2 hull. The Swift can use it. If you accept a contract, its objectives replace the freelance rewards for that flight.
- **Meridian to Vacant Works.** Take a light hold and try a Peregrine. Its short turn and fast launch suit close patrols. A Nomad or an Atlas carries more freight. Engines and freight racks share the fitting budget with protection, sensors and weapons.
- **Vacant Works to Courier Deck.** Fly straight under Frontier conditions. Try the cache on this route. A stored Kestrel stays at Vacant Works, and its ammunition is still there when you return. You can turn away and land at any open gate.

[Buying and fitting](DEALERS.md) · [Flight envelopes and cache locations](FLEET-FLIGHT.md) · [Hardpoints and clearance](COLLISION.md) · [All six range trials](SHIPYARD-RANGE.md)

## Ownership and equipment

The active vessel occupies the pilot's familiar hull, equipment, HP and ammunition fields. Stored vessels carry the same fields plus their local station. Serial numbers use the issuing transaction revision within a captain's identity. The initial vessel uses revision zero or the migration boundary. A traded-in vessel leaves the fleet. Buying another of that type issues a fresh serial.

You may own one of each model. Buy outright to keep both ships, or exchange the active hull to apply its resale value. You cannot summon a stored ship from another port. Personal goods and sealed consignments accompany the captain and must fit before any change. A station can hold one unit of each fitting in your locker. Stored equipment keeps its ammunition and never follows a different ship automatically. A sale explicitly gives up the installed item and its magazine. A new purchase supplies a full magazine. You cannot turn an empty magazine into a full one by storing it.

Pulse is permanent. Each installed weapon uses one powered mount and some fitting points. A non-weapon module consumes points and one slot of its kind. Shield compatibility has its own tier. The dealer checks the complete resulting ship, including its cargo, before taking payment. A remote or incompatible item can still be inspected. A recovered fitting is a single claim that can be redeemed for free on a compatible hull. Leave the claim unspent if the item will not fit.

## Progression and scope

Rank uses the highest verified fleet net worth, starting from the actual migrated checkpoint. Equipping or selling a ship does not take away a rank already earned. Cash still limits purchases. The opening courier payment and Swift exchange remain possible in one trip. The price curve gives the interceptor and explorer a place near the observed 37,180-credit checkpoint. One captain's history cannot establish typical earnings or justify a time gate. Compare the [four scripted routes](../evidence/fv-005d/progression.json) with live flights before changing the prices.

The five manufacturers are local Free-Vector brands. The keys in [MAKERS](../src/fleet.js) are stable within the fleet catalogue. No relationship to a CorpoWars character or historical event is implied. Freight is measured in hold units. Deep-space navigation and capital operations remain future work. Interplanetary travel still uses the paid carrier network. See [technology and source identities](SHIPYARD-SOURCES.md).

## Backups

Open **Logbook → Export save** before changing browser or moving the extracted game. Import an old export through the same screen. If the game has already detected and upgraded your old captain, **Export original** gives you the original checkpoint. [How migration, interruption and recovery work](CAREER-COMPATIBILITY.md).
