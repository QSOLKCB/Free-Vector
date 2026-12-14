# FV-006 technology review

Read-only inspection of QSOLKCB main heads on 15 December 2026 (Adelaide). These are design references. This investigation introduced no dependencies, copied code or assets. Retain existing Free-Vector attributions.

| Repository | Commit |
|---|---|
| OFFLINE-GAMES | `2ccc87108316327ff19b622d62952114d555aee7` |
| GALAXY | `f219bb427b3a9b0c93900169d903f48f410ae67a` |
| FOUNDRY | `366eeb755ec2dfcaad4fa8af287f48352a447064` |
| VANILLAJS | `a44fba969df9af058d778e92fea87824ffb574f8` |
| OPT | `90ac117a0cf9473b48f8a045bdb02fffce5941c8` |
| INVARIANT | `47bec78c46485f98d6b247fa60fce4bb32fc8555` |
| 4XGames | `214827c22daa06b223386990ddd6885d9c22c342` |

## Transfer decisions

- **OFFLINE-GAMES guide**. Reviewed the versioned source of the [development guide](https://qsolkcb.github.io/OFFLINE-GAMES/HOW_TO_MAKE_OFFLINE_GAMES.md) included by `scripts/site.mjs`. The live Pages copy was unavailable for independent comparison. Keep a complete local build, separate simulation and presentation, use the same menu actions for all input devices and qualify a return voyage with export and restore in the extracted build.
- **VAGRANT_STARS**. The local map and system graph have separate coordinate spaces. The HUD highlights the current location, previously visited nodes, danger and the active route. Adopt that distinction for local ports versus paid carrier destinations. `routeBetween` minimises gate count, so it cannot quote a cheapest fare. Its gate entry and space-sector switching provide no finite settlement contract. Keep gates, 3D orbital approaches and the 600 m spatial hash as future Ascension references. Bounded patrol opportunities and hazard checks are useful precedents. Preserve the existing Free-Vector encounter director.
- **IRONWAKE**. Station-specific supply and demand plus a seeded market day give legible trading opportunities. Avoid its reliance on station array order for event identity. Key economic activity by stable world, port and recorded commercial tick. In both games `stocks` is an availability predicate. Prices and affordability alone cannot settle inventory, freight, escrow or treasuries. Reuse Free-Vector's journal and station controls. The shared baked planet surfaces suit distant previews only. Their sphere textures provide no navigable collision data.
- **INVARIANT**. Use INV-012 as an accounting contract. For each good count station, personal, sealed and in-transit units exactly once. Opening units plus recorded production less consumption and destruction must explain closing units. Account separately for currency including initial endowments. A repeated balanced transfer can satisfy conservation twice. Independently check revision, payload identity, ownership, source and destination, admitted quantity, fee, unique receipt and replay of a retry. For synchronous travel keep cargo on the active vessel and commit its location and payment together.
- **4XGames**. Its separation of content, integer campaign turns and system membership suits unloaded worlds. Reuse the idea of a deterministic commercial step. Its planet identities derive from map order and planets per system, unsuitable for a persistent pre-existing fleet. Use immutable station keys with an explicit Cinder mapping.
- **VANILLAJS**. Its bounded heightfield shares Free-Vector's triangular diagonal. Arithmetic ordering differs under binary floating point. Preserve the game's own knot, sweep and interior cutout rules. Its planar navigation grid cannot certify volumetric atmosphere or cave routes. Retained visibility geometry is a useful rendering pattern. SI orbital utilities can wait until an orbital coordinate frame exists.
- **GALAXY**. Apply logical population versus resident sample separation to distant sky detail. Neither prescribed stellar dynamics nor resident Barnes–Hut self-gravity is needed to move a docked vessel. Keep chart coordinates separate from atmospheric metres.
- **FOUNDRY and OPT**. Use bounded preview resource ownership and dispose superseded world meshes. Preview bounds and LOD limits cannot certify collision. Profile cache misses, regeneration and memory along actual flight paths before changing capacity. OPT-CACHE-001 is a proposal. Include world, generation version and seed in cache identity, or isolate caches per surface.

## Local investigation probes

Bun 1.4.5 against the pinned sources. These results qualify design choices only. They do not count towards FV-006 world, economic or gameplay totals.

- For all 36 ordered pairs of six Vagrant systems, follow every hop returned by `routeBetween`, assert a matching outbound gate and the expected endpoint. All connected, maximum three hops including zero-hop self cases in the sample.
- Evaluate Ironwake `marketEvent(49619, station.id, day)` twice for each of five stations and days 0–9. All 50 serialisations agreed. 33 station-days had a non-null event.
- Compare VANILLAJS `Heightfield.sample` and Free-Vector `surface().height` at baseline `b544a6d6b2c5185b31b6b35fd7a4d416741cd772`, `src/terrain.js` blob `ba6e97035490ed6637adacb0f069ebe930ed5cb6`. Use 32×32 cells of 40 m, origin zero, row-major heights `17*i%251` for indices 0–1088. For indices 0–1023 sample `x=40*(i%32)+(7*i%39)+0.5` and `z=40*(i>>5)+(13*i%39)+0.75`. Maximum absolute difference `2.842170943040401e-14` m. This finite comparison establishes a counterexample to bitwise interchangeability.

## Source pins and notices

Git blob SHA-1 at the listed commits, reproducible with `git rev-parse COMMIT:PATH`. All root `LICENSE` files share Apache-2.0 blob `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64`. Retain nested notices on any future transfer. GALAXY's VORTEX-derived browser files have MPL-2.0 notices, separate from its Apache-2.0 N-body work.

```text
OFFLINE-GAMES
2634a3c881eb1666446011b5feecdbd141a52646 HOW_TO_MAKE_OFFLINE_GAMES.md
2da1b40b35ea77a0eb37c271bfbe417b1d50e527 scripts/site.mjs
f923e851dc9a0439ccabde43fcebfb2af4a5c708 NOTICE
b911a769e700932150ff908504eb77d5e6bff980 VAGRANT_STARS/NOTICE.md
9c585edadb5778c840aae879bba25e97ec29bd46 IRONWAKE/NOTICE.md
972866eb88bd1c800704388049d856c171aedf15 VAGRANT_STARS/js/environment.js
972866eb88bd1c800704388049d856c171aedf15 IRONWAKE/js/environment.js
8c1f0e4713dfa876815e01a3ca983ffa5cb8456b VAGRANT_STARS/js/sim/data.js
8493b5017c1e234dc3a6133d70fdf007ce86ecc4 VAGRANT_STARS/js/sim/encounters.js
8887c7768182a926c56849439f9b06f7b602fcef VAGRANT_STARS/js/sim/player.js
9bc48b143c44d0aace9d4d4754c4a3e250831ae5 VAGRANT_STARS/js/sim/world.js
1885635f14fc280dfba76e558a5fa7cbbe5bc568 VAGRANT_STARS/js/hud.js
ccf0907cf888da628594666ac789cff18415e7ad VAGRANT_STARS/js/ui.js
3bdbf5b43eb6668f1641ca747ab722c9bb4c414d IRONWAKE/js/sim/data.js
a9d7ea1604e6f1f8dffd5c4d151e7ee192cab8d0 IRONWAKE/js/sim/encounters.js
cb96b0c4ade7025c1c9245c35628800a1e34dc53 IRONWAKE/js/sim/player.js
6b59a198f000735c9ca68720bcaeeae3d6318fa1 IRONWAKE/js/sim/world.js
a2f1f556d03d14301b66c50691b5b993f93adf6a IRONWAKE/js/hud.js
eab02e94951b8557711342a3c0dfceab8fe56002 IRONWAKE/js/ui.js

GALAXY
025398b9df686875092bff17d2c9eb173fe04d0c NOTICE.md
65e7f166852d802a3719b5197999845029b50689 docs/ENGINE.md
05494a1c67d637b860edab06f4d049b661d3f422 docs/BARNES-HUT.md
FOUNDRY
f08527117e37d27c6f04f95c105255d8cf78f440 foundry/model-bounds.js
98be33fc213ad01c7b325713f29c781151d80d78 foundry/lod-policy.js
VANILLAJS
ced2dc6add646224f2ba4b353963dc24476aa02a NOTICE
bf717a82272c69e16f58875d009da7b6567edbd2 modules/terrain/index.js
45e5fc4d6c6daa472a89fa59c80e6fd70b2c1455 modules/math/index.js
a1eb1814db836b6a8c841d2d41552232e23fdf78 modules/navigation/index.js
0b8a887b9732be99b473bac7f11ce0084f37d8bf modules/world-vis/index.js
be914d72a720862da3814fe17d9cec5e1fc0136d modules/orbital-physics/index.js
OPT
da95a61fdce22e81e078fca65d07ca62d8cb24ca optimizations/OPT-CACHE-001-working-set-aware-cache-capacity.md
INVARIANT
acff4c975fe331634382b036cb9a5bc1197bb6f8 invariants/INV-012.md
4XGames
5d4b25362bb685b0608ff62cb53179afc620b2c6 NOTICE
afb0843a9abeb95afe778438c32933b4d06223f1 js/content.js
f5d9b6ba992339b098dc54344e08b29f5630f4ee js/core.js
0cbb74773898ad85195e418e5886f08af205829d js/render.js
```
