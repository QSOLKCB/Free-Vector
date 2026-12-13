# FV-001 candidate evidence

Portable archive **Free-Vector-v0.1.0-Offline.zip**, 816,805 bytes.
SHA-256 `5c3593e6dd52a9a97ee0eacd85d9191791020c13172a688aa3853fc1f6da8460`.

The browser runs used Chrome for Testing 151.0.7922.34 with software WebGL 2 on Linux x64. Python Playwright 1.62.0 ran the browser. The CI state lives on the PR. The exact Git commit, tree and archive binding is external to this tree. Reproduce it with [verify_evidence.py](../scripts/verify_evidence.py) and the [review instructions](../docs/INVARIANTS.md).

| Check | Result | Observation |
| --- | --- | --- |
| Simulation and geometry | PASS | 25 Bun 1.4.5 tests. 1,000 seeds, 1,000 restarts, 160 independent triangle-ray comparisons, 24,000 mixed-axis ticks, four render schedules |
| [Training replay](replay.json) | PASS | Replayed to all five destroyed at tick 2,178. The receipt includes the commands, configuration, trace hash and final-state hash |
| ZIP and supply chain | PASS | Vendor lock, two Python tests, matching rebuilds in different paths, stored member hashes, both licences, tamper and unexpected-path controls |
| [Packaged controls](browser.json) | PASS | Native pointer lock, held acquisition without firing, quick tap, loss of focus, settings, map, camera, six live restarts, a 620 m/s terrain collision, retry and sandbox |
| [Packaged mission](mission.json) | PASS | Seed 49619, High, 1,280 × 720. Five destroyed, 100 shield, 330 m/s, completion at tick 2,235. No unexpected requests or browser errors |
| [Audio source](audio.json) | PASS | Nonzero music, cruise, boost and resume. Silent pause and mute, 24 transient voice cap and closed context |
| Static subdirectory | PASS | Served a copy of the source at /Free-Vector/ on loopback. Reached free flight in Chromium without errors or off-origin requests |
| [Software timing capture](benchmark.json) | PASS | 41 frame intervals in 15.4827 s at 1,920 × 1,080 High. Mean 2.65 FPS. Median interval 66.7 ms and p95 1,516.7 ms |
| 60 FPS on this software renderer | FAIL | SwiftShader was too slow for responsive real-time play. The simulation advanced about 39.53 ticks per wall second because the catch-up cap engaged |
| Owner RTX 5060 Ti, physical controller and other browser engines | NOT RUN | No performance extrapolation. Controller mapping has numeric tests only |
| Handling, appearance, sound balance and milestone decision | OWNER VALIDATION REQUIRED | Record a separate decision after playing this exact package |

The controls harness simulates one declined capture and a blur event. It sends one synthetic down/up pair in a single task while a real lock is held. The training test holds W and Space and sends synthetic relative mouse deltas through the normal listener, using a copied state observer for aiming. Neither test edits simulation state. Their browser input schedule differs from the Bun replay.

During development a native automation click also injected recenter motion, steering away from the target. The tap test now isolates the button pair. One early automation attempt sent a steering event after the terminal screen had released pointer lock. The observer now checks settlement inside the same frame as its input decision. The package's inline script policy remains enabled during testing.

## Actual packaged captures

[Menu](menu.jpg) · [Cockpit](cockpit.jpg) · [Chase](chase.jpg) · [Tactical map](map.jpg) · [Pulse fire](combat.jpg) · [Completion](complete.jpg)

![Training on Cinder Reach](chase.jpg)
