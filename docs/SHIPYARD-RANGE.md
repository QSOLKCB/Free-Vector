# Shipyard field trials

In **Training Academy → Weapons lab**, choose a target durability and a **Shipyard** loadout. The same range is available through **Expeditions → Combat operations**. Each Shipyard preset selects the named primary and makes all thirteen slots available immediately, independent of career purchases. Try 200 HP for comparisons, or 12 HP for a quick practice run. The first projector has a partial shield and a neighbour close enough for a chain or blast. Fly through the violet ring to try overdrive. **Classic** still launches the original seven-slot practice range.

## In flight

Use the wheel, **[** and **]**, or D-pad left/right to cycle the primary. Hold **X** while cycling the keyboard or wheel for the secondary, or use D-pad down/up. **1–7** still select the original slots directly. The controller editor accepts direct primary and secondary assignments through slot 13. Fire with **Space** or left click, and **F** or right click. The HUD underlines the secondary slot and shows the shared cell below the selected magazines.

Each new volley spends one cartridge plus the indicated energy. The laboratory has 120 energy. In Independent Pilot the active hull and fitted cell bank determine the maximum. The supply regenerates at 18 per second, 27 with a Cold sink or 36 with a Phase sink. The original seven slots draw no cell power. **1** always brings the unlimited Pulse back online. Both triggers share a cooldown at 120 ticks per second.

| Slot | Module | Magazine | Energy | Cooldown in ticks | Observable effect |
|---|---|---:|---:|---:|---|
| 8 | Prism Fan | 64 | 12 | 28 | Five pink shards spread across the wing plane. Each contact costs the target 2 HP. |
| 9 | Lumen Thread | 48 | 18 | 19 | A long white trace covers 30 metres per tick. Each streak deals 4 HP on contact. |
| 10 | Flux Breaker | 44 | 22 | 32 | A teal ripple deals 3 HP plus up to 13 more against the remaining shield. |
| 11 | Chorus Swarm | 18 | 38 | 78 | Three gold seekers launch together after a 54-tick lock. Each deals 5 HP independently. |
| 12 | Nova Bloom | 12 | 54 | 94 | A shrinking spiral bursts on contact or after 1.4 km. It deals 20 HP directly and 13 to visible nearby targets inside 265 metres. Avoid the blast. |
| 13 | Echo Prism | 26 | 40 | 67 | Violet twins strike for 10 HP. One visible neighbour within 420 metres takes another 7 HP. |

These figures assume normal power. The shield bonus is limited by the target’s remaining shield, even during overdrive. A closed guardian field absorbs direct fire and cannot seed an echo. The sight check for a jump precedes removal of the struck structure. Nova’s burst and the earlier area effects share the existing line-of-sight and self-damage rules.

## Boundaries and checks

The original seven definitions and legacy range remain in the frozen `WEAPONS` table. Shipyard careers and the expanded range use `ARSENAL` and simulation ruleset 8. The range grants temporary access only. A career flight reads installed equipment, ammunition and hardpoint order from the active vessel. New projectiles start at the corresponding rotated mount. An obstructed centre-to-mount segment cancels the volley without spending a cartridge. The 48-projectile limit applies before a whole volley enters the pool.

Run the focused tests from the repository root. The browser check requires Python Playwright and a Chromium executable. Set `CHROMIUM` to its path.

```sh
bun test tests/shipyard-arsenal.test.js tests/armoury.test.js tests/combat-replay.test.js
uv run --no-project python scripts/smoke_shipyard_range.py dist/Free-Vector-v0.5.4-Offline.zip --chromium "$CHROMIUM" --out range-observations
```

The browser uses offline Chromium with SwiftShader. It launches each preset, fires using synthetic input, enters photo mode, verifies the frozen simulation, then resumes and checks the projector health and supply charge. The resulting `shipyard-range.json` links the ZIP digest to six photographs. Frame timing and photographic composition vary. This check does not qualify physical controllers, physical GPU performance or subjective balance.
