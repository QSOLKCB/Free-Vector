# Free-Vector v0.8.0 · The Spectacle

**Draft for owner review.** The [accepted baseline](../evidence/fv-008/baseline.json) is Corporate Sovereignty from PR #19. Separate approval is still required for this candidate, merge, tag, publication and starting FV-009.

## What to try

Open **Showcase** at the title screen. The ten scripted flights use temporary pilots. Playing or repeating them cannot award credits, equipment, discoveries, reputation or campaign progress.

| Flight | What to check |
| --- | --- |
| First light and The storm front | Follow the ridgeline and cloud layers. Compare the same route on Retro, Classic, High and Ultra. |
| Night shift and Knifepoint | Listen for enclosed machinery and the change to mining cues. Follow individual chips and the returning collector. |
| Deck watch and First contact | Check that the launch opening remains clear. Compare a shield hit with a fighter breakup. |
| The outer line | Watch the Dreadstar vent along its hull. Check that fragments and light leave targets readable. |
| Beacon Nine and Between stars | Follow the physical apertures. Repeat with **Reduce motion and flashes** enabled. |
| A signal in Veil | Distinguish survey and docking cues against the regional sky. |

Use **Escape** to pause. In **Settings → Display**, try disabling **Impact shake**, lowering **Render scale** or turning off **Particles**. In **Audio**, lower **Engines**, compare positional sound and room reflections, then switch off **Adaptive score** or set **Music** to zero. Effects in vacuum represent shipboard cues. The listener stays with the pilot when changing views.

For a hands-on check, launch a familiar Free Flight or Fleet Academy exercise. Test camera changes, targeting and recovery. Export a Logbook backup before moving an existing captain to another browser or location. This presentation update requires no new career registration. [Earlier saves](CAREER-COMPATIBILITY.md) · [Controller reference](CONTROLLERS.md) · [Flight timings](SPECTACLE-SHOWCASE.md)

## Evidence and limitations

- Extract `Free-Vector-v0.8.0-Offline.zip` and open `Free-Vector/index.html` with WebGL 2. Verify the companion `.zip.sha256` before use. All runtime graphics and synthesized sounds are local.
- Compare the exact commit, tree, ZIP SHA-256 and evidence digest in `FV-008-Review.json` and `FV-008-Reproduction.json`. Keep the review bundle `FV-008-Review.zip` separate from the playable archive. [Build and verify](../GETTING_STARTED.md#verify-and-build)
- The [display and audio guide](SPECTACLE.md) and [design study](SPECTACLE-VISUAL-DESIGN.md) explain the rendering choices. [Ship details](SPECTACLE-SHIPS.md), [environments](SPECTACLE-ENVIRONMENTS.md) and [destruction](SPECTACLE-DESTRUCTION.md) describe the resource ceilings. Crowded views can omit lower-priority decoration.
- Compare [simulation results throughout each seeded history](SPECTACLE-INVARIANT.md). Frame delivery, sound quality, motion comfort and hardware compatibility need separate observations. The earlier [1.195 FPS High SwiftShader failure](../evidence/fv-007/candidate-1080.json) stands. See [performance notes](PERFORMANCE.md) for the software comparison procedure. Dedicated GPU, physical controller and hardware endurance qualification remain open.

When reporting a problem, include the archive digest, browser, device, graphics settings, scene, relevant moment and whether the issue repeats with reduced motion.
