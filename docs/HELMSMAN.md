# The Helmsman · v0.6.4 HF1 owner flight check

Extract the HF1 ZIP and open `Free-Vector/index.html` in a desktop browser with WebGL 2. In **Fleet Academy**, set **Difficulty → Peaceful** and **Orbit → Cinder Reach** before selecting an exercise. Selection launches immediately. Collisions remain active. Practice leaves your Independent Pilot untouched.

Try **Knife range** (Shrike), **Cross the bow** (Resolute) and **Freight under fire** (Longhaul). Each uses the **green external slip**. The amber ring belongs to another berth.

## Fly back manually

1. Fly straight at launch speed. Clear **400 m** from the launch gate and allow at least one second after launch. Continue until the upper-right slip range reads about **800 m**.
2. Hold **S** or pull the right stick back until stopped. Turn around with horizontal mouse movement, **Q / E**, **← / →** or the left stick. Ease off just before facing the green ring. Try the opposite turn next flight.
3. Hold **U** or **LB + RB** together. Advance throttle with **W** or right stick forward. **FINE 100** softens yaw, disables boost and caps requested speed at 100 m/s. Allow room to slow down. Releasing fine control keeps the reduced throttle setting.
4. Fly through the centre from the outer marker side. Look for **Recovery complete** and **External slip · moored**. Stopping inside the ring cannot complete the crossing.

The left panel shows **REJECTED** and the reason for four seconds after a missed pass. Clear the structure and circle back to the marker side for another pass.

| Instrument | Required at crossing |
| --- | --- |
| CLOSING | Inward speed through the gate plane above zero and at most 200 m/s. The lower speedometer shows total speed. |
| APPROACH | Under 45°. Sideways drift must be slower than inward travel. |
| OFFSET | Keep the hull centre inside the displayed limit. Allow margin for rounding. |

## Try guidance

Choose **Repair, rearm & launch**. Release the flight controls, then press **L** or click the left stick (**L3**). This works even before clearing launch. Watch **AUTO** fly clear, route to the outer marker and turn inbound. It may stop or detour around a ship. Repeat from an angle. If the route is blocked, steer clear of traffic before retrying.

Press **L / L3** again to cancel. Boost, fine control, a calibrated steering or throttle-rate input above 25%, or an absolute throttle change above 10% of travel also cancel guidance. A mouse drag cancels at 0.08 radians in one tick or 0.12 accumulated, retaining 94% each tick. Check [controller calibration](CONTROLLERS.md#calibrate-and-carry-a-rig) if guidance drops out.

## Turning times in seconds

At 60 Hz input, left and right matched. The 120 Hz simulation measured time from the start of a turn to the first tick reaching the angle. Each run began with six seconds at launch throttle. Mouse movement was 1,200 counts/s at sensitivity 100. Held keys and full simulated gamepad stick were tested separately and matched.

| Ship | Input | 90° PR #16 → HF1 | 180° PR #16 → HF1 |
| --- | --- | --- | --- |
| Shrike | Mouse | 3.2417 → 0.9750 | 6.4750 → 1.9417 |
| Shrike | Keys or pad | 1.7167 → 1.0833 | 3.3417 → 2.0500 |
| Resolute | Mouse | 4.6250 → 1.3333 | 9.2417 → 2.6667 |
| Resolute | Keys or pad | 2.4583 → 1.4917 | 4.7667 → 2.8250 |
| Longhaul | Mouse | 5.7083 → 1.6417 | 11.4250 → 3.2750 |
| Longhaul | Keys or pad | 3.0333 → 1.8333 | 5.8917 → 3.4667 |

Compare the [baseline](../evidence/fv-006d-hf1/turns-before.json) and [HF1](../evidence/fv-006d-hf1/turns-after.json) runs. Physical GPU and controller qualification remain outstanding. The historical SwiftShader 60 FPS failure stands. Please record the ZIP SHA-256, browser, GPU, quality setting, input device, hull and result for each pass.
