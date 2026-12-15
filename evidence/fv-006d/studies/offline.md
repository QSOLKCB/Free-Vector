# Industrial gameplay and collection study

The requested historical revision and the observed upstream HEAD of [QSOLKCB/OFFLINE-GAMES](https://github.com/QSOLKCB/OFFLINE-GAMES/tree/2ccc87108316327ff19b622d62952114d555aee7) coincide. The [source ledger](offline.json) identifies the commit, tree, Git blobs, byte lengths and SHA-256 values for both games and the [offline guide](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/HOW_TO_MAKE_OFFLINE_GAMES.md). The root licence is Apache-2.0. The root and per-game notices credit QSOL-IMC, identify original assets and specify the local VANILLAJS dependencies. No donor file, library or model is added to the game.

## Recognise, extract, recover, sell

- **IRONWAKE** uses a deterministic field scatter, separate rich-rock rendering and a recognisable crate. In `js/sim/world.js` line 69, small rocks can break and larger ones remain inert. Lines 477–489 replace each broken solid with randomly selected commodity bundles, with a crystal chance in rich fields. Lines 562–578 accelerate nearby bundles towards the moving hull and check available capacity before awarding a pickup. Its simulation test at line 206 checks the break, drift and pickup loop. Reuse the visible rich material, separation between cutting and retrieval, and short-range moving pickup. Keep the original Free-Vector belt boxes even at zero reserve. The deposit belongs to the career, independently of the displayed mesh. Use three-dimensional obstruction, suitable tools and integer units. Dropping random quantities on destruction and reconstructing the field at departure would bypass depletion.
- The same game's `data.js` separates hull capacities, NPC haulers, freely traded ore and special found material. The player hulls trade speed and turning authority for 24–110 cargo spaces. Haulers participate in finite incidents governed by `encounters.js`, including a recovery delay. The port table gives different producers and buyers. `player.js` counts booked freight against the hold, rejects overloaded ship changes and applies purchase and sale prices to the captain. Use a deliberate payload versus agility choice and location-dependent margins. A price multiplier alone supplies no finite station treasury, reserve balance, refinery queue or manufacturing recipe. Keep Free-Vector's settlement and ownership rules, including Longhaul's local licence. IRONWAKE mining uses the ordinary combat action. Add a separately armed industrial action here.
- **VAGRANT STARS** generates three-dimensional rock positions in `models.js` line 391. `world.js` lines 111–119 exclude port and lane approaches. Its tests cover those exclusions, hull switches, cargo, payment and booked freight. The early raw-ore source, distant shipyard demand, independent trading, salvage and intermittent encounters in `data.js`, `player.js` and `encounters.js` provide progression without requiring story missions. Adapt close-range collection from `world.js` lines 656–684 and preserve open corridors. Keep the original seeded Free-Vector layout and full compound geometry. A broad enclosing collider or a timed pickup expiry cannot decide line of sight or resource ownership.

## Why capacity needs a new rule

[The probe](pickup.js) places a three-unit test bundle in pickup range in each donor's actual quiet simulation. The one-tick [results](pickup.json) agree for both games.

| Free spaces | Credited | Loose afterwards | Missing from these two accounts |
| ---: | ---: | ---: | ---: |
| 0 | 0 | 3 | 0 |
| 1 | 1 | 0 | 2 |
| 3 | 3 | 0 | 0 |

The one-space case demonstrates a transfer incompatible with the planned finite accounting boundary. A partial pickup retires the whole bundle. Free-Vector must instead preserve the remainder, transfer complete atomic lots, or post an explicit loss. These donor probes are separate from Free-Vector qualification. Reproduce from the pinned OFFLINE-GAMES working directory using Bun 1.4.5 with `bun /path/to/pickup.js`.

## Integration boundaries

The guide separates controls, fixed simulation, events, presentation and portable dock checkpoints. Follow those boundaries at Free-Vector's 120 Hz. Keep graphics quality and procedural cosmetic changes outside authoritative resource generation. Reuse the offline package and locally vendored renderer. The donor site builder, service worker, 60 Hz test step and single mutable captain are outside this integration.
