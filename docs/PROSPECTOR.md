# The Prospector · independent pilot guide

## Private processing and storage in v1.2.0

The original public works and mining rules below still operate. The optional [Enterprise register](INDUSTRIAL-EMPIRE.md) adds private production near these same service gates. Move industrial lots from your personal hold through Warehouse. A paid shift advances both public and private work. It leaves the market day where it was. A new public order after registration can be interrupted from Enterprise → Accounts. Its inputs stay at the original works for collection. [All eight recipes and fees](INDUSTRIAL-EMPIRE-FOUNDATION.md#transformation-contract) are shared.

A new captain can mine without a Story mission, fleet purchase or flight contract. The **400 CR field cutter** fits the opening Kestrel. It includes a scanner and a manual tractor. A drone is optional.

![Cutting the exposed face of Knifepoint vein 9](../evidence/fv-006d/voyage/orbital-cut.jpg)

## A first surface run

1. In **Independent Pilot → Logbook**, export your save. On the Concourse choose **Join network** if needed, then **Industry → Sign free charter**. Both steps are free. The new receipts require this version to reopen.
2. In **Outfitter**, fit the field cutter. Leave at least three spaces free. For a quiet first flight, select **Peaceful** on the Concourse. Choose a service gate as a destination and leave ordinary flight contracts unbooked.
3. In **Industry → Survey**, choose a nearby surface seam and **Mark for launch**. This sets the navigation marker. The service gate remains your docking destination. Launch, fly towards the marker and approach the seam from above. Leave room to brake.
4. Hold **U** to slow to a stop. Face the hexagon and hold **I** until you see the mineral, grade and remaining reserve. Move within 900 m, keep a clear line to the face and hold **K** to drill. Stay at or below 90 m/s. The bar on the left shows work completed. The other shows heat.
5. The square marks the loose batch. Stay within 900 m of that square and hold **O** to bring it aboard. A fitted collector drone makes this trip automatically. The **Loaded** count increases on recovery. Wait for the return before leaving.
6. Clear the marker or cycle gates with **N**. Cross the service ring to save. You can also return to the departure gate after clearing the port. Use **Industry → Sell lots** to compare buyers, or **Works** to queue a batch. Ordinary Raw Ore still belongs to **Market**.

## The belt route

There are four seams and twelve mineral-bearing rocks on each world. The tactical chart shows surface markers below 10 km and orbital markers above that boundary. Click a hexagon or cycle the deposits. In the belt use the open channel between the banks of rock. The exposed face points into the gap. An arrow to a deposit can point through the back of its rock. Approach the indicated side before trying to cut.

For the [recorded route](../evidence/fv-006d/voyage/voyage.json), use seed 49619, set a bearing for **Sawtooth Yards**, then mark **Knifepoint · vein 9**. Fly up from Courier Deck, cross the cloud and upper layers and approach the west bank from the east. Stop about 490 m from the face. Recover three batches, turn back into the gap, clear the belt and dock at Sawtooth. The vein starts at 24 and has 15 left after that trip. This example uses a funded pilot with a collector. Manual recovery works on the opening budget.

| Action | Keyboard | Standard controller |
| --- | --- | --- |
| Choose a deposit | M, then select a hexagon | View, then R3 to cycle or A to select |
| Hold position | U | Hold R3 + left trigger |
| Assay | I | Hold R3 + D-pad up |
| Cut rock or drill ground | K | Hold R3 + D-pad right |
| Recover a batch manually | O | Hold R3 + D-pad left |
| Restore service guidance | N | Left stick click |

Hold the modifier first. Keep the brake down while working and release the directional control between actions. Releasing R3 first cannot turn the brake into boost. A tap still opens Photo. Use **Settings** to remap keyboard or rig buttons. For a mixed-device setup assign actions directly and release controls before switching screens. [Controller setup](CONTROLLERS.md)

## Choosing a ship

All four carry an integrated cutter. **Keep both** retains the previous ship with its installed gear at the dealer. Store a separate field cutter before attempting a trade into a ship with a built-in one.

| Model | CR | Level | Hold | Best use |
| --- | ---: | ---: | ---: | --- |
| Seeker | 9,400 | 2 | 22 | Twice the baseline scan reach, quick braking |
| Excavator | 37,000 | 4 | 42 | 1.5× cutting rate and a larger energy cell |
| Mule | 64,000 | 5 | 66 | 284 hull points and cargo space for longer routes |
| Harvester | 147,000 | 7 | 84 | 1.5× extraction and cooling, longer stopping distance |

Courier Deck, Transfer Yard and the orbital markets sell the Seeker and Excavator. Look for the larger two at eastern orbital yards. A 950 CR assay lens boosts a basic scanner by 60%, up to 2× including existing sensors. A 2,300 CR collector drone runs on the same hold and energy supply. The 5,600 CR split-beam laser requires suitable equipment capacity and sets the cutting rate to 2×. These tools never increase the geological reserve.

![Industrial ship inspection](../evidence/fv-006d/voyage/excavator.jpg)

## Work orders and supply contracts

Local works have **two bins at a surface port** and **four at a commercial orbital port**. The seven relay gates do not run works. Inputs and fees leave the ship when you start. A completed job stays in its original bin until the whole output fits. Collection releases that bin. Advance time by completing a flight or pay 40 CR per extra industrial day with local work pending. Extra shifts advance contract deadlines and shipments. They leave the ordinary trading clock alone.

| One unit of output | Inputs | Fee in CR | Days |
| --- | --- | ---: | ---: |
| Vacuum steel | 2 iron ore | 64 | 1 |
| Cryocoolant | 2 volatile ice | 70 | 1 |
| Cobalt cathode | 2 cobalt ore | 96 | 1 |
| Solar lens | 2 sunstone | 145 | 1 |
| Dock truss | 2 vacuum steel | 140 | 2 |
| Cryopump | Vacuum steel + cryocoolant | 190 | 2 |
| Drive cell | Cryocoolant + cobalt cathode | 230 | 2 |
| Sun array | Solar lens + cobalt cathode | 380 | 2 |

![Three occupied bins at Sawtooth](../evidence/fv-006d/voyage/refinery.jpg)

**Accept before doing the work.** A buyer reserves its funds and demand for one active order. New ore recovered or batches collected after acceptance count towards the quota. Deliver the required cargo at the contracting port by the displayed industrial day. Cancellation or expiry returns the escrow to the buyer. You can continue flying ordinary jobs while the supply order is open. An ordinary flight booking disables extraction for that leg.

In the recorded example, start with nine iron units and accept the vacuum steel order. Queue three steel batches, advance one shift and collect all three. Deliver one steel for 751 CR. Manufacture a dock truss with the other two, advance two shifts and sell the truss for 1,662 CR. You retain three iron units. The 2,413 CR in receipts less 332 CR of processing fees and 120 CR for expedited shifts leaves 1,961 CR before equipment and ship purchases. Compare local bids before choosing this route. Prices, demand and available treasuries vary.

## What persists

- The flight keeps a private draft. A scan reveals the current face for that flight. A successful cut transfers up to three units to a loose batch. Until it is recovered, no second batch can start. A sortie can cut up to 120 units.
- With one free slot, a three-unit batch credits one and leaves two loose. A full hold moves nothing. Extra collection attempts cannot create cargo. **Docking with loose material records an explicit loss**. Abandoning a flight or losing the ship returns to the prior port checkpoint.
- Each ignition spends energy. Breaking the beam cancels work before material moves. The base scan uses eight energy over 144 ticks within 2,500 m and 30° of the nose. Extraction takes 240 ticks at base rate within 20°, with energy cost 34 + 4 × grade and heat 18 + 6 × grade. Cooling removes six heat per second before modifiers. Recovery costs four energy and 72 ticks. The simulation runs at 120 Hz.
- Deposits are finite per captain, world, seed and site. Production accounts for each ingredient separately. The iron account records consumed inputs. The steel account records its own recipe outputs. One credit payment belongs to one receipt. Historic Raw Ore, personal lots, sealed cargo and local Longhaul capacity stay distinct.
- Industrial sales enter local stock. Up to sixteen shipments of at most three units depart per industrial day. Extra stock stays with its owner. The next shift consumes the consignments once at their destinations. Visible survey tenders and freighters illustrate activity. They cannot change reserves, settle a shipment or earn escort pay. Existing [fleet duty](CAPITAL-FLEET.md) remains separate.
- Failed storage writes preserve the prior checkpoint. Retry the same pending operation against that revision. Keep one active window per pilot. Local replay verifies the journal, without authenticating the human who created it. Export before changing browsers. [Accounting study](../evidence/fv-006d/studies/accounts.md) · [Source comparison](../evidence/fv-006d/studies/offline.md)

## Owner review

Use a separate browser profile with the [funded Capital Fleet return](../evidence/fv-006d/studies/return/surface.json) or begin with the starter budget. Check the brake, target visibility, energy recovery, controller comfort and whether a second trip is worthwhile. Export at the yard, close the browser and restore the save. Confirm the same remaining reserve, stored fighter, upgraded Shrike and active vessel. Try a surface seam, a full hold and a blocked order, then fly a normal leg or a fleet sortie. Record the exact head, tree, ZIP digest, hardware, observations and decision. Hardware performance, physical peripherals, endurance and owner gameplay are separate reviews.

The journal is finite at 8,800 entries or 3,000,000 UTF-8 bytes. It reserves space for required landings, reboarding and supply cancellation. A production order does not reserve later shifts or collection. Finish queued batches before approaching the limit. At capacity an outstanding batch stays in the checkpoint, with its inputs still in the bin, but the journal may refuse further transactions.
