# Beneath the Surface

Your transponder has signed a raid order. A courier called Finch can put the same signature on a second document, a bill of sale for the crew.

Choose **Story** to fly [A Signal in the Rift](LIVING-WORLD.md#story--a-signal-in-the-rift). After rescuing Captain Mara and tracing the signal, choose **Continue · The Missing Manifest**. To start the new story directly, open **The Underworld → Story**. The four missions have separate briefings and debriefings. Each launches a fresh sortie. Every entrance, exit and return to atmospheric combat within a sortie uses continuous flight.

## Flight notes

- Follow the objective bearing. A waypoint you pinned yourself takes precedence over the suggested route. Slow down before making the sharp turns at junctions.
- A scan requires a close pass with a clear line to the named room centre. A security shutter needs a confirmed hit sequence. A portal objective requires crossing its opening in the named direction while that objective is active.
- For escort duty, keep the freighter within 2 km and in view. A freighter will wait if you stray. An ambush begins after eight seconds of covered transit. Get the transport to its actual destination and clear the assigned raiders. Losing the transport loses the mission.
- Subtitles carry the dialogue. The local radio sounds are cues. Watch for the objective changing even when dialogue is brief.

## The four flights

**I · The Missing Manifest** — Save Finch, escort the courier and follow the stolen tag down into the Great Rift. Enter Glasswing from the south. Disable the freight scanner, deal with its drone and sweep the freight exchange.

The next choice is made by flying. The default marker leads west to the freight sidings. Pass through the depot reader to **mask the witnesses** and defend the local relay. To **name the witnesses**, continue north to the transfer vault instead. A heavier flight will try to shut down the broadcast. The first successful read decides the response and the debriefing. Either way, retrieve the signature file in the west siding and leave through the relief portal. This choice belongs to the sortie and its checkpoint.

**II · Beneath the Surface** — Clear the Helix outer watch and enter from the south. Use Pulse on the shutter and centre the Kestrel through the moving lock. Break right to the prototype bays, evade the patrol and find the registry stack. Follow the test circuit into the Sentinel hall. Turn back towards the security intake, then take the western service passage. Clear its watch and pitch up the lift shaft to the classified archive.

**III · Negative Equity** — Descend from the classified archive through the assembly line. Break the enforcement circuit, trace the second book from the Sentinel hall to the stack and disable the machines that certify pilot signatures. Seal the launch queue in the prototype bays. Deal with the surviving flight and carry a verified cancellation back to the hall. The [Helix Sentinel](UNDERGROUND-COMBAT.md#the-two-vaults) contests the appeal. Take out its power feeds and reserve guard, finish the platform and sweep the terminal for the signing key.

**IV · The Price of Freedom** — Leave Helix through the north portal within 55 simulation seconds. Follow the lit line through the outflow lock. The exit clears the clock. It also puts Petrel on your scope. Defeat the response wing, cover Mara on the flight to Meridian, clear the ambush and break the blockade. Come within 620 m of Petrel’s final position with clear sight to complete the handoff. The last transmission is an offer to buy the claims.

See [CorpoWars continuity](CORPOWARS-CONTINUITY.md) for the source of the two registry references, the distinctions between Mara, Vale and the proposed CorpoWars courier, and what remains open for FV-007.

## Progress and recovery

The next unfinished mission earns Story progress. Launching another mission out of sequence puts it in **Practice**. The historical opening, Arcade, Instant Combat, Expeditions and Free Flight cannot complete these chapters. Abandoning a sortie leaves the last successfully saved checkpoint available.

The game attempts to save after each intermediate objective in a progressing chapter. Choose **Resume Story checkpoint** in The Underworld. Restoration replays recorded inputs, including waypoint changes, before resuming. A successful chapter replaces its save with a completion entry. You can review a completed chapter in Practice. There are no shared credits, inventory or campaign consequences.

Saves use the current browser’s local storage on this origin. Private browsing, storage limits and some browsers’ local file policies can prevent persistence. Moving the game, switching between a file and HTTP, or clearing site data can make an earlier save unavailable. A flight record allows up to 45 minutes and 60,000 input runs per sortie. If the recorder fills, continue playing or restart the chapter. The journal accepts saved strings shorter than four million characters when reopening. A save requires the matching ruleset and a reproducible checkpoint signature. A signature detects divergent playback but does not authenticate locally edited data.

## Reproduction and scope

Run `bun test tests/under-missions.test.js` to exercise checkpoint writes, restore a mid-flight checkpoint in each chapter and resume to the same final recording. The tests also fly the alternative witness route. The [mission rules](../src/under-missions.js) credit distinct leg, delivery, destruction and chapter events. An equivalent total cannot replace a missing target receipt.

The four chapters contain 41 objective steps. At seed 49619 the automated pilot took **55,137 ticks** over the default four flights, about **7 min 40 s** at 120 Hz. It uses precise target bearings, knows when to turn and spends no time reading briefings. This is a route qualification. Human completion time, difficulty, legibility and the **45–90 minute** design target require owner playtesting. No artificial hold time is added to extend a run.

### Retained counterexample · the Helix laboratory turn

The first version of the intake scan had a 90 m radius centred on the moving piston. The pilot followed the next bearing as soon as the scan registered, cutting right before the hull had cleared the lock. At the default profile and seed this passed. Applying the same input policy with **Classic Atmospheric** exposed three collisions. These were real structure impacts.

| Seed | Original impact tick | Corrected completion tick |
| --- | ---: | ---: |
| 1 | 4,135 | 16,147 |
| 17 | 4,142 | 15,947 |
| 4,294,967,295 | 4,171 | 16,182 |

The revised scan centre lies 156 m north of the piston. Contact occurs at least 66 m beyond the piston centre on the inbound lane. The leaves extend 25 m along that axis. The new bearing now appears after clearing the moving lock. The change affects the scanner and radio instruction only. The machines and handling retain their original parameters. The Classic Atmospheric regression in `tests/under-missions.test.js` uses the manual steering policy from `scripts/deep-replay.js` to fly all three cases through mission completion.
