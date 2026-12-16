# The Colonist

Choose **Enterprise → Development** in Independent Pilot. The registry is optional. After registration select a local property in the active property list. Buy or lease one in Properties if needed. A 100 cr development right permanently binds the plot to that title. You cannot dispose of the host while the site exists.

| Installation | Eligible property | Completed core |
|---|---|---|
| Mining outpost | Surface works | 20% lower refining cost |
| Surface compound | Surface production property | One additional line |
| Commercial warehouse | Any | Twelve shelves |
| Research installation | Production property | 20% lower processing cost |
| Orbital logistics platform | Orbital property | Fleet refuelling |
| Frontier service station | Any | Pilot repairs |

## Build and expand

Use the warehouse at the selected property. Refine four iron to two steel and fabricate a truss, or dispatch a funded purchase from the partner using Fleet Command. You can also move lots between owned properties. A ship assigned to supply must start at the selling port. Check the Development history for the arrival. No stock is provided when a plot opens.

| Project | One part | Labour | Result |
|---|---|---:|---|
| Main structure | Dock truss | 180 cr | Activates the core |
| Racks | Iron | 80 cr | Eight shelves |
| Heat exchange | Steel | 130 cr | Reduced fees on a production line |
| Fleet berth | Truss | 160 cr | Fill an idle crew’s tank for 6 cr per unit |
| Repair pad | Steel | 120 cr | Restore the active hull for 2 cr per HP |

The core and up to three different modules fit each plot. Heat exchange is unavailable where research or mining already gives that discount. One project at a time. A reservation moves the part out of stock and holds a return slot. Two industrial shifts install it. Fly to advance time or pay 40 cr for each local shift. Suspend to hold progress, or cancel to recover the part. Labour stays spent. Emergency closure returns outstanding parts. Every service costs five condition points. Maintenance requires one stored iron and 20 cr.

## Find the installation

Use the development list or plot the host port in the chart. Approach the normal public aperture. A bridge and lit bays mark the new construction, with a gate-side projection showing its state. The site occupies an existing solid and uses that gate, terrain clearance and spawn. It adds no flight obstacle, isolated market or landing permission. There are no Rime or Ione plots.

## Owner trial

Import Pilot.json into a clean profile. At Sawtooth Yards choose the commercial warehouse in Development. Look for the Pathfinder arrival, logistics core and racks. Fill its tank. Expect 12 cr debited, 4 fuel, condition 95% and no second charge. Export, reload in a fresh profile and check again. Export pre-development to return to the earlier version.

Run `bun scripts/colony-voyage.js dist/Pilot.json` for the voyage from the historical FV-012 pilot. Its funding study used synthetic bounties. New route legs use 120 Hz flight. `bun scripts/colony-histories.js` uses synthetic mining and bounty legs to examine 1,000 independent journals. `bun test tests/colony.test.js tests/enterprise-view.test.js` checks construction, interference with old port geometry, save failures and docking.

## In the integrated game

**Flight plan** shows construction shifts and includes a local refuelling shortcut. A parallel property does not share its neighbour’s stock. Completed modules can influence the [regional estimate](SOVEREIGN-FRONTIERS.md). See the [full owner route](LIVING-FRONTIER.md).
