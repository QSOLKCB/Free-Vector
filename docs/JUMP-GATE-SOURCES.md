# FV-006E · Reference studies and original work

The [file inventory](../evidence/fv-006e/studies/sources.json) records repository, tree, revision, licence, Git object and SHA-256 for each selected file. Both reference repositories were read-only. The new stellar registry, worlds, stations, discoveries, economics, flight rules, UI, gate geometry, sky, sounds and tests are Free-Vector work under Apache-2.0. They use the existing vendored three.js r180 and its MIT licence. Audio is locally synthesised. The package has no new third-party runtime, network or asset dependency.

## OFFLINE-GAMES · Apache-2.0

[Revision 2ccc87108316327ff19b622d62952114d555aee7](https://github.com/QSOLKCB/OFFLINE-GAMES/tree/2ccc87108316327ff19b622d62952114d555aee7). Inspected both games' simulation data, world, AI, encounters, missions, models, player, tests and notices. VAGRANT STARS supplies a useful idea for explicit neighbour search. IRONWAKE provides examples of convoy activity, encounters and trade. Free-Vector uses its own directed gate graph, escrow accounting, flight ticks, vessel custody and last-dock save contract.

- The [live gate experiment](../evidence/fv-006e/studies/gate-probe.json) started a stationary VAGRANT STARS ship 559, 560 and 561 units from the gate. One use action started a jump at both shorter distances with zero flight ticks. It emerged at speed 70 after 103 donor ticks. The longest distance requested assistance. Reject proximity admission, a replacement exit speed and fallback to another gate. A valid Free-Vector passage must sweep the declared aperture.
- The [permanent pickup fixture](../evidence/fv-006d/studies/pickup.js) reproduced the [two inventory failures](../evidence/fv-006e/studies/pickup.json). The hold received one of three units and the pickup disappeared with two unaccounted for. Keep the original fixture and reject transfers without custody of the remainder.

## INVARIANT · Apache-2.0

[Revision eeaffa40ff2243c8350b72304ec45f6e3d502802](https://github.com/QSOLKCB/INVARIANT/tree/eeaffa40ff2243c8350b72304ec45f6e3d502802). Reviewed the carrier note, INV-016 and INV-017 definitions, Python implementations, tests and archived observations. The [isolated run](../evidence/fv-006e/studies/carrier-reference.json) covers eight tests including 1,944 frame cases, 45 derivative cases and 4,681 finite histories. INV-016 describes instantaneous position and velocity. With a rotating local basis, world velocity includes origin velocity, rotated relative velocity and angular velocity crossed with the rotated offset. A finite sweep through moving portals needs additional work. This game uses [stationary frames](COORDINATE-FRAMES.md). INV-017 helps partition stores and goods in flight. The journal separately enforces revision, funding, replay and identity.

## Repeat outside the game

From a clean repository root with local donor clones at the indicated paths, run these commands in Bash. The Git archives are temporary. Compare test names and counts separately if the Python version differs.

```bash
set -euo pipefail
base="$PWD"
bundle="$PWD/evidence/fv-006e/studies"
games=/path/to/OFFLINE-GAMES
inv=/path/to/INVARIANT
probe="$(mktemp -d)"
mkdir "$probe/offline"
git -C "$games" archive 2ccc87108316327ff19b622d62952114d555aee7 IRONWAKE/js IRONWAKE/vendor VAGRANT_STARS/js VAGRANT_STARS/vendor LICENSE NOTICE | tar -x -C "$probe/offline"
cp "$bundle/gate-probe.js" "$probe/"
bun "$probe/gate-probe.js" > "$probe/gate-probe.json"
cmp "$probe/gate-probe.json" "$bundle/gate-probe.json"
(cd "$probe/offline" && bun "$base/evidence/fv-006d/studies/pickup.js") > "$probe/pickup.json"
cmp "$probe/pickup.json" "$bundle/pickup.json"
uv run --no-project python "$base/scripts/carrier-reference.py" "$inv" > "$probe/carrier-reference.json"
cmp "$probe/carrier-reference.json" "$bundle/carrier-reference.json"
```
