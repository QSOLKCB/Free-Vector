# The Free Vector · Offline distribution

Extract `Free-Vector-v1.0.0-Offline.zip` and open `Free-Vector/index.html`. The game uses WebGL 2, Web Audio and the browser's local storage. The optional loopback server described in `START-HERE.txt` serves the same file. Export the pilot before moving to a different address, folder or browser profile.

## Contents and origin

The five files live under `Free-Vector/`. The review archive, development tools, benchmark evidence and test careers stay outside the game.

| Member | What it contains |
| --- | --- |
| `index.html` | A single Bun 1.4.5 browser bundle, local styles and an inline icon. The game generates terrain, spacecraft, textures, shaders, sound and music locally. The bundled source list is in the audit report. |
| `START-HERE.txt` | Flight instructions, backup and recovery advice, local startup help and the full OFFLINE-GAMES notice. |
| `LICENSE` | The project's [Apache-2.0 licence](../LICENSE). |
| `vendor/three/LICENSE` | The [MIT notice](../vendor/three/LICENSE) for three.js r180. |
| `SHA256SUMS` | SHA-256 of each of the other four members, using paths relative to this folder. |

**Free-Vector.** The [asset register](ASSET-PROVENANCE.md) traces the procedural art and sound. The [interstellar source study](JUMP-GATE-SOURCES.md), [campaign continuity record](CORPORATE-SOVEREIGNTY-CONTINUITY.md), [visual design record](SPECTACLE-VISUAL-DESIGN.md) and [OPT study](OBSERVATORY-OPT-PROVENANCE.md) distinguish design references from bundled work. The first-flight guide uses local controls and text. No new runtime dependency or external media was added for this edition.

**OFFLINE-GAMES.** Free-Vector adapts selected captain, commodity, market event and menu logic from VAGRANT STARS and IRONWAKE at `QSOLKCB/OFFLINE-GAMES` commit `2ccc87108316327ff19b622d62952114d555aee7`, under Apache-2.0. The [adaptation register](OFFLINE-GAMES-CONVERGENCE.md) links each of the four files to the [source lock](../evidence/fv-005b/donor-lock.json). The [notice](../OFFLINE-GAMES-NOTICE.txt) is embedded verbatim. It also describes upstream projects. Neither game nor its VANILLAJS vendor directory ships as a separate runtime.

**Three.js.** The [vendor lock](../vendor/three/lock.json) identifies the two r180 modules and licence from `mrdoob/three.js` commit `0af9729d0c143a86a1d725d6e2c3ad83301f3f34` via `QSOLKCB/FOUNDRY` commit `366eeb755ec2dfcaad4fa8af287f48352a447064`. The offline verifier checks the inventory, byte counts, SHA-256 and Git blob identities before packaging.

## Local checks

Run these commands from the reviewed checkout with Bun 1.4.5, uv and Python installed. Use a new output directory for each candidate.

```sh
set -eu
out=dist/release-check
mkdir -p dist
mkdir "$out"
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py --output "$out"
archive="$out/Free-Vector-v1.0.0-Offline.zip"
uv run --no-project python scripts/package_offline.py --verify "$archive"
uv run --no-project python scripts/release_audit.py "$archive" > "$out/audit.json"
(cd "$out" && sha256sum -c Free-Vector-v1.0.0-Offline.zip.sha256)
```

Compare the result with the trusted release receipt before playing. The adjacent checksum detects transfer errors. Someone able to replace the ZIP could also replace its checksum. The audit checks the fixed inventory, notices, script hash, policy, markup, stylesheet and module inventory, scans for known network, credential, personal logbook and development markers, and compares the entire ZIP with a fresh local build. The separate clean-checkout reproduction binds the reviewed commit and tree to the package. Each report records the ZIP digest.

## Privacy and verification limits

The page permits its hash-pinned programme, inline styles and local data or blob resources. Its default content policy denies connections. The W3C strings identify graphics namespaces. The local reference `#ee` repeats a shape in the logo. The game needs no external sign-in. Browser preferences, gamepad mappings, scores and careers can persist on that browser profile. Keep personal exports separate from evidence. Check a report for identifying hardware information before sharing it.

The local diagnostic hooks expose flight snapshots, including the active pilot in some views. They support offline testing. The Observatory start and stop commands operate on its separate workloads after opening the desk. The Three.js global detects duplicate libraries. Query flags `stats=1` and `lab=1` enable a local performance overlay. None of these features requires browser automation to play.

Static inspection covers the listed indicators and the reviewed files. It cannot prove the absence of every possible secret or predict browser behaviour. The network-disabled browser flight, isolated save restoration, hardware trials and owner playthrough have separate results. A passing package audit alone certifies none of them.
