# Underworld combat

## Pilot briefing

Start **Instant Combat → Underground Dogfight** to learn the chamber, or **Tunnel Pursuit** to catch a courier before it gets outside. In **Reactor Assault**, enter from the south, clear the sentry and reactor, then cross the north mouth. A wrecked reactor alone earns no extraction.

The standard trigger, secondary selection, weapon selection and ammunition limits behave as they do in the sky. Pulse remains available when the other magazines are empty. Give the Hunter room above the Kestrel. Its initial climb can hit the ceiling even after a clean lock. Give the large area effects room, too. Your own burst can take down your shield. Fly through a guard pickup to absorb damage for twelve simulation seconds.

### The two vaults

| Indicator | Helix Sentinel | Inferno Core |
|---|---|---|
| Field active | Break the two generator links flanking the arena. | Destroy both heat conduits. |
| Exposed | The Sentinel flies crossing passes. Watch for changes of height. | The Core holds position and fires back. |
| Reserve field | At half strength the Sentinel calls two mobile drones. Clear both. | Two armed security rigs take over. Clear both and watch the surge clock. |
| Final defence | Track a faster orbit. The airframe can follow part of your flight across the hall. | Finish the Core and escape through the north outlet. |

When a field is up, a direct shot can flash against it without a confirmed hit. The first exposed interval ends exactly at half durability. Extra damage on that tick cannot skip the reserve encounter. Destroyed support units stay destroyed, including when an occupied berth delays the other arrival.

The Inferno chamber pulses every six seconds from the moment the reserve field activates. Stay at or above **480 m world altitude** in the main hall. Below that line, an unprotected craft within 770 m of the floor emitter with a clear sightline loses seven shield points, then hull if necessary. The pulse ends when the Core goes down. Moving leaves operate separately. Hold the centre of the lit opening during evacuation.

## Who lives here

In combat-enabled Free Flight each facility can dispatch a patrol through the south entrance. Surveyors fly the Rift, Vesper X prototypes guard Helix, Anvil custodians watch Inferno, Latch drones cover Blackglass and Razors fly the Reservoir. Each hall has a sentry or a security platform. Hostile adds a security node and a second circuit through the service shaft. Warzone also stations a heavy at the hidden cache. Peaceful keeps the industrial machinery and supplies without the hostile roster.

The Free Flight roster is keyed by world seed, facility and station. It admits units near a site within 6 km. Distant living patrols park beyond 7.9 km and resume inside 6.5 km when there is room. A parked actor keeps its position, damage, route and slot. A dead station cannot be reissued. Ordinary sky patrols retain the exterior director's retirement policy. Their pilots can temporarily switch to tunnel steering without changing faction or aircraft identity. Cargo retains its existing surface routing.

## Physical and simulation contract

- The shared 120 Hz combat step owns both sides' flight and projectile movement. The 10 Hz pilot decisions choose goals from patrol assignments, visible contacts and sightings lasting at most 300 ticks. Seeing an opponent requires a clear sightline. A remembered position can drive pursuit but cannot authorise fire.
- Interior pilots try a clear direct chord, then the furthest reachable vertex on a graph route, then a reachable junction. Steering pads the line by the aircraft radius plus three metres. The final motor checks each proposed step against a conservative terrain bound, solids and the full machine travel envelopes. A pilot whose path is obstructed may brake and hold. This local steering does not guarantee a globally optimal route or prevent every ship-to-ship overlap.
- The moving leaves, security shutter and installed generator pedestals are solid for ships and projectiles. Destroying a shutter or linked generator removes its own site only. When a pilot or another unit already occupies a late generator's proposed pedestal, the generator floats without a pedestal. As in surface combat, airborne contacts and floating combat cores use projectile hit spheres. They are not ramming obstacles.
- Both sides sweep each shot against terrain and the moving solids in relative motion. An earlier solid wins. A shutter can itself be selected if its own face is the first obstacle. Sight and splash queries conservatively include the full movement of a leaf within that tick. A closing edge may block a lock slightly early. Area damage checks visibility from just before impact, before removing the directly struck solid. Secondary bursts resolve on a later tick against the geometry that then exists.
- Admission is atomic for a guardian and its two power sources. Only a registered, destroyed unit with the matching identity satisfies a phase gate. Half strength latches in the damage function, including for simultaneous or area impacts. The critical phase has two separately keyed reserve slots. New dispatches retry only unfilled slots. The sortie ledger also requires each destruction receipt for victory.
- The sky and interior share the limits of twelve hostile aircraft, eight allied aircraft, 32 squadron shots and 48 pilot shots. Airborne salvage has sixteen slots. Each fixed station has one destruction and one drop per sortie. Render culling and quality never own these records.

## Reproduction and scope

Run `bun test tests/under-combat.test.js tests/squadron.test.js tests/armoury.test.js`. The focused fixtures use the real shot, machinery and pilot integration with the pilot held at known positions. They also inject one-tick projectiles at known boundaries to isolate collision and event ordering. They include seven portal-crossing loadouts, line-of-sight obstruction, relative motion on a retracting plate, deferred support admission, simultaneous overkill, low and high surge exposure, five regional shaft patrols, pursuit through a surface mouth, repeated roster parking and a 21,600-tick combat workload.

A first shutter test exposed a self-occlusion error. Its central aim point lay inside the solid leaf. The fix qualifies the shutter's own first face for lock while keeping the rig behind it hidden. The regression checks both sides before and after destruction.

These are finite simulation checks. Approval of visibility, difficulty, pursuit pressure and the timing of escape belongs to the owner flight review.
