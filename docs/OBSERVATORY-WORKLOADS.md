# Flight Observatory workload catalogue

The 14 version 1 tapes in [observatory-workloads.js](../src/observatory-workloads.js)
use the ordinary 120 Hz flight rules. The reference seed is **49619**. Select a
workload at the Flight Observatory or run the independent tape checks from the
repository root.

```sh
bun test tests/observatory-workloads.test.js
bun -e "import {createWorkload} from './src/observatory-workloads.js'; const w=createWorkload('carrier'); while(!w.done) w.step(); console.log(JSON.stringify(w.report(),null,2))"
```

### Interpreting a run

Every plan has a maximum tick count. Flight or sortie termination stops the
tape earlier. A subsequent call to `step()` leaves it unchanged. For longer
observations, restart a completed plan with its original seed or select the
next plan from the configured sequence. A restart reconstructs a fresh
simulation and discards the previous practice state. A partial last tape is
normal at the wall-time cutoff.

The measured window and the tape are different units. A demanding renderer
can run out of wall time before reaching a late event such as a gate crossing.
Check the terminal tick, event counts and completed segments before claiming
coverage of that event. Warm-up uses the same live simulation. Use the original
`scripts/benchmark.py --living` protocol on both packages for historical
comparisons. The new matrix cannot replace a failed legacy observation.

### Executed reference flight checks

The following are complete-tape Bun observations at seed 49619. The focused
tests independently start every tape twice, checking pilot pose, status and
events on every tick. One pass covers 28,055 ticks. These results describe
simulation work. Frame rates require separate browser observations.

| Workload ID | Reference start and admitted work | Stop tick | Input hash |
|---|---|---:|---|
| `atmosphere` | Living Great Rift, Frontier traffic, FV-004 fixed speeds, neutral pilot at 155 m/s | 2400 | `9cffb265` |
| `terrain` | Spectacle sunrise, full throttle at 215 m altitude, minimum clearance about 129 m | 1680 | `124cc395` |
| `speed` | Spectacle storm at 2,900 m, throttle and boost held, peak 620 m/s | 1500 | `b25b1671` |
| `tunnel` | Industrial manual run with fire held, entrance crossing on tick 687 | 1960 | `07d064ed` |
| `fighter` | Cadet Kestrel intercept with wing, drive disable and two physical pickups | 1250 | `395b9665` |
| `fleet` | Standard Resolute battle, opposing carriers, eight fighter launches | 1440 | `9d2aa4e2` |
| `destruction` | Spectacle Dreadstar focus fire, battleship breaks up on tick 858 | 1080 | `67539f2b` |
| `carrier` | Dawn Ark wing launch, recall and serial recovery, manual pilot crossing | 2217 | `314006ee` |
| `station` | Beacon Nine to Meridian Exchange with Frontier traffic, lane admission, physical berth and sale | 5454 | `09962dec` |
| `surface-mining` | Fitted Kestrel 490 m off Courier Deck seam 1, three manual collections, 9 units | 1200 | `2384e1e5` |
| `mining` | Spectacle Excavator 350 m off an orbital seam, three drone returns, 7 units | 960 | `be38f545` |
| `jump` | Guided Reach departure at tick 1938, Lyra arrival at tick 2118 | 2350 | `b50da7fc` |
| `campaign` | CS01 archive flight, shift office, dispatch cage and Dawn Ark extraction | 2977 | `eb0ab8a0` |
| `transitions` | Buy one machine part, boost from the pad, dock at Meridian and sell | 1587 | `87ebb5f0` |

`surface` in a report identifies the sim.js renderer path, which also supports
orbital stations and asteroid fields. Fleet and jump paths use their own
authoritative tick functions. The CS01 archive uses the campaign's fixed
field seed of 49619 even when given another practice captain. The physical
jump route uses the defined Reach and Lyra gates. The seed and route have
separate meanings.

### Input and replay contract

`scene.trace` and `report().trace` expose the full immutable input schedule.
For each `{until,input}` pair, apply that input while the pre-step tick is
less than `until`, starting at the previous end or zero. Empty objects are
neutral even when an already engaged guidance system is following a target.
`inputAt(t)` returns that same packet. The observed prefix consists of
`report().tick` packets. Each launch also identifies the ruleset and the
scenario in source. Browser controls operate the recorder separately.

The 8-digit checksum is a quick detector of missing or re-ordered packets.
Compute FNV-1a over each input's compact, insertion-ordered ASCII JSON bytes.
For each admitted tick, append its zero-based index and input checksum as two
little-endian unsigned 32-bit words to a second FNV-1a stream. Both use
offset 2166136261 and multiplier 16777619 modulo 2³². Only one accumulator
and a fixed set of command fingerprints are needed. The checksum covers
inputs alone. Compare the complete workload identity and authoritative
state separately, and use the evidence manifest's SHA-256 for file integrity.

### Commerce, isolation and recovery

No workload has a reference to browser storage or the pilot's career. Both
commercial runs use fresh, distinct in-memory v3 journals with a charter and
a market purchase through the real receipt generator. They issue the flight
order and sale only on a successful physical arrival. At the reference seed
the purchase is 103 cr from a 2,500 cr opening balance.

* `transitions` runs a complete surface trade, selling for 500 cr to close
  at 2,897 cr. Repeating the plan starts another isolated run.
* `station` replays a recorded previous Beacon Nine landing before timing
  the orbital trade. The test independently flies that 4,695-tick boosted
  ascent and compares the entire receipt, including the 1,100 cr survey.
  The orbital trade sells for 568 cr to close at 4,065 cr.
* `journal()` exports only these disposable journals. Tests verify the
  pre-arrival log remains byte-identical through the penultimate tick, import
  and reopen both ends using the ordinary v3 reader, reject a modified
  balance and check that repeated stepping produces no new order.
* The mining poses are training starts. Scan, cut and recovery run through the
  normal machinery with finite generated reserves. No mining lot, campaign
  reward or discovery reaches a persistent captain.

### Preserved development observations

An early manual deck circuit with 90 equal yaw packets over a half-turn
ended in a hull collision on tick 1042. Reproduce with the peaceful recovery
scenario, neutral through tick 499, then `dx: Math.PI/90` for ticks 500–589
and neutral afterwards. The reference circuit instead gives the returning
wingman time to land and applies 60 packets of `Math.PI/60` at ticks 1100–1159.
Collision geometry and recovery rules are unchanged.

Direct boosted departures from the surface toward either orbital network
station still had no landing receipt at tick 9600. The orbital workload
therefore starts from the authenticated Beacon Nine berth and traverses the
actual lane. In a longer standard fleet trial the pilot lost the hull at tick
1574. The reference fleet window captures the first 1440 ticks including nine
destructions. Repeated windows stress the battle renderer and simulation,
without claiming a single uninterrupted surviving formation.

The first mining test expected nine units from each rig. Its orbital assertion
failed because the generated seam contains seven units. The corrected test
requires all seven units there, nine at the surface, and exact reserve
conservation at both sites.
