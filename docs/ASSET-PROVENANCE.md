# Shipped assets and dependencies

## FV-005D · The Shipyard

The new airframes, dealers, emissive markings, range effects and synthetic sounds are original project work. The preview shares the flight meshes. No outside models, textures, audio, runtime library or new donor code were bundled. The existing OFFLINE-GAMES notice and Three.js licence remain in the ZIP. [Source identities and reuse boundaries](SHIPYARD-SOURCES.md) · [Mesh qualification](COLLISION.md).

## FV-005C · Controls

The controller panel and map cursor use native HTML, CSS and canvas rendering. No vendor logos, fonts or button artwork were added. [The source assessment](CONTROLLER-SOURCES.md) records the existing menu adaptation and new confirmation pattern. Both carry Apache-2.0 headers. The offline guide retains the donor notice. Evidence screenshots are captures of this game with simulated devices.

| Item | Origin and method | Terms |
| --- | --- | --- |
| Planetary skies | Original [palettes](../src/planets.js), procedurally lit concourse portraits and [celestial shader](../src/planet-sky.js). The game reuses its existing noise textures and meshes. [Gameplay captures](../evidence/planetary-skies/) come from the offline build. | Project Apache-2.0 |
| Independent Pilot | Original [projected gates](../src/port-view.js), Kestrel-family markings, procedural signals, dealer illustrations, terminal, route chart, signage and [game captures](../evidence/fv-005b/). Four [adapted OFFLINE-GAMES sources](OFFLINE-GAMES-CONVERGENCE.md) supply selected captain, goods, event and controller logic. | Apache-2.0 with [donor notice](../OFFLINE-GAMES-NOTICE.txt) also embedded in START-HERE.txt |
| The Underworld | Original geometry, procedural steel and rock surfaces, signal pylons, signs, guardian models and machine skins in [the visual pipeline](UNDERWORLD-VISUALS.md). Locally generated echo, machinery, tracker variations, dialogue cues and [gameplay captures](../evidence/fv-005/) | Project Apache-2.0 |
| Beneath the Surface | Original dialogue, crew and missions. [Continuity](CORPOWARS-CONTINUITY.md) identifies the limited in-universe references. No story files, media or models imported from other games. | Project Apache-2.0 for original work |
| Atmospheric Frontier | Original [cloud shader and procedural volume](../src/clouds.js), [bore geometry](../src/cavern.js), wind envelope, two gate courses and [in-game captures](../evidence/fv-004b/) | Project Apache-2.0 |
| Patrols and cargo | Six [original lofted hulls and three defence profiles](../src/traffic-view.js), exhaust lights and in-flight effects | Project Apache-2.0 |
| Hostile Skies | Original Skua mesh, title flybys, settlement animations, [synthesised calls and music layers](SOUND.md), dialogue and [offline gameplay captures](../evidence/fv-004/) | Project Apache-2.0 |
| The Armoury | Procedural [projectiles, pickups, impacts, scorch decals, fragments and smoke](../src/combat-view.js), [instruments](../src/combat-instruments.js) and [synthesised voices](COMBAT-AUDIO.md) | Project Apache-2.0 |
| Water and stone | Original [animated material and spray work](MATERIALS.md) | Project Apache-2.0 |
| FV-003 captures | [Game screenshots](../evidence/fv-003/) from offline Chromium, including the simulated flight HUD and paused orbit photographs | Project Apache-2.0 |
| Kestrel 07 | Original [procedural mesh](../src/ship.js), section profiles, fins, exhaust ribbons and generated markings | Project Apache-2.0 |
| Cinder Reach | Original [seeded field](../src/terrain.js) and [material shaders](../src/landscape.js) for water, rock and surface light | Project Apache-2.0 |
| Regions and field sites | Original [atlas](../src/atlas.js), [regional elevation functions](../src/geography.js), [physical recipes](../src/structures.js) and [generated meshes](../src/settlements.js). No external model files | Project Apache-2.0 |
| Chart and course | Original [relief sampler and controls](../src/chart.js), [flight instruments](../src/hud.js) and [routes](../src/expedition.js) | Project Apache-2.0 |
| Regional sound | Original [synthesised wind, water, machinery, volcanic and canyon layers](../src/audio.js) | Project Apache-2.0 |
| Sky | Original [weather atlas and analytic sky](../src/sky.js) with planet occlusion and ring shadows | Project Apache-2.0 |
| Range and visual effects | Original drone shells, rings, pulse trails and pooled debris in [view.js](../src/view.js) | Project Apache-2.0 |
| Flight deck | Original vector wordmark, HTML, system fonts, procedural HUD and [project banner](../assets/banner.svg) | Project Apache-2.0. No font files distributed |
| Redshift Relay | Original 144 BPM stereo tracker-style loop and generated sound effects in [audio.js](../src/audio.js). No imported recordings or samples | Project Apache-2.0 |
| three.js r180 | Two unmodified modules and licence verified against FOUNDRY and upstream. [Source revisions and hashes](../vendor/three/lock.json) | [MIT, three.js authors](../vendor/three/LICENSE) |
| Gameplay images | JPEG captures of the packaged game, listed in the browser, mission, region and expedition records | Project material, outside the playable ZIP |

The ZIP embeds the compiled game and CSS in one document. It retains the [project licence](../LICENSE) and the three.js notice as separate files. Bun, Python, Playwright, Chromium and the graphics driver are build or validation tools only.

Run `uv run --no-project python scripts/verify_vendor.py` to check the reviewed vendor inventory. See [technology review](TECHNOLOGY.md) for adoption decisions and [reference study](REFERENCE-STUDY.md) for historical sources. No proprietary maps, game code, characters, game artwork, music or sound effects were imported.

## FV-006

The six surface functions, station and discovery layouts, local route chart, planetary relief maps, material variations and regional audio are original procedural work in this repository. The seven established sky themes, installation families, tunnel geometry and locally vendored Three.js continue under their recorded terms. The [source register](HORIZONS-PROVENANCE.md) lists the investigated designs and pins. No donor binary, external terrain data, new third-party package or online runtime service was added.

## FV-006A · Orbital presentation

The patch survey texture, atmospheric limb, stars and nebula, paired gantries, trusses, panels and beacon lights are original procedural work in `src/orbit-sky.js`, `src/orbit.js` and `src/orbit-view.js`. The sound transition uses the local Web Audio graph. The existing spacecraft, surface art, cloud layers and Three.js notices carry over. No donor assets, external texture service or new runtime package ships. [Revision and source register](ASCENSION-SOURCES.md) · [Observed views](../evidence/fv-006a/README.md).

## The Orbital Network

Free-Vector builds its exchange decks, lifting cranes, repair slips, recorder wrecks, asteroid clusters, lane illumination, crew silhouettes and player hulls locally. The procedural meshes, materials, icons, chart and emitter sounds are project work under Apache-2.0. The local Three.js distribution and MIT notice are unchanged. The flight images under `evidence/fv-006b/voyage` are frames captured from the packaged game. See [design influences, licences and rejected imports](ORBITAL-SOURCES.md) and the [file-level source record](../evidence/fv-006b/donor-sources.json).

## FV-006C

The seven heavy hulls and the external slip are original procedural assemblies in [capital-hulls.js](../src/capital-hulls.js) and [capital-view.js](../src/capital-view.js). The game generates their meshes locally using the existing Three.js distribution. [Geometry qualification](CAPITAL-GEOMETRY.md) maps physical panels, mounts and corridors. See the [source study](FLEET-PROVENANCE.md) for related tools, gameplay references and the boundary of reuse.
