# Flying the Shipyard fleet

Independent Pilot v2 uses flight ruleset 8. A captain's active hull and installed modules determine the launch envelope. The three original airframes keep their stock handling in both flight profiles. Free Flight uses its original aircraft and director. No equipment or discoveries carry over there.

## Planning a flight

For a first recovery, depart Courier Deck on a freelance flight toward Transfer Yard. Hold the original course at 2,270 m. A mauve signal at 1.8 km contains a Lumen Thread. Fly through it and dock to bank it. You can keep the kit until you own a suitable hull. Swift accepts the tier 2 fitting.

With a large freighter, slow down **before** entering a branch. The table gives approximate stock speeds and level full-yaw turn radii on the fixed profile. Speeds use metres per second, acceleration and braking use metres per second squared and radii use metres. Leave extra room for steering ramp-up, the hull, traffic and moving machinery.

| Airframe | Cruise | Boost | Acceleration | Braking | Radius at cruise | Radius at 65 m/s |
|---|---:|---:|---:|---:|---:|---:|
| Kestrel 07, Swift, Atlas | 330 | 620 | 175 | 235 | 183 | 36 |
| Peregrine | 379.5 | 725 | 231 | 291 | 170 | 29 |
| Nomad | 403 | 645 | 191 | 261 | 215 | 35 |
| Vindicator | 320 | 651 | 168 | 247 | 193 | 39 |
| Spectre | 416 | 707 | 207 | 303 | 199 | 31 |
| Leviathan | 284 | 552 | 126 | 193 | 202 | 46 |
| Wraith | 373 | 769 | 219 | 270 | 176 | 31 |
| Sovereign | 307 | 608 | 154 | 221 | 203 | 43 |

The controller slews the axes at the reference rates. Agility scales pitch, yaw, roll and relative mouse steering. Full yaw rotates by `1.8 × agility / 120` radians per tick. The constant-speed trajectory is a polygon with chord `speed / 120` and circumradius `chord / (2 × sin(yaw per tick / 2))`. Stick turn radii do not bound mouse turns. In Classic Atmospheric the hull multiplies the existing clearance-dependent cruise and boost limits. Boost is capped at 800 m/s. The original 65 m/s minimum and 12,000 m ceiling apply.

### Fittings in flight

- Sprint and Aphelion drives raise cruise, acceleration and boost acceleration. The freight saddle multiplies acceleration by 0.9. Slipstream stretches a full boost tank from 5 to 6.75 seconds.
- Signal comb and Horizon array scale the normal 2,500 m discovery and 1,800 m wreck detection ranges by 1.6 and 2.4. Only the nearest unseen signal appears. A signal may be behind rock. Its 90 m cache radius and clear path requirement stay unchanged.
- Charge starts full. Cell bank raises the ceiling by 50. Cold sink and Phase sink increase recharge from 18 units per second to 27 and 36.
- Shield upgrades raise launch and replenishment limits. Keel weave reduces hull spill by 30% and costs 6% agility. Hard terrain and structure impacts remain lethal. Enemy projectiles strike a sphere with radius equal to the larger of 12 m and the conservative hull radius. Leviathan and Sovereign exceed 12 m. Terrain and structure contacts use the swept hull.
- Mirage loop automatically intercepts the first incoming seeker that would hit after any guard protection ends. It recharges in 360 simulation ticks. Ordinary bolts still get through.

## Recovery guide

The original 25 discoveries retain their identities. The ten below only appear in v2 freelance sorties. Use station rumours to find them without this guide. A successful docking banks each discovery once. A fatal impact leaves it available on a later attempt.

| Rumour source | Approach | Kit |
|---|---|---|
| Courier Deck | Transfer Yard bearing, 1.8 km at 2,270 m | Lumen Thread |
| Transfer Yard | Helix south portal, turn east from Intake lock to Prototype bays at 630 m | Aphelion drive |
| Reach Observatory | 2 km south at 5,700 m | Flux Breaker |
| Reach Observatory | Glasswing west portal, Freight sidings at 560 m | Horizon array |
| Cinder Watch | 1.45 km south at 7,400 m | Nova Bloom |
| Cinder Watch | Inferno Heat exchangers, climb northwest to Upper condenser at 1,260 m | Phase sink |
| Vacant Works | Courier Deck bearing, 1.5 km at 2,270 m | Prism Fan |
| Vacant Works | Blackglass Intake lock, via Sunken mine to Amethyst drift at 900 m | Echo Prism |
| Water Lab | 1.5 km west at 3,100 m | Chorus Swarm |
| Water Lab | Silent Reservoir, turn east from Turbine lake to Flood basin at 440 m | Citadel shell |

**Reservoir warning.** When leaving the Service weir, line up north of the moving shutter. Cutting diagonally to the centre of the Outflow lock can hit a shutter leaf. The recorded Sovereign attempt acquired the signal on tick 20,488 and hit the shutter on tick 25,369. No docking event settled. A second route aiming 215 m north of the lock centre returned safely.

## Reproducing the checks

Run from the repository root.

```sh
bun test tests/fleet-flight.test.js
bun scripts/fleet-flight.js > /tmp/fleet-flight.json
cmp /tmp/fleet-flight.json evidence/fv-005d/fleet-flight.json
bun scripts/free-flight-contract.js > /tmp/free-flight.json
cmp /tmp/free-flight.json evidence/fv-005b/free-flight.json
```

The tests compare stock motion at each tick across both profiles. They measure turn radii from three positions, exercise gate crossing, dive into terrain, and probe equipment effects and reward identity. The receipt uses seed 49619 with controlled starting hulls and ports. After launch the pilot issues simulated throttle, boost, fire and steering commands. Ten Frontier flights climb above 5,200 m and engage ordinary traffic. Fifteen peaceful return flights cover five open-air sites and two airframes per underground branch. Each successful return crosses the port aperture and settles the flight action. One additional failed approach is reproduced deliberately.

These are bounded simulation checks. The fixtures do not demonstrate buying ships, clearing every possible facility with every ship, manual piloting skill, physical controller support or GPU performance.
