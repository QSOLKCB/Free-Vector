# Getting started

## Fly offline

1. Extract the complete archive. Inside the Free-Vector folder, double-click **index.html**. Opening inside the ZIP viewer can leave you in a temporary directory.
2. Select **Launch training** and **Take off**. Your browser may request mouse capture. If capture fails, steer with the arrows, shoot with Space and click the scene to try capture again.
3. Fly along the river. A short burst must travel to the shield before it can do damage. The three amber segments under the current drone show its remaining health. The small diagonal flash marks confirmed contact. Keep firing until the count changes.
4. Follow the amber arrow toward any missed drone. Use S to tighten the turn. A steep impact, any impact faster than 330 m/s, loss of shields, timeout or leaving the flight zone ends the attempt. Choose **Fly again** to retry the same seed.

Free flight removes the targets and timer. Select it to practise loops, rolls and low passes. The ship keeps moving. Boost lasts up to five seconds from a full charge. If drained, it becomes available again at 25%.

### Controls

| Action | Mouse and keyboard | Standard gamepad during flight |
| --- | --- | --- |
| Pitch and yaw | Move mouse or use arrows. Q / E also yaw | Left stick |
| Roll | A / D | Right stick horizontal or shoulders |
| Adjust throttle | W / S | Right stick vertical |
| Fire | Left button or Space | Right trigger or bottom face button |
| Boost | Left Shift | Left trigger or right face button |
| Camera | V | Top face button |
| Tactical map | M | View / Back |
| Pause | Escape | Start |

Use mouse or keyboard for menus. From the map press Escape or the map key to return to pause, then choose Resume. Pressing Escape when pointer lock is active releases the mouse. If the browser temporarily declines recapture after Escape, click again in the scene. Standard gamepads depend on browser exposure and the first active device. A physical controller still needs owner testing.

**Settings → Flight** changes sensitivity, inversion, levelling, aim assist, starting view and unsigned 32-bit world seed. Seed and starting view apply on the next new flight. **Keys** lets you select an action and press a new key. A duplicate binding swaps the two actions. **Audio** has separate master, effects and music levels. Preferences use local browser storage when available. Gameplay and scores are never uploaded.

| Display preset | Maximum render height | Terrain tiles | Presentation |
| --- | ---: | ---: | --- |
| Retro | 320 px | 81 | Nearest-neighbour scaling, single cloud layer |
| Classic | 720 px | 121 | Textured, single cloud layer |
| High | 1080 px | 169 | Extra cloud detail and increased surface variation |
| Ultra | 1800 px | 225 | Largest terrain apron, strongest material detail and longest view |

The HUD stays at display resolution. Use High first on an accelerated 1080p display. Switch to Classic or Retro for slower systems. Toggle engine glow, effects, camera motion and impact shake independently. This build uses local terrain shadow estimates and additive glows. Full post-processing and dynamic shadow maps are future work.

## Run the source

The source uses ES modules served by any static server. The standalone ZIP embeds them in one HTML document.

```sh
uv run --no-project python -m http.server 8000
```

Visit [http://localhost:8000/](http://localhost:8000/) and stop the server with Ctrl+C. To restrict listening to the current computer add `--bind 127.0.0.1`. A local Python 3.11+ installation can run these Python commands directly. No JavaScript dependencies need installing.

## Validate and package

Use Bun 1.4.5 for the recorded Linux x64 replay and build. The Python utilities use the standard library except for browser automation. Run at the repository root.

```sh
bun --version
bun test
bun src/replay.js > /tmp/fv-replay.json
cmp /tmp/fv-replay.json evidence/replay.json
uv run --no-project python scripts/verify_vendor.py
uv run --no-project python -m unittest discover -s tests -p 'test_*.py'
uv run --no-project python scripts/package_offline.py
ZIP=dist/Free-Vector-v0.1.0-Offline.zip
uv run --no-project python scripts/package_offline.py --verify "$ZIP"
(cd dist && sha256sum -c Free-Vector-v0.1.0-Offline.zip.sha256)
uv run --no-project python scripts/verify_evidence.py "$ZIP"
```

The final command compares this candidate against its reviewed evidence. A new game build needs fresh evidence. To verify a downloaded ZIP independently, put its .sha256 sidecar beside it, run `sha256sum -c Free-Vector-v0.1.0-Offline.zip.sha256` there, then extract and run `sha256sum -c SHA256SUMS` inside Free-Vector.

## Exercise the real package

The optional verification commands below need Chromium and Python Playwright 1.62.0. uv may need internet access once to cache the test tool. The game remains offline. Adjust CHROME to the executable you use. Run the following from a Bash shell.

```sh
ZIP=dist/Free-Vector-v0.1.0-Offline.zip
CHROME="$(command -v chromium || command -v google-chrome)"
mkdir -p dist/checks
uv run --no-project --with playwright==1.62.0 python scripts/smoke_audio.py --chromium "$CHROME"
uv run --no-project --with playwright==1.62.0 python scripts/smoke_browser.py "$ZIP" --chromium "$CHROME" --out dist/checks
uv run --no-project --with playwright==1.62.0 python scripts/smoke_mission.py "$ZIP" --chromium "$CHROME" --out dist/checks
uv run --no-project --with playwright==1.62.0 python scripts/benchmark.py "$ZIP" --chromium "$CHROME" --seconds 30 --output dist/checks/performance.json
```

The two package smoke scripts request headless software rendering. The benchmark defaults to a visible 1920 × 1080 browser, High preset and free flight. Keep it in front. Check the reported GPU and drawing buffer. Use `--software` only for a separate software measurement. The frame intervals measure browser callbacks, not monitor scanout. Look at the tail latency and simulation ticks per second as well as the mean. A PASS from this utility only verifies that measurement completed.

## Owner review

Record `git log -1 --format='%H %T'`, ZIP SHA-256, OS, GPU, driver, browser version and preset. Try a full roll, an inverted turn, an afterburner pass followed by a dive, an overshoot and a complete training run. Check mouse comfort, target readability, audio balance, pointer release, repeated retry and both cameras. Report the decision against that exact commit and archive. Owner validation remains separate from automation.
