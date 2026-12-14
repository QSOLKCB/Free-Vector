# Cameras and photography

Press **V** to cycle through chase, cockpit and cinematic views. Choose the starting view under **Settings → Flight**. Cinematic follows from farther back, easing towards the outside of a turn while keeping the viewing direction aligned with the pilot. A blocked chase view falls back to the pilot position. Neither view changes the flight model.

Use **H** to hide or restore the HUD in flight. Under **Settings → Display**, turn off **Impact shake** to suppress recoil and impact motion. Turning off **Camera motion** also disables chase easing, speed zoom and lateral movement. The **Secondary indicator** option controls the secondary readout independently.

## Photo mode

Press **P** during a flight, or select **Photo mode** from pause or results. The camera orbits the Kestrel in its local frame, even when inverted.

| Input | Action |
| --- | --- |
| Drag or arrow keys | Orbit the ship. Hold Shift with the arrows for larger steps. |
| Q / E | Move out / in, from 16 to 480 metres |
| Wheel or + / − | Adjust vertical field of view from 22° to 100° |
| H | Hide or restore photo tools |
| Reset | Return to the rear view and configured field of view |
| Save PNG | Download the current view without the HUD or photo tools |
| P | Resume the flight or return to results |
| Esc | Return to pause or results |

The range and lens sliders also work with the keyboard. While a slider has focus, the arrow keys adjust it. The camera shortens the selected distance when terrain or physical structures block the shot. At less than 11 metres of usable space the ship disappears to avoid clipping. Change the angle to bring it back.

PNG files use the actual render resolution, including reduced resolution on Retro. The default filename includes the seed and flight tick. Objective gates are part of the world and appear in photos when enabled.

Photo mode releases pointer lock, clears held flight controls and pauses audio. It bypasses the simulation clock, preserves the fractional tick remainder on direct resume and draws at the last completed tick. Orbit, lens, UI changes and PNG capture do not enter replay input. Each new photo session starts with fresh camera controls. The first click to reacquire the pointer cannot fire either slot.

## Combat inputs

| Action | Default keyboard / mouse | Standard gamepad |
| --- | --- | --- |
| Primary fire | Space or left click | Right trigger or bottom face button |
| Secondary fire | F or right click | Left face button |
| Select primary | 1–7 or wheel | D-pad left / right |
| Select secondary | Hold X with 1–7 or wheel | D-pad down / up |
| Switch view | V | Top face button |

Release fire and boost on the controller after connecting or resuming to arm the triggers. Rebind flight, slot, HUD and photo keys under **Settings → Keys**. Photo navigation uses its own shortcuts.
