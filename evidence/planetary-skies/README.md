# Planetary skies · Independent Pilot v0.5.2

Choose **Independent Pilot** and change the first bearing on the concourse. A route selects one visual treatment for the whole flight. All seven looks share the existing Cinder Reach terrain, distances, discoveries, facilities and economy. The ring that the ship crosses determines the actual arrival. No orbital transfer or new physical planet geometry is simulated.

[Concourse preview](concourse.jpg) · [Cockpit](upgrade/cockpit.jpg) · [Tactical map](upgrade/chart.jpg) · [Planet guide](../../docs/PORT-GUIDE.md#choose-a-sky)

| Meridian · Iskra | Transfer Yard · Vesper |
| --- | --- |
| ![Ice and auroras](outpost.jpg) | ![Violet shale and twin moons](yard.jpg) |
| **Cinder Watch · Brimstone** | **Vacant Works · Noctis** |
| ![Basalt and eclipse](magma.jpg) | ![Cobalt flats under the stars](ruin.jpg) |
| **Water Lab · Pelagos** | **Reach Observatory · Aurelia** |
| ![Jade ridges](pool.jpg) | ![Ochre and two suns through the haze](reach.jpg) |
| **Courier Deck · Cinder Reach** | **Port selection** |
| ![Original world on return](pad.jpg) | ![Destination preview before takeoff](concourse.jpg) |

## Scope

The [previous receipt](FV-005B-Review.json) and its 37 evidence digests refer to v0.5.1, merged in [PR #8](https://github.com/QSOLKCB/Free-Vector/pull/8) at `d9ba1b4ddd5b8ae69f9c6ebeae6f2653416ad668`. Its owner decision remains separate. This build’s [archive digest](Free-Vector-v0.5.2-Offline.zip.sha256) is `8ccfc3cc5f0577daabd2e3b2a43c262b771c5a2a1343d7caa1e2336625053c0e`. Generate a detached commit and tree receipt with the [verification commands](../../GETTING_STARTED.md).

The [planet palette](../../src/planets.js) feeds the preview and shaders. On each new route the renderer sets its view of the sky relative to the initial course. The sky then stays in the world frame, including during turns and photo orbits. The [cloud deck](../../src/clouds.js) varies in lighting and opacity below the cloud base. Terrain, facility exteriors and the sky use the same [directional haze](../../src/planet-sky.js). The planet ID is transient. The save, price, encounter and flight rules are unchanged.

## Verification

| Check | Result | Scope |
| --- | --- | --- |
| Regression | PASS | 305 Bun tests, 200,516 assertions, 46 files. Includes [all 42 port pairs](../../tests/planets.test.js), contract locks, diversions and reuse of existing terrain meshes. Two packaging tests, vendor verification, archive verification and a byte-identical second build passed. |
| [Seven destinations](planets.json) | PASS | Automated input in offline Chromium at 1280 × 720, Classic. Changed target to Transfer Yard under Iskra, docked at Meridian, launched back to Courier Deck, then returned to historical Free Flight. Compared all 21 pairs of sky and ground image bands. Samples include scenery and lighting and do not measure player preference. |
| [Upgrade](upgrade/upgrade.json) | PASS | Bought cargo and accepted freight in the merged v0.5.1 archive. Replaced the extracted game at the same file URL with v0.5.2 in an offline browser. Checked identical storage bytes and restored captain, launched the booked flight, switched to cockpit and opened the chart. |
| [Commerce](career/career.json), [patrol](patrol/patrol.json), [survey](freelance/freelance.json), [diversion](roam/roam.json) and [backup](backup/backup.json) | PASS | Separate offline playthroughs. The diversion used Retro. |
| [Legacy controls](browser.json) and [local HTTP](http.json) | PASS | Packaged game and loopback source checks. |
| [CPU observatory](observatory.json) | PASS | Recorded CPU route workloads and bounded terrain disposal. No rendering FPS inference. |
| Physical GPU and controller | NOT RUN | SwiftShader browser automation gives no physical hardware rating. |
| Flight and visual review | OWNER VALIDATION REQUIRED | Assess contrast, celestial features and visibility in your preferred graphics preset. |

### Reproduce the upgrade

Rebuild the previous portable edition from `d9ba1b4ddd5b8ae69f9c6ebeae6f2653416ad668`, or use the matching previously delivered ZIP. From the [browser test shell](../../GETTING_STARTED.md), set `PREVIOUS` to that v0.5.1 file and run the following commands.

```bash
"${pilot[@]}" scripts/smoke_pilot_upgrade.py "$PREVIOUS" "$ZIP" --chromium "$CHROME" --out dist/checks/upgrade
"${pilot[@]}" scripts/smoke_career.py "$ZIP" --chromium "$CHROME" --planets --out dist/checks/planets
```

The harness creates a temporary captain. Browser file storage varies by URL and browser, so export your own captain before moving the game.

### Development observations

- **FAIL** · One preliminary capture crashed its Chromium target while several software-rendered sessions ran concurrently. The cause was not isolated. Final browser runs used one session at a time.
- A preliminary pass showed washed-out ground, followed by a visible change in fog colour along the distant edge of a facility. The new worlds use a shorter band of dense haze and consistent exterior shading.
- **FAIL** · The first correction reused a GLSL variable name in the settlement fragment shader. The browser collected seven images but rejected the run on console errors. The corrected build uses a distinct name and a fresh set of captures.

## Owner flight card

1. From Courier Deck, choose a few bearings and check each preview. Try reaching Transfer Yard first, then fly to Cinder Watch.
2. Turn and roll. Watch the moons against the horizon. Change the bearing in the air with **N** and check the planet name on **M**.
3. Try a low pass and a climb through the clouds. Compare **V** cockpit and chase views. Check contrast on the gate labels, hostiles and instruments.
4. Return to Courier Deck, check cargo and credits, and reopen Free Flight. Confirm the original Cinder Reach sky, familiar handling and patrol activity.
