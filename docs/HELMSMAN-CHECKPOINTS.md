# FV-006D-HF1 · The Helmsman

Work on `fv-006d-hf1/the-helmsman` only. The base is [merged PR #16](../evidence/fv-006d-hf1/baseline.json). Trent reported a silent slip and unresponsive steering after physical play. This hotfix stays at v0.6.4. The separate HF1 archive name prevents the owner from confusing the two builds. No advancement, merge, tag or publication is approved.

## 01 · Baseline · 15 December 2026

- Restored merge `403e64b6d8738dcd6ff2009e9713b66efc614868` in a separate worktree. Its tree and rebuilt ZIP match the [pre-merge receipt](../evidence/fv-006d-hf1/FV-006D-Review.json). Keep the original evidence and failed SwiftShader results unchanged. The earlier check record belongs to PR #16.
- A single 12-pixel mouse sample or 0.04 yaw input cancels a guided departure. The two visually active gates accept different assignments. A broadside return 1,800 m to port can hit Dawn Ark. Quiet straight-in approaches work. Preserve the launch clearance, true plane crossing, radial allowance, velocity envelope, collision priority and single journal settlement.
- A heavy pilot receives the accumulated mouse delta once per render packet. The old clamp discards the part above one simulation tick of rotation. At 30 packets per second a Longhaul requires 22.84 seconds for a half turn. Industrial and commercial aircraft use a different path. Preserve their reference inputs and the fighter controls.
- Reproduce the before measurements against a separate checkout of the exact merge. Keep the two hotfix scripts and new test results independent of the old receipt. Refresh all affected screenshots and run the full extended verifier on the final committed tree.

## 02 · Flight correction

- Runtime commit `604bdb3a0551b38b07b4647f9a618e0872274656` on GitHub produced [the HF1 ZIP](../evidence/fv-006d-hf1/Free-Vector-v0.6.4-HF1-Offline.zip.sha256). The rate limiter in `src/helm.js` now retains bounded mouse travel across simulation ticks. Power beyond the central quarter of stick travel adds hull-specific yaw. A held precision control selects the original rate and limits commanded throttle. Keep `steer`, ordinary engines and the 120 Hz clock shared.
- Keep the advisory panel separate from admission. The external slip navigator brakes, checks stationary solids, steers via an outer marker and crosses under power. An impossible route reports blocked. Contact with a solid still wins. Do not widen the opening or settle an approach by range.
- The [matched trials](../evidence/fv-006d-hf1/courses-after.json) and [wide approach sweep](../evidence/fv-006d-hf1/slip-sweep.json) are at `6346af22987c41a9a1d43f3d7041af9c23df2a8f`. The old carrier and fleet corpora reproduced exactly. See the [flight guide](HELMSMAN.md) for the input comparisons.

## 03 · Packaged flight

- Compare [PR #16 cancellations](../evidence/fv-006d-hf1/helm-before/helm.json) with [HF1 recoveries](../evidence/fv-006d-hf1/helm/helm.json). Keyboard, mouse and simulated gamepad run separately in the real browser. The Academy captures are at `4059f9200f8c93fdd3d13a667fff463d035a7e39`. The [fleet voyages](../evidence/fv-006d-hf1/voyages/) are at `15466e645596e6101fc434bbded70d62440901ee`. Retain the original Prospector and all earlier files in place.

## 04 · Independent review

- The [merged verification](../evidence/fv-006d-hf1/FV-006D-Merge.json) matched PR #16. The [new industrial voyage](../evidence/fv-006d-hf1/voyage/voyage.json) includes 23 transactions and 27,585 replayed ticks. The old industry files and permanent counterexamples remain unchanged. Local regression results were 562 Bun tests with 409,646 assertions and 18 Python tests. The [performance record](../evidence/fv-006d-hf1/README.md#performance-and-scope) retains the 60 FPS failure.
- To resume, fetch the feature ref, compare its head and tree to the detached review and inspect **Flight checks** for that exact head. Expect 13 read-only jobs including **helmsman**. If an observation or program changes, repeat the affected flights, regenerate the record with `scripts/qualify_helm.py` and run [the complete verification](../evidence/fv-006d-hf1/README.md#reproduce) from a clean checkout. Check that the historical evidence and roadmap remain unchanged since PR #16.
- Keep the final head, tree, hosted run and receipt outside this commit to avoid self-reference. Do not infer physical controls, GPU qualification, advancement or a release decision from automated success.
