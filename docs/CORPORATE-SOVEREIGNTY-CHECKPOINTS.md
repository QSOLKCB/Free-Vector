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
