# The Armoury · FV-003

For v0.5.4 Independent Pilot and the expanded Weapons Laboratory, see [Shipyard field trials](SHIPYARD-RANGE.md). The original combat operations below retain their historical rules.

Choose **Combat → The Weapons Laboratory** to try the full loadout. The first projector is straight ahead. For a long practice pass, select **200 HP** at departure. Set **4 HP** to see destruction quickly. Use **P** to freeze an impact for a [photograph](CAMERA.md).

## Flying a combat sortie

Choose **Encounters** at departure. **Frontier** is the default for Free flight and combat sorties outside the laboratory. **Hostile** and **Warzone** increase the threat. **Peaceful** keeps combat objectives available without incoming attacks. Select **Free flight → Peaceful** for the original exploration experience. The Weapons Laboratory always uses Peaceful. See [traffic and hostile encounters](HOSTILE.md).

| Sortie | What counts |
| --- | --- |
| Operation Iron Hammer | Destroy Twelve Stacks, Helix Refinery and North Cut on the Iron Plateau. The two extra flux cells can set off a chain reaction. |
| Ashlands Strike | Find Cinder Watch, the floating Geothermal spindle and Forge Nine. Fly through the inbound rings to unlock Hunter and Singularity. |
| The Great Rift Assault | Cross five gates in the indicated direction and destroy three relays. You can clear relays between gates or return for them afterwards. |
| The Weapons Laboratory | Destroy three projectors. Each starts with the chosen 4, 12, 40 or 200 HP. The violet ring grants Overdrive. |
| Armed free flight | Start in any of the five regions. Explore and break marked installations at your own pace. There is no victory condition. |

The four scored sorties have no time limit. Keep flying for at least 100 simulation ticks (about 0.83 s) after the last objective. Any queued detonations must resolve and you must survive. With active encounters, watch the hull gauge as well as the shield. Hull failure ends the sortie. In Peaceful combat, losing the shield ends the sortie. A fatal collision or flight-zone exit ends either flight. Restart restores all structures and supplies. The exploration expeditions and both training ranges retain their previous rules.

## Loadout

Select a primary with **1–7** or the wheel. Hold **X** while selecting to change the secondary. Fire with **Space** or left click for primary and **F** or right click for secondary. The first click to capture the mouse is safe. Cycle skips locked slots. Both triggers share the same recharge and draw from the selected weapon's magazine. Secondary has priority when both triggers start together. An Ion burst already in progress finishes first.

In ordinary Frontier flight and the three field operations you start with Pulse selected, eight Fusion rounds on secondary and the other slots locked. The laboratory and Armed free flight start with full magazines. The [combat HUD](COMBAT-HUD.md) shows ammunition, focus and lock progress. [Camera and controls](CAMERA.md) lists controller mappings and rebinding.

| Slot | Weapon | Direct HP | Capacity | Recharge in ticks | In flight |
| --- | --- | ---: | ---: | ---: | --- |
| 1 | Pulse Cannon | 1 | Unlimited | 14 | Continuous cyan stream for repeated passes |
| 2 | Ion Blaster | 1 per bolt | 120 | 21 | Up to three quick lime bolts per burst, four ticks apart |
| 3 | Plasma Accelerator | 6 | 50 | 46 | Single heavy pink orb with no splash |
| 4 | Fusion Rocket | 9 | 30 | 54 | Straight orange trail and a compact blast |
| 5 | Hunter Missile | 11 | 24 | 65 | Gold arc that follows a locked core |
| 6 | Shockwave Torpedo | 8 | 18 | 88 | Blue rings and full splash damage to nearby cores |
| 7 | Singularity Cannon | 35 | 9 | 145 | Rare violet shot with the widest area effect |

There are 120 ticks per second. The [weapon definitions](../src/armoury.js) set projectile speed, lifetime, recharge and damage. Each launch costs one round except Pulse. Empty slots remain selectable. Return to slot 1 to keep firing.

A visible core or hostile craft near the nose within 3.6 km can gain focus. Civilian freighters are ineligible. Optional aim assist nudges ordinary launches towards stationary targets within 4° and moving patrols within 8°. Hunter needs 54 consecutive ticks of focus (0.45 s), even with assist disabled. Its arc can strike scenery. Losing sight of the target after launch ends guidance for that projectile. A bright terrain flash alone gives no hit credit.

## Supply rings

Fly through a ring to use it once. Collection checks the ship centre along the full tick and requires a clear path to the ring. Supplies can be consumed at full capacity. A second timed effect of the same kind refreshes its duration.

| Ring | Effect |
| --- | --- |
| Lime crosshair | Unlock the indicated slot and add one third of its capacity, rounded up |
| Gold bars | Add half capacity, rounded up, to eligible unlocked magazines |
| Aqua plus | Restore 45 shield points, up to 100 |
| Orange chevrons | Refill burner fuel and clear overheat |
| Blue shield | Guard blocks incoming hits and blast damage for 12 seconds. It offers no protection against terrain or structures. |
| Violet bolt | Overdrive doubles direct damage for shots launched during the next 12 seconds. Their area damage also scales from the boosted value. |

The map shows supplies, including weapon rings above installations in Armed free flight. Destroyed fuel cells drop fuel, power cores drop Overdrive, relays drop Guard, mines drop ammunition and crystal sites drop slot 7. Other destructible sites drop shield repair. Laboratory projectors leave no supply.

## What can break

A marked installation has one durability value shared by its physical parts and floating core. A damaged core vents smoke with effects enabled and turns red at half health. At zero HP the entire site loses its model and collision boxes for the rest of the sortie. Floating cores and supply rings do not obstruct the ship. The terrain, bridges and unmarked scenery remain intact. There is no terrain excavation or persistent rubble.

Fuel, power and mine destruction can trigger delayed blasts. A blast can damage the Kestrel at close range. Terrain and solid structures block the effect. Sparks, light, debris, smoke and scorch marks cannot cause damage. See [visual effects](SPECTACLE.md), [audio cues](COMBAT-AUDIO.md) and the [collision and settlement rules](INVARIANTS.md).

Each flight stands alone. Loadouts, kills and supplies reset on restart. Credits, persistent inventory and campaign rewards remain outside this milestone.
