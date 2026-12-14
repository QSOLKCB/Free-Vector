# Hostile Skies · The Living World

## A quick way into a fight

Choose **Instant Combat → Dogfight**. The Kestrel launches north over the river. Two Razors come towards you. Press Space, follow the first fighter through its break and watch the next bearing. Hold the sight steady until a Hunter locks and fire the secondary trigger with F. A blue contact is friendly.

| Quick play | Objective |
| --- | --- |
| Dogfight | Intercept two Razors in the Great Rift. |
| Survival | Down two scouts, face a mixed wing, then survive two Anvils and a Razor. The three waves share one hull and start with limited stores. |
| Convoy Defence | Protect Orchid on the approach to Meridian. You can win by keeping the ship alive to the arrival boundary. |
| Ground Assault | Destroy all three armed installations including the mine, then check for any surviving fighters. The two flux cells are optional. |
| Fleet Battle | Join three Union Skuas against six Dominion craft in two flights over the Iron Plateau. Friendly kills count towards the shared objective. |
| Canyon Pursuit | Two runners follow successive bends in the Rift. Destroy both before either reaches the exit. |
| Guardian Encounter | The Warden closes at half strength and calls in a guard flight. Destroy Warden IX and every deployed guard, including reinforcements. |
| Custom Battle | Choose a departure and rules, then take off. A wingmate's kill counts for team victory. |

Custom Battle accepts all five regions, zero to five friendly fighters and one to eight opponents. Pick a mixed wing or one of the four hostile families. Frontier, Hostile and Warzone change the engagement range and attack cadence. Choose Pulse, standard through Hunter, or all seven slots. Finite stores start at 25%, 50% or 100% of capacity, rounded up. Pulse is unlimited. Clear all opponents, reach three team kills (or the size of a smaller wing), or stay alive until the 30, 60, 120 or 180 second timer expires. Survival by time dispatches fresh wings after a clear if at least four seconds remain.

## Arcade · a five-stage run

| Stage | Required action | Optional 750 points |
| --- | --- | --- |
| I · First Contact | Catch two Wisps above the river | Finish within 20 seconds |
| II · Iron Hammer | Destroy three armed sites and both defending fighters | Finish with full hull |
| III · Firestorm | Bring down two Anvils and their Wisp escort | Finish within 35 seconds |
| IV · The Siege | Help the Union clear two wings | All three Skuas survive |
| V · The Guardian | Destroy Warden IX and clear both the original guard and any relief flight | Leave the Singularity Cannon unused |

A personal kill scores 150 for a Wisp, 250 for a Razor, 450 for an Anvil, 1,500 for a Warden and 300 for other destroyed targets. The clear award is 500 times the stage number. Time bonuses use the last required destruction tick. Stay alive for another 85 ticks to clear the stage. Recover a weapon and shields on the initial approach. Salvage drops during battle. Each new stage issues fresh stores.

The HUD counts remaining objectives in the defended stages. Reinforcements join that count only when they arrive. A shot by a Union ally can clear a defender. Aircraft remain active outside the field of view. Use the marked bearing to find the next one. A sector stays open while a live defender remains, including during the short delay after the final hit.

**Next** carries the completed total. **Replay stage** restores its starting score. Leaving for the menu ends the run. A new best at a stage clear updates the local browser record. If storage is unavailable the game remembers it for the session. There is no global leaderboard or score input to the economy.

## Story · A Signal in the Rift

Captain Mara flies the Union freighter Petrel. Kite leads the local patrol. Vale handles traffic at the far end of the canyon. You have their channel on a routine northbound flight. Read the full subtitles along the bottom of the screen. The synthesised calls are short versions of the transmission.

Save Petrel before the raiders destroy it. The transport holds for clearance, then heads for a Union buoy. Stay close or Petrel will wait for you. The channel needs four cumulative seconds during transit within 1.7 km with clear line of sight and a live arrival. If you overshoot the handover, return to the transport at the buoy to receive the signal. Follow the next marker to its source. An attack on the Relay in a different mode cannot change this story.

Destroy the Reach transmitter and clear the defending interceptor to uncover the intercepted message. There is no campaign save, economy or required completion of another mode. Relaunch Story to play again.

## How the world responds

The [director](../src/director.js) launches a forward flight and a separate pair already on opposing courses. Those ships fire on each other without input from the player. Every simulated aircraft runs the same collision and damage rules in or out of camera view. Purely decorative title traffic stops at launch.

| Region | Activity |
| --- | --- |
| Great Rift | Raiders, escorts and wide flanking approaches to the canyon |
| Iron Plateau | Scrambles near industrial sites, ore tenders and squadron battles |
| Ashlands | Heavy leads, defended generators and volcanic ridges that interrupt sight |
| Glass Desert | Fast interceptions and salvage runs around remote sites |
| Verdant Basin | Mail flights and escorted traffic, with raids along the approaches |

Dispatch opportunities normally recur after 15, 10 or 7 simulated seconds on Frontier, Hostile or Warzone. Pressure and damage can postpone the next dispatch and bring support or a shield pickup instead. A nearby settlement, the regional rotation, requests for support and periodic Warden visits influence the assignment. The approach follows the pilot’s bearing, aims farther ahead at speed and shortens or lifts around terrain. A dispatch is an opportunity. It cannot guarantee a clear shot through a ridge. See [the measured gaps](PACING.md).

The six visible slots for scheduled freight use the original [analytic timetable](FREIGHT.md). These civilian services continue independent of view. The extra transports involved in raids and rescue missions have their own identities, shields and hulls. Their cargo is local to this flight. A departure beyond the simulation radius retires an encounter permanently. There is no unseen economic settlement, abstract damage or remote kill credit. Only the scheduled timetable represents distant traffic analytically.

**Peaceful** keeps the quiet FV-002 flight. **Traffic → FV-003 patrols** launches the previous encounters. All earlier operations remain in **Expeditions → Combat operations**. See [Squadrons](SQUADRON.md) for behaviour and [Invariants](INVARIANTS.md) for the tests.
