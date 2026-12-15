# FV-012 · Industrial Empire checkpoints

Work on `fv-012/the-industrial-empire` only. Each batch below has a source tree and an explicit reproduction command. A following checkpoint records the preceding commit so the file never needs to contain its own digest. Use [the foundation](INDUSTRIAL-EMPIRE-FOUNDATION.md) for the exact scoped owner decision and the Generation I boundaries. Never merge, tag, publish or start FV-013 from these records.

## A · Ownership foundation

The clean #23 final candidate reproduced the v1.1.0 bytes, the original replay, independent career reports and reference pilot. Local results were 739 Bun tests, 447,469 assertions, 105 Python tests and zero failures. [Hosted PR run](https://github.com/QSOLKCB/Free-Vector/actions/runs/49571373848) passed all 19 jobs. [Pages](https://github.com/QSOLKCB/Free-Vector/actions/runs/49573413444) built and deployed the merged tree. Earlier failures remain in the FV-011 archive.

The v3 activation identifies the operator from the journal, keeps property payments separate from working capital and provides a byte-identical pre-enterprise export. At the staged A tree, 24 tests and 879 assertions passed. The study compares the restored journal after every step across 1,000 title, cash and migration histories, 9,000 transitions in all. Quota failures, a competing window, a changed operator and conflicting ticket left the prior balance or checkpoint intact. Each history can count for several properties of the same experiment.

```bash
bun test tests/{enterprise-registry,merchant-log,industry}.test.js
bun scripts/enterprise-registry.js | cmp - evidence/fv-012/enterprise-registry.json
```

Next connect warehouse custody and industrial work to the signed public ledger. Reserve a terminal exit before accepting private work.

A source `7ad5f19fefb17d59f402bb498aeb3c044cc2c2d7`, tree `f2703b7e691a3731d85ee37cdfc0c6c39cd53d93`. The [merge checks](https://github.com/QSOLKCB/Free-Vector/actions/runs/49573414722) finished with 19 successful jobs.

## B · Production and storage

An isolated checkout of the staged B tree passed 22 tests and 1,051 assertions. The synthetic study matched all output bytes with 1,000 production and 1,000 warehouse histories. Across 25,607 events the independent table checked 3,000 batches in all eight recipes. The 4,096-shift run retired 60 iron for 30 steel, 1,920 CR in processing and 200 CR in maintenance. No batch completed on menu time. A full shelf waited, suspended work retained its inputs, and recovery at the entry and byte caps returned unfinished inputs in one receipt. No geological or mass conversion assumptions were added.

```bash
bun test tests/{enterprise-production,enterprise-registry,industry}.test.js
bun scripts/enterprise-production.js | cmp - evidence/fv-012/enterprise-production.json
```

Next reserve a packet on an existing commercial lane, verify loss, refund and recovery, and keep a path to close both cargo and work at the journal limit.

B source `6c82abaf2e02af50ed8585b1396fd1814013cee4`, tree `23bffaf2f7778bc199eef8bdc03f39ea7534bb51`.

## C · Commercial integration and the industrial voyage

Three hundred and thirty-four funded sales, 333 private transfers and 333 purchases exercised all 14 orbital directions. The [reference career](INDUSTRIAL-EMPIRE-VOYAGE.md) closed its 26 orders with nine iron recovered, one held back, four steel converted to two trusses and one funded packet delivered. Holding the same watch back refunded the buyer and left one recoverable truss. The supplied receipts preserve the actual amounts.

The working selection passed 84 tests and 19,927 assertions, plus a separate 110-assertion maximum-capacity case. The first run of the new supplier regression showed 453 CR instead of 445 CR after two crystal lots were set aside. The four-lot sale gained 32 CR even if the reservation was cancelled. Charge the bid against recallable supply until the packet settles. The corrected regression passed all four assertions. The prototype transport oracle also distinguished signed zero unnecessarily. It now checks the sum of the actual counterparties.

A new public batch could occupy the last journal slot. The post-activation public bin now reserves an exit while processing. Emergency cancellation retains the original materials for collection at the same public port. The 12-facility test covers 48 distinct batches at the byte and entry caps with a separate reserved descent. A loss also rolled out of the last 33 merchant rows on a later flight. Keep the full terminal row on its own journal entry. The first orbital mesh comparison found a float32 panel outside a Cinder West box. Snapping to 1/128 m corrected it. An obscured surface sign moved clear of a gantry. The original collision envelope, lanes and service gates remain authoritative.

```bash
bun test tests/enterprise*.test.js tests/merchant*.test.js tests/{industry,industry-panel,structures,orbital-layout,orbit-view}.test.js
bun scripts/enterprise-transport.js | cmp - evidence/fv-012/enterprise-transport.json
bun scripts/enterprise-voyage.js | cmp - evidence/fv-012/enterprise-voyage.json
uv run --no-project python scripts/package_offline.py
```

The v1.2.0 runtime is frozen here for paired Observatory measurements and fresh browser captures. A preliminary browser pass on f33eacabd4b0 preceded the supplier correction. Supersede those captures. Next run all historical tests, independently rebuild the ZIP, and gather the detached receipts and hosted checks. The screenshots and timings must identify the tested build.

C source `20e949d62af754e6ebf5c4401ddd694e3e97a072`, tree `65d71d5a4a3646bb73d60dc460fccb24e2dfc6e6`. The historical extended verifier reproduced the exact [FV-011 review](../evidence/fv-012/foundation/FV-011-Review.json) and [reproduction receipt](../evidence/fv-012/foundation/FV-011-Reproduction.json). For both sets of 19 hosted jobs and the two Pages jobs see the [recorded conclusions and selected log lines](../evidence/fv-012/foundation/hosted-011.json).

## D · Qualification and owner handoff

### First package and correction

The [initial D evidence](https://github.com/QSOLKCB/Free-Vector/tree/a9492ae30814471534d830481efeb21c639f0c97/evidence/fv-012) is preserved at commit `a9492ae30814471534d830481efeb21c639f0c97`, tree `9115b87fbcbbf2a18733c77154b2b8006ca7fc91`. It used the C runtime and ZIP `bdef796c358cf721811730ccd89f299ff365b3353488a25ce8172f6bc5097474`. The preflight passed 768 Bun tests, 448,919 assertions, 111 Python tests and the standard evidence verifier. At revision 403 the Accounts panel showed “−0 cr” for cleared escrow. The underlying funds matched. Unary negation on empty debit totals also affected a new account. The [failing test](../evidence/fv-012/observations/zero-before.txt) now [passes](../evidence/fv-012/observations/zero-after.txt) with explicit subtraction from zero.

The correction is `a7bd7d60beab73460d2049fb28c14c87607b2cac`, tree `78f0c1f6e91dc5ab9ec666b564aaff7dba781bb8`. Reproduce with `bun test tests/enterprise-registry.test.js -t 'empty account'`. Repeat the browser runs and measurement protocol on this version. The deterministic journal receipts and study JSON remain byte identical.

### Owner candidate

The corrected runtime has SHA-256 `94732763a10c02d3b63a676e9359989cabc86bed868547024a2c8b78010a78c9`. Its five-member v1.2.0 ZIP has SHA-256 `bfe25fb7b1db9893a25c7bada1d9905b14c2762d1a7ed1a2a2992bd979c9ad86`. Check the full D commit and tree in the detached FV-012-Review.json and FV-012-Reproduction.json against [draft #24](https://github.com/QSOLKCB/Free-Vector/pull/24) and the first lines of its flight job. Both receipts are created after the commit to avoid circular references. [Qualification](../evidence/fv-012/qualification.json) pins the runtime, tools, measurements and evidence from this tree. The earlier 1,939 evidence files retain their original bytes.

The first Python pass ran before the package audit and baseline JSON existed. Two of 105 tests raised FileNotFoundError. After generating both records and adding six evidence tests, 111 passed. The installed Chromium wrapper lacked its binary. Specifying the Chrome for Testing 151.0.7922.34 headless executable worked. All nine [packaged desk checks](../evidence/fv-012/enterprise-browser.json) passed, including simulated reconnect, purchase confirmation, order reservation and restore in a second profile. No browser error or unexpected request was recorded. The held inputs are synthetic. Physical controls remain open.

A separate [offline escort](INDUSTRIAL-EMPIRE-VOYAGE.md#repeat-the-keyboard-trial-in-the-offline-game) checked the actual sale and upgrade. The first harness attempted a string predicate through Playwright's wait helper. The offline content policy refused it. The final script polls the displayed state and public flight report directly. The package policy stayed unchanged. Two profiles then restored the departure and the upgraded career. The corrected package passed 112 Python tests including a new negative check for the escort and displayed amounts. The cleared balance displayed 0 CR, with all final player fields matching the fixed flight.

All six Flight Observatory captures passed integrity and failed the 60 FPS target on SwiftShader. The separate settlement study measured an additional 0.153 ms for two completing batches and two starts relative to merchant-only play. Read [the experiment boundaries](PERFORMANCE.md) before drawing conclusions. Inspect [the original quote failure](../evidence/fv-012/observations/) and the missed-watch branch in the [voyage](../evidence/fv-012/enterprise-voyage.json) alongside the successful trials.

### Resume from a clean clone

Use Bun 1.4.5, uv and Python 3.12. The regression script requires full Git history and an unused output path. The separate browser check needs Playwright 1.62.0 and a Chrome executable. Use a fresh output path to retain prior measurements.

```bash
git switch fv-012/the-industrial-empire
git log -1 --format='%H %T'
git diff --exit-code 189d292dbcdfa6ad4ada344ce2bdf38f63e74d97 HEAD -- evidence ':!evidence/fv-012'
bash scripts/enterprise-regression.sh dist/enterprise-review
game=dist/enterprise-review/Free-Vector-v1.2.0-Offline.zip
uv run --no-project python scripts/observatory.py verify evidence/fv-012/performance --zip "$game"
uv run --no-project python scripts/smoke_enterprise.py "$game" --chromium "$CHROME" --out dist/check-enterprise.json
bun scripts/enterprise-cost.js > dist/cost-local.json
```

Compare the local log headers and counts against the exact head on [Flight checks](https://github.com/QSOLKCB/Free-Vector/pull/24/checks). For a new review, capture the completed PR run, all 20 job identities, steps and matching log lines as FV-012-Hosted.json in the regression directory. The [review script](../scripts/review_enterprise.py) checks these results against the clean local run, embeds five exact voyage checkpoints and rejects a partial package. Use the independently supplied review ZIP digest when verifying an existing handoff.

```bash
uv run --no-project python scripts/review_enterprise.py assemble dist/enterprise-review
uv run --no-project python scripts/review_enterprise.py verify dist/enterprise-review/FV-012-Review.zip "$REVIEW_SHA256"
```

Next, use [Two dock trusses for Meridian](INDUSTRIAL-EMPIRE-VOYAGE.md) for the owner test. Record the exact head, tree, archive digest, expected and observed balances in both profiles. The public starting pilot has a historical synthetic funding study. Keep personal files private. Preserve the Generation I, [workstation](OBSERVATORY-HARDWARE.md), human and publication decisions separately.
