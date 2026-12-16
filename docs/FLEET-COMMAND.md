# Fleet Command

Independent Pilot → Enterprise → Fleet Command. Sign Industry and Traders first. Buy a second hull at an orbital shipyard, then switch back locally if desired. Recruit one of four captains for 40 cr. A regular ship needs one person. A capital watch needs a licensed officer and two ratings. Assign at the same berth. Stand down before switching, reassigning or dismissing. Unused operating cash returns to you. Dismissal clears experience.

Deposit 250 pilot credits and buy four fuel units for 24 cr at the current port. Each departure pays the port five credits for maintenance plus the listed wage per person. A delivery also reserves the existing carrier fee from Enterprise. A departed fee stays spent on recall. The assigned serial cannot be boarded even while waiting. Only the original vessel stores the hull, loadout, condition and magazines. The manifest on the roster is a view of one merchant packet.

| Order | What happens on a commercial day |
|---|---|
| Hold, dock | One paid local watch, then return to ready at the same berth. |
| Home, rendezvous | Travel to the assignment port or the pilot's port at dispatch within this orbital pair. A pilot who moved on can miss the rendezvous. |
| Transport, freight, supply | Select the source and partner property for a transfer, the selling property for a sale or the receiving property for a purchase. The partner must actually have stock or demand and cash. Reservation removes one or two lots. The next day loads them, the following day settles. |
| Form up, patrol | One local wing sortie from the pilot’s port or a patrol on the directed orbital lane. No reward. |
| Escort | Attach to a live outbound packet before its due day. Cover prevents the scheduled loss. A recalled packet ends the assignment. |
| Recover | Collect an existing stranded industrial lot into a local property with room. A competing recovery can claim it first. |

Orders missing funds, fuel, access or room queue. Recheck on refuelling, funding or a commercial day. Recall to cancel or correct a destination. Recall before loading refunds the fee. Incidents refund the buyer, damage the hull by up to eight HP and use the public salvage limit. The Accounts emergency action recalls the fleet and closes work. Cancel personal bookings first. Use Logbook → Export pre-command for v1.2.0.

The four assignments share one industrial shipment slot. Regular ships serve paired orbital markets. Heavy crews provide local cover from their existing yard. Player-led Reach–Lyra passage remains available. Autonomous jumps, surface hauls and a second heavy mooring are outside this trial.

## Owner trial

Use a clean profile. Import Pilot.json from the review. At Sawtooth, inspect the Pathfinder with one truss and the Shrike escort. Launch for Meridian on Peaceful and hold W and left Shift. Confirm delivery, payment and no loss. Repeat from the starter and recall before flying. Inspect the two trusses back at the workshop and export to a new profile.

Run `bun scripts/command-voyage.js dist/Pilot.json` for the full flight including procurement, safe return and reboarding. This uses the public FV-012 revision 398, whose historical pilot includes synthetic funding. The crossings are simulated at 120 Hz. Run `bun scripts/command-histories.js` for the independent cash, lot, crew and vessel checks. These are generated study cases, not 1,000 human flights.

## In the integrated game

Open **Flight plan** to compare crew locations before switching. A berth can refuel only an idle crew physically present. Escort a threatened packet before accepting protection in [Regions](SOVEREIGN-FRONTIERS.md). See the [full owner route](LIVING-FRONTIER.md).
