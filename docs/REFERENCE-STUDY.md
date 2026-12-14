# Reference study · First Flight

A useful test for Free-Vector is what happens **after a miss**. The ground should keep moving, the missed target should pass out of sight, and the pilot should be able to find it again and choose a better approach. This single manoeuvre exercises steering, speed, scale, navigation and the visibility of damage.

## Scope and evidence

**Played in Cloud Browser.** The [DOS Games Archive shareware build](https://www.dosgamesarchive.com/play/terminal-velocity) reached Ymir, stage 1-1, on Normal. The target distance fell from 220 to 183 in the game's own display units. A short right turn tilted the horizon steeply and changed the bearing on the circular upper-right radar. The upper instrument strip showed PAC with infinite ammunition. Green ground rushed past beneath pink haze, with the distant mountains still visible. The strongest speed cue was the difference between the motion of nearby ground and the slow drift of the skyline.

**Documentary checks.** Cloud Browser also opened the Fury³ manual, the 1996 Irish Times review and Ziggurat's 2023 material. The research included published gameplay screenshots and recording notes. The YouTube player stalled at 0:00, so playback could not be verified. The other three games were not played in this investigation. No commercial game files were imported.

The sources below inform gameplay decisions. All game art, names of in-world objects, terrain, sound design and code in Free-Vector must have independent origins. These links are for research and are never required at runtime.

## Terminal Velocity · DOS, 1995

[Scott Wolf’s October 1995 PC Gamer review][wolf] describes short briefings, a handful of essential commands and room to leave the mission route without a time limit. Flying below the clouds gives nearby hills and valley walls a high apparent speed. Climbing through the cloud layer reveals more of the route. An asteroid, a ship, cities and underground passages change what a pilot can see and how soon they have to turn. In open sky a missed attack allows a wide second pass. In a tunnel, bends, obstacles, other craft and optional pickups compete for the same small opening. [A later illustrated account][dos] describes both the compass changing after a target falls and the appeal of detouring through tunnels.

- **Steering.** The [shareware description][demo] documents continuous forward travel and adjustable speed. Pitch takes the nose through a climb or dive. Turning changes the next approach quickly. Banking changes the horizon. The period review and [later publisher account][launch] support loops and rolls, but do not establish independent original yaw and roll rates or a specific control law. Free-Vector chooses three independent local axes, with no stall or long sideways drift.
- **Speed.** [TASVideos’ community measurements][tas] report a roughly 4× ratio between maximum and minimum throttle, faster motion at lower altitude, a roughly 3× boost and about 20 seconds of boost per pickup. These ratios carry no calibration in metres per second. No trustworthy absolute minimum or maximum in physical units was established. Free-Vector's [flight model](FLIGHT-MODEL.md) owns its speed range and acceleration. Low passes should feel fast through parallax, without needing a hidden altitude multiplier.
- **Readability.** The [DOS combat screenshot][dos] places short weapon, ammunition, distance and navigation readouts at the top with a separate circular locator. A flash near the centre can fill much of the view. Keep a stable aim point, place routine values near the edges, and reserve hit confirmation for damage accepted by simulation.
- **Mission loop.** Airborne and surface threats distract from designated targets. The [original game recording notes][tvvideo] distinguish checkpoints, tunnels, destruction tasks and an extraction point. An unlimited basic shot keeps another pass possible after finite pickups run out. [TASVideos][tas] reports that a tunnel can skip objectives in the original game. Future campaign transitions here must preserve objective state.
- **Sound.** The [Video Game Music Preservation Foundation][vgm] identifies Kyle Richards and tracker modules for the DOS music. A short rhythmic pattern can carry a quiet traverse. The pilot still needs to hear changes in engine pitch and separate a trigger sound from the impact that arrives later.

## Terminal Velocity · Boosted Edition, 2023

[Ziggurat’s launch notes][launch] describe low inertia, rolls, banking and loops. Its [console announcement][console] emphasises widescreen presentation, frame rate and analogue input. [WayTooManyGames’ chamber screenshot][chamber] shows the objective and range separated across the top, with the next location visible as the boss encounter ends. Bright bands along the chamber give a sense of distance even without an outdoor horizon.

[Tyler Wilde's PC account][wilde] reports difficulty finding a usable mouse sensitivity and bouncing off an exit mistaken for an entrance. Both make useful design tests. Can a pilot make a small adjustment and then turn back through 180 degrees using the same sensitivity? Will a future tunnel advertise its travel direction from far enough away to correct course?

## Fury³ · Windows, 1995

The [Microsoft manual][manual], particularly *Locating targets and checkpoints*, *Instrument Display* and *Customizing the display*, shows how a compass can do more than a flat radar plot. Colour distinguishes air, ground, tunnels and pickups. Plus and minus marks convey relative height. Range confirms whether the pilot is closing. An overhead map pauses the action. Pilots can cycle instrument coverage separately from cockpit, chase and outside cameras.

The manual also distinguishes regenerating energy equipment from scarce ordnance. Flying through caches recovers resources or upgrades. The resulting choice is whether to turn away from an objective to collect an item. [Hugo Foster's GameSpot review][foster] praises the sensation of skimming the ground and bursting through clouds, but finds similar encounters repetitive. Give the landscape recognisable turns and landmarks before increasing its size.

## Hellbender · Windows, 1996

[Garrett Rowe's October 1996 review][rowe] describes spoken status cues, attacks from several directions and the value of being able to glance at speed, shields and equipment. The [instrument screenshot][hbimg] puts blue displays across the lower edge with a prominent locator on the right. [Microsoft KB Q158374][views] documents different sight lines in cockpit and chase modes. Changes of view should preserve the pilot's ability to tell where a shot will go.

[The mission guide][guide] describes checkpoints, guards, switches and side passages. These suggest a way to make later underground objectives distinct from open-air practice. The [original Windows readme][readme] recommends scaling resolution, shadows, texture detail and debris for slower machines. In Free-Vector these presentation choices must leave the flight path and collision surface intact.

## Recording and measurement limits

The recording descriptions provide context, including [Major Thriftwood's DOS recording][tvvideo], [StalwartUK's Fury³ trial][fvideo] and [The Rarest Gamer's Hellbender trial][hvideo]. The Fury³ uploader specifically flags audio sync problems. [Pixelmusement’s test notes][adg] report that leaving tunnels can repeatedly change target health on higher difficulties. A future regression test should fly out and back twice and compare the surviving targets' health against an uninterrupted run. No timing, latency, frame rate or distance was derived from these recordings.

## Owner playtest

1. Fly low at cruise, accelerate and boost along the same valley. Check whether an approaching ridge remains legible throughout.
2. Let a target pass behind, roll and climb, then use the direction cue to reacquire it. Try again in the other camera.
3. Fire just outside the target and then directly at it. Compare the muzzle sound, impacts, damage and objective count.
4. Repeat with reduced graphics. Look for differences in steering, terrain contact and useful warning time.

[demo]: https://www.dosgamesarchive.com/download/terminal-velocity
[wolf]: https://www.pcgamer.com/terminal-velocity-review-october-1995-us-edition/
[dos]: https://www.rfgeneration.com/blogs/wilbdil52/Dust-Off-Your-DOSBox-and-Play-Terminal-Velocity-2930.php
[tas]: https://tasvideos.org/GameResources/DOS/TerminalVelocity
[vgm]: https://vgmpf.com/Wiki/index.php/Terminal_Velocity_%28DOS%29
[launch]: https://www.ziggurat.games/news/tvbe-available-now
[console]: https://www.ziggurat.games/news/its-time-to-fly-terminal-velocity-tm-boosted-edition-is-coming-to-consoles
[chamber]: https://waytoomany.games/2023/06/07/review-terminal-velocity-boosted-edition/
[wilde]: https://www.pcgamer.com/was-anyone-else-obsessed-with-terminal-velocity-in-the-90s-it-just-got-an-update/
[manual]: https://xbomber.com/Other/Games%20-%20Fury3/Manual%20-%20Fury3.pdf#page=6
[foster]: https://www.gamespot.com/reviews/fury-3-review/1900-2558719/
[rowe]: https://www.irishtimes.com/news/going-on-a-bender-1.97645
[hbimg]: https://www.old-games.com/download/8790/hellbender
[views]: https://jeffpar.github.io/kbarchive/kb/158/Q158374/
[guide]: https://gamefaqs.gamespot.com/pc/197538-hellbender/faqs/30581
[readme]: https://oldgamesdownload.com/readme/hellbender-windows-readme-english/
[tvvideo]: https://www.youtube.com/watch?v=ew5x7Bhxl5U
[fvideo]: https://www.youtube.com/watch?v=6_8tSpXLuK8
[hvideo]: https://www.youtube.com/watch?v=CIlchd2aGZ0
[adg]: https://www.youtube.com/watch?v=x2Bde0pBLLY

## FV-004 revisit · getting into the fight

I replayed the opening of the [DOS shareware game in Cloud Browser](https://www.dosgamesarchive.com/play/terminal-velocity). The path ran from Play Game through New Game, episode and difficulty selection, pilot details and a story sequence. The briefing then showed a planet and an animated preview of a scout with a short threat description. Advancing through the introduction led to a descent and uninterrupted forward flight.

In the opening pass on Normal, the distance readout fell from 205 through 105 to 45 in the game's own units. The radar grew from a sparse display to several nearby contacts. It could show a threat even with little in the central view. This is a short observation of the approach. It does not measure an original encounter rate, a complete level or a power-up collection.

The [shareware catalogue][demo] describes nine levels in the first episode and replenishment through ammunition and shield pickups. The [community route notes][tas] describe an optional detour for boost reserves in the second stage. These sources informed the choice to place useful supplies on an approach and make extra challenges optional. The title menu separates a short briefing for linked stages from a direct launch for quick play. Free-Vector has its own sequence, scoring, terrain, characters and radio score. No reference assets ship with the game.

## FV-004B · Altitude and velocity

The [DOS routing notes from TASVideos][tas] explicitly describe faster movement nearer the ground. Their throttle and boost comparisons concern different control settings. They do not give a table of velocity against height or identify whether the engine uses terrain clearance or a global elevation. The earlier shareware pass showed strong near-ground parallax, but it did not time identical routes at controlled heights. Parallax alone cannot measure a speed multiplier.

Free-Vector uses the qualitative relationship in a separately selected [Classic Atmospheric v1](ATMOSPHERE.md) profile. Terrain clearance rewards flying close to a canyon floor or a high ridge. A smooth curve, unchanged minimum and unchanged steering preserve room for manoeuvres. Our numerical limits are original and testable. The accepted fixed-speed profile remains the default. No original executable, game data or media enters the package.
