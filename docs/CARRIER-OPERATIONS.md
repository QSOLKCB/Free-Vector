# Dawn Ark flight operations

## First recovery

Choose **Fleet Academy → Deck qualification**. The fighter starts inside Dawn Ark's open keel. Fly straight out of the lit mouth and clear the launch area by 400 m. Press **G** for a wingman or fly alone. Use **M** to issue orders, including **Return**. Watch the fighter cross the mouth and disappear into service. The deck returns that serial to availability two seconds later.

Press **L** for docking guidance. It flies to an outside marker, slows the fighter, then turns in through the carrier's bow. Manual steering, throttle or boost cancels guidance. For a manual pass, face the opening and keep the velocity close to the channel axis. Inward speed must be positive and at most 200 m/s. Lateral speed must be less than inward speed. The whole clearance disc must fit inside the mouth. A flyby, departing crossing or approach to another ship cannot settle the sortie.

The Academy offers another fully serviced exercise after recovery. It consumes no career ammunition and pays no credits. In Independent Pilot, take a fleet assignment at an eastern network yard with a free chartered pilot. Return to the assigned carrier or heavy slip to settle. The yard provides repairs and local equipment services. A carrier visit in this version ends the sortie at its supporting yard. There is no separate permanent fleet save aboard a mobile ship.

## Physical limits

The carrier holds station during flight operations. It has a destructible command hull, batteries, shields, launch facility and a finite complement. Fleet combat continues while the pilot is on approach. The deck and external mooring each have an aperture in the same metre frame as their structural boxes.

| Facility | Local centre in metres | Outward direction | Clear radius | Assignment |
| --- | --- | --- | ---: | --- |
| Dawn Ark | (0, 0, −350) | −Z | 65 m | Ordinary pilot and squadron craft |
| External slip | (0, 0, 0) | −Z | 275 m | Local heavy vessel or diverted pilot |

A fighter starts 55 m inside Dawn Ark's plane at 130 m/s. A wing launch starts 35 m inside at 195 m/s. A heavy ship begins 72 m inside its slip at 100 m/s. The simulation advances at 120 Hz. Each return tests the signed distance of both tick endpoints, interpolates the inward crossing, then compares radial clearance with the radius left after subtracting the approaching hull radius. Tangency fails. A separate compound hull check handles structural contact. The pilot must first clear the **original** departure and fly at least 120 ticks.

If the launch facility goes offline, the deck suspends dispatch and servicing. If the carrier is destroyed, the hangar closes and parked and recovering fighters become terminal losses. Airborne fighters remain accounted for and can regroup outside the lost bay. A pilot assigned there diverts to the external slip. Guidance keeps the original launch channel until clear. The last docked career remains available on a failed sortie.

An [early diversion](../evidence/fv-006c/early-diversion.json) exposed a real failure. With launch control disabled before the first tick, a wing request followed by docking guidance caused a collision on tick 65. Measuring launch clearance from the replacement berth had allowed an immediate sideways turn. The corrected [six-sortie replay](../evidence/fv-006c/carrier.json) retains the same injected damage and commands. At tick 1,357 the pilot crossed the rescue slip with 100 HP. This fault test uses simulation inputs and synthetic damage.

## Frame contract

[INV-016](https://github.com/QSOLKCB/INVARIANT/blob/eeaffa40ff2243c8350b72304ec45f6e3d502802/invariants/INV-016.md) supplies the instantaneous kinematic reference. A pose contains the carrier origin `c`, velocity `u`, proper local-to-world rotation `R` and **world-expressed** angular velocity `ω`. World here means the current [patch frame](COORDINATE-FRAMES.md). Positions use metres, velocities metres per second and angular velocity radians per second. The caller supplies all quantities at the same tick.

```text
d       = R r
p_world = c + d
v_world = u + R v_local + ω × d
r       = Rᵀ (p_world − c)
v_local = Rᵀ (v_world − u − ω × (p_world − c))
```

A point three metres along +X at rest on a deck rotating at two radians per second about +Z gains six metres per second along +Y. Matching the carrier's translation alone leaves that much relative slip. [The runtime](../src/carrier.js) implements both transforms and rejects moving or rotating carriers for docking. Instantaneous agreement supplies no guarantee about swept rotating geometry. The Vesper altitude counterexample remains recorded in [Ascension](../evidence/fv-006a/frames.json). Navigation displays never supply rounded coordinates to the admission test.

## Fighter accounts

[INV-017](https://github.com/QSOLKCB/INVARIANT/blob/eeaffa40ff2243c8350b72304ec45f6e3d502802/invariants/INV-017.md) describes the disjoint partition. Each carrier starts with four individually numbered fighters. The visiting pilot and unrelated patrols fall outside that complement. A new exercise or newly commissioned sortie has its own roster. No proximity event adds fighters to a running sortie.

- A launch moves one available serial to airborne. A blocked channel delays launch with the same inventory.
- An inward recovery crossing retires the flying entity and moves its serial into recovery. A 240-tick service interval precedes availability.
- Loss moves any live serial into destroyed. The record remains there for the rest of the sortie. A replacement must have its own identity.
- A reserve is eligible only when explicitly listed at muster. Live encounters authorise none. The qualification fixture admits one authorised fresh serial per seeded history.
- For every transition, the available, airborne, recovering and destroyed sets must be pairwise disjoint and their union must equal the initial and admitted reinforcement sets combined. Equal counts alone can hide a swapped or duplicated serial.

Every successful request records its event key, action, serial and new revision. Replaying an old launch after a complete return cycle still fails. At 4,096 transitions the deck stops new launches and additions, leaving final returns and losses possible. The synchronous journal lives for the sortie. It makes no concurrency or durable mid-flight restore guarantee. [Career settlement](CAREER-COMPATIBILITY.md) independently checks the original pilot, vessel, revision and destination.

## Reproduction and boundaries

```sh
bun test tests/carrier.test.js
bun scripts/carrier-corpus.js > /tmp/fv-carrier.json
cmp /tmp/fv-carrier.json evidence/fv-006c/carrier.json
```

The game corpus uses component arithmetic for 1,944 forward and inverse trials, differentiates 45 analytic trajectories at or near the Ark aperture and checks 1,024 stationary crossing cases plus 2,048 refusals under motion. Maximum component budgets are 10⁻⁷ m and 10⁻⁹ m/s. A separate serial model checks 4,681 exhaustive short histories and 1,024 seeded histories. Six actual simulated sorties compare the live entities and recovery queue with those serials at every tick. Five inject explicit faults. Browser play and dedicated hardware measurements require separate evidence.

The [read-only reference observation](../evidence/fv-006c/carrier-reference.json) identifies nine Apache-2.0 files at QSOLKCB/INVARIANT [PR #22](https://github.com/QSOLKCB/INVARIANT/pull/22), merged as `eeaffa40ff2243c8350b72304ec45f6e3d502802`. It records the upstream rotation-validation error and the separate successful execution of eight pinned reference tests. Those tests cover rational transforms and immutable serial partitions. Free-Vector ships no INVARIANT runtime or test sources.

To repeat that optional donor check, use an existing trusted local Git repository containing the pinned objects. The script verifies their bytes before executing the two suites in a temporary directory. Python version is part of the observation.

```sh
uv run --no-project python scripts/carrier-reference.py /path/to/INVARIANT
```
