# Invariants and evidence

The reference replay scope is Bun 1.4.5 on Linux x64, identical code, seed, configuration and command per tick. Browser event schedules can differ. Browser completion is separate integration evidence. No cross-runtime bitwise identity is claimed.

| Contract | Check or scope |
| --- | --- |
| Time | Identical pilot runs under 30, 60, 144 and 165 Hz schedules compare equal. Timer and cooldown use integer ticks. Delays beyond 250 ms drop excess wall time |
| Flight | Full loop, inversion, roll and levelling plus 24,000 mixed-axis steps check finite normalised orientation. Bounds are ±9 km horizontally, up to 4 km altitude, 65–620 m/s scalar speed. [Scalar acceleration limits](FLIGHT-MODEL.md) exclude instantaneous heading changes |
| World | 1,000 seeds check every training corridor knot, target clearance and independently regenerated east and south edges. The route lies inside a band capped at 103 m. Lowest drone centre is 190 m with radius 31 m |
| Contacts | Compare sweeps with ray intersections of actual indexed buffers and a separate sea-plane solution. Exercise vertical, boundary, tangent, crossed-ridge and fast dive cases |
| Damage | First physical contact wins. Terrain wins ties. A real occluding ridge blocks shots with either assist setting. A launch alone never reports damage. Destroyed targets are skipped |
| Mission | Five three-hit drones require 15 accepted hits. Failure or victory freezes authoritative play. A post-terminal step emits no repeat settlement. No inventory, rewards or hostile AI exist yet |
| Input | Native pointer capture, acquisition while held, focus clearing and rapid tap tests. Standard controller mapping is tested with numeric fixtures. Keyboard-only success is checked without aim assist |
| Isolation | No renderer imports in the flight rules beyond math types. A preset change leaves the tested sweep unchanged. Resource tests exercise chunk eviction, graphic tiers, audio saturation, browser restarts and 1,000 fresh simulated flights |
| Replay | [Recorded runs](../evidence/replay.json) include tick counts and controls. Reapply them and compare the scenario and final-state SHA-256 values. Different input and stale configuration controls must be rejected or differ |
| Distribution | Rebuild twice and compare bytes. Verify the sidecar, exact inventory, licences, member digests, inline script hash, tamper and extra-path rejection. Exercise the extracted entry in offline Chromium |

## Review procedure

Run the [commands](../GETTING_STARTED.md) against a clean checkout. The committed [flight evidence](../evidence/README.md) contains observed data and the ZIP digest. The PR and detached receipt bind those files to the final commit and tree, avoiding a self-referential commit hash.

```sh
uv run --no-project python scripts/verify_evidence.py dist/Free-Vector-v0.1.0-Offline.zip --receipt dist/review.json
```

This command requires the recorded runtime, a clean tree and an unused receipt name. A digest establishes byte identity. It cannot establish who flew the sortie or whether the handling was enjoyable. A change in the candidate, tree or package requires a fresh review record.
