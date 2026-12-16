# The Living Frontier · pilot and owner guide

**For a short flight** choose Training, Free flight, Arcade or Story. Independent Pilot also works without any business. Choose Peaceful to explore on your own terms.

**For a business** keep a full Logbook export first. Join the orbital network, then Industry and Traders. Open Enterprise and check Flight plan. Use the existing markets to make money, then pick an activity.

| I want to | Start here | Check before leaving |
|---|---|---|
| Sell something I made | [Warehouse and Production](INDUSTRIAL-EMPIRE.md) | Keep inputs and room for outputs at the same property. Deposit operating cash. |
| Send a ship | [Fleet Command](FLEET-COMMAND.md) | Park a second hull, recruit a compatible captain, assign, deposit and fuel. Check the departure port. |
| Build a berth | [Development](COLONIST.md) | A secured plot, one dock truss, 180 cr in labour and two shifts build the core. |
| Help the region | [Regions](SOVEREIGN-FRONTIERS.md) | Take the funded offer while the identified cargo is in transit. Check escort coverage. |
| Leave without managing | **Flight plan → Back to flight** | A commercial day can close orders. Pausing, viewing a map or quitting cannot. |

## Try the returned pilot in five minutes

1. Extract the review game and open Free-Vector/index.html. Check the title shows FV-020 and v2.0.0. Use a separate browser profile for each route. Save your own pilot elsewhere first.
2. Import Pilot.json from the review in Independent Pilot. This is revision 444, back at Sawtooth Yards after four passages. Check 5,056 cr operating cash and the platform at 95%. Lina and the Pathfinder are at Meridian. Oru and the Shrike are here.
3. Open Enterprise → Flight plan. Refuel Oru for 12 cr. Expect 5,044 cr, four fuel and 90% site condition. Lina still has three fuel. Review Regions and Atlas. Reach has paid one premium and your campaign remains independent.
4. Return to flight, choose Meridian and Peaceful. Hold W and left Shift to cross the lane. At Meridian verify the local ship, export, restore in a fresh profile and compare the register. The optional refuel adds one revision relative to the replay below.
5. Try a standard controller from neutral. Check focus, confirm, back, pause, reconnect and initial held input. Record input device, browser, driver, quality, candidate head and ZIP. Include observed concerns with the exact revision. This manual trial is pending.

## Replay the complete Grand Voyage

Run from the candidate checkout with Bun 1.4.5.

```sh
mkdir -p dist/career
bun scripts/frontier-voyage.js dist/Pilot.json dist/career > dist/voyage.json
cmp dist/voyage.json qualification/020/frontier-voyage.json
bun scripts/frontier-histories.js | cmp - qualification/020/frontier-histories.json
```

The [published Capital Fleet captain](../evidence/fv-006c/voyages/fighter.json) starts at revision 377, day 96 with 242,525 cr. Its funding history includes synthetic flights. This run reads the exact save, buys a Med Gel lot for 206 cr, flies to Courier Deck and sells for 404. It uses the 120 Hz simulator for every new flight. The workbench issues ordinary commands, checks each duplicate ticket and observes the resulting receipt. The route uses earlier input choices and the original mining control tape. No earlier flight result is credited to the pilot.

| Review checkpoint | What to inspect or try in a fresh profile |
|---|---|
| production.json | The cutter recovered nine iron. Eight became four steel. Two trusses are scheduled. Hold and resume the works. |
| construction.json | A new Pathfinder earned its first freight payment and delivered the purchased building material. The work is suspended with the truss in custody. Resume or return the part. |
| convoy.json | The completed platform has racks. The second truss is aboard the Pathfinder. The Shrike covers the convoy. Take the recovery tender or decline it. |
| tender.json | Withdraw once or fly to Meridian. Compare the regional premium with the sale receipt. The repair consumes one actual truss. |
| veil.json | The independent pilot crossed Reach → Lyra → Veil. Inspect the remote service records and return via Lyra. The heavy fleet stays behind. |
| return.json | Identical to Pilot.json. Export the full business and restore in a clean profile. |
| closing.json | With no optional extra service, the restored pilot makes an ordinary flight to Meridian, day 113, revision 445. |

The pilot flies 17 legs over 68 actions. The commercial day and industrial shift are separate. The accounts include previously chartered markets, buyer deposits and all vessels. The only additional opening endowment is the existing Jump Gate charter with two 380,000 cr market accounts. Faction offices transfer funds from Meridian. Keep the original pilot and the full current save. A version-labelled export ends before the first unsupported charter and excludes subsequent progress.
