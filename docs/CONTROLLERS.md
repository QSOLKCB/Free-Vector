# The Universal Pilot · controller guide

## Merchant Network · v1.1.0

From the first port tab use the shoulders to reach **Traders**. After joining, move focus to **Freight**, **Convoys**, **Compare**, **Supply** or **Receipts**. Confirm the selection. In a list move left or right to change the route or good. The confirmation shows the reserved value before you commit. Back out to leave the account alone. Centre the sticks and release held buttons after reconnecting.

For an escort, bind thrust and boost to controls you can hold together. Apply both at launch, keep the outbound bearing through the two rings and dock. The [recorded run](MERCHANT-VOYAGE.md) gives the route. The [browser check](../evidence/fv-011/merchant-browser.json) uses synthetic standard-pad inputs, including reconnection during confirmation. Physical controllers still need a hands-on review.

## First flight · v1.0.0

From **Training academy**, move to **First flight guide** and confirm. Use the shoulders to change topic or move focus to a tab with the D-pad and confirm. Back returns to Training. During ordinary flight, pause and choose the same guide. Back returns to the paused flight. Choose **Resume** when ready. A career pause explains which checkpoint survives if you discard the flight.

Use [the physical input checklist](OBSERVATORY-HARDWARE.md#human-controller-record) to record a controller, keyboard and mouse or a mixed rig. The [offline guide check](../evidence/fv-010/first-flight.json) injected a standard pad. No physical response time or mapping coverage follows from it.

## The Flight Observatory · v0.9.0

Use the same menu controls to reach **Observatory** on the title screen. Move up or down between fields and left or right to change a selection. Confirm toggles a checkbox or presses a button. Keyboard users can use Tab, arrows and Enter. Back stops a recording or returns to the title. Export before leaving. The selected test tape owns the aircraft. Live steering cannot perturb the recording.

After a disconnect, reconnect with all buttons released, sticks centred and levers safe. Test a fresh menu command before launch. If the browser loses focus the recording ends early. Return to the game, check the device panel and start another run.

For physical calibration, mixed-device and recovery observations use the [hardware checklist](OBSERVATORY-HARDWARE.md). The keyboard/mouse, standard pad, stick, throttle, pedal and mixed sessions have separate receipts. Automatic reconnect tests use synthetic device input. They do not certify a specific physical device or input latency. No bindings or response profiles changed.

## The Spectacle · v0.8.0

Open **Showcase** from the title screen. The ten scenes use the normal menu controls. Each flight runs a script with its own temporary pilot. Keep your sticks centred while watching.

| Action | Standard controller | Keyboard or mouse |
| --- | --- | --- |
| Move between scenes | D-pad | Tab or Shift+Tab |
| Start the focused scene | A / Cross | Enter or click a scene |
| Pause playback | Menu / Options | Escape |
| Select a pause option | D-pad and A / Cross | Tab and Enter or click |

Use your assigned menu actions on a configured rig. Release buttons and centre navigation axes after reconnecting. **Settings → Display → Reduce motion and flashes** quiets jumps and impacts. **Impact shake** can be disabled on its own. The steering profile stays the same. See the [scene list](SPECTACLE-SHOWCASE.md) and [presentation guide](SPECTACLE.md).

The compatibility matrix below records earlier synthetic checks. Physical device timing, reconnect behaviour and comfort still require hands-on review for this candidate.

## Corporate Sovereignty · v0.7.0

Open **Independent Pilot → Campaign**. At the first tab, the previous-tab shoulder wraps to Campaign. Use the D-pad, arrows or mouse to move, A or Enter to select and B or Escape to back out. Confirmations start on the safe choice. Centre sticks and release held buttons after reconnecting. Rebinding uses the same controller profiles as the flight deck. **Chapters** selects an operation for inspection or unpaid practice after recovery.

| During a case sortie | Standard pad | Default keyboard or mouse |
| --- | --- | --- |
| Toggle guidance | R3 | J |
| Request final recovery | L3 | L |
| Pitch and yaw | Left stick | Mouse or arrows |
| Change throttle | Right stick vertically | W and S |
| Camera | Y | V |
| Orders and pause | View or Menu | M or Escape |

The orders menu includes wing commands, targeting and subsystem selection. Heavy pilots also have shields, batteries and turret orders. The assigned controls take precedence. For a guided run, centre the controls. Deliberate steering resumes manual flight. Hold within the displayed range and speed until the progress bar fills. Crossing the recovery plane before completing the objectives cannot bank the file. [Practice flight](CORPORATE-SOVEREIGNTY.md) · [Synthetic control checks](../evidence/fv-007/campaign/browser.json). Physical device results remain outstanding.

## Jump Gate

Use the existing configured port controls to open Atlas. Move between fields with the D-pad, change a selection left or right and confirm with A. A booked job fixes the next leg. Centre the controls before launching with Auto. A deliberate steering input takes over. A newly connected pad must return to neutral before sending fresh commands.

| During passage | Default pad | Keyboard or mouse |
| --- | --- | --- |
| Request or cancel guidance | L3 | L |
| Pause and chart the corridor | View | M |
| Choose a signal or berth on arrival | D-pad and A | Arrows and Enter, or click a marker |
| Fine approach | Hold both shoulders | Hold U |
| Camera | Y | V |
| Pause or abandon | Menu | Escape |

Use **Display → Reduce motion and flashes** for less motion. A map order does not move the vessel. [Fly and test](JUMP-GATE.md) with the same profile used for the Helmsman. Device fixtures cannot establish physical controller compatibility.

The optional [Prospector charter](PROSPECTOR.md) adds an industrial career to v3. Export the current logbook before joining. Older readers cannot open the new receipts.

## Shipyard controls

At a port, switch tabs with the shoulders. Navigate the catalogue with up/down and select a model or kit with A/Cross. Activate the order separately. Confirmations open on Cancel. Release buttons, centre navigation axes, select the affirmative control and confirm once. After replacing a device, release held controls again. A configured stick or mixed rig uses the same menu bindings. Tab, Shift+Tab and Enter or a pointer can also operate each order. Dragging the preview only turns the model.

Cycle primary with D-pad left/right and secondary with down/up. Assign direct selections through slot 13 in Settings. On the keyboard use the brackets or the mouse wheel, with X held for secondary. Number keys 1–7 retain their direct assignments. Logbook backup and local restore stay in the game. Operating-system file selection may still require a click or key.

[Packaged controller flight](../evidence/fv-005d/shipyard/shipyard.json) covers standard synthetic input. [Mixed-device calibration](../evidence/fv-005d/rig/rig.json) has a separate scope. Physical qualification remains NOT RUN for this build.

Choose **Settings → Controllers**. Press a button on each controller you want to use, release the buttons and centre the sticks. Leave an independent lever where you want the throttle. The editor lists the devices this browser exposes. A standard pad works without setup. Start with the D-pad and the bottom face button.

![Controller editor showing calibrated pedal input](../evidence/fv-005c/rig/calibration.jpg)

## Compatibility matrix

**PASS** here means that the named synthetic representation passed the stated test. The browser runs use real Chromium, real game screens, the extracted ZIP and synthetic Gamepad API samples. No test emulates a manufacturer's USB, wireless or OS driver. Hardware and comfort are separate review items.

| Device or combination | How to use it | Synthetic result | Physical qualification |
| --- | --- | --- | --- |
| Xbox-style standard pad | Automatic, A confirms, B backs out | PASS · standard layout and full browser career | NOT RUN |
| PlayStation-style standard pad | Automatic when reported as standard, Cross confirms, Circle backs out | PASS · same positional mapping, no model-specific detection | NOT RUN |
| Generic USB pad | Automatic if standard, otherwise start with Standard pad and correct each index | PASS · reordered raw axes and buttons in Bun | NOT RUN |
| Flight stick | Flight stick preset, inspect roll, assign any free buttons | PASS · raw preset, live remap, cockpit control | NOT RUN |
| HOTAS | Add the stick and independent throttle separately, or assign a spare axis on the combined device | PASS · three-device Chromium flight and Bun histories | NOT RUN |
| HOSAS | Use Flight stick and Second stick, remove roll from the first if needed | PASS · dual-stick Bun history | NOT RUN |
| Separate throttle | Throttle preset or assign Throttle lever to the chosen axis | PASS · two tick groupings and a browser flight from idle to full | NOT RUN |
| Rudder pedals, shared axis | Rudder pedals preset or assign Yaw | PASS · asymmetric calibration and browser steering | NOT RUN |
| Two independent pedal axes | Separate L / R pedals, set both idle ends | PASS · Bun endpoint and simultaneous-input checks | NOT RUN |
| Mixed keyboard, mouse and controllers | Keep keyboard bindings, add all desired devices to one profile | PASS · mixed Bun history, browser setup and flight | NOT RUN |

For firmware that exposes a hat switch as a single encoded axis, bind separate buttons or a pair of usable axes if available. The game does not decode vendor-specific hat values. It has no native HID driver, force feedback or device pairing service. Physical support depends on what the OS, browser and connection expose. See [MDN's Gamepad API guide](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API). A keyboard or pointer remains available when no controllers appear. Click or press a key if the browser requires activation for sound, fullscreen or a file picker.

## Standard pad

The game uses the standard positional layout. Button legends on the map use Xbox names. A changed mapping takes precedence.

| Action | Xbox positions | PlayStation positions |
| --- | --- | --- |
| Move focus, change selected value | D-pad up/down, left/right | Same |
| Confirm, back, change tabs | A, B, LB/RB | Cross, Circle, L1/R1 |
| Pitch and yaw | Left stick | Left stick |
| Roll | Right stick sideways or LB/RB | Right stick sideways or L1/R1 |
| Throttle rate | Right stick up/down | Right stick up/down |
| Primary, secondary | RT or A, X | R2 or Cross, Square |
| Afterburner | LT or B | L2 or Circle |
| Cycle primary, secondary | D-pad left/right, down/up | Same |
| Camera, photo mode | Y, right stick click | Triangle, R3 |
| Next freelance gate | Left stick click | L3 |
| Chart, pause | View, Menu | Create/Share, Options when mapped to buttons 8 and 9 |
| Chart marker, clear, layer | A, X, Y | Cross, Square, Triangle |
| Zoom or change facility | LB/RB | L1/R1 |

On a surface chart, use the left stick or D-pad to move the cursor. Hold the direction against an edge to pan. Mark a destination, or cycle gates with the left stick button. A booking reserves its assigned gate. Back opens Pause. Choose Resume to fly. The clock stays stopped during chart use. In photo mode the shoulders turn the camera. Move focus to the lens and range sliders to adjust them. Back resumes flight.

At a station use the shoulders to switch tabs. Up and down step between active controls. Left and right adjust a selector or move between services. Check the illuminated focus border before pressing confirm. Release controls on every transition. If the menu appears unresponsive, centre both sticks, release triggers and check for a displaced or noisy mapped axis.

## Calibrate and carry a rig

1. Pick a device by slot and name. Choose a preset and **Use preset**. This stages settings. A custom profile lists every controller you use, including a standard pad if desired. Automatic mode uses the lowest visible standard slot.
2. Pick a physical input. Observe the bars and pressed button numbers. **Test inputs** suspends controller navigation for ten seconds so moving controls cannot trigger menu actions. Use a pointer or keys to set calibration during that window.
3. For each signed axis, move to its lowest raw value, rest position and highest raw value and capture each with its **Set** button. Use **Invert** if needed. Increase the dead zone only enough to stop drift. A curve above 1 softens small inputs. The flight-wide Invert pitch setting still applies after calibration.
4. Choose **Throttle rate** for a spring-centred stick. Choose **Throttle lever** for an absolute control. The idle end includes the dead zone. A single rudder axis uses Yaw. For independent brake axes choose Left pedal and Right pedal. At rest both outputs should read zero. Invert each axis independently as required.
5. Give each button a flight action and a separate menu action. A trigger may fire in flight and confirm on deck. Assign Confirm and Back before relying on a raw controller on its own.
6. **Apply profile** switches the active mapping and attempts to save it. The status reports whether it will last only this session. Test an easy flight and reconnect once before relying on it for a contract.
7. **Export JSON** saves the current draft independently of the pilot. **Import JSON** opens it as a draft. Match each saved device to the correct local slot with **Move** or **Swap**. Check identical sticks after unplugging them. Browser IDs and indices are not permanent serial numbers. **Reset all → Apply profile** restores automatic control. The profile includes device names, slots and mappings, with no career or account data.

**Save management.** Logbook → Back up locally keeps one explicit copy of the current pilot. Restore local uses the same receipt validator as a file import. It refuses earlier or conflicting history for the same active pilot. An in-game confirmation starts on Cancel. Verify the action before moving focus to accept. The local copy shares the browser's storage limits and can be lost with site data. Export a file before reinstalling, changing paths or switching browsers. OS file pickers are outside the game's control.

## Input contract

The [device reader](../src/pilot-devices.js) accepts up to eight device slots per rig, indexed from 0 to 63, with 32 axes and 128 buttons per slot. Version 1 stores unique indices, bounded calibration and known action names. Imports are limited to 256 KiB. A device must match both slot and name. A malformed draft cannot overwrite an active mapping. Permission errors yield an empty device list.

- A signed value is clamped to its calibration range and scaled independently on either side of centre. Remove dead zone d, rescale the remaining magnitude by 1/(1−d), then raise to the selected exponent. The direction follows the sign and inversion. Output magnitude is bounded by 1. Absolute axes use their full travel and have a low-end dead zone.
- The largest absolute signed command per role wins, with lower device slot and then lower axis index breaking ties. The first mapped absolute axis per role wins. Split pedals contribute right minus left and beat direct yaw only at greater magnitude. Buttons provide digital fallback when an axis is zero. Keyboard steering combines additively with the device before the existing flight limits apply.
- An explicit non-zero throttle rate overrides the lever. Otherwise each tick commands the bounded difference between lever and throttle multiplied by 150. The accepted engine already advances at 0.8 per second and 120 ticks per second. No profile changes acceleration or writes directly to speed.
- A frame samples the current controller state. A held trigger or boost continues after its queued press reaches a tick. It cannot jump ahead of an earlier queued selection. The [flight adapter](../src/controls.js) queues up to 32 press samples in order and consumes one per tick, including taps observed between ticks. At capacity new edges are dropped. Keyboard selection takes precedence over a simultaneous pad selection. Mouse movement and keyboard events keep their original paths.
- Screen, slot, device, profile and focus transitions disarm commands. After a neutral sample a fresh press can activate an action. For flight arming, a signed axis within 0.0005 raw units of its stored centre counts as neutral to allow for three-decimal capture. Live values still use the chosen dead zone. Absolute axes need no centring. A menu direction plus confirm cannot place an order. Only vertical navigation repeats, initially after 400 ms and then every 150 ms. The chart uses continuous cursor motion. A gate crossing alone can submit the flight settlement.

See [input equivalence](INPUT-EQUIVALENCE.md) for the executable scope and negative cases, [controller donor research](CONTROLLER-SOURCES.md) for provenance and the [original device flight card](../evidence/fv-005c/README.md) and [Shipyard trials](../evidence/fv-005d/README.md) for physical checks.

## System chart in Alien Horizons

At a port, use a shoulder button to reach **System**. Move focus with the D-pad, change the planet with left and right, then choose **Review passage**. The dialog starts on Cancel. Release the button before selecting the travel action. A disconnected device must rearm in neutral. Check the fare, cargo and destination hub before confirming. A keyboard or pointer may be required for the operating system file picker. [Transfer and trade guide](PLANETARY-NAVIGATION.md).

## Ascension controls

The same flight bindings carry through ascent, combat and descent. Select **Free Flight → Ascension · Practice** to try this with a temporary Kestrel. For a career flight, use left/right on the Concourse **First bearing** selector to choose **Orbit**, then activate **Launch to orbit**. Release buttons and centre steering axes after screen changes. An independent throttle can stay in position.

- **Keyboard and mouse.** In flight, **N** cycles service gates. **M** opens the chart. Drag to pan, scroll to zoom and click a gate or signal. Keyboard-only pilots can inspect the chart, return to flight and cycle gates with **N**. **M** or **Esc** returns to the pause menu.
- **Standard pad.** Click the left stick to cycle gates in flight or on the chart. **View** opens the chart. Move the cursor with the left stick or D-pad, pan at an edge and zoom with **LB/RB**. Use **A/Cross** on the map symbol to mark a signal or select a gate. **X/Square** clears a waypoint. **B/Circle** returns to pause. Choose **Resume** to fly.
- **Configured devices.** Check both contexts in **Settings → Controllers**. Use **Next service gate** and **Tactical map** in flight, **Next gate** and **Confirm / mark** in menus. The chart cursor selects symbols directly. Physical controller and mixed-rig testing for Ascension remains open.

## Orbit desk and lane controls

Use the existing tab controls for **Orbit** and the directional controls for a berth. Inspect prices before choosing **Set bearing**. Release confirm after selecting a route. A charter requires its own confirmation. Release sticks and buttons on connection and after each context switch. No new binding is needed. In flight, select the gate, hold **boost** across the first hoop and leave pitch and yaw neutral. Release boost once engaged. Steer or brake to leave. Roll stays available. See [lane instructions](TRADE-LANES.md).

The lane corpus compares six synthetic sources on four render schedules. It includes a voluntary departure and compares normalized commands, event ticks and authoritative histories. The 24 comparisons supplement the 144 Ascension cases. The [offline browser route](../evidence/fv-006b/voyage/voyage.json) uses a synthetic standard pad, held inputs on arrival and disconnects at charter and equip. Physical controllers, axis calibration on hardware and device-specific OS dialogs still need owner testing.

## Fleet flight and tactical orders

Use the existing steering, roll, throttle, boost and camera controls in Fleet Academy and on a career fleet sortie. A heavy vessel can brake to a stop. Allow room for the slower helm. In **Settings**, keyboard actions and the flight buttons in **Controllers** both offer the **Fleet** commands below. A standard pad works without a profile. The D-pad and stick clicks have the following roles only during fleet flight.

| Action | Keyboard or mouse | Standard pad |
| --- | --- | --- |
| Primary battery | Space or left click after capture | RT / R2 or A / Cross |
| Torpedo | F or right click after capture | X / Square |
| Cycle hostiles | T | D-pad right |
| Cycle subsystems | R | D-pad up |
| Cycle wing orders | G | D-pad down |
| Cycle heavy batteries | B | D-pad left |
| Approach selected target | J | Right stick click |
| Engage or cancel docking guidance | L | Left stick click |
| Precision steering and speed limit on a heavy ship | Hold U | Hold LB + RB |
| Shift shield recharge and request deflection | C | Tactical → Shift shields |
| Cycle turret mode | Y | Tactical → Turret mode |
| Recover nearest wreck | Z | Tactical → Recover salvage |
| Open tactical orders | M | View / Create |

**Tactical** pauses the sortie. Move between rows with up and down. Use left and right to step through every order and then every chart symbol, including overlapping contacts. Activate with Enter, A/Cross or a click. Use **Resume flight** to issue no order. Esc, Back or the map key opens Pause. Select a red hostile for a target lock, an ally to designate for turret protection, a gold wreck to recover it or the green home aperture to request docking guidance. These orders leave the ordinary orbital chart, commercial destination and discovery waypoint alone. The chart shows the local horizontal plane. Check the relative bearing, vertical angle and distance before turning.

**Flight** resumes after an order. The order takes effect on a simulation tick. Approach and docking assistance steer the ship. Repeat the corresponding action to cancel. A docking order still requires a physical crossing. Use **Follow** to request a wingman when the carrier can launch one. **Solo** recalls the wingman. Shield allocation, turret modes and battery selection apply to heavy vessels. A number beside a turret identifies its target on the chart.

**Heavy ships** use stick travel beyond the central 25% in either yaw direction for extra turning thrust. Hold both roll buttons to limit commanded speed to 100 m/s and restore fine steering. Release both before rolling. Give the ship room to decelerate. Precision, boost and deliberate steering override docking guidance. [Manual and guided returns](HELMSMAN.md)

**Custom rigs** can bind any fleet action directly. Existing controller bindings for next and previous primary become target and battery. Next and previous secondary become subsystem and wing. Next service gate and Photo become dock and approach. Bind **Tactical map** in flight and **Confirm / mark** in menus for access to the full order panel. Release buttons and centre steering after changing screens or reconnecting. Test a new configuration in the Academy before attempting a career sortie.

[Input and tactical chart tests](../tests/capital-controls.test.js) exercise synthetic button and keyboard edges, reconnects, held controls, pointer cancellation and selection on a paused chart. The tests do not qualify physical devices, USB timing or hardware endurance.
