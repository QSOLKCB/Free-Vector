# Capital combat

**Try Cut the drive on Cadet.** Fly the fighter from Dawn Ark. Press **J** to approach the selected picket, then hold **Space**. Once the corvette is selected, press **R** for the engine. Stay behind the exhaust bank and watch its speed after the aft shield and engine fail. Finish the hull, use **Z** for recovery and **L** to return. **T** cycles hostiles. **R** can also move a fighter lock to the nearest capital ship. Neither changes the pilot's commercial destination.

**Try Cross the bow in a Resolute.** Choose a hostile with **T**, use **B** to select Broadside, turn left or right until the target is abeam and hold primary fire. Pursuit assist points the bow at the target, so fly this turn yourself. Turn a fresh sector towards incoming fire and press **C** to direct shield recovery. The first eligible press also raises a temporary deflector.

These are default keys. The tactical overlay and [device controls](CONTROLLERS.md) offer alternatives. Fleet Academy issues a fresh sortie loadout each time and gives no career awards. The same combat rules run in independent fleet duty. A fighter carries one shield and its existing hull, plating, energy and shield ratings into duty. Its temporary Pulse and two torpedoes are supplied by the fleet. They never draw from or refill stored career magazines. Other flight modes retain their own armoury and handling.

## Battery selection

**B** cycles the five heavy profiles. **F** selects a torpedo for that shot using the same forward hardpoint and cooldown. A heavy starts with six. An empty rack, missing lock, obstruction, insufficient charge or full projectile pool spends nothing on a refused shot. The guns lead a moving lock within their arcs. Forward energy fire can also travel straight down the bore without a lock. Broadsides and torpedoes require an in-arc target. Torpedoes travel on a fixed bearing. The beam is a fast finite pulse.

| Profile | Range m | Speed m/s | Cycle ticks | Cell cost | Base damage | Shield factor | Module factor | Aim half-angle |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Fighter Pulse | 2,350 | 2,200 | 14 | 0 | 11 | 1 | 1.5 | 18° |
| Cannon | 2,600 | 2,000 | 40 | 5 | 42 | 1 | 1 | 22° |
| Broadside, per port | 2,100 | 1,700 | 80 | 6 | 59 | 1 | 1.3 | 44° |
| Beam | 2,500 | 3,600 | 30 | 9 | 18 | 2 | 1.4 | 15° |
| Plasma | 2,000 | 1,100 | 66 | 14 | 86 | 0.65 | 1.5 | 20° |
| Torpedo | 3,300 | 920 | 150 | 5 | 165 | 0.75 | 0.6 | 24° |
| Turret | 2,400 | 2,100 | 60 | 3 | 13 | 1 | 1 | 98° |
| Flare turret | 2,050 | 2,850 | 36 | 2 | 8 | 1.15 | 1 | 98° |

Cycles are measured at 120 Hz. AI capital ships use twice these intervals and AI fighters use three times the listed interval. Friendly AI damage is 47% of base. Hostile damage is 25%, 60% and 100% on Cadet, Standard and Ace. Cadet gives the pilot 150% damage and reserves the first two raiders from friendly AI targeting for the first 15 seconds. Peaceful duty omits hostile formations.

## Turrets and cover

Use **Y** to cycle automatic orders. Turrets track independently. The pilot controls the fixed banks and can leave the turrets on watch.

| Order | Selection |
| --- | --- |
| Auto | Closest eligible tracks |
| Selected | Pilot's target and designated subsystem only |
| Fighters or Capitals | Favour the chosen class by multiplying other squared distances by 100 |
| Protect | Measure distance to the guarded vessel and favour threats targeting it. Select another ally on the chart to move the guard order. |
| Hold | Silence automatic turrets. Fixed batteries still follow the pilot. |

A hull shares one search across its mounts every 36 ticks. A mode change can force an immediate refresh. Within 4 km, rank by score and then ascending stable ID. Keep at most three candidates. The Selected order uses the designated ID directly. Each turret checks live state, range, bearing and its own condition. Full azimuth wraps across the stern. Elevation runs from −8° to +90° relative to the mounting plane, including on the inverted ventral mounts. Turret and Flare turn at up to 1.8 and 3.2 radians per second. A blocked target is deferred for 12 ticks. Arc servos shorten the independent cooldowns by 25%.

The [construction plan](../src/capital-hulls.js) supplies local ports, turret pivots and destructible modules. The central discharge point of an articulated mount sits between its rails. Before firing, trace from the transformed socket to the predicted encounter, testing the firing capital, other vessels and solid obstacles. Historical fighter sockets can start inside their own wing box and exclude that fighter. Travel uses a sweep relative to the moving target. The capital sweep pads faces by the outer vertex's angular travel bound for the tick. Fighter contact uses two metres of padding. The first physical hit wins. Static solids win exact ties, then vessel IDs resolve ship ties. A friendly crossing consumes the round without damage. The pool holds at most 192 live shots and 64 impact effects. Rendering never determines contacts.

## Sector and damage rules

The direction back to the source is the victim's velocity minus the projectile velocity, expressed in the victim's body axes. Common origin drift cancels. Greatest magnitude wins, with relative ties within 10⁻¹² of the maximum resolved in Z, X, Y order. Negative and positive Z are fore and aft, negative and positive X are port and starboard, positive and negative Y are dorsal and ventral.

Each impact delays that sector's recovery for five seconds. Normal recovery adds 5% of the original sector capacity per second. **C** cycles Even and the six sectors. Focusing triples one rate and reduces each other rate to 60%. Empty charge cannot be moved instantly. With a functioning generator and 25 cell units available, a ready deflector absorbs 75% for two seconds, with 12 seconds between activations. Prism screens increase heavy capacity by 50% rounded to the nearest unit. The Flux plant increases cell regeneration from 22 to 33 units per second.

After deflection, multiply incoming damage by the shield factor and debit only the struck screen. Divide the remaining damage by that factor for hull spill. Plating scales the hull loss. If the actual contact struck a module, the module takes pre-plating spill times its precision factor. The hull is debited exactly once. A module lock changes aim. A hidden engine cannot be hit through the bow.

| Disabled part | Consequence |
| --- | --- |
| Engine | Reduced mobility, with a 20% speed limit during ordinary AI pursuit and withdrawal |
| Shield generator | No sector recovery or new deflector activation |
| Reactor | One quarter of normal cell and shield regeneration |
| Sensor | Assisted tracking range falls to 45% |
| Individual turret | That turret ceases tracking and firing |
| Launch bay | Carrier deployment stops and the pilot can divert |

A dead part remains solid until the vessel is destroyed. Power, screens and module damage belong to this flight. Dock settlement records surviving hull condition and the career's installed kit. There is no paid carrier inventory, transferable fleet ammunition or remote repair.

## Reproduction and boundaries

[Combat implementation](../src/capital-combat.js) · [Tests](../tests/capital-combat.test.js) · [Donor observations](../evidence/fv-006c/studies/offline.md)

```sh
bun test tests/capital-combat.test.js
bun scripts/turret-corpus.js
```

The corpus runs 1,024 seeded damage and tracking cases with independently constructed axes and Rodrigues rotations. Each case checks common velocity drift, all seven survey frames, one real turret interception, a wall and a disabled mount. The checked domain includes exact axis ties and other directions with a dominant component of one and competitors no larger than 0.8. It includes no guarantee for floats arbitrarily close to a threshold.

**Retained counterexamples.** A preliminary broadside emitted all six rounds because the far bank fell back to unaimed fire. A regression now requires exactly the three facing sockets, their positions and an 18-unit debit. Separately, the Vesper test vector [1, 0, −0.999999999999] at identity attitude classifies as fore in the patch and starboard after survey conversion on Bun 1.4.5. This lies on the numerical tie tolerance's edge. All authoritative decisions stay in the patch. The original [Ascension threshold counterexample](COORDINATE-FRAMES.md) also remains applicable.
