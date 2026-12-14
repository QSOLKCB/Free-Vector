# Capital Fleet study of OFFLINE-GAMES

[QSOLKCB/OFFLINE-GAMES](https://github.com/QSOLKCB/OFFLINE-GAMES/tree/2ccc87108316327ff19b622d62952114d555aee7) main still points to `2ccc87108316327ff19b622d62952114d555aee7` at inspection. Tree `e3544b662557b9178989aeb1570866b515a21469`. The companion `offline.json` records 42 file identities, Git blobs and raw SHA-256 digests. Check a file with `git rev-parse HEAD:path` and `sha256sum path` in that checkout.

The project carries Apache-2.0, copyright 2026 QSOL–IMC / Trent Slade and contributors. Retain the root and individual game notices for any adaptation. Both projects use vendored VANILLAJS at `6b07c63aca143a34f0d3cf29bb2a7c8bc03e0e5e` and credit OPT design patterns at `7556dd36acd53ed3ed538fd03b1db44e5c1ec869`. No additional runtime, assets, commercial source or game setting are needed. This study records donor behaviour and recommendations. Only Free-Vector tests and playthroughs can qualify the resulting systems.

The [guide](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/HOW_TO_MAKE_OFFLINE_GAMES.md) is the file listed by the site builder in `scripts/site.mjs`. I checked the Git copy. The live Pages copy could not be fetched independently. Sections 3–9 emphasise a complete playable loop, event-driven presentation, full approach clearance, neutral rearming on control changes, docking checkpoints and real offline reloads. Carry those practices into the existing Free-Vector 120 Hz clock, static module site and standalone bundle. Keep the donor's 60 Hz test tapes and site builder in their original project.

## IRONWAKE

Paths in this table are relative to `IRONWAKE/js/sim/`.

| Source | What can transfer | What requires a new rule or proof |
| --- | --- | --- |
| `data.js` 13–46, 55–69 and `world.js` 105–122, 343–375 | Separate classes, encounter roles and individual condition. Larger hulls sacrifice acceleration and turn rate for stronger protection, hardpoints and cargo. Boost has finite charge. | The donor forces Y to zero and removes pitch and roll. Use Free-Vector flight commands and 3D orientation, with heavy-specific response, brake and berth restrictions. |
| `models.js` 152–201, 257–290 | Build ports, turret anchors and engine centres with each hull. Keep distinct freighter shapes. Use the same station part list for solids and rendering. | A silhouette radius, a yaw-only hull and a single core circle miss decks and choke points. Derive compound solids, hardpoints and actual aperture clearance from one metric description. Keep all three mount coordinates. |
| `world.js` 158–166, 327–341, 382–425 | Independent port and starboard readiness, staggered cooldowns, one shared light/heavy scan per vessel every 0.3 s, then a separate decision per mount. | Use 3D aiming limits and obstruction checks, including the parent hull. Share candidates for 36 ticks at 120 Hz only if each target is checked again before firing. Enforce stable tie order and finite event budgets. |
| `world.js` 435–475, 491–509 | One collider snapshot per tick. Resolve the deflector, the facing screen and hull spill in order. Reset the hit sector's recharge delay independently. | Replace X/Z circles and four sectors with local 3D tests. Preserve fore priority on a horizontal diagonal. Define vertical ties, check equivalent representations and retain near-boundary counterexamples. Apply one damage event once. |
| `ai.js` 14–107 and `encounters.js` | Stagger acquisition, bias raiders toward the convoy, turn a capital ship side-on and give small craft a breakaway. Warn, allocate reserves, expire and regroup. Require participation for rewards. | Reject planar offsets and unlimited replacements. Supply finite fighter identities and one parent per transfer. Keep the atmospheric director untouched. |
| `world.js` 614–678 and `player.js` 56–138 | A hauler can leave safely under escort. Tie fittings to a yard's capabilities. Show a quote, check cash and hold, preserve armour condition proportion. | Arrival here retires the hauler. It supplies no economic consignment. Keep the existing freight ledger separate. A donor purchase replaces a single hull and clamps ammunition. Retain vessel serials, parked cargo and every round in the Free-Vector journal. |
| `data.js` 78–94 and `world.js` 477–489, 561–579 | Industrial ports have different supplies and demand. A mined rock retires its solid and generates short-lived collectibles. | The donor drop is procedural. Every paid recovery needs a destroyed serial, an unrepeatable claim, an admitted source and a dock settlement. Leave deposit accounting and mining to FV-006D. |

## VAGRANT STARS

- **Flight and escort** · `VAGRANT_STARS/js/sim/ai.js` 18–115 rotates a direction into ship axes and makes the turn choice deterministic even directly astern. It follows leader-local slots, breaks off when crowded and retreats when badly damaged. `sim/world.js` 815–868 adds an escort to some trader groups. Scale formation slots with hull dimensions. Define the fallback when a leader, trader or carrier is lost.
- **Approaches** · `sim/hazards.js` 5–17 checks the entire swept segment, including tangency. `sim/world.js` 714–744 brakes on bad alignment or an unsafe route. Its range-based station interaction at 353–382 cannot prove physical aperture entry. Require a crossing and preserve the same carrier through service and launch.
- **Combat** · `sim/world.js` 527–572 transforms each muzzle and debits energy only on accepted spawn. Its one-box ship approximation and static query centred on the player are unsuitable for a distant autonomous battle. Sweep the relevant solids at every encounter. Keep cancellation and full-pool refusal free of cost.
- **Presentation** · `selection.js` chooses a visible hostile by projected centre then depth. `hud.js` 51–101 uses separate markers for navigation, hostile contacts, salvage and lead. `render.js` 234–262 reduces remote detail. Keep combat selection, waypoint and commercial destination independent. Display quality must leave authoritative decisions unchanged.
- **Regressions** · Both games' `tests/free-roam.test.js` cover NPC-only victories, route selection, population limits and controller rearming. IRONWAKE also checks cancelled salvos and formation clearance. VAGRANT STARS retains planetary grazing, unsafe endpoints and slow steering cases in `tests/encounter-hazards.test.js` and `tests/transit-hazards.test.js`. Compare simulated ticks separately from wall time, as in `tests/browser-timing.test.js`.

## Identity and continuity

At Free-Vector merge `dd44c938d60f884b22478517175094e128464929`, `src/fleet.js` already uses Leviathan and Sovereign. `src/freight.js` calls an explorer Wayfarer, and `src/under-combat.js` names a guardian Helix Sentinel. IRONWAKE also has a Leviathan. Prefer unmistakable heavy classes and independent serials. Keep the limits in `docs/CORPOWARS-CONTINUITY.md` and `docs/SHARED-UNIVERSE.md`. A shared name confers no common ownership, history or character identity.

## Reproducing the boundary cases

Two Bun 1.4.5 runs produced byte-identical observations, recorded in `offline.json` under `probe`. IRONWAKE's four player hulls all extend beyond their catalogue radius. The frigate reaches 38.679 against a nominal 30. Transforming a cutter mount 100 units higher gives exactly the same planar point. A diagonal 240-unit hit on a fresh cutter consumes the forward 230 and removes 10 hull. VAGRANT STARS rejects the tangent at 20 and admits 20.001 for this example. Run from the pinned donor root.

```sh
bun - <<'JS'
const iw = './IRONWAKE/js/sim/', vs = './VAGRANT_STARS/js/sim/';
const {HULLS}=await import(iw+'data.js');
const {vesselModel}=await import(iw+'models.js');
const {World}=await import(iw+'world.js');
const {newPlayer}=await import(iw+'player.js');
const {hazardFreeApproach}=await import(vs+'hazards.js');
const {steerToward}=await import(vs+'ai.js');
const frames = Object.entries(HULLS).map(([id,h]) => {
  const m=vesselModel(id,h.cannons,h.turrets,[1,1,1]);
  return {id, nominalRadius:h.radius, maxVertex:+m.radius.toFixed(3),
          port:m.ports.port.length, starboard:m.ports.star.length, mounts:m.mounts.length,
          engines:m.engines.length, speed:h.speed, accel:h.accel, turn:h.turn};
});
const world = new World(newPlayer(49619), {traffic:false});
const ship=world.playerShip;
const mounts=ship.geometry.mounts;
const p=ship.body.position;
ship.body.orientation=[0,0,0,1];
world.damage(ship,240,p[0]-30,p[2]-30,null);
const axes = {nominal:mounts[0], projected:world.localPoint(ship,mounts[0]),
             projectedPlus100:world.localPoint(ship,[mounts[0][0],mounts[0][1]+100,mounts[0][2]])};
const diagonal = {from:[-30,-30],shields:ship.sh,hp:ship.hp};
const steer = [[0,0,1],[0,1,0],[0,-1,0],[1,0,0]].map(d=>[d,steerToward(ship,d)]);
const system={star:{pos:[0,0,0],radius:10},planets:[]};
const sweptPath=[0,20,20.001].map(y=>[y,hazardFreeApproach(system,[-100,y,0],[100,y,0],3)]);
console.log(JSON.stringify({bun:Bun.version,frames,axes,diagonal,steer,sweptPath},null,2));
JS
```

## Donor test observations

I exercised the eleven JavaScript test files for the two games using Bun 1.4.5. The first shared-process attempt was interrupted after the arena mode from `IRONWAKE/tests/mod-arena.test.js` carried over to subsequent files, disabling ordinary contracts. File isolation restored the expected independent mode state. With isolation, 105 tests passed and the VAGRANT STARS endurance case exceeded Bun's default 5,000 ms at 5,781.21 ms. That case deliberately runs 36,000 simulation steps in addition to its paired replay. A separate donor-only run with a 15,000 ms limit passed all 106, including that case at 5,539.59 ms.

```sh
bun test --isolate --timeout 15000 IRONWAKE/tests/*.test.js VAGRANT_STARS/tests/*.test.js
```

No donor files or Free-Vector timeouts changed. These executions contribute zero Free-Vector passes. The donor browser scripts were inspected only.
