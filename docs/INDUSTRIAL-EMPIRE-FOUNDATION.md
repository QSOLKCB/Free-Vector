# The Industrial Empire · where the goods come from

An iron lot in a ship, a promise of steel and a passing freighter describe different things. The authoritative quantity comes from the pilot's last committed receipt. This investigation starts at [merged PR #23](https://github.com/QSOLKCB/Free-Vector/pull/23).

| Reference | Verified identity |
|---|---|
| Merge | `189d292dbcdfa6ad4ada344ce2bdf38f63e74d97` |
| Second parent and final candidate | `2617af28484f8a6a73a80a2b8b9ed545a4e366e3` |
| Both trees | `30921f11210af6b6bb630f29c49df51186254a66` |
| Rebuilt offline archive SHA-256 | `41cc029f30d21e6e6cf303d09be28939528616d7b55d7156da2eaa8f5141d4a7` |

Trent Slade authorised FV-012 implementation from this exact foundation on 16 December 2026 in Adelaide. His decision was “PASS — authorise FV-012 from merged PR #23”. The existing Generation I release decision, physical controllers, dedicated graphics, endurance, human playthrough and publication decisions remain separate. Keep [the original measurements](../evidence/fv-010/MEASUREMENTS.md), including the failed software-rendered trials.

## Recovering the foundation

Use a clean full clone with Bun 1.4.5, uv, Python and Git. The historical script requires its own checkout. The [checkpoint log](INDUSTRIAL-EMPIRE-CHECKPOINTS.md) records observations.

```bash
git worktree add --detach ../fv011-reference 2617af28484f8a6a73a80a2b8b9ed545a4e366e3
cd ../fv011-reference
git rev-parse 'HEAD^{tree}' '189d292dbcdfa6ad4ada344ce2bdf38f63e74d97^2'
bash scripts/merchant-regression.sh
```

## Field survey

| Existing authority | Observation and design consequence |
|---|---|
| [Deposits](../src/deposits.js) and [Prospector](PROSPECTOR.md) | Every seeded world has four surface seams and twelve mineral rocks. Iron, ice, cobalt and sunstone begin with 24, 18, 12 and 6 lots plus a deterministic draw below four times grade. Excavation debits the exact site at docking. The unrecovered tail is recorded as lost. The ordinary Raw Ore commodity has a separate key and cannot feed these recipes. |
| [Public works](../src/industry.js) | The twelve materials include four raw, four refined and four finished goods. Two public surface bins or four commercial orbital bins hold inputs until collection. A full ship leaves the whole batch waiting. Seven relays have no works. Private shelves use the same material units and recipe table. |
| [Contracts and fees](ECONOMY.md) | One supply pledge reserves local demand and the buyer's cash for five industrial days. New production counts toward the quota. Fulfilment still requires delivery from the hold. Expiry and cancellation release escrow. A private shipment needs its own funded counterparty and distinct lot. |
| [Two clocks](GENERATION-II-FOUNDATION.md) | Each settled commercial flight advances one market day and, if chartered, one industrial shift. A paid shift costs 40 CR and moves only industrial time. Earlier industrial freight retires into consumption, then up to 16 lots of at most three units each depart. Opening a screen or a save advances neither clock. |
| [Merchant voyage](MERCHANT-VOYAGE.md) and [carrier rules](../src/merchant.js) | Fourteen directed orbital lanes admit one packet per direction, quantity one or two. An escort supplies a swept formation witness. Loss refunds the buyer and may leave one recoverable unit. Depot lifts, personal sealed bookings, public dispatches and the four directed jump routes have distinct custody. Use the packet's own ID, carrier, due day and terminal rules for private freight. Heavy transit remains Reach–Lyra. |
| [Career](CAREER-COMPATIBILITY.md) and [journal](../src/galactic-log.js) | A single v3 journal binds a captain and revision. It rebuilds older formats, verifies the ordered receipts and compares the complete saved checkpoint. A retry returns the same receipt. Original limits are 8,800 entries and 3,000,000 UTF-8 bytes. Historical public jobs reserve no completion slot. A private queue and a packet must have an exit before admission. |
| Ownership gap | The pilot already owns hulls, fittings, a personal hold and work orders. Public market inventory and treasuries belong to their stations. No private concession, warehouse title or operating float exists at #23. Enterprise v1 begins empty and buys or leases a separate plot at the existing port. Its pre-activation export replays the signed prefix. |

## Transformation contract

| Output of one batch | Inputs | Fee in CR | Shifts |
|---|---|---:|---:|
| Vacuum steel | 2 iron | 64 | 1 |
| Cryocoolant | 2 ice | 70 | 1 |
| Cobalt cathode | 2 cobalt | 96 | 1 |
| Solar lens | 2 sunstone | 145 | 1 |
| Dock truss | 2 steel | 140 | 2 |
| Cryopump | 1 steel and 1 coolant | 190 | 2 |
| Drive cell | 1 coolant and 1 cathode | 230 | 2 |
| Sun array | 1 lens and 1 cathode | 380 | 2 |

The ledger counts abstract lots. Moving a lot changes its custodian. Completing a recipe retires its input vector and posts one declared output. No recipe declares waste, a byproduct or physical mass. Check each component of `q′ = q + Sx` against the table. The unweighted number of lots decreases by one per completion. No physical conservation claim follows without independently established weights satisfying `mᵀS = 0`.

For each material check mined plus made against hold, public and private stocks, reserved inputs, in-flight stock, salvage, loss, consumption and recipe use. An empty reserved shelf is a capacity claim. A sealed job that locks a personal industrial lot leaves that lot counted once in the hold. Reconcile port, captain, operator and escrow individually at each posting. Keep the original IRONWAKE and VAGRANT STARS [negative cases](../tests/industry.test.js).
