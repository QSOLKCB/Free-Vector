# FV-006D-HF1 · The Helmsman

Work on `fv-006d-hf1/the-helmsman` only. The base is [merged PR #16](../evidence/fv-006d-hf1/baseline.json). Trent reported a silent slip and unresponsive steering after physical play. This hotfix stays at v0.6.4. The separate HF1 archive name prevents the owner from confusing the two builds. No advancement, merge, tag or publication is approved.

## 01 · Baseline · 15 December 2026

- Restored merge `403e64b6d8738dcd6ff2009e9713b66efc614868` in a separate worktree. Its tree and rebuilt ZIP match the [pre-merge receipt](../evidence/fv-006d-hf1/FV-006D-Review.json). Keep the original evidence and failed SwiftShader results unchanged. The earlier check record belongs to PR #16.
- A single 12-pixel mouse sample or 0.04 yaw input cancels a guided departure. The two visually active gates accept different assignments. A broadside return 1,800 m to port can hit Dawn Ark. Quiet straight-in approaches work. Preserve the launch clearance, true plane crossing, radial allowance, velocity envelope, collision priority and single journal settlement.
- A heavy pilot receives the accumulated mouse delta once per render packet. The old clamp discards the part above one simulation tick of rotation. At 30 packets per second a Longhaul requires 22.84 seconds for a half turn. Industrial and commercial aircraft use a different path. Preserve their reference inputs and the fighter controls.
- Reproduce the before measurements against a separate checkout of the exact merge. Keep the two hotfix scripts and new test results independent of the old receipt. Refresh all affected screenshots and run the full extended verifier on the final committed tree.
