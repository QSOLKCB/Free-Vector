# Controller sources and transfer boundaries

We inspected two read-only Apache-2.0 checkouts before extending the port controls. Both use the QSOL–IMC copyright notice. The existing [OFFLINE-GAMES notice](../OFFLINE-GAMES-NOTICE.txt) covers Free-Vector's Vagrant Stars adaptation. VANILLAJS supplied design comparisons only. The IDs below are Git blobs in the named trees.

### [VANILLAJS](https://github.com/QSOLKCB/VANILLAJS/tree/a44fba969df9af058d778e92fea87824ffb574f8)

Commit `a44fba969df9af058d778e92fea87824ffb574f8` · tree `832c24c605705f5c3f74cf8f305e2e9ef2431f6a`.

| File | Blob | Decision |
| --- | --- | --- |
| `modules/input/index.js` | `86ace0c541434c01a1ede954a8a2e67ad77f5a6f` | Use finite inputs, rescale beyond a dead zone, separate press edges from holds and rearm on identity change. The first-standard-pad selector and six-degree thrust controls do not cover Free-Vector's mixed devices or forward cruise. |
| `demos/flight-lab/app.js` | `7af1e3ce02724bddc6a64173ba7b98f9b786aa08` | Disconnect handling and queued mouse consumption inform the input boundary. Reading the pad once per rendered frame can miss a shorter pulse. |
| `modules/gamepad/index.js` | `03caf233f6e1e4cffa68fcd1aee20ceda4fe3604` | Consider strict owned profiles, explicit neutral values and rejecting ambiguous calibration. The mapper reduces four directions to two axes on one device, with a maximum of 16 actions. |
| `demos/subhunt-lab/js/controller.js` | `c0b00abbf2d7c731a8bdfa3c37746f5982ec8b0c` | Keep action labels and setup steps specific to this game. SubHunt's learned hat support requires a particular neutral and cardinal layout. No universal hat decoding is assumed. |
| `docs/SUBHUNT_INTEGRATION.md` | `907685c2a095f69b2fc6231d369f4639282e2b6a` | Traces the gamepad mapper back to SubHunt v0.1.0. No SubHunt assets or source imported. |

### [OFFLINE-GAMES](https://github.com/QSOLKCB/OFFLINE-GAMES/tree/2ccc87108316327ff19b622d62952114d555aee7)

Commit `2ccc87108316327ff19b622d62952114d555aee7` · tree `e3544b662557b9178989aeb1570866b515a21469`.

| File | Blob | Decision |
| --- | --- | --- |
| `VAGRANT_STARS/js/controller.js` | `161e0bfb1699d5bbcd8b4b3bffefa77a863f790c` | Preserve the [FV-005B adaptation](OFFLINE-GAMES-CONVERGENCE.md) of press edges, directional repeat and focusable controls. Keep actual purchases behind the existing UI handlers. |
| `IRONWAKE/js/controller.js` | `4c2db294b2073485e51aaa8ec2f9f6049f666ae0` | Same neutral and context safeguards. The capital ship's look, rudder and trigger bindings differ from Kestrel flight. |
| Both games' `vendor/vanillajs/modules/input/index.js` | `86ace0c541434c01a1ede954a8a2e67ad77f5a6f` | The vendored VANILLAJS revision is `6b07c63aca143a34f0d3cf29bb2a7c8bc03e0e5e`. This particular input file matches the newer checkout byte for byte. |

### Donor observations

Independent synthetic probes with Bun 1.4.5 reproduced three useful boundaries.

- Both OFFLINE-GAMES controllers suppressed an initially held button 0. A fresh press after release registered once. Moving from flight to dock with that button held suppressed it again until a new release and press.
- With a standard pad reporting axes `[0,0,0,1]` from connection, all three flight samplers remained disarmed. The same all-axis centring rule would exclude a separate lever parked at its endpoint. All three skipped a device reporting an empty mapping string.
- VANILLAJS's generic mapper handled the raw device and isolated the compiled profile from subsequent changes to its source. With baseline `[0,0]`, capture rejected `[0.8,-0.8]` alone but returned button 0 if that button was also down. A learn screen that needs a single excursion must account for simultaneous button and axis activity.

These observations concern donor code only. Free-Vector needs its own flight, control-profile and transaction checks. Physical controller behaviour requires separate owner testing.

### Application to this version

Free-Vector reuses the focus and button flow in [port-controls.js](../src/port-controls.js) and adapts the Vagrant Stars confirmation pattern in [confirm.js](../src/confirm.js). The latter ties acceptance to the still-visible station page. We kept the original attribution and [notice](../OFFLINE-GAMES-NOTICE.txt). The [multi-device reader](../src/pilot-devices.js) has its own calibration, context and arbitration logic. The editor explicitly selects a source and captures numeric stops. No third-party package or runtime import was added.

Run the comparison with local read-only checkouts at the commits above. The script checks the Git identities before importing the modules. Compare Free-Vector separately with the [input experiment](INPUT-EQUIVALENCE.md).

```sh
bun scripts/controller-donors.js ../VANILLAJS ../OFFLINE-GAMES
```
