# Input representation equivalence · FV-005C

[QSOLKCB/INVARIANT issue 18](https://github.com/QSOLKCB/INVARIANT/issues/18) asks when different hardware can drive equivalent flight. Its [history formulation](https://github.com/QSOLKCB/INVARIANT/issues/18#issuecomment-7698834699) makes event ordering explicit. This experiment belongs to Free-Vector. It assigns no catalogue number and claims no new mathematical result.

## Conditional statement

Let each device history pass through its calibration, sampling and arbitration functions. Compare the resulting command at each 120 Hz tick. Write the deterministic transition as

```text
S[t+1] = F(S[t], command[t], other[t])
```

For the same initial state, rules, runtime, tick order and other authoritative inputs, exact equality of all command records implies equal states by induction. The base states agree by hypothesis. At each step the same function receives the same arguments. This reasoning presumes determinism. The executable question is whether the adapters and clocks actually supply matching arguments. Settings, seeds, handling, waypoints, assistance, menu choices that affect the simulation and prior pilot state all matter. A recording of button numbers alone is insufficient.

## Executed test

The [Bun experiment](../scripts/input-equivalence.js) supplies synthetic Gamepad API samples and keyboard and pointer events to the real controls adapter. A separate reference states the command required at every tick. It drives the simulation directly, without calling the mapper. The adapter must match every field, including zero values and the exact ticks of discrete commands, before state comparisons count. This is an independent command oracle. Both paths intentionally use the same production transition function.

- One fresh career per run, seed 49619, Courier Deck to Meridian. Each trace spans 192 ticks. Six configurations cover keyboard and mouse, standard and raw pads, separate stick, throttle and pedals, dual sticks, and combined keyboard and stick.
- Each configuration runs at 30, 120 and 240 frames per second plus a repeating half, one-and-a-half, three, three tick pattern. A 240 Hz frame can advance zero ticks. A 30 Hz frame can advance four. The matched histories change input at boundaries all schedules observe. Repeat under both FV-004 and Classic Atmospheric.
- The [receipt](../evidence/fv-005c/input-history.json) records 24 comparisons per profile, 48 total. It includes SHA-256 of ordered commands, a tick-by-tick trace of movement, health, ammunition, events and shots, and initial and final JSON projections. The latter omit the disposable terrain cache and include its extent. JSON cannot witness non-enumerable state or distinguish every JavaScript value. The result covers the declared runtime, scenarios and projections.
- A separate 640-tick lever check compares an independent throttle trajectory under one or four ticks per sample. Another case checks the exact output of an asymmetric calibration, strongest command and lower-slot tie break. The tape case records 192 HOTAS-command ticks of The Missing Manifest and replays through the existing reader with the Gamepad API unavailable.
- The [device regressions](../tests/pilot-devices.test.js) check 1,001 standard stick positions, independent pedals, malformed profiles and 1,000 switch/rearm sequences. The [browser career](../evidence/fv-005c/universal/universal.json) separately checks that six individual transactions settle once and that restoring a local backup reproduces the same ledger. A balance alone would miss duplicate identities.

## Limits and retained counterexamples

| Experiment | Observation |
| --- | --- |
| Pulse from 1/240 s until 1/120 s | The 240 Hz observer sees the press. The 120 Hz observer first samples the released state. Fire commands are [true, false] and [false, false]. Final state hashes differ. No queue can recover an unobserved signal. |
| Same commands, different handling profiles | The command hashes agree and trajectory hashes differ. The transition functions have different parameters. |
| Observed press released before the next simulation tick | [v0.5.2](../evidence/fv-005c/transition-before.json) lost the tap. [v0.5.3](../evidence/fv-005c/transition-after.json) retains it for the next tick. |
| Attach with Pause down or replace a held-fire pad in one poll | The baseline paused or continued firing. The new reader requires release before the next press. |

Two [development counterexamples](../evidence/fv-005c/counterexamples.json) also failed against the first queue and calibration implementation. When a D-pad cycle preceded a trigger press with no intervening tick, the live held flag overtook the queued press. A short tap could then affect two ticks. Delaying that flag until its own press is dispatched preserves order. Separately, a raw resting value of 1/32767 could never rearm a zero-dead-zone stick after its captured centre rounded to zero. The neutral check now allows half a capture increment. The live output is unchanged. Both cases are executable regressions.

A frame suspension can discard wall time under the existing 250 ms clock limit. More than 32 pending gamepad command samples without consumption saturate the queue. Physical jitter, OS event delivery, indistinguishable controllers swapped between polls and browser device exposure lie outside this bounded result. No cross-platform bitwise claim follows.

## Reproduce

Use Bun 1.4.5. The baseline comparison needs a local copy of PR #9's merge.

```bash
mkdir -p dist/checks
bun scripts/input-equivalence.js > dist/checks/history.json
cmp dist/checks/history.json evidence/fv-005c/input-history.json
bun scripts/input-transition.js > dist/checks/after.json
cmp dist/checks/after.json evidence/fv-005c/transition-after.json
old="$(mktemp -d)"
git archive c24029942900484a24a5c437843668a4a60e87b0 | tar -xf - -C "$old"
bun scripts/input-transition.js "$old" > dist/checks/before.json
cmp dist/checks/before.json evidence/fv-005c/transition-before.json
bun test tests/input-history.test.js tests/pilot-devices.test.js tests/menu-pad.test.js tests/chart-pad.test.js
```
