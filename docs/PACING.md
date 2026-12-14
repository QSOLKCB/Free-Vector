# How much combat reaches the pilot?

A patrol can be active, visible on radar and firing at the Kestrel while the entire forward view stays empty. The observatory measures pressure on the pilot and chances to return fire separately. All times below are simulation time. HTML frame times and in-frame render counts belong to the separate browser runs.

## What changed in Free Flight

The original population cap masked a visibility problem. In the two FV-003 Warzone runs from Iron and Verdant, twelve opponents were active on average. No enemy aircraft entered our sampled forward cone. Several stations and pursuers could still shoot at the pilot. The new director puts an initial flight across the approach, then uses the current bearing and regional activity for later contacts. Allies give opponents other objectives.

| Observation on the same route schedule | FV-003 | FV-004 |
| --- | ---: | ---: |
| Flights with a nominal Pulse opportunity by 10 s | 5 / 15 | 15 / 15 |
| Samples with an enemy aircraft ahead | 243 / 6,303 (3.86%) | 2,428 / 6,750 (35.97%) |
| Mean active hostile aircraft per sample | 8.39 | 3.82 |
| Longest delay to first shot directed at pilot | 2.51 s | 6.91 s |
| Median gap between forward episodes | 18.3 s (7 gaps) | 8.15 s (40 gaps) |
| Longest such gap | 40.1 s | 19.4 s |
| Aircraft destroyed by the pilot, including pre-emptive kills | 3 | 52 |
| Flights lost before 45 s | 7 | 0 |

These are short scripted flights. Early losses reduce FV-003 observation time. In FV-004 the first visible opportunity came immediately on all routes, although some stretches between forward contacts still lasted up to 19.4 seconds. Attacks directed at someone else accounted for 807 hostile shots. The Union fired 370 shots of its own. The default Dogfight pilot completed 20 of 20 trials. Manual difficulty and replay appeal remain **OWNER VALIDATION REQUIRED**.

Grouping pilot-directed shots on the same three-second threshold yielded eleven gaps in FV-004 (median seven seconds, longest 16.2 seconds). There was only one qualifying gap in FV-003. Its nearly continuous incoming fire coexisted with fewer chances to return fire. In the new version, 129 unique opposing aircraft fired at the pilot. The pilot subsequently destroyed 40 of those aircraft and Union allies destroyed 16. Pre-emptive kills and shots from structures are separate.

## Reproduce the comparison

Run with Bun 1.4.5 on Linux x64. The default command checks the retained FV-003 path against the two digests collected from the original checkout. The second command repeats that measurement directly against a sibling checkout of the merge. No older source tree is needed to build, run or test the game.

```sh
bun scripts/living-observatory.js > /tmp/pacing.json
cmp /tmp/pacing.json evidence/fv-004/pacing.json
git worktree add --detach ../baseline003 0b96c0a112db8f55fdaa215fb9d7328e5bf30981
bun scripts/living-observatory.js --baseline ../baseline003 > /tmp/fv003-pacing.json
```

Each ruleset gets the same seed 49619, five regional starts and three combat densities. Flights head north at full throttle, holding Pulse. After four seconds the pilot pitches up 0.52 rad, boosts for five seconds and levels out. Flights end after 45 seconds or on loss. This deliberately simple path probes what reaches a pilot who keeps moving across a region. It is a sample of 15 routes, with losses retained. It cannot predict a particular player's experience.

- `fire` records actual NPC launches directed at the Kestrel on every tick. Shot counts against allies and shots fired by allies have their own fields. `hits` counts source-attributed impacts on the Kestrel.
- `forward` uses a 10 Hz geometric test for at least one live hostile aircraft centre within 2,300 m, 30° of the nose and clear of solid geometry. The cone fits within the default 62° field of view. This measures an opportunity. The rendered view also depends on camera offset, aspect ratio, atmospheric visibility and display settings.
- `aim` records the first sampled forward contact within the 8° air assist cone and 1,500 m nominal Pulse travel. Target motion, selection, player input, recharge and obstacles along the projectile's later path can all change the result.
- `fire` and `forward` each count a new episode after at least 360 ticks without contact. `first` is the launch delay, `gaps` measures last-to-first tick between episodes and `tail` is observation time after the last contact. A null onset means no qualifying event was observed. Divide tick values by 120 for seconds.
- `active`, `friendly`, `friendlyForward` and `freight` accumulate aircraft counts over the sampled ticks. Divide by `samples` to get means. Scheduled freight is separate from physical escort and rescue traffic. `peakForward` is an instantaneous maximum.
- `duels` counts unique hostile aircraft that fired at the pilot. The pilot or an ally can subsequently destroy that same identity during observation. The two win counters record those outcomes separately. A pre-emptive kill can raise `airKills` without counting as a duel.

## Completion, repeatability and limits

Twenty default Instant Combat dogfights use seeds 49619–49638. Reaction delay rises from 0 to 1.9 seconds in steps of 0.1. The pilot holds Pulse and follows one unobstructed target at a time. Mouse travel is limited to 0.18 rad per axis every 0.1 seconds. The game decides the outcome. Every flight that is still active at 45 seconds is reported as unfinished. These scripted runs test reachability. They offer no owner approval of difficulty or enjoyment.

The protected flight trial records the initial state and all 1,007 steps of a steering, rolling, braking, levelling and burner manoeuvre at each regional start. Its SHA-256 covers tick, position, quaternion, control axes, speed, throttle, fuel, boost and overheat. The domain excludes damage and mission state, which may change under different engagement rules. Claims are limited to the declared runtime and input traces.

The corpus exercises 1,000 seeds, each with a one-second flight, fresh restart and second flight. Free Flight starts, Arcade stages, Dogfight and Convoy Defence rotate. Each restart compares the initial and final state digest and the timed event stream. Immutable world geometry is represented by site identities and solid count. The existing terrain corpus covers terrain generation independently. The Warzone endurance pilot spends 72,000 ticks flying, relaunching in the next region on loss. It checks live actors, retained records, supplies, projectiles and pending blasts on every tick. The counts measure simulation storage. They do not measure browser heap, GPU allocations or continuous survival for ten minutes.
