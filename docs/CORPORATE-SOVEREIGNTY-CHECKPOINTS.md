# FV-007 · Corporate Sovereignty · resume record

## Foundation investigation · 15 December 2026

**Decision at the time of this checkpoint · pending.** No campaign code, migration, story award or version change has been made. The human review request on [PR #18](https://github.com/QSOLKCB/Free-Vector/pull/18) asks for a correctness review. The merge, automated review, green checks and successful Pages deployment carry no separate owner playtest decision. The previous PASS in [the Jump Gate baseline](../evidence/fv-006e/baseline.json) applies to The Prospector with Helmsman HF1.

| Identity | Observed value |
| --- | --- |
| Merged source | `02da1c8bf4cb995db6d0abc456459e9f1c96cb10` |
| First parent | `78510469ba31e8fa917057a69977aa783e5a696b` |
| Reviewed head and second parent | `9f419ff45b5d998ba045a753a4c1e71d342d5558` |
| Tree at both merge and reviewed head | `980a12089a8f2cfc8569e9f8bf38a7024d63b894` |
| Free-Vector-v0.6.5-Offline.zip SHA-256 | `d61ae62a95b07cbf201d985514a17c233e6fa895aa8207d91b5cd58f32302c84` |
| [Detached extended review](../evidence/fv-007/foundation/FV-006E-Review.json) SHA-256 | `43d12b62708f3a44d4efb1a2835b4f077555baa6fe20ce5a831024bbf62e78bf` |

### What was verified

- The merge contains the two recorded parents, with no tracked difference from the reviewed Jump Gate tree. The clean merge build and [independent reproduction](../evidence/fv-007/foundation/merge-reproduction.json) matched the supplied archive byte for byte. All 156 source evidence entries matched their detached digests and review bundle copies. An initial local comparison used a wildcard that matched both the game and the review ZIP. That command stopped before comparing them. The rerun explicitly selected the offline archive.
- The clean checkout passed 597 Bun tests with 411,674 assertions and 24 Python tests. The protected reference replay matched. The prior [qualification](../evidence/fv-006e/README.md) includes 1,008 completed simulated transits across all four directed connections.
- The [candidate checks](https://github.com/QSOLKCB/Free-Vector/actions/runs/49458527330) and [merge checks](https://github.com/QSOLKCB/Free-Vector/actions/runs/49468217841) both passed 14 jobs. All 14 merge logs match the merged SHA and game archive. [Pages](https://github.com/QSOLKCB/Free-Vector/actions/runs/49468217837) built and deployed that exact merge. Verified the uploaded artifact, ID 16846175724, against its separate SHA-256 `2a8ceed5fa981c415843978748b5cffb40bdbaa236b37d4c0be7ccc9f978cc08`. Every file inside its tar payload equalled the corresponding offline game member. The artifact expires. The [hosted observations](../evidence/fv-007/foundation/Hosted.json) preserve the identifiers and links. No live CDN cache claim.
- The [career reader audit](../evidence/fv-007/foundation/journals.json) checked 118 inputs, 89 distinct by digest. It recovered the v1 prefix of the v2 fixture, the full v2 fixture and 116 archived v3 exports. All preserved captain and historical journal identity and reopened from canonical bytes. Some exports repeat across milestones. These results do not qualify a future campaign save.
- The v0.6.5 HIGH 1080p SwiftShader result remains **FAIL** at 0.935 FPS against the target of 60. Keep earlier software failures intact. Physical GPU, physical controller and hardware endurance remain unqualified.

### Continuity and existing save boundaries

Read [the four-way investigation](CORPORATE-SOVEREIGNTY-CONTINUITY.md) with the [43-file inventory](../evidence/fv-007/continuity-sources.json) and [earlier dossier](CORPOWARS-CONTINUITY.md). All 35 public file references resolve to inventoried paths at seven pinned revisions. No donor repository was changed. The disputed copy can support an investigation. No prior mission outcome, canonical disclosure, personal fate or corporate ownership follows from those records.

Read [the prior Story](STORY.md), [the shared universe](SHARED-UNIVERSE.md), [architecture](ARCHITECTURE.md), [invariants](INVARIANTS.md), [career compatibility](CAREER-COMPATIBILITY.md), [economy](ECONOMY.md), [industry](PROSPECTOR.md) and [Jump Gate flight card](JUMP-GATE.md) before implementation. Key constraints follow.

- Earlier Story completion and practice use a distinct input-replayed checkpoint. Do not couple that save to the independent pilot or assert a universal choice at Glasswing.
- The v3 reader reconstructs the entire history, including historical prefixes. It requires identical canonical bytes. The v3 journal holds at most 8,800 entries and 3,000,000 UTF-8 bytes. It reserves 24,000 bytes per required landing or cancellation. Check the full cancellation and return path before reserving any additional room. Existing v1 and v2 migrations must still work.
- The current ticket binds captain ID and revision. A repeated identical action returns its original receipt. A conflicting action, stale slot or failed write must leave the earlier checkpoint intact. A live observation belongs to the sortie until a valid extraction and durable transaction. Local replay does not provide external authentication of a player.
- Surface gates, orbital berths, heavy slips and jump arrival have different physical tests. Fleet escorts have tactical eligibility rules. Jump convoys represent actual funded lots. Industrial work, cargo, loose fragments, stock and goods in transit use separate accounts. The stored home port can differ from the deployed vessel's actual mooring. Only regular ships may travel beyond Lyra. Rime and Ione have no surface landing service.

### Reproduction

Use Bun 1.4.5 and Python through uv. From the repository root, with the original detached v0.6.5 delivery in a separate directory, run these commands in Bash. Use a fresh worktree and fresh output names.

```bash
set -euo pipefail
audit="$PWD/evidence/fv-007/foundation"
delivery=/absolute/path/to/Jump-Gate-delivery
root="$(mktemp -d)"
git worktree add --detach "$root/merge" 02da1c8bf4cb995db6d0abc456459e9f1c96cb10
cd "$root/merge"
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python scripts/package_offline.py
zip=dist/Free-Vector-v0.6.5-Offline.zip
uv run --no-project python scripts/package_offline.py --verify "$zip"
cmp "$zip" "$delivery/Free-Vector-v0.6.5-Offline.zip"
uv run --no-project python "$audit/verify-foundation.py" "$PWD" "$delivery"
bun test
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
bun src/replay.js > dist/replay.json
cmp dist/replay.json evidence/replay.json
bun "$audit/journal-audit.js" > dist/journals.json
cmp dist/journals.json "$audit/journals.json"
uv run --no-project python scripts/qualify_jump.py "$zip" --reproduce dist/merge-reproduction.json
uv run --no-project python scripts/verify_evidence.py "$zip" --extended --receipt dist/merge-review.json
```

The verifier accepts an optional third argument naming the original Pages wrapper ZIP. Use the merge's [browser instructions](../GETTING_STARTED.md#exercise-the-packaged-game) for Playwright. Compare the fresh Jump Gate voyage with `--compare evidence/fv-006e/jump`. Replay `smoke_jump_controls.py` independently. Timing and screenshots may vary.

### Resume order

Read the latest entry below, then inspect `git status --short --branch` and `git log -3 --format='%H %T %s'`. The local branch is `fv-007/corporate-sovereignty`. The only changes at this stage are this file, the continuity document and evidence under `evidence/fv-007/`. No gameplay changed. Confirm the decision against the exact head, tree and ZIP before implementing anything. If no decision is recorded, the next action is to obtain it from Trent.

After acceptance, Batch A covers the optional state machine and the evidence admission contract. Batch B covers Chapters I–III and evidence custody. Batch C covers Chapters IV–VI, bounded reputation and regional consequences. Batch D covers migration, interface, recordings of every ending, packaging and CI. Record each source identity, executed checks, failures, limitations and next action. No merge, tag, publication or FV-008 work is authorised.

## Completed foundation replay · 15 December 2026

The first local investigation commit is `130a3aeecc2b1983f2c22150420db3d1e766d083` with tree `1b254d1f3e7fbaba3ff7c1663a9b89703d0045e9`. All game tests below ran against clean merge `02da1c8bf4cb995db6d0abc456459e9f1c96cb10`, tree `980a12089a8f2cfc8569e9f8bf38a7024d63b894`. Read the current documentation commit and tree with `git log -1 --format='%H %T %s'`. The private foundation package records the final local identities in SOURCE.json.

- The extended historical replay, vendor audit, rebuild and receipt comparison passed. The [merge review](../evidence/fv-007/foundation/merge-review.json) has SHA-256 `01fceb04da562776c38afcf4e2d4abc1c6674c6535ec96115a4c355bf9c7f815` and the reproduction has SHA-256 `24d19fe6c4d2d623365248c480f38e3ca638d2902365c10da1586342c4e47a8b`. Both match the original structured receipts after substituting the merge commit. The game ZIP digest is unchanged. The simulation repeated 1,008 of 1,008 transits.
- The [fresh offline browser results](../evidence/fv-007/foundation/merge-browser.json) cover Chromium 151.0.7922.34 on SwiftShader at 1280 × 720 Retro. Three fresh profiles, 18 screenshots, zero browser errors and zero unexpected requests. The regular voyage matched both prior recordings across 51 commands, all four saves, gate and docking samples and eight receipts. One alloy cost 52 credits. The dispatch earned 745, the outbound toll cost 40 and the sale earned 269. Net gain was 922 credits. Home at Courier Deck, revision 409, balance 201,508.
- The Shrike replay matched 32 commands, three receipts and both moorings. The same hull returned from Spindle to Sawtooth at revision 378 with 237,685 credits. Veil denied entry. Cancellation before admission and during transit preserved the same checkpoint. Browser sampling ticks differed. Two negative controls on temporary copies rejected a changed balance and a changed cancellation checkpoint. No original input was edited.
- Changes in this follow-up are limited to this file and checks and observations under `evidence/fv-007/foundation`. All 43 pinned files and the line bounds of 35 citations were checked independently in local clones. Ownership of the disputed records and the fates of earlier characters remain open questions. No earlier evidence or donor content changed.

To reproduce the browser comparisons from the clean merge checkout after the commands above, set CHROME to the Chromium executable. If using the private capture set, replace dist/fresh with the path to its captures directory and skip the first three lines.

```bash
pilot=(uv run --no-project --with playwright==1.62.0 python)
"${pilot[@]}" scripts/smoke_jump.py "$zip" --chromium "$CHROME" --out dist/fresh/jump --compare evidence/fv-006e/jump
"${pilot[@]}" scripts/smoke_jump_controls.py "$zip" --chromium "$CHROME" --out dist/fresh/heavy
uv run --no-project python "$audit/check-browser.py" dist/fresh
uv run --no-project python "$audit/check-negative.py" dist/fresh
uv run --no-project python "$audit/check-continuity.py" --Free-Vector . \
  --CorpoWars /path/to/CorpoWars --CorpoWars3d /path/to/CorpoWars3d \
  --OFFLINE-GAMES /path/to/OFFLINE-GAMES
```

**Next action · owner decision pending.** Record Trent’s explicit acceptance of the exact reviewed head, tree and ZIP before implementing Batch A. Check the current conversation for new instructions. A separate owner decision is still required for any eventual release. Hardware qualification and the historical software performance failures remain open.

## Owner clearance · 15 December 2026

Trent answered **PASS** to the exact candidate, tree and ZIP in the foundation review. [The decision](../evidence/fv-007/baseline.json) supersedes the pending status above. The last private preflight commit was `6766594e1d36db0b29e56a80946118ad568c0837`, tree `6f90ab061b6ed94691ee63f244d8a32a99939e75`. Its Git bundle was restored into a repository containing only the merged history and the independent audit passed there. The authorisation covers implementation and draft PR review. Dedicated hardware qualification is still outstanding.

Next implement the opt-in case ledger in the v3 command stream. Preserve legacy prefixes and protect reserved entries for cancellation, docking and return.

## Batch A · foundation, continuity and command authority

Source `be60c61df916ece37f641862077e9f084258e72f`, tree `47dec22196aa0d949e867fbdecfddc1882c3cd58`, follows the recorded PASS at `36054ebebdb939c5834a8831b55b9106eb708418`. Files added since preflight include the baseline decision, AGENTS instructions, src/sovereign-case.js and tests/sovereign-case.test.js. The case state has a single active assignment, ordered evidence and chapter decisions, bounded regional accounts and a finite 12,000 credit investigation trust. Ordinary market balances remain separate.

Executed `bun test tests/sovereign-case.test.js` with Bun 1.4.5. Two tests passed, 17 assertions and no failures. This phase exercises admission and ledger invariants only. The flight verifier, authored chapters, migration and interface are being integrated separately. Next attach the charter to the v3 pilot command stream, validate actual extraction and record relevant industrial and jump evidence. No candidate or physical qualification yet.

## Batch B · field work and documentary custody

Local source `61904d59026415fdedd0555d8af615fe3395af14`, tree `bf746ad001493c20e7578e84adb5101be6d45feb`. Batch A reached GitHub as `c15b532c0745cbd21d248f1db463b40a7a42e60e` with the same tree as its local source. The service assigns new commit metadata when storing the verified Git tree.

- Implemented the courier, orbital records, archive, surface assay, belt extraction audit, industrial escort, distress, recorder and convoy operations. The first two chapter interiors use Cinder surface aprons and Sawtooth. Frontier entry requires the existing Jump Gate network. A field observation becomes durable only when its replay completes the ordered stages and deck or external crossing.
- Files include src/sovereign-inquiry.js, sovereign-flight.js, sovereignty.js, career.js and fleet-log.js with their tests. The shared catalogue in sovereign-story.js also imports sovereign-charter.js. Both halves ship together to keep imports valid and stable across chapter decisions.
- Executed `bun test tests/sovereign-{case,flight,story}.test.js`. All 15 passed with 6,649 assertions. An unaided 5,024 tick control run delivered the packet. The first sweep passed 917/954, exposing wing and deck collisions. Early departure now waits for clearance and the wing keeps clear of recovery. After correction 954/954 passed. A Seeker plane crossing had only 0.1706 mm of approach clearance and rounded to zero in the displayed trace. The flight checker inspects unrounded geometry. A preliminary pre-fix tape was rejected at CS03 revision 388 on all three routes. Replace provisional inputs only by reflying from the original surface career.
- The first case-ledger integration test incorrectly expected a thrown exception for archival practice. The live function returns null and produces no payment command. Checked null both before and after extraction. One early graph test expected standing-adjusted ties. A separate enumeration found that all 120 raw ties resolve by standing. No decision rule was changed to satisfy the test.

Next verify all remaining mandates, late-game fleet deployments, funding, retries, independent input replay and each terminal journal. The source profile sweep is a simulated matrix, separate from frame rate or hardware qualification.

## Batch C · mandates, influence and settlement

Source `f31e93931eaa56dbfd8e3f00e9ebb1b5ba653a59`, corresponding GitHub commit `fe0fb3ef18e955c54b51f2ddf7524adc26b58457`, tree `20c23794e4a73711b07f635fec74459d237d3356`. The field implementation is also at GitHub `53f7c6f874d8d5e3799d76bafc1c3609ccbba38a`. Its matrix receipt is in `574a400645b0ca122318a6ead41dce49797d303d`.

- Completed Chapters IV–VI including the competing terms at Vault and Spindle, fleet protection, drive telemetry, the wreck and the three-stage closing operation. The shared catalogue supports 15 different replies to earlier choices. Regional access constrains sponsorship for three successful returns. The pilot can still trade independently.
- Added scripts/sovereign-voyage.js, verify_sovereign_voyage.py, sovereign-corpus.js, tests/sovereign-ledger.test.js, test_sovereign_voyage.py and the input tapes and exports in evidence/fv-007/playthroughs. Re-run `uv run --no-project python scripts/verify_sovereign_voyage.py evidence/fv-007/playthroughs --extended` and `bun scripts/sovereign-corpus.js | cmp - evidence/fv-007/histories.json`. The matrix command is `bun scripts/sovereign-flight-matrix.js | cmp - evidence/fv-007/tactical-flight.json`.
- Executed all three branch recordings from the 378-entry surface pilot and checked them independently. Each route had one unsuccessful departure, 18 extractions, six votes, a reopened completed career and a return to free trade. The automatic control profiles spent 159,600 to 161,975 simulated ticks, with no measurement of human playtime. All three finished with 210,945 credits. The first story text revision changed the signed vote receipts, so the final recordings were generated again after editing.
- Independent physical matrix passed 1,512 cases with 1,296 carrier recoveries and 216 slips. The completed seeded corpus ran 1,000 distinct choice and crew combinations, 1,000 complete economic histories with 18,000 payouts, 1,000 failed writes and 1,000 closed journal restorations. All 36,000 duplicate requests were rejected. All 729 mandates were covered with 243 paths per ending and 246 ending against the last vote. The standalone voyage verifier passed five negative and positive tests. The integrated case, flight, view, story and ledger tests passed 24 tests. No unresolved failure in this phase.
- Next finish Batch D with the desk, synthetic input and migration tests, complete browser and regression runs, independent package reproduction, exact-source CI and owner handoff. Campaign controls may be tested with the starter pilot. Physical controllers and hardware remain unqualified.

## Batch D · integration and package checkpoint

| Layer | Local commit | Corresponding branch commit | Tree |
| --- | --- | --- | --- |
| Runtime, version, migration and build | `5f610111d7b496f182d07c584c0b43a950f41281` | `9d7e122e4b5dfb0a087e6653d69388119fe23532` | `7aa28386170da5bd3d6b42437b32ff2f8e186353` |
| Campaign browser | `1adcb3d1a3a1690ed356d17ab7ea28e34b7e0e7d` | `9f878c2282cd0266fae5e02fdf92f148a47bbbe9` | `5fde82ba97f84def13cc6b97ddf4eb10c800a330` |
| Qualification and CI | `ea40cbe92467cbee53c39734d2280e521aeacf3a` | `3c9a4f70e96a332667cc59cca34bfee50d87109c` | `471e7c2b48049020cafdb725f75af9bb6b10b2b4` |

Changes include the port and flight integration in career-desk.js, port-ui.js, main.js and capital-view.js, new sovereign-board.js, sovereign-view.js, sovereign-sector.js and style.css. Package metadata, the offline instructions, checksums, migration replay, browser exercise and extended verifier are staged on the review branch. Inspect file lists via `git diff --name-status 02da1c8 HEAD`. The authoritative identity for any final handoff is its detached review receipt. Keep local receipts out of tracked inputs when they contain the commit or tree being identified.

- Game ZIP SHA-256 `2f7ac60217ea92a1d3a762d0897a8c82cea5177cafccf31396661a5ab7df6b12`, 2,149,754 bytes. The [migration replay](../evidence/fv-007/migration.json) passed two identical runs. The exact [Chromium campaign exercise](../evidence/fv-007/campaign/browser.json) passed in 178.464 wall seconds with 11 captures and no external requests. The first hearing matched the full voyage’s stored bytes. Practice paid nothing. Real keyboards and controllers were represented by automated events. One port layout wraps Campaign to a second row. It remains reachable with the shoulder buttons.
- Executed the [campaign reproductions](../evidence/fv-007/README.md#reproduction) and rechecked the 1,000-history hashes on the final three journals. The first full suite ran concurrently with accelerated test loads and three software browsers. It had 622 passes and two timeouts in tests/fleet-flight.test.js at 6,222.96 ms and 5,448.50 ms against the unchanged 5,000 ms default. The two cases were the Classic boosted dive for every hull and the Peregrine Prism Fan collection. Keep the failed log with the detached review. No threshold changes are permitted by this exercise.
- Next collect the remaining legacy browser and software performance captures, write qualification.json last, then rerun the full suites in isolation. Check [all commands](../GETTING_STARTED.md#verify-and-build) in a clean checkout of the GitHub head. Verify every hosted job and bind the results to the same game archive. Preserve earlier failures. The only requested public action is a draft PR.

## Batch D · archive qualification and handoff

GitHub `86dc8f322c6be3fc3eadd4a55b111a98530d1e98`, local `5d8bfc794ab794a719c299a870302b734e472827`, identical tree `302f6d200513e39753e3e06803a4f0aa2d27cfe2`. This identifies the full source, tests, guides and captures before this closing note. See `git diff --stat 02da1c8 86dc8f3` in the fetched branch. The final GitHub commit, its tree and the hosted run belong in the detached receipts and draft PR. The earlier owner PASS covers the baseline only.

- Added the regular voyage at `d25aee9d34091a61b16ad2f2ae95bdd722529f63` under evidence/fv-007/jump, then heavy, both performance observations and qualification.json. The [qualification manifest](../evidence/fv-007/qualification.json) binds 163 evidence files. Its own SHA-256 is `f860d8148c50e972bbaf5af45a187c16712ce39c3916cb0e0f4888445b37c634`. No package input changed. The game SHA-256 remains `2f7ac60217ea92a1d3a762d0897a8c82cea5177cafccf31396661a5ab7df6b12`.
- Chromium on the offline ZIP passed the recorded Prospector voyage, fleet and Helmsman exercises, orbital income and discovery navigation, physical gate trips and the campaign UI. The regular traveller reached revision 409 with 201,508 cr. The Shrike returned to revision 378 with 237,685 cr. The legacy runs are separate from the [three case histories](../evidence/fv-007/playthroughs/README.md).
- Performance **FAIL**. SwiftShader 1920×1080 High delivered 19 frames in 15.8994 seconds, 1.195 FPS against 60. The seven Retro fleet observations ranged from 6.678 to 14.690 FPS, also below target. Earlier software failures stand. A physical controller, dedicated GPU, hardware endurance and human pacing are unmeasured.
- Isolated rerun of `bun test tests/fleet-flight.test.js` passed 8/8 with the original timeout. The full isolated `bun test` passed 624/624 across 100 files in 93.69 s. `uv run --no-project python -m unittest discover -s tests -p 'test_*.py'` passed 34/34. `bun src/replay.js | cmp - evidence/replay.json` matched.
- Next verify the clean fetched review head. Use [the build and verification commands](../GETTING_STARTED.md#verify-and-build), check the detached reproduction against all archive members and compare all 15 hosted jobs with the head and ZIP. Read the draft PR for final results and check the receipt identity before resuming. A changed runtime requires new captures. Preserve historical files and negative results. For owner play use [the field guide](CORPORATE-SOVEREIGNTY.md). Stay at FV-007 pending a new owner decision.
