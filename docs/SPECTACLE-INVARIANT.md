# FV-008 presentation invariant

Simulation advances at 120 Hz. The game admits the tick input before dispatching
observations to the presentation layer.

- `S[n+1] = F(S[n], input[n])` governs motion, collisions, resources, custody,
  objective admission and receipts.
- `P[n] = G(S[n], quality, preferences)` owns the scene, camera, instrument
  feedback, voices and effect envelopes. It can retain earlier observations,
  render the same tick twice or throw an effect away when a pool fills.

A different quality selection may change an image or sound. With the same
initial state and tick tape it must leave **every authoritative tick** identical.
A dock is admitted by the swept recovery code. A fragment mesh has no mass,
salvage value or ownership. A briefing sound cannot issue a receipt.

The weather texture has a private stream seeded with `0x53384656`. The effects
pool uses an event stamp and indexed visual noise. The soundtrack uses its own
synthesis sequence. None advances the pilot, terrain or combat random state.
The replay fixture generates control noise up front on a separate stream.
Three resource identifiers, mix clocks and per-frame resource counts never
enter the input tape.

## Reproduce the comparison

From the repository root with the pinned Bun runtime, run

```sh
bun test tests/spectacle-traces.test.js
bun scripts/spectacle-traces.js > /tmp/fv008-a.json
bun scripts/spectacle-traces.js > /tmp/fv008-b.json
cmp /tmp/fv008-a.json /tmp/fv008-b.json
```

The CLI writes one `FV-008-traces/1` JSON object after all assertions pass.
It reports the first disagreement with the scenario, seed, arm and offset
in the comparison window. Each window has a reproducible position in the
corpus. Zero-based index `i` gets seed
`(49619 + Math.imul(i, 0x9e3779b9)) >>> 0`.
The report records the initial digest, start tick, actual tick count, input
digest, event counts and complete trace digest for that seed. It also
records the directed route and operation where applicable.

### Replay arms

A bare simulation supplies the reference. Seven independently cloned copies
advance through the same frozen input tape. Four use the fixed RETRO, CLASSIC,
HIGH and ULTRA tiers. Two repeat HIGH, one with the sound observer absent and
one with particles switched off. The last cycles through all four quality
levels on successive ticks and toggles reduced motion every third tick.
Every observed run redraws offset five once without admitting another input
or redispatching tick events. This catches paused rendering side effects.

The production `spectacleLayer` receives live state, real events, a Three
scene and a camera following the pilot. The in-memory rendering endpoint
updates scene matrices. The cockpit instruments must draw both labels on a
960 × 540 canvas probe on every observation. There is no GPU rasterisation or
framebuffer pass in this test. The production `SpectacleAudio` synthesises
the samples and runs its event, spatial, music and engine paths against a
deterministic Web Audio clock. Campaign observers also run the dispatch
channel's production sound handler. Audio is paused and pending voices are
drained between windows. One context is reused and disposed at the end. Native
audio output, the packaged browser and hardware each need separate checks.

### Coverage

These are bounded observation windows. Scenario setup and neutral or guided
lead-in ticks run before cloning. They are excluded from the comparison
count. The physical events named below occur inside the compared intervals.

| Windows | Source and admitted event |
| ---: | --- |
| 160 | Classic training fire, swept hit and drone destruction |
| 100 | Final fighter approach through the carrier aperture |
| 100 | External slip approach with Shrike, Longhaul and Resolute |
| 400 | Four fleet windows covering opening assault, broadside, carrier launch and destruction with an authoritative wreck |
| 100 | Guided jump from ten ticks before admission through all 180 transit ticks and eight more ticks after arrival. Each directed route runs 25 times |
| 100 | All 18 campaign operations. The first operation reaches recovery and a real campaign transaction. The others use practice and admit their first field objective |
| 40 | Assayed asteroid faces with a legitimately equipped cutter. Twenty real cuts and twenty collections check the three-unit lot |

Training places a drone ahead of the pilot. Docking seeds the final cleared
approach with variable lateral offset, distance and speed. Mining seeds a
stationary approach to an actual generated face, then runs normal scan, cut
and collection controls. The jump lead-in starts at the departure station.
The campaign keeps its authored tactical seed and varies the captain and
input tape. The first operation uses the accepted assignment, a real recovery
proof and the career transaction. Each trial checks one receipt, a 180-credit
gain and combined paid rewards and remaining fund of 12,000 credits.
All copies are disposable and no player save is written.

### What the digest covers

The comparator hashes the entire supplied simulation graph before the first
input and after every tick, including the final one. This includes transient
events, shot lists, the existing simulation effect records, movement history,
shield and subsystem state, carrier inventory, steering accumulators, gate
samples, campaign controls, documentary events and any attached captain.
It excludes the separate presentation objects. A SHA-256 window digest
covers the concatenated lowercase hexadecimal state digests in time order.
Each arm's SHA-256 covers the ordered hexadecimal window digests. The CLI
also checks distinct window digests, actual event coverage, nonzero enabled
work and zero muted voices or disabled particles.

The encoding follows JavaScript field traversal order. It labels repeated
object references and distinguishes negative zero, undefined and non-finite
values. Terrain functions and their private memo-table hit counters are
excluded. Seed, world and extent remain part of the state or map digest.
For large maps the harness hashes and freezes immutable geometry, sites,
facilities and the network once. References to these exact objects are
encoded by traversal index in each subsequent state. A changed reference
alters the digest. Moving machinery remains live in each replay.

### Observed differential replay

The Bun 1.4.5 run covered 1,000 unique seed values and 1,000 distinct
initial-state and input pairs. There were 904 distinct initial digests and
962 distinct input digests. The four guided departure states each received
25 different control tapes. The mining trials reused the cut and collection
tapes at 40 different initial states.

All eight arms produced the same SHA-256 chain
`6d47b0761e7aa76bc43003a32c67693fbef9abba8929e7a4aec196c32f15cb58`.
The 30,221 reference ticks yielded 211,547 equal tick comparisons, plus
7,000 equal paused redraw comparisons. The switching arm changed quality
29,221 times. Observed reference events included 2,134 fire events, 1,201 hits,
100 carrier launches, 100 wrecks and 206 physical recoveries. No replay
advanced from a rendered frame alone.

### Retained counterexamples

1. An initial harness froze all entries in `g.boxes`. Mining then failed at
   `advanceMachines` when the tick tried to translate a machine leaf. A
   frozen list can still reference mutable collision objects. The corrected
   harness excludes `under.hazards` from the immutable subset and preserves
   each leaf's alias in both arrays. A regression changes a single bound and
   requires a different digest in only that replay.
2. A prototype using the VM's structured-clone wire bytes as the state
   identity reported a spurious mismatch in carrier seed `2654485388` at
   offset one in the switching run. Serialising a battle before and after a
   clone could also produce different bytes. The comparison now represents
   the values and reference graph explicitly. Tests perturb one tick, restore
   it, break a reference, change a signed zero and remove an undefined field.
   A restored final digest cannot erase an intermediate failure.

This is a deterministic regression corpus for the admitted inputs above.
It does not establish frame-rate independence of human input sampling,
GPU performance, physical controller timing, endurance or subjective quality.
