# Flight references for the Underworld

A fast corridor poses a different question from a large chamber. In the corridor a pilot must be able to spot a safe gap before reaching it. In a chamber the pilot needs enough space to turn, reacquire a target and find the way out. The most useful test is to fly the same junction twice, first while exploring and then under an escape alarm.

## Hands-on investigation · 14 December 2026

I flew the [DOS shareware build of Terminal Velocity](https://www.dosgamesarchive.com/play/terminal-velocity) in Cloud Browser. On Ymir the sector display wrapped through 255 to 0. I used the archive's invulnerability option during the search. The first pass through sector 27,13 took me above a narrow cleft with a small dark opening below the reticle. On another low approach a yellow contact coincided with a round, grey structure down in the valley. A ridge could fill the screen before the next heading correction. I did not establish successful tube entry or exit in this run. In particular, this flight supplies no direct measurement of underground steering or speed. Knowing the coordinates is not enough. A distant approach cue should describe the direction of entry as well as the place.

For direct enclosed flight I used the [Descent II interactive demo](https://www.dosgamesarchive.com/play/descent-ii), level 1, Ahayweh Gate, on Trainee with the WASD pilot. Flying forward from the initial chamber brought a pair of vertical dividers into view. Rectangular ceiling lights and red wall bands made the floor and direction of travel readable. Tab showed a wireframe with side branches and a distinct player arrow. A grey panel between two white light strips opened on the firing pass. I flew through it over a bright orange channel between dark rock walls and checked the map again. It showed an elongated chamber, the threshold behind and passages on both sides. The bright floor made depth easy to judge even when it was impossible to see outside. This informed the idea of giving the route, floor and danger different lighting cues.

The other four titles below were not played during this investigation. No historical game material was captured for distribution.

## Historical evidence

These are documentary observations. They do not count as hands-on play. The games, maps, recordings and third-party implementations remain outside Free-Vector.

### Terminal Velocity (1995)

[Scott Wolf’s 1995 review](https://www.pcgamer.com/terminal-velocity-review-october-1995-us-edition/) places tunnels alongside very different outdoor spaces. The [X-Bomber mission guide](https://xbomber.com/?dir=Other/Games+-+Fury3/Guide+-+Terminal+Velocity) reports that the first Ymir tunnel became an objective in v1.1. In v1.1 and v1.2 its reported entry is at map coordinates (27, 13). The long optional second tunnel rewards boost use. The third mission has a chamber with shield generators, a central opponent and three escape routes that open after the fight. Later stages mix one-way and reversible tunnels, hazards spanning the opening, underground supplies, enemies and routes linking several rooms. A compass bearing to a distant goal alone gives little warning about the next bend.

[TASVideos route notes](https://tasvideos.org/GameResources/DOS/TerminalVelocity) report a repeatable supply detour and the ability to bypass earlier objectives via a mandatory entrance. [Community tests of the tunnel transition](https://www.speedrun.com/fury3/guides/7jm7l) describe rejected oblique approaches and repeat triggers. These reports suggest two useful regression cases. Fly in through an exit before completing the briefing goals. Reverse across the same boundary repeatedly after collecting a supply. Check the actual objective ledger and resources in both cases.

### Terminal Velocity: Boosted Edition (2023)

[PC Gamer](https://www.pcgamer.com/was-anyone-else-obsessed-with-terminal-velocity-in-the-90s-it-just-got-an-update/) reports a misleading approach to a one-way exit. [Big Boss Battle](https://bigbossbattle.com/terminal-velocity-boosted-edition-review/) describes dark, tight passages, high boost speed, wall strikes and pickups. [Hey Poor Player](https://www.heypoorplayer.com/2023/03/31/terminal-velocity-boosted-edition-review-pc/) describes timing acceleration around machinery and electrical hazards, then making turning attacks in a large enclosed room. [Player2](https://www.player2.net.au/2023/06/terminal-velocity-boosted-edition-review-stuck-in-the-past/) reports music interruptions around transitions. These are accounts of the reissue. They do not independently establish DOS engine behaviour.

### Fury³ (1995) and Hellbender (1996)

The [Microsoft manual](https://xbomber.com/Other/Games%20-%20Fury3/Manual%20-%20Fury3.pdf#page=7) assigns yellow compass markers to tunnels and warns that saving is unavailable inside. The [Fury³ mission guide](https://xbomber.com/?dir=Other/Games+-+Fury3/Guide+-+Fury3) describes two branches that converge on one room, a passage that loops back and an opening in the floor leading to the next encounter. A pilot looking exclusively at the horizon could miss the route entirely. The [Hellbender manual](https://xbomber.com/Other/Games%20-%20Fury3/Manual%20-%20Hellbender.pdf#page=6) explicitly includes tunnels and chambers on the map. [kschang77’s walkthrough](https://gamefaqs.gamespot.com/pc/197538-hellbender/faqs/30581) describes defenders in passages, side branches, switches and remotely opened barriers. A door’s changed state needs to be legible even to a pilot who operated its control from another room.

### Descent (1995) and Descent II (1996)

The [Descent manual](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/273570/manuals/manual.pdf?t=1762282465) documents independent sliding, a spatial automap, locked and hidden doors, and an emergency route linked to reactor state. The [Descent II manual](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/273580/manuals/manual.pdf?t=1762282569#page=24) distinguishes optional alignment from a guide that can find a key, a reactor or an exit. Its [Main Reactor section](https://www.gamesdatabase.org/Media/SYSTEM/Microsoft_DOS/Manual/formated/Descent_II.pdf#page=33) explains how damage opens the emergency door and starts a limited escape period. The destruction event changes where it is possible to go. The pilot still has to get there. Free-Vector retains continuous forward cruise, so a junction needs room to manoeuvre without stopping or sliding sideways.

## What a ceiling can establish

[Reyna’s cave investigation](https://vixels.tech/posts/2025/05/26/2-caves) reports a mirrored heightfield for boss chambers and a separate group of texture tiles ten columns away that supplies ceiling markings and lights. The [X-Bomber guide](https://xbomber.com/?dir=Other/Games+-+Fury3/Guide+-+Terminal+Velocity) independently reports recurring room coordinates. A local ceiling represented in level data is plausible. Neither observation establishes that these rooms occupy the physically corresponding space below a surface entrance or that the player traverses an uninterrupted collision mesh.

The [follow-up investigation](https://vixels.tech/posts/2025/10/05/5-integrating-tunnels) distinguishes tunnel resources from cave surfaces. It describes a modern project that realigns a tunnel with a visible opening and relocates the pilot. The author’s account of a pause in the original game is an observation. Which level data the original unloaded remains conjecture. These sources do not establish the original steering algorithm, an automatic centring gain, tunnel dimensions in metres or velocities in metres per second. A visually smooth transition alone cannot resolve any of those questions.

## Design and verification

- Check both approaches at cruise and boost. Measure available reaction time from the distance at which a hazard becomes readable divided by closing speed. At Free-Vector’s 800 m/s ceiling, 400 m provides only 0.5 s before contact. This is a design calculation, not a historical measurement.
- Make the next physical opening visible through repeated edge lights and a vertical cue. Keep manual control available independently of alignment assistance. Preserve the pilot’s speed and flight state across the threshold.
- Distinguish collision, visual occlusion and progression in tests. Verify a shot across an opening, a blocked shot beside it, a turnaround at a junction and an extraction with prerequisites missing. Replay the entire escape through the physical exit.
