# Free-Vector v1.1.0 · physical qualification

Use the exact candidate checkout, an installed desktop Chromium browser and a quiet, mains-powered workstation. The known Ubuntu 26.04.1, Ryzen 9 5950X, RTX 5060 Ti 16 GB, 30 GB RAM, 1920 × 1080 and Bun 1.4.5 details are a planning reference. Read the actual identity from the receipt. Physical hardware remains **NOT RUN** until a real rig supplies its own evidence.

For independent Generation I recovery, use the earlier [PR #22 workstation instructions](https://github.com/QSOLKCB/Free-Vector/blob/2c226188683303fa7d86080ca02f98daf197af2c/docs/OBSERVATORY-HARDWARE.md) and that checkout. The charter changes the runtime. A successful run on either package applies only to that tested package.

## Prepare the rig

Use a native Linux desktop with the display awake, no other benchmarks running, the same power settings throughout, and a visible browser window. Record the physical display mode, refresh rate, compositor, scaling, driver settings and any thermal or background-load anomalies in the accompanying notes. Avoid moving the window, resizing or changing tabs. The browser uses a fixed 1920 × 1080 CSS viewport at DPR 1. A viewport does not establish physical panel resolution, scanout or input latency. XRandR may describe a virtual screen under Wayland.

The strict dedicated route targets the nominated NVIDIA workstation. It needs a working `nvidia-smi` and one matching installed card. Supply a distinctive model string containing a number. Chromium must independently expose that card through WebGL. Missing driver data, a masked or different renderer, ambiguous cards or a software fallback block the claim. Other driver families need an independently checked inventory adapter. No switch permits treating SwiftShader as a physical GPU.

Install Git, Bun 1.4.5, uv, a desktop Chromium-compatible browser and normal GPU drivers. The Python driver uses the same pinned Playwright package as the browser checks. Prime the uv package cache before going offline. The game loads directly from the supplied ZIP into a disposable profile. No personal logbook, browser extension or retained graphics settings are used. The historical script and candidate runs launch fresh browsers serially.

## Owner run

Use a new clone or clean worktree. Enter the exact commit, tree and ZIP SHA-256 from the detached v1.1.0 review when prompted. Keep the checkout unchanged throughout the run. The shell driver runs the regressions, builds the archives, collects identity and trial evidence, and checks the resulting reports. Set `CHROME` to the browser path to override desktop browser discovery and `GPU_NAME` to override the expected RTX 5060 Ti model. On Ubuntu, point `CHROME` at a native browser executable if Chromium resolves to the Snap launcher. The launcher may report its own version and fail the browser identity check. If you change `GPU_NAME`, supply the same value to `--expect-gpu` on independent verification.

```bash
set -eu
git clone https://github.com/QSOLKCB/Free-Vector.git FV-011-lab
cd FV-011-lab
git fetch origin refs/pull/23/head
read -r -p 'Exact reviewed candidate SHA > ' CANDIDATE
read -r -p 'Exact reviewed tree SHA > ' TREE
read -r -p 'Exact reviewed ZIP SHA-256 > ' PACKAGE_SHA
test "$(git rev-parse FETCH_HEAD)" = "$CANDIDATE"
git switch --detach "$CANDIDATE"
test "$(git rev-parse HEAD)" = "$CANDIDATE"
test "$(git rev-parse 'HEAD^{tree}')" = "$TREE"
test "$(cut -d' ' -f1 evidence/fv-011/Free-Vector-v1.1.0-Offline.zip.sha256)" = "$PACKAGE_SHA"
bash scripts/qualify-workstation.sh "$HOME/FV-011-owner"
```

The three repeats of each of 56 matrix configurations, twelve comparison trials and four endurance runs take **at least 191 minutes** in series before setup, regressions, browser startups and overruns. Keep the terminal open. The owner script creates a new output directory and leaves `STATUS` at **INCOMPLETE** until the measurements and checksum checks finish. Both short browser checks use SwiftShader. The voyage uses a controlled clock. The dedicated trials launch separately with normal hardware rendering.

The dedicated summary in `FV-011-Workstation.json` requires the exact reviewed checkout, matching lab configuration and complete 184-trial schedule. For each High workload one failed repeat leaves the result **FAIL**, even if the average across three trials exceeds 60 FPS. Each soak reports FPS and duration separately. Tail latency remains visible. A completed script can legitimately report performance failures. The owner playthrough and [physical input record](#human-controller-record) remain separate.

## Detailed laboratory commands

For separate sessions run from the exact checkout. Use a fresh output path each time. `BASE` must identify the exact v1.0.0 offline archive. These commands reproduce it from the PR #22 candidate and check the digest before use.

```bash
set -eu
LAB="$HOME/FV-011-separate"
mkdir "$LAB"
CHROME="$(command -v google-chrome || command -v chromium)"
git worktree add --detach "$LAB/generation-i" 2c226188683303fa7d86080ca02f98daf197af2c
(cd "$LAB/generation-i" && uv run --no-project python scripts/package_offline.py)
BASE="$LAB/generation-i/dist/Free-Vector-v1.0.0-Offline.zip"
printf '9863a4d55ecc1c6776da606fe411aa5778a28fb415c0720146b076f210608dfe  %s\n' "$BASE" | sha256sum -c -
uv run --no-project python scripts/package_offline.py
ZIP=dist/Free-Vector-v1.1.0-Offline.zip
observe() { uv run --no-project --with playwright==1.62.0 python scripts/observatory.py "$@"; }
observe run "$ZIP" --chromium "$CHROME" --mode dedicated --expect-gpu 'RTX 5060 Ti' \
  --suite compare --baseline "$BASE" --out "$LAB/pairs"
observe run "$ZIP" --chromium "$CHROME" --mode dedicated --expect-gpu 'RTX 5060 Ti' \
  --suite matrix --out "$LAB/matrix"
observe run "$ZIP" --chromium "$CHROME" --mode dedicated --expect-gpu 'RTX 5060 Ti' \
  --suite endurance --out "$LAB/soaks"
observe combine "$LAB/results" "$LAB/pairs" "$LAB/matrix" "$LAB/soaks" --zip "$ZIP"
uv run --no-project python scripts/verify_workstation.py "$LAB/results" --zip "$ZIP"
(cd "$LAB/results" && sha256sum --check SHA256SUMS)
```

The same run can be obtained in one invocation with `--suite full --baseline "$BASE"`. For a serial software diagnostic choose `--mode swiftshader --suite software --baseline "$BASE" --probe-other-tiers 1` and omit `--expect-gpu`. That configuration performs three reference pairs and three instrumentation pairs, all fourteen High recordings and short diagnostics at the remaining tiers. Short diagnostics carry **INCOMPLETE** performance status. Reducing a warm-up below two seconds or measurement below fifteen always excludes that sample from acceptance. A committed package and the matching `.zip.sha256` are mandatory for an owner run. `--development` visibly labels local probes. Never use one for acceptance.

## Reproduce the software observations

Use the setup through the definition of `observe` above on a fresh output path. The v1.0.0 reference schedule included all fourteen High workloads, two plans across the three other tiers and twelve paired recordings. The commands below repeat that schedule with the v1.1.0 candidate and v1.0.0 reference. A schedule alone establishes no result. The fourteen plans preserve their Generation I workloads. Assess active merchant traffic separately using the merchant experiments. Use the actual checkout identity in every new record. Matching the schedule cannot reproduce host timings exactly.

Both earlier 68-capture series are preserved. The [corrected series](../evidence/fv-009/MEASUREMENTS.md) ran on `35b6e53499ef69dbfdadfa2b4887facb1ba3942b`. The [earlier observations](../evidence/fv-009/first-run/MEASUREMENTS.md) at `82406aaa1ff4aa83b16fe71b368ff2cb154acc38` had a different ZIP and a saved-tier audio defect. Reproduce those protocols with their own original scripts and packages.

```bash
capture_series() {
  local group=$1
  shift
  observe run "$ZIP" --chromium "$CHROME" --mode swiftshader --baseline "$BASE" --out "$LAB/$group" "$@"
  observe verify "$LAB/$group" --zip "$ZIP"
}
capture_series pairs --suite compare --repetitions 3
capture_series high --suite matrix --repetitions 1 --qualities high
capture_series tiers --suite matrix --repetitions 1 --qualities retro,classic,ultra --workloads atmosphere,fleet
observe combine "$LAB/software" "$LAB/pairs" "$LAB/high" "$LAB/tiers" --zip "$ZIP"
observe verify "$LAB/software" --zip "$ZIP"
(cd "$LAB/software" && sha256sum --check SHA256SUMS)
pilot=(uv run --no-project --with playwright==1.62.0 python)
"${pilot[@]}" scripts/observatory_render.py "$ZIP" --baseline "$BASE" --out "$LAB/matched.json" --chromium "$CHROME"
"${pilot[@]}" scripts/smoke_observatory_voyage.py "$ZIP" --cycles 3 --out "$LAB/cycles.json" --chromium "$CHROME"
```

Keep other performance jobs idle during these commands. The last two commands are additional diagnostics using externally controlled clocks. The first drains each frame with a colour readback and the second replays complete flight plans at Retro. They answer different questions from the wall-clock benchmark. See [v1.0.0 pacing and coverage](../evidence/fv-010/MEASUREMENTS.md).

## What to compare

The [workload guide](OBSERVATORY-WORKLOADS.md) specifies the fourteen traces. Every recording starts from seed 49619. Run-length encoded commands, versioned workload identity, ruleset, admitted tick count and a cumulative input fingerprint are in the raw trial. The verifier checks the admitted prefix of each tape and matches it to warm-up plus measured ticks, including transitions. A slow browser can observe only the start of a long operation. Check `scriptsCompleted` and individual scene events before saying that the benchmark reached a particular event. The separate full-tape regressions establish end-to-end simulation outcomes.

| Suite | Work and timing |
|---|---|
| `reference` | Unchanged `scripts/benchmark.py --living` on both packages, alternating order by repetition. Great Rift Frontier, High chase view at 155 m/s, no steering, ruleset 5, 2 s warm-up, 15 s measurement. |
| `overhead` | Same candidate atmospheric plan with minimal then full probes, reversing order on the next pair. Both include interval recording. |
| `compare` | Both paired experiments. Report every trial, mean, median, minimum, maximum and sample standard deviation. |
| `matrix` | Fourteen workloads × four fixed tiers × three repetitions by default. `--qualities high --workloads station,fleet --seconds 60` selects longer diagnostic runs. |
| `endurance` | Dedicated only. No shortening, accelerated clock or stitching of partial runs. |

The mean target is 60 RAF intervals per second for **each** High workload at 1920 × 1080. Other tiers retain their own rendering caps. Retro uses 568 × 320 and Classic 1280 × 720 with this viewport. High and Ultra use the full buffer. Raw FPS and tail latency remain separate. Use [metric definitions](OBSERVATORY-METRICS.md) for the percentile, low-FPS, GPU query and submission details. Frame delivery to JavaScript cannot prove monitor presentation timing. Check elapsed time rather than assuming an exact cutoff. The observation ends on the first frame reaching the requested duration. Slow frames can overshoot substantially. Browser startup, shader warm-up and reporting also contribute to process wall time.

## Endurance, memory and interruptions

| Record | Minimum observed RAF and measurement wall duration | Repeated plan |
|---|---:|---|
| `stream` | 20 minutes | Low terrain flight and streaming |
| `commerce` | 30 minutes | Orbital traffic and docking, trade and return, jump and extraction |
| `battle` | 30 minutes | Fleet engagement, launch and recovery, destruction |
| `soak` | 60 minutes | All fourteen plans in declared order |

All endurance sessions use the High profile in dedicated mode. The first game frame after a completed plan enters the next ordinary simulation. An endurance run requires a full traversal of the declared list as well as the requested real duration. Each browser must also show an empty lab career slot and then restore the pinned historical surface-v3 fixture through the ordinary file chooser. The downloaded export must match the imported bytes. Career recovery occurs outside the timing interval. No endurance run is shortened to fit a wall-clock budget.

- `wallMs` covers child process work from trial setup through browser shutdown. `measurementWallMs` spans the measurement driver from the start request through detection of its end. `elapsedMs` is RAF time after warm-up. `simulationSeconds` is measured ticks divided by 120. Startup, menu and driver latencies have separate fields. The preserved legacy observer reports its own interval clock.
- The full driver samples before and after recording and periodically during it, aiming for five-second spacing on short runs and thirty seconds for endurance. Samples include available V8 heap data and individual browser, renderer and helper CPU times and RSS from CDP and Linux procfs. Shared memory can appear in several processes. Sampling and page scheduling can delay an observation.
- Device utilisation, temperature and free and used memory are whole-device NVIDIA readings. Other applications and the compositor contribute. Resource-specific byte counts are estimates. Driver-private memory and exact application VRAM usage remain **UNAVAILABLE**. A null field or empty sensor list means the source supplied no reading.
- Compare the same point of successive loops after warm-up. Inspect rising live counts, RSS, heap and effects together with disposal counters. Inspect console warnings and audio state. A live reusable pool or one pre-GC heap peak alone does not establish a leak.
- The parent writes the schedule before launch. Each child writes its trial with an **INCOMPLETE** marker and atomically replaces progress approximately every ten seconds, including sampled resources and recent counters. A separate watchdog stops a child after 180 seconds without progress or after a 240-second overrun. Context loss, a hidden tab, invalid rendering, failed checks, an interrupted browser or a crash must not produce a qualification pass.
- Preserve an interrupted directory intact, including `run.json` and `trials/` even if a hard power loss prevented seal creation. Start the affected protocol again in a fresh directory. The verifier rejects unfinished sessions. Never join short intervals into a completed endurance run.

## Human controller record

Use the [controller reference](CONTROLLERS.md) for bindings, presets and neutral re-arming. Run keyboard and mouse first. Repeat with each available physical device, using one unique output directory per session. Run this separately from frame timing. Choose one connected physical rig per new directory. Press and release a button so the browser can expose each device. A keyboard and pointer are useful for OS file pickers even when qualifying a different flight rig.

```bash
set -eu
ZIP="$HOME/FV-011-owner/Free-Vector-v1.1.0-Offline.zip"
CHROME=${CHROME:-$(command -v google-chrome || command -v chromium || command -v chromium-browser)}
read -r -p 'Rig, e.g. keyboard-mouse or gamepad > ' RIG
read -r -p 'Device, driver and connection without serial numbers > ' MODEL
OUTPUT="$HOME/FV-011-$RIG"
uv run --no-project --with playwright==1.62.0 python scripts/observatory_controller.py \
  "$ZIP" --chromium "$CHROME" --out "$OUTPUT" --rig "$RIG" --model "$MODEL"
(cd "$OUTPUT" && sha256sum --check SHA256SUMS && sha256sum SHA256SUMS)
```

Use `keyboard-mouse`, `gamepad`, `stick`, `throttle`, `pedals` and `mixed` for separate observations. Operate the game in the visible browser. Return to the terminal after each requested task. Report the observed result or skip the task if the required equipment or pilot is unavailable. Switching to the terminal itself creates focus changes. For the gate check, import a copy of an eligible test pilot into the isolated browser using the ordinary logbook, or record the test as outstanding. Do not rely on changes made inside the temporary profile surviving closure.

1. In Settings → Controllers, record the browser mapping, axis endpoints, centres, inversion, dead zones and drift at rest. Compare small, large and opposing inputs. Verify neutral steering after release.
2. Try idle, midpoint and full throttle. Distinguish a lever from spring-centred rate control. Try the rudder pedals singly and together. Compare each device with the mixed rig.
3. Use Free Flight and Fleet Academy. Note steering lag, heavy precision mode, controlled braking, approach guidance, deliberate takeover and physical slip recovery. Check Atlas selection, approach, admission and arrival in an eligible ship.
4. Pause with input held. Change focus, release and refocus. Disconnect and reconnect under load. Confirm no stale command fires, neutral re-arms the controls and one new input produces one intended action.
5. Navigate the campaign board, inspect a briefing and cancel without purchase or commitment. Open Traders, inspect schedules, compare markets and back out before signing any order. Record lost focus, unexpected repeats or simultaneous confirmation as defects.

The v2 control report resets its evidence window at each prompt. Move the mouse and press a key during every keyboard and mouse check, or move an axis or press a button on the device under review. For a focus check, leave and return to the game. For reconnection, unplug and reconnect the same device once the prompt has appeared. The browser may assign a new slot. A different model does not satisfy this check. Test one device at a time when their names are identical. Unobserved activity leaves a reported PASS incomplete.

The helper records browser device names, axis ranges, trusted event counts and connection events. It records no typed characters. It checks the presence of matching browser activity but cannot certify physical identity or response time automatically. Human observations remain distinct from synthetic regression inputs. The gamepad category requires a standard mapping. A specialist device relying on emulation must be identified in the notes. Review identifiers and diagnostic messages before sharing.

## Return and verification

Keep the complete owner directory with `STATUS`, `source.txt`, `qualification.log`, the detached review and reproduction receipts, `FV-011-Workstation.json`, `SHA256SUMS` and `measurements/`. Store the outer and measurement manifest digests separately. From the same reviewed checkout, verify a returned folder with the recorded measurement digest. Substitute the expected GPU model if the nominated rig changed.

```bash
set -eu
OUT="$HOME/FV-011-owner"
(cd "$OUT" && sha256sum -c SHA256SUMS && sha256sum SHA256SUMS measurements/SHA256SUMS)
read -r -p 'Previously recorded measurements/SHA256SUMS SHA-256 > ' MEASURED
uv run --no-project python scripts/verify_workstation.py "$OUT/measurements" \
  --zip "$OUT/Free-Vector-v1.1.0-Offline.zip" --manifest-sha256 "$MEASURED"
```

Return the complete measured output directory, including `run.json`, `trials/*.json`, `FV-011-Hardware-Report.json`, `FV-011-Performance-Comparison.json`, `FV-011-Endurance-Report.json`, `dashboard.html` and `SHA256SUMS`. Include the verified ZIP digest, candidate commit and tree, display and setup notes, any partial or failed sessions, and one `FV-011-Controller-Report.json` plus checksum file per physical rig. Keep separate runs in separate directories. Report unavailable rigs as **NOT RUN**.

Record the printed digest of each `SHA256SUMS` separately. For a smaller diagnostic run, use `observe verify RESULTS --zip "$ZIP" --manifest-sha256 DIGEST`. The full owner check additionally requires the nominated hardware and complete schedule. Checksums protect the recorded bytes. They cannot authenticate the physical operator or sensor provenance by themselves. Verification recomputes metrics, validates input traces and profile geometry, checks source, host and ZIP bindings and reconstructs the three reports. An integrity PASS leaves the individual FPS failures, missing equipment and unfinished tasks visible. Open `dashboard.html` locally for review even without a network connection.
