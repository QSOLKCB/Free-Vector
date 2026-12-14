# Shipyard source survey · FV-005D

## Decisions

Keep the Free-Vector flight rules, integer settlement and controller focus paths. Extend the existing OFFLINE-GAMES adaptations where the contracts match. Use the comparison projects as references for design and inspection. No donor checkout is needed at runtime. All five repositories below were read-only. Their main branches pointed to the listed commits at inspection. IDs following file names are Git blobs.

### [OFFLINE-GAMES](https://github.com/QSOLKCB/OFFLINE-GAMES/tree/2ccc87108316327ff19b622d62952114d555aee7)

Commit `2ccc87108316327ff19b622d62952114d555aee7` · tree `e3544b662557b9178989aeb1570866b515a21469`. This is still the revision used in the [original adaptation](OFFLINE-GAMES-CONVERGENCE.md). The [development guide](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/HOW_TO_MAKE_OFFLINE_GAMES.md) sections 3–9 emphasise a complete return flight, physically consistent assets, deliberate checkpoints and input tests. Read its pinned source `2634a3c881eb1666446011b5feecdbd141a52646`. The site builder `scripts/site.mjs` at `2da1b40b35ea77a0eb37c271bfbe417b1d50e527` copies that file into the site. Live Pages bytes were not independently fetched.

| Source under each game's `js/` | VAGRANT_STARS | IRONWAKE |
| --- | --- | --- |
| `sim/data.js` | `8c1f0e4713dfa876815e01a3ca983ffa5cb8456b` | `3bdbf5b43eb6668f1641ca747ab722c9bb4c414d` |
| `sim/player.js` | `8887c7768182a926c56849439f9b06f7b602fcef` | `cb96b0c4ade7025c1c9245c35628800a1e34dc53` |
| `sim/models.js` | `f0fc90df1c5dc2a2de70149c3c744eae55804f55` | `f413b20c25292ca1c6c251d65a781e7e6ad4faef` |
| `sim/world.js` | `9bc48b143c44d0aace9d4d4754c4a3e250831ae5` | `6b59a198f000735c9ca68720bcaeeae3d6318fa1` |
| `ui.js` | `ccf0907cf888da628594666ac789cff18415e7ad` | `eab02e94951b8557711342a3c0dfceab8fe56002` |

**Vagrant Stars** separates mount count from permitted equipment class. The broker checks stock, rank, cash and occupied space. Its quote credits incompatible kit and accounts for unused rounds when the new frame lacks the associated mount. Its player can own only one hull. Reuse the existing Free-Vector adaptations of hold occupancy, rank and trade-in. Keep the integer seven-tenths formula, finite station payments, unique transaction identities and journal replay. A broker quote alone cannot establish authorisation, compatible holdings or adequate station funds.

**Ironwake** prices fittings by mount count and upgrades by port tier. It preserves condition proportion when changing armour. A hull change can clamp remaining consumables. Its transfer pricing helps distinguish a fitted craft from a bare one. Its yaw-only motion, planar combat and automatic clamping are unsuitable for a three-dimensional career with persistent stores. Both donors measure current resale value plus credits and ordinary goods. This can reduce rank after a purchase. Keep the historical formula for old journals and distinguish durable achievements from liquid funds.

**Geometry.** Both builders emit triangle data and engine anchors in local space with +Y up and −Z forward. Vagrant Stars uses mirrored tapered wings and lofts. Ironwake distributes fittings along the hull and gives haulers their own geometry. Keep the existing Three.js pipeline. Nominal gameplay radii cannot certify mesh coverage. The first donor caches a hull by ID and trim rounded to hundredths. Two nearby colours can alias. Choose stable trim identities for any future caching.

### Other projects

| Repository, commit and tree | Files checked | Applicable boundary |
| --- | --- | --- |
| [FOUNDRY](https://github.com/QSOLKCB/FOUNDRY/tree/366eeb755ec2dfcaad4fa8af287f48352a447064) · tree `015edbcb3c06ab736c0fbb940e5660d6e431a6d9` | `foundry/model-bounds.js` · `f08527117e37d27c6f04f95c105255d8cf78f440`<br>`foundry/preview-resources.js` · `42e4b64f1a1c2baebe72677035ffd848a31b29bb`<br>`foundry/profiles.js` · `275999b8f83d757e196cf79714e8db1c35ca913c`<br>`docs/LOD.md` · `0e38a01712d89cf015d66907dbb62cda5347e759` | Derive framing after world matrices update. Keep preview transforms separate from world dimensions. Dispose each owned resource once. The static GLB worker needs a source asset and candidate levels. It supplied no certification of procedural craft. |
| [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS/tree/a44fba969df9af058d778e92fea87824ffb574f8) · tree `832c24c605705f5c3f74cf8f305e2e9ef2431f6a` | `modules/cockpit-rig/index.js` · `74010bb24625900e6eeb812c3064bda09d9898cb`<br>`modules/geometry/index.js` · `921ec893482a37e2503886ef42af3cd0bb2baca4` | Rigid local camera offsets rotate with the body. The pose contract excludes parts of Cinder Reach. Static box indexing cannot replace swept rotating hull checks. Preserve [Universal Pilot input](CONTROLLER-SOURCES.md). |
| [4XGames](https://github.com/QSOLKCB/4XGames/tree/214827c22daa06b223386990ddd6885d9c22c342) · tree `5deeab88defeb1739ded4ffba846081b38cc851e` | `js/core.js` · `f5d9b6ba992339b098dc54344e08b29f5630f4ee`<br>`js/liveries.js` · `4f474b7f26126e06ec234ce6c14f1e6bdba32e6c`<br>`mods/frontier/hulls.txt` · `16b876fc12d675a034ce791422016a8d80c0cdfe` | A design sums every component's slot cost. Refit verifies ship identity, ownership, frame and yard. The livery remains cosmetic. A strategic research tree, 2D silhouettes and construction turns add no value to continuous flight. |
| [OPT](https://github.com/QSOLKCB/OPT/tree/90ac117a0cf9473b48f8a045bdb02fffce5941c8) · tree `77ea8215cdcd650ec45a0363ca5379f155ee5c79` | `optimizations/OPT-PARETO-001-bounded-pareto-frontier.md` · `b5a52de1bd2fc6306ccc3442a43ea13e67cd4e87` | Compare admitted alternatives on several declared dimensions. A frontier of observed configurations cannot establish that a ship is best for every route. A short dealer list needs no Python optimisation runtime. |

## Reproduce the donor probes

Use Bun 1.4.5 in a directory containing the pinned OFFLINE-GAMES and VANILLAJS trees. This reads donor modules and changes only in-memory data.

```sh
bun - <<'JS'
for (const game of ['VAGRANT_STARS','IRONWAKE']) {
  const src = './OFFLINE-GAMES/'+game+'/js/sim/';
  const {HULLS} = await import(src+'data.js');
  const {newPlayer,hullQuote} = await import(src+'player.js');
  const {shipModel,vesselModel} = await import(src+'models.js');
  for (const [id,h] of Object.entries(HULLS)) {
    const m = shipModel ? shipModel(id) : vesselModel(id,h.cannons,h.turrets,[.8,.8,.85]);
    console.log(id,m.count,h.radius,m.radius.toFixed(3),hullQuote(newPlayer(49619),id));
  }
  if (shipModel) console.log(shipModel('sparrow',[.101,.5,.5])===shipModel('sparrow',[.102,.5,.5]));
}
const {createCockpitRig,sampleCockpitCamera} = await import('./VANILLAJS/modules/cockpit-rig/index.js');
for (const [x,v] of [[0,0],[64000,0],[0,800]]) {
  const pose = {position:[x,0,0],velocity:[0,0,-v],orientation:[0,0,0,1]};
  try { console.log(sampleCockpitCamera(pose,createCockpitRig()).position); }
  catch (e) { console.log(e.message); }
}
JS
```

On these inputs, all six Vagrant Stars and four Ironwake player models had a maximum pre-buffer vertex distance greater than the nominal catalogue radius. Examples include Sparrow at 6.222 against 6 and the cutter at 20.916 against 16. Both Sparrow trims returned the same cached object. A new captain received quotes of 11,560 for a Mule and 83,800 for a corvette. No purchase was attempted. The cockpit test returned a seat at [0, 0.55, 0.3] and rejected the 64 km and 800 m/s examples separately. These observations concern donor APIs. They contribute zero passes to Free-Vector.

## Identity and licensing

All five root licences are Apache-2.0 with Git blob `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64`. The [existing OFFLINE-GAMES notice](../OFFLINE-GAMES-NOTICE.txt) matches donor `NOTICE` at `f923e851dc9a0439ccabde43fcebfb2af4a5c708`. The two donor games' own notices are `VAGRANT_STARS/NOTICE.md` at `b911a769e700932150ff908504eb77d5e6bff980` and `IRONWAKE/NOTICE.md` at `9c585edadb5778c840aae879bba25e97ec29bd46`. No nested renderers, mod runtimes, vendor trees, libraries, model assets or dependency licences are newly imported by this study.

Kestrel and Sovereign also appear in 4XGames. Wraith and Leviathan appear in the two OFFLINE-GAMES catalogues. Shared labels establish no common ownership or chronology. Treat manufacturers as Free-Vector identities within the [existing continuity boundaries](CORPOWARS-CONTINUITY.md). Orbital stations, large commercial vessels and fleet operations remain future candidates. The current study grants no additional flight capability.
