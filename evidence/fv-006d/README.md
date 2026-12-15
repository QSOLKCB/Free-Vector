# FV-006D · The Prospector · v0.6.4

**Owner validation required.** The [Capital Fleet decision](baseline.json) permits implementation. The [previous review](FV-006C-Review.json) and [merge receipt](FV-006C-Merge.json) identify the same source tree and archive. All 103 entries in that evidence set remain under their original names and digests. The [prior CI observations](FV-006C-Checks.json) belong to FV-006C.

This review covers the [portable archive](Free-Vector-v0.6.4-Offline.zip.sha256) and the [recorded inputs, tools and outputs](qualification.json). The separate v14 review receipt identifies the actual Git commit and tree. Rebuild from the exact PR head with Bun 1.4.5. The [pilot guide](../../docs/PROSPECTOR.md) gives the route and prices. [Implementation checkpoints](../../docs/PROSPECTOR-CHECKPOINTS.md) describe both corrected failures.

## Where each unit goes

The [donor observations](studies/pickup.json) are permanent negative cases. With room for one, IRONWAKE and VAGRANT STARS both credited one unit of three and dropped the other two. [Regression tests](../../tests/industry.test.js) pin the six source observations by digest. Free-Vector preserves the same fragment with two units loose, rejects a repeat while full and permits collection only up to the remainder.

The flight keeps reserve, loose and loaded counts on a private draft. Breaking the beam spends energy but moves no material. Interrupting a tow leaves the batch available. Docking commits depletion, cargo and any explicit abandonment together. Losing or aborting the flight restores the last port. Finished jobs occupy local bins until all output fits. A sale moves goods into local stock, then a shipment and finally consumption.

For each material, mined plus produced equals hold plus bin inputs, local stock, shipments, recipe inputs consumed, deliveries consumed and field losses. The same recipe cannot retire an ingredient twice. One reserved payment belongs to one order. The bounded journal may refuse a shift or collection near its limit, leaving the batch in the save. See [accounting](studies/accounts.md) for the preflight study.

| Exercise | Observations |
| --- | --- |
| [World generation and tool use](prospect-corpus.json) | 1,008 layouts, 144 per world, 16,128 exposed sites, 2,016 histories and 1,421,352 ticks. The synthetic pilot starts near a site. |
| [Recovery](../../tests/prospect-flight.test.js) | 800 manual and 800 drone recoveries, 512 partial cases, 416 full holds, 3,200 interruptions and 1,600 occlusions. Of 3,600 units cut, 2,896 were aboard and 704 remained loose. |
| [Persistence and economics](industry.json) | 1,000 seeded journals each exercise extraction, production, commerce and restore. The harness injects 9,000 storage failures and checks 15,000 retries. |
| [Ship handling](industrial-flight.json) | Four specialist hulls fly 57 legs each across seven worlds. 228 dockings, 168 lane transits and 1,080,727 simulation ticks. |
| [Protected history](../fv-006c/qualification.json) | The extended verifier retains 57,600 free-flight ticks, 500 Ascension legs, 144 synthetic input comparisons and the earlier fleet, network and planetary checks. |

## Recorded offline flights

The [industrial voyage](voyage/voyage.json) begins with a separate [funded return](studies/return/surface.json) at revision 378. It crosses all six layers twice. The replay covers 13,629 orbital ticks and 14,083 return ticks. It derives the two flights from recorded controls, checks the sampled paths and transfer sequence and reconstructs all 23 receipts. It compares three exported saves and 18 screenshot digests. Use this synthetic pilot in a separate profile.

| Checkpoint | Result |
| --- | --- |
| [Sawtooth arrival](voyage/orbital.json) | Nine iron aboard. Knifepoint vein 9 falls from 24 to 15. |
| [Production](voyage/refinery.jpg) | Six iron become three steel. One fulfils the 751 CR order. Two make a truss sold for 1,662 CR. The margin after fees and shifts is 1,961 CR before outfitting. |
| [Export and restart](voyage/industrial.json) | The restored Excavator carries three iron. The hangared fighter and capital ship persist. The belt still has 15 units. |
| [Courier Deck](voyage/surface.json) | The seam falls from 30 to 27. Revision 401 has six iron, 200,586 CR and no unaccounted loss. |

The [carrier and captain](voyages/voyages.json), [commercial network](network/voyage.json), [sidebar](sidebar/sidebar.json) and [launch controls](browser.json) use the same ZIP. The [source server](http.json), [audio](audio.json), [interior audio](depth-audio.json) and [simulation observatory](observatory.json) are separate source checks. The [early pointer capture divergence](studies/lock-order.json) remains recorded against its own archive.

## Performance and scope

The [historical HIGH measurement](../fv-006c/candidate-1080.json) failed the 60 FPS gate at 0.979 FPS on SwiftShader. With other browser checks active, [the shared sample](studies/shared-1080.json) measured 0.539 FPS. With those checks stopped, [the new HIGH capture](candidate-1080.json) measured 1.486 FPS at 1920 × 1080 on SwiftShader and also **failed** the target. The [seven fleet workloads](fleet-performance.json) include a bounded resource check. These are software observations on a shared host. Timing differences cannot establish a speedup. **Dedicated GPU, physical controllers and hardware endurance remain NOT RUN.**

## Independent reproduction

Follow [Getting started](../../GETTING_STARTED.md) for vendor, test and live browser commands. Use a clean checkout. Keep fresh captures outside the historical evidence directories.

```sh
python3 scripts/verify_vendor.py
bun test
python3 -m unittest discover -s tests -p 'test_*.py'
python3 scripts/package_offline.py
ZIP=dist/Free-Vector-v0.6.4-Offline.zip
(cd dist && sha256sum --check ../evidence/fv-006d/*.zip.sha256)
python3 scripts/qualify_industry.py "$ZIP" > dist/qualification.json
cmp dist/qualification.json evidence/fv-006d/qualification.json
python3 scripts/verify_evidence.py "$ZIP" --extended --receipt dist/FV-006D-Review.json
```

The last command refuses a dirty checkout or an existing receipt. Any new head requires a fresh review. A changed runtime requires new recordings. No decision in this folder authorises a merge, tag, release or further milestone.
