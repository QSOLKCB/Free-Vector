# Free-Vector v0.2.0 · The Terraformer

## Take off offline

Extract **Free-Vector-v0.2.0-Offline.zip** and open **Free-Vector/index.html** in a desktop browser with WebGL 2 and graphics acceleration. The extracted game contains its own renderer, art and sound. You can disconnect before opening the file.

For a first trip choose **Expeditions → The Great Rift Run → Take off**. Follow the river through the first amber gate. Slow down before the bend and line up for the arch. The Kestrel always moves forward. The default throttle range is 65–330 m/s. A full burner gives up to five seconds of boost and reaches 620 m/s. After depletion it must recharge to 25%.

| Flight | What counts |
| --- | --- |
| The Great Rift Run | Cross nine gates in order and in the indicated direction |
| The Industrial Circuit | Thread eleven directional gates through the plateau works |
| The Surveyor | Scan five sites from the Verdant Basin to the Ashlands. Climb above the intervening ridges |
| The Impact Basin | Enter four cyan scan volumes in sequence around the crater |
| Free flight | Choose a departure and explore the continuous 128 × 128 km world without a timer. Approach a site within 950 m with a clear line of sight to discover it |
| Launch training | Destroy five drones in 150 seconds. Each takes three hits. Choose **FV-001 original range** for the historical 18 × 18 km terrain and flight rules |

Structure impacts, severe ground strikes and leaving the flight zone end the sortie. Sealed portals are landmarks. Underground flight is planned for FV-005. **Restart** keeps the seed and clears the route progress, discoveries and waypoint.

## Controls

| Action | Mouse and keyboard | Standard gamepad in flight |
| --- | --- | --- |
| Pitch and yaw | Mouse or arrows. Q / E also yaw | Left stick |
| Roll | A / D | Right stick horizontal or shoulders |
| Throttle | W / S | Right stick vertical |
| Fire | Left button or Space | Right trigger or bottom face button |
| Boost | Left Shift | Left trigger or right face button |
| Camera | V | Top face button |
| Tactical map | M | View / Back |
| Pause | Escape | Start |

A click to capture the pointer leaves the trigger idle. If the browser declines capture, use the arrows and Space or click the flight scene again. Escape releases the pointer. Use mouse or keyboard for menus.

Open the [tactical map](docs/NAVIGATION.md) with **M**. Choose a region, scroll to zoom, drag to pan and click a diamond or terrain to set a waypoint. **Clear waypoint** restores course guidance. Press **M** or **Escape**, then **Resume**. The chart freezes the clock.

**Settings** includes remapping, sensitivity, inversion, roll assistance, seed, camera, objective markers and separate volume controls. The seed and starting camera apply to new flights. Preferences stay local. Try High at 1080p with hardware acceleration. Retro, Classic, High and Ultra cap the scene height at 320, 720, 1080 and 1800 pixels respectively. The HUD stays at display resolution.

## Serve the source

At the repository root run the following command and open [localhost:8000](http://localhost:8000/). Stop with Ctrl+C. Add `--bind 127.0.0.1` for loopback only.

```sh
uv run --no-project python -m http.server 8000
```

Open [diagnostics](http://localhost:8000/?stats=1) for live measurements or the [flight lab](http://localhost:8000/?lab=1) to tune and export a trial profile. See [flight comparisons](docs/FLIGHT-LAB.md). No package installation is needed to serve the source.

## Verify and build

Use Bun 1.4.5 on Linux x64 for the recorded replay and build. Python 3.11+ can run the utilities directly. Keep the original FV-001 replay comparison alongside FV-002 checks.

```sh
bun test
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
uv run --no-project python scripts/package_offline.py
ZIP=dist/Free-Vector-v0.2.0-Offline.zip
uv run --no-project python scripts/package_offline.py --verify "$ZIP"
(cd dist && sha256sum -c Free-Vector-v0.2.0-Offline.zip.sha256)
bun src/replay.js > dist/range.json
cmp dist/range.json evidence/replay.json
bun scripts/expedition-replay.js > dist/expeditions.json
bun scripts/world-corpus.js > dist/corpus.json
bun scripts/observatory.js > dist/observatory.json
uv run --no-project python scripts/verify_evidence.py "$ZIP"
```

The evidence check requires the exact reviewed build. For a downloaded copy, place the checksum beside the ZIP and run `sha256sum -c Free-Vector-v0.2.0-Offline.zip.sha256` there. After extraction run `sha256sum -c SHA256SUMS` inside Free-Vector.

## Exercise the packaged game

These Bash commands use Python Playwright 1.62.0 and a Chromium executable. The first run may require internet to cache the test tool. The browser smoke tests use software rendering. The expedition check with `--full` exercises the map and flies all four courses with keyboard controls and synthetic relative steering under pointer lock.

```sh
ZIP=dist/Free-Vector-v0.2.0-Offline.zip
CHROME="$(command -v chromium || command -v google-chrome)"
mkdir -p dist/checks
pilot=(uv run --no-project --with playwright==1.62.0 python)
"${pilot[@]}" scripts/smoke_http.py --chromium "$CHROME" --output dist/checks/http.json
"${pilot[@]}" scripts/smoke_audio.py --chromium "$CHROME"
for check in browser mission regions; do
  "${pilot[@]}" "scripts/smoke_$check.py" "$ZIP" --chromium "$CHROME" --out "dist/checks/$check" || break
done
"${pilot[@]}" scripts/smoke_explore.py "$ZIP" --chromium "$CHROME" --out dist/checks/explore --full
"${pilot[@]}" scripts/benchmark.py "$ZIP" --chromium "$CHROME" --seconds 30 --output dist/checks/performance.json
```

The benchmark opens a visible 1920 × 1080 High flight. Keep it in front and check the reported GPU, frame intervals and simulation ticks per second. Use `--software --seconds 15` for the separate SwiftShader comparison. A capture PASS confirms measurement only.

## Owner flight review

Record the exact commit, tree, ZIP SHA-256, GPU, driver, browser and preset. Check launch orientation, inverted turns, both cameras, full-speed low passes, map use, audio balance and restart. Headless Chromium sometimes introduced an initial mouse delta. Physical mouse feel, controller operation and RTX 5060 Ti performance need owner validation. Report the FV-002 decision against that exact build.
