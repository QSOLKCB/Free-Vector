# FV-011 · The Merchant Network

Work only on `fv-011/the-merchant-network`. The GitHub identities below name the completed source and tree for each batch. The detached receipts identify the final commit, avoiding a self-referential hash. Keep the PR a draft. Do not publish, tag or merge.

## A · Founding accounts and commercial clock

The owner authorised Generation II from [merged PR #22](https://github.com/QSOLKCB/Free-Vector/pull/22) at `e4f76e84d465eea8d5f46e7ebd9a7d2bdbff64af`. Both the merge and `2c226188683303fa7d86080ca02f98daf197af2c` have tree `da6140f86050fb8b841da8fa79d35d38532e934a`. The independent Bun 1.4.5 rebuild matched the [baseline](../evidence/fv-011/baseline.json) ZIP and all five members. [Main Flight checks](https://github.com/QSOLKCB/Free-Vector/actions/runs/49558501325) passed 18/18, [Pages](https://github.com/QSOLKCB/Free-Vector/actions/runs/49558501163) 2/2. The GitHub releases page was empty and the v1.0.0 ref absent at inspection. Keep the 1,861 prior evidence files and the unreleased v1 candidate intact. Its software failures, physical qualification and human review remain separate.

Read [the foundation](GENERATION-II-FOUNDATION.md). The v3 charter, export boundary and funded local accounts use the old dock clock. Local buyer and feeder escrow are separate from Atlas freight. Supplier stock, delivery, loss, recovery and cancellation have one settlement point. The signed ledger keeps the latest 33 statements and reserves 65,536 bytes per outstanding landing after activation.

- `bun test tests/merchant.test.js tests/merchant-log.test.js` passed 13 tests, 1,176 assertions.
- `bun scripts/merchant-corpus.js | cmp - evidence/fv-011/merchant-corpus.json` matched 1,000 histories each of conservation, representation and booking, 7,500 admitted commands, 30,691 closures and a separate 4,096-day stress history.
- `bun scripts/merchant-migrations.js | cmp - evidence/fv-011/merchant-migrations.json` matched 1,000 histories covering the three legacy formats, interrupted writes, retries, stale conflicts and exact pre-charter exports.

Initial failures are retained in the negative checks. A comparison harness moved the revision field during reconstruction. Preserving its original position fixed the false rejection. The first jump projection reported the charter revision for an older consignment and a 20-row display dropped fresh jump statements. The inherited revision is now unknown and the larger limit preserves a full commercial day. Test both in tests/merchant.test.js.

Next check the visible routes, sweep geometry, cancellation and physical handoff before relying on a ledger projection for flight evidence.
