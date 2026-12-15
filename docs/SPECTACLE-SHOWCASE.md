# The Spectacle • flight plans

Choose a scene in the showcase to watch a short scripted flight. Every scene starts at tick zero. You can try a different display profile and replay the same encounter. No save slot, vessel purchase or campaign activation is required.

## What to watch for

These observations use seed 49619. Divide ticks by 120 for simulated seconds. Slow rendering can make a replay take longer in real time.

| Scene | Useful tick | Landmark |
| --- | ---: | --- |
| First light | 540 | Cinder Reach, low over the Great Rift |
| The storm front | 1216 | Cloud deck over the Ashlands |
| Night shift | 1260 | Industrial interior after crossing the portal at 687 |
| Knifepoint | 332 | A collector approaches the loose crystals cut at 304 |
| Deck watch | 1140 | The Shrike has turned to watch a fighter leave Dawn Ark at 977 |
| First contact | 65 and 150 | A shield takes fire at 55. The fighter breaks up at 126 |
| The outer line | 615 and 884 | The Resolute engages a Dreadstar. The battleship is destroyed at 858 |
| Beacon Nine | 4530 | Final approach from Cinder Reach, followed by docking at 4695 |
| Between stars | 1450 and 2028 | Reach gate approach, admission at 1938 and arrival at Lyra at 2118 |
| A signal in Veil | 2960 | Lyra to Veil, survey at 3113 and docking at Vault Array at 4958 |

## Safety and reproducibility

The ten routes in [showcase.js](../src/showcase.js) supply commands to existing free flight, Underworld, career flight practice, fleet exercise and jump routines. The miner starts stationary 350 metres from a generated asteroid face with a temporary cutter and collector. The pilot must scan the face, supply cutter energy and recover each loose batch. The battleship receives damage from actual shots. The jump uses a physical approach and the regular admission checks.

The showcase never opens a saved captain or submits a settlement. A simulated scan, salvage report, cargo pickup or terminal docking event belongs to that run alone. Replaying starts from a fresh launch. The additional camera comparisons cover every established planetary sky, Midnight Watch over Noctis and the first Corporate Sovereignty operation. This last flight uses the original practice vessel, fixed mission seed and archive rules. It cannot produce a campaign proof.

Developers can call `createShowcase(id, seed)`, then `step()` once per tick while `done` is false. Read `state.events` after each step before advancing again. Passing an explicit command overrides that tick's plan. The `kind` field selects the surface, fleet or jump renderer. The archive also exposes `sortie` and `operation` for campaign instruments. `CAPTURES` declares named exposures, including multiple frames from the same encounter. After reaching the requested tick, use the game's drawing functions with camera shake off and time derived from the tick. Use the same commands when comparing builds. Different seeds may change combat outcomes and exposure times.

Run the route and custody checks with `bun test tests/showcase.test.js`.

## Compare the actual renderers

Open `captures/index.html` from the extracted review folder. Select a scene and drag the divider across the image. The left side shows Corporate Sovereignty and the right side shows The Spectacle. The FV-007 and FV-008 buttons fill the frame with one build. Keyboard users can focus the slider and press the arrow keys. Select High for all 22 exposures. Retro, Classic and Ultra each repeat the same four scenes covering sunrise, extraction, battleship destruction and jump transit.

To reproduce the comparison from a checkout with the merge commit available locally, run the following from the repository root. Point `--chromium` at the browser executable if it is outside the search path. The Python environment needs Playwright.

```sh
uv run python scripts/capture_spectacle.py --output dist/captures
```

The runner stages the FV-007 merge at `f088f9fd1d4b9cadd5f44cdbd767056d4b641006` from Git and the current local runtime in separate temporary directories. Both load the same flight plans and camera harness. A local HTTP server supplies each build's original rendering modules, instruments and styles. The driver calls the event handlers on each tick, draws a single requested frame with a 62° base field of view and captures the composited viewport in Chromium. Camera shake is off. Motion, particles and effects remain on subject to the chosen profile. Both sides use a 1152 × 648 viewport at device scale 1. The render buffer follows the normal profile cap. The browser encodes JPEGs at quality 76.

`captures.json` records the source and harness digests, renderer, camera, tick, pose, observations, settings, image hashes, draw calls, triangles, drawing buffers and available memory counters. A mismatch of poses, recorded events, settings or drawing buffer fails the comparison. The High frames must include active fighter, capital, shield and extraction effects at the selected ticks. The single-frame draw measurement may include initial shader compilation. Use the separate benchmark for sustained frame rates and the offline smoke report for the packaged game.

For a quick diagnostic subset add `--tier high --only combat destruction shield mining`. Subset receipts carry `fullMatrix=false`.

### Retained diagnostic finding

An early diagnostic incorrectly expected every frame to change. Two exposures failed that assumption. Retro uses the original sky and no finishing pass. At these ticks there is no cockpit warning or active impact to distinguish the images. Both builds produced the same JPEG on the same SwiftShader host. They now serve as positive preservation checks. The other 32 pairs must show a visible file difference. Reproduce these observations with the same browser build and `--tier retro --only sunrise jump`.

| Frame | Tick | SHA-256 of both diagnostic images |
| --- | ---: | --- |
| retro/sunrise | 540 | `703dd8139644615402599a79537f4f8bea8856a7a7866c449217b4d10a7dae26` |
| retro/jump | 2028 | `160e170022b1c1e3122d92b7790b728c8bc4cec213a142f4039364b470f8375b` |
