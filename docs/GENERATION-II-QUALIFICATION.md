# Generation II qualification · owner review

The review covers the stack on [Industrial Empire #24](https://github.com/QSOLKCB/Free-Vector/pull/24). The baseline merge `93c2b8939e3be42958e03889e1b2180c3753c623` and reviewed head `fd66b122368e7e05432f7617f91955777d935167` share tree `5cbbfbb79f91dfafbe886841883fe7b3f90bd965` and reproduced ZIP digest `bfe25fb7b1db9893a25c7bada1d9905b14c2762d1a7ed1a2a2992bd979c9ad86`. The foundation replay uses the historical reader. The unchanged evidence tree contains 1,986 tracked files.

## What to compare

| Candidate | Replay in the current source | Independent check |
|---|---|---|
| [013](../qualification/013) | Ship acquisition, assignment, funded delivery, return and transfer of command | 1,000 ownership, crew, custody and settlement histories. Total cash includes crew and deposits. |
| [014](../qualification/014) | Delivered part, suspended core, physical docking, expanded platform and service | 1,000 construction histories across six classes, application of materials and labour, 39 host envelopes |
| [015](../qualification/015) | Recovery, repair and peaceful departure | 1,000 paired histories, four equally represented terminal paths, named convoy protected and uncovered |
| [020](../qualification/020) | [Grand Voyage](LIVING-FRONTIER.md), 17 flights, 68 transactions | 336 v1, 334 v2 and 330 v3 starts. Six charter permutations, 5,000 exact prefix checks, 3,000 duplicate tickets, 1,000 failed writes, 1,000 tamper cases and 1,000 rollback refusals |

The older reader trial uses revision 378 in v1.0, 379 in v1.1, 402 in v1.2, 415 in v1.3, 432 in v1.4 and 444 in v1.5. Each of the first five readers refused its successor’s incompatible stream. v2.0 makes no new journal epoch. Repeat with the review Pilot.json and six clean source directories ordered by version.

```sh
bun test
uv run --no-project python -B -m unittest discover -s tests -p 'test_*.py'
uv run --no-project python -B scripts/package_offline.py
ZIP=dist/Free-Vector-v2.0.0-Offline.zip
uv run --no-project python -B scripts/qualify_frontier.py "$ZIP" --extended --out dist/review
bun scripts/frontier-readers.js dist/review/Pilot.json ../gen1 ../merchant ../fv ../check013 ../check014 ../check015
uv run --no-project python -B scripts/smoke_frontier.py "$ZIP" dist/review/Pilot.json "$CHROME" dist/review grand
```

Use Bun 1.4.5, a clean full Git checkout, Python 3.12, Playwright and the path to a WebGL 2 Chromium executable. The verifier independently builds in a second worktree, compares archive bytes and replays every pin. The detached review in each bundle binds the actual head, tree, parent, job results and archive. Match the SHA-256 manifest to the draft. Results from the earlier packages do not certify a later build.

## Performance and unresolved boundaries

Use the [Flight Observatory](FLIGHT-OBSERVATORY.md). Compare the exact FV-010 and FV-020 packages with the same High living-world workload. Use the committed inputs and raw timing reports in the detached FV-020 review. The independent settlement probe compares identical throttle and boost with traffic observation enabled and disabled. It excludes rendering, storage, browser scheduling and the GPU. Keep the [historical failures](PERFORMANCE.md), including the 32 failed software captures in the earlier comparison and the six failed FV-012 trials.

Physical GPU performance at 1920 × 1080 High, the 60 FPS target on the owner machine, controller ergonomics and the 20, 30, 30 and 60 minute real-time endurance runs remain unqualified. A clean job verifies execution and evidence integrity. It cannot certify target frame rate, human feel, driver compatibility or owner approval.

The busiest loops are bounded by admitted properties, crews, active shipments and recent receipts. The journal is finite and replay costs grow with its length. Owner testing should include full storage, ordinary keyboard flight, the controller, an offline restart and each optional desk. Preserve individual package digests when reporting a fault. Do not reuse a result after a source change.
