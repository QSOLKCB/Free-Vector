# FV-008 · The Spectacle · resume record

## Foundation · 15 December 2026

Trent explicitly replied **PASS — authorise FV-008 implementation** for [these exact bytes](../evidence/fv-008/baseline.json). This permits the requested development and a draft review. No merge, tag, release or FV-009 decision has been made.

- [PR #19](https://github.com/QSOLKCB/Free-Vector/pull/19) merged as `f088f9fd1d4b9cadd5f44cdbd767056d4b641006`. Its second parent `9946cb27596a0f461e364d7a5a90b6169e60a4ff` and the merge both have tree `ab522273601d19d5a21eebdd4d2065ed5895408a`. Local byte comparison reproduced the owner ZIP `2f7ac60217ea92a1d3a762d0897a8c82cea5177cafccf31396661a5ab7df6b12`. The detached review SHA-256 is `2077c059bf38e9b95972dedc76f380767fc93b84b2e7562a5731706881d558f4`. The independent check of the original review ZIP covered all 273 manifest entries.
- The [hosted checks](../evidence/fv-008/foundation/Hosted.json) passed 15/15 on the PR and 15/15 on main. Pages build and deploy passed. A download of the deployed index matched the packaged index byte for byte. The exact merged checkout passed `bun test` (624/624), `uv run --no-project python -m unittest discover -s tests -p 'test_*.py'` (34/34) and `bun src/replay.js | cmp - evidence/replay.json`. Chromium 151 passed smoke_browser.py, smoke_audio.py and smoke_depth_audio.py. Each audio probe completed 1,000 transitions and closed its context.
- The historical digest orders path components as Python Path objects. Sorting complete strings produced a different digest for the same 1,274 files. Retain the existing comparator and include the 164 FV-007 evidence files in the new historical check. The High 1080p 1.195 FPS SwiftShader failure, the seven Retro fleet failures and earlier performance failures stand. Hardware remains unqualified.
- Source review identified a shared graphics context with a retained surface cache, transient fleet and passage scenes, and event arrays drained each tick. Preserve original handling, event authority and all receipt readers. For the audio extension keep the original source bytes and the single context. Next implement the display controls and lighting before adding event-driven effects.

## A · Visual foundation

GitHub `871b63329c6157a3030c1560adabee5bad889de8`, local `26077e4a0c74256d8fae36628b9777e8343615c4`, tree `2b454f1aaec32971d3c4d36ec964d97d3e92aba1`. GitHub created the review commits using identical blobs and verified trees. Run `git show --stat 871b633` for the file inventory.

- Added presentation.js, the spectacle layer, lighting, hull detail and marking atlas. Integrated settings and surface, fleet and jump views. See [hull budgets](SPECTACLE-SHIPS.md). No changed historical evidence.
- `bun test tests/spectacle-{quality,ships}.test.js` passed 9/9 with 1,044 assertions. The six-file ship and legacy focused run passed 40/40. Preserved the out-of-range tender case. The offline intermediate build opened all four settings in Chromium and entered Training. The first automation predicate hit the package CSP. Direct observation passed with the security policy intact.
- At 1120×650 in software Chromium the finish needed one 2,912,000-byte colour copy on High and Ultra, none on Retro or Classic. No physical performance claim. A review found the per-world base tints could be overwritten before grading. Next fix that, connect tick events to the effects pools and run the environmental tests.

## B · Destruction and environments

GitHub `6a29205199be698593b86521beb79825dbfdc95c`, local `62210df5ebd0d7b6a8ea033326bbb954fca271d2`, tree `799af6c37e942aba31e6f7acc370e7f6c4900e09`. See `git show --stat 6a29205`.

- Captured each simulation event at the tick boundary. Connected pooled effects, climate layers, industrial passage lights, gate and arrival treatments and asteroid colour. Restored the per-planet light tint before grading and applied motion, particle and flash preferences to legacy effects. Updated main, four views and the spectacle layer and light. See [destruction](SPECTACLE-DESTRUCTION.md) and [environment](SPECTACLE-ENVIRONMENTS.md) for the new files.
- `bun test tests/spectacle-{environment,fx,ships,quality}.test.js` passed 22/22 with 11,229 assertions, including 1,000 creation and disposal cycles. A directional sky probe showed stretched stars. The corrected projection rendered five diagnostic environments in Chromium. Eleven preliminary flight renders produced zero browser errors. At tick 884 the observer recorded one capital loss, one fighter loss, seven shield and seven other contacts. A diagnostic Retro pair was byte-identical by design and will be recorded.
- The separately checked merge replay matched the accepted FV-007 receipt after substituting only the merge commit. The 1,438 existing evidence files remain intact. No new timed performance result yet. Next integrate the spatial mix, gesture handling and peripheral cockpit instruments.

## C · Audio and cockpit

GitHub `49c6837929b80994a95576156fa803642b8eda30`, local `fd3f67ddbdcb32ba7e5a316f8a594d9223e562a9`, tree `2f0268621acb10a3ed19139a078108a6df6590bd`. See `git show --stat 49c6837`.

- The new spectacle audio, bank and instrument files extend the original mix and HUD. Connected main, the career desk and campaign display. Only successful desk actions cue a completed transaction. A thin peripheral display reads arc health, reactor or burner reserves and gate offset. The controls leave the central sight untouched. See [sound](SPECTACLE-AUDIO.md).
- `bun test tests/{spectacle-audio,spectacle-instruments,helm-hud,hud}.test.js` passed 15/15 with 7,116 assertions. The original sound and lab group with the new mix passed 15/15. First native test failed on [residual wind](../evidence/fv-008/counterexamples/residual-wind.json) entering a vacuum. A 24 ms decay fixed it at the original tolerance. `scripts/smoke_spectacle_audio.py` passed in Chromium with 24 simultaneous voices at saturation, silence after pause and mute, and 1,000 changes without fixed bank growth.
- FV-007 merge replay and all prior evidence remain verified. No new frame-rate claim. Next build the v0.8.0 showcase, capture matched photographs, run controlled software measurements and independently reproduce the feature head. The new draft is the only authorised public review action.

## D1 · Showcase and capture

GitHub `5a2ce761109767eb6f7e9580444d84f4036a4c64`, local `1367262c99edcd573dc02fc298fd3eff962c8594`, tree `bb2dc72ce85a038228b38bae19fa77f155fca19d`. See `git show --stat 5a2ce76` for both showcase modules, title and playback controls, trace and capture tools, tests and packaging changes.

- Freeze the runtime with `uv run --no-project python scripts/package_offline.py`. The ZIP SHA-256 is `62cb9cf131a4b6d1a629c5c2fd2aaac4af94f8e713bcb94b5f2a04251db35ae3`. `bun test tests/showcase.test.js` passed 9/9. The first Python run after the bump passed 38/38 before final verifier tests.
- Two integrated runs of `bun scripts/spectacle-traces.js` took 125.2 and 140.9 s. Both produced SHA-256 `9c7caf4098269aea825e482d8c94c8f3b8c271547d6e9f9bee4bf763f1e63754`. 1,000 distinct initial state and input histories covered 30,221 reference ticks, 211,547 tick comparisons and 7,000 paused redraws. The immutable comparison includes moving machinery. See [the invariant](SPECTACLE-INVARIANT.md) for two discarded harness assumptions.
- The [shot list](SPECTACLE-SHOWCASE.md) yielded 34/34 pairs. These use source modules sharing the exact runtime digest with the tested build. A snapshot taken before the local showcase commit records its parent and dirty flag. File digests bind the actual bytes. The native ZIP audio probe passed. Original evidence remains unchanged.
- Next exercise all ten scenes from the actual ZIP, repeat the protected browser and regression checks, verify the recorded costs, then send a single draft for hosted CI. No hardware qualification.
