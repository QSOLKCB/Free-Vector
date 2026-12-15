# Shared definitions and distinct universes

## The second manifest

[The continuity review](CORPORATE-SOVEREIGNTY-CONTINUITY.md) separates published material, in-world testimony, new fiction and unresolved questions. The Free-Vector hearing concerns a new dispatch, D41. A reused district name or signature cannot establish an earlier squad’s success, the identity of a corporation or a crew member’s fate. Open Keel, the Passage Office and Kiln & Spur are new counterparties with local standing. No reputation or item travels between games.

FV-005B can reuse the idea of a freight provider, cargo unit, hull class, equipment slot or dock across five games. Each game still decides what a unit means, how a ship flies, who owns a station and which events happened. This is a proposal for future content exchange. Independent Pilot runs offline with local data and requires no other game, shared database or save conversion.

## What the games actually share

| Subject | Evidence at the pinned revisions | Safe common meaning |
| --- | --- | --- |
| Factions | Free-Vector freight belongs to `faction:v1:union`. Vagrant Stars has the Concord Wardens and Halcyon Freight Combine. Ironwake has Harbor Watch and Chandlers’ League. VOIDWARD's Frontier campaign assigns numeric empire IDs to Assembly, Veyr and Ashen. | A group can own a facility, sponsor work or operate a vessel. Keep diplomacy, reputation thresholds and jurisdiction local. Empire `0` is meaningful only in its campaign. |
| Commodities | Both traders key a good as `water`. Vagrant Stars lists Water Ice at a base value of 22. Ironwake lists Fresh Water at 20. Their `alloys` mean Hull Alloys and Plate Alloys respectively. VOIDWARD accounts for planetary minerals, energy and science by turn. | Describe material, form, indivisible unit and capacity consumed per lot. Require an explicit recipe and quantities before converting ice to water or ore to minerals. Prices alone give no conversion rate. |
| Hulls and vessels | Free-Vector flies the Kestrel 07 and fields Wisp scouts. VOIDWARD's `scout-0` Kestrel and `scout-1` Wisp are hull definitions for different empires. TAS Wayfarer uses `scout-0`. | Separate the hull definition, fitted ship design and individual vessel. Share role and capacity with declared units. Keep manoeuvring, damage and collision rules in each game. |
| Equipment | Vagrant Stars' `s1` is a class 1 Bulwark Mk I shield. Ironwake's Bulwark is a frigate. VOIDWARD's `shield-1` adds hit points and consumes a slot. CorpoWars records equipment for individual agents. | Declare fitting domain, slot, cost in slots, applicable hulls and prerequisites. Validate the whole loadout against local rules. Names and matching tier numbers cannot authorise a fit. |
| Stations | Vagrant Stars' Calder Orbital Dock has `sells` and `pays` tables. Ironwake's Tinder Works has `makes` and `wants` and an empty shipyard list. VOIDWARD's `yard` is a planetary building. Free-Vector's freight routes reference `site:v1:` endpoints. | Record site, operator, services and explicit docking point separately. A production site can lack a public dock. A price preference says nothing about the available stock. |
| Contracts and places | CorpoWars uses `foundry` and `spire` as mission IDs for districts Blackglass Foundry and Meridian Spire. Free-Vector's Union flies a Meridian route. Vagrant Stars has a Meridian system. | Keep place, mission template, accepted job and outcome distinct. A reference in a record conveys information to a character. It grants no title to a station. |

Ironwake's first campaign contact is Mara Vale. Free-Vector's Mara and Vale remain separate characters. Follow the [CorpoWars continuity record](CORPOWARS-CONTINUITY.md) for the meaning of the recovered records. These comparisons establish no common chronology, corporate parentage, character fate or shared map.

## A minimal contract for a future exchange

1. Give an exported definition a key of `[game, pack, kind, localId, definitionVersion]`. For example, `["voidward","frontier","hull","scout-0",1]` would identify a proposed first mapping. Record pack release `1.0.0`, source commit and file digest separately. Keep the key stable across display edits. Require an explicit migration for changed units, roles or incompatible rules.
2. Give each live object a separate identity within a world or career. A Union vessel such as `ship:v1:union/Meridian/1` can pass the same site many times. Allocate an independent shipment ID and leg number. A rendered crossing or a reappearing vessel cannot create freight or settle a delivery.
3. Resolve references against a pinned local allowlist before accepting a pack. Reject duplicate keys, ambiguous aliases, unknown operators, missing destinations, incompatible fits and unsafe quantities. VOIDWARD's content checks illustrate validation of referenced components, empire eligibility and slot budgets. A Free-Vector importer would need its own checks against the local catalogue.
4. Keep resource transfers and story evidence separate. For each commodity in a single unit, reconcile opening stock plus explicit production minus consumption with closing stock across stations, holds and freight in transit. [INV-012](https://github.com/QSOLKCB/INVARIANT/blob/47bec78c46485f98d6b247fa60fce4bb32fc8555/invariants/INV-012.md) covers a closed transfer. Also verify the individual event ID and payload, accepted contract, actual destination and prior settlement. Commit the debit, credit, outcome and receipt together. A duplicate balanced transfer still balances.
5. Before admitting a mapping, test both games independently. Reorder records, vary display names, substitute the wrong campaign, try an ice lot as fresh water, replay a delivery after reload and submit a second payout request with a fresh transaction ID for the same contract. Only the display and ordering changes should leave a valid mapping unchanged. Neither retry may increase the reward.

These are proposed admission cases. No cross-game importer or shared save is shipped. See [the convergence assessment](OFFLINE-GAMES-CONVERGENCE.md) for the adaptations actually made and [the economy](ECONOMY.md) for Free-Vector's ledger.

## Source record

The comparison used read-only snapshots. Free-Vector's merged FV-005 tree is the local reference. The other games credit QSOL-IMC, Trent Slade and contributors and license original work under Apache-2.0. Retain applicable notices and check nested licences per file before any later transfer, particularly OFFLINE-GAMES' vendored VANILLAJS and VOIDWARD's MIT and MPL-2.0 dependencies. This comparison imports no code, assets or campaign data. No donor test result counts towards Free-Vector qualification.

<details>
<summary>Pinned commits and individual Git blob IDs</summary>

**Free-Vector** · [`13cd20cbc84bc8e9a272564cfdde15f4ecc885cd`](https://github.com/QSOLKCB/Free-Vector/tree/13cd20cbc84bc8e9a272564cfdde15f4ecc885cd)

| Source | Git blob SHA-1 |
| --- | --- |
| [README.md](https://github.com/QSOLKCB/Free-Vector/blob/13cd20cbc84bc8e9a272564cfdde15f4ecc885cd/README.md) | `04b29f0ebfd714d7e423896ab79ea0d5084d3230` |
| [src/freight.js](https://github.com/QSOLKCB/Free-Vector/blob/13cd20cbc84bc8e9a272564cfdde15f4ecc885cd/src/freight.js) | `74342cf06ebc49c45f9f04297511d17b3c0fa55f` |
| [src/squadron.js](https://github.com/QSOLKCB/Free-Vector/blob/13cd20cbc84bc8e9a272564cfdde15f4ecc885cd/src/squadron.js) | `a7a9820e98c15341ff422b836f59f75f70ab4da9` |
| [docs/CORPOWARS-CONTINUITY.md](https://github.com/QSOLKCB/Free-Vector/blob/13cd20cbc84bc8e9a272564cfdde15f4ecc885cd/docs/CORPOWARS-CONTINUITY.md) | `3682867400662f963a4bdc0cd23c035bed8d9099` |
| [LICENSE](https://github.com/QSOLKCB/Free-Vector/blob/13cd20cbc84bc8e9a272564cfdde15f4ecc885cd/LICENSE) | `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64` |

**OFFLINE-GAMES** · [`2ccc87108316327ff19b622d62952114d555aee7`](https://github.com/QSOLKCB/OFFLINE-GAMES/tree/2ccc87108316327ff19b622d62952114d555aee7)

| Source | Git blob SHA-1 |
| --- | --- |
| [VAGRANT_STARS/js/sim/data.js](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/VAGRANT_STARS/js/sim/data.js) | `8c1f0e4713dfa876815e01a3ca983ffa5cb8456b` |
| [IRONWAKE/js/sim/data.js](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/IRONWAKE/js/sim/data.js) | `3bdbf5b43eb6668f1641ca747ab722c9bb4c414d` |
| [IRONWAKE/js/sim/campaign.js](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/IRONWAKE/js/sim/campaign.js) | `717249ce82962c9f7da269c0436b5a6c56e9b3fd` |
| [NOTICE](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/NOTICE) | `f923e851dc9a0439ccabde43fcebfb2af4a5c708` |
| [VAGRANT_STARS/NOTICE.md](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/VAGRANT_STARS/NOTICE.md) | `b911a769e700932150ff908504eb77d5e6bff980` |
| [IRONWAKE/NOTICE.md](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/IRONWAKE/NOTICE.md) | `9c585edadb5778c840aae879bba25e97ec29bd46` |
| [LICENSE](https://github.com/QSOLKCB/OFFLINE-GAMES/blob/2ccc87108316327ff19b622d62952114d555aee7/LICENSE) | `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64` |

**CorpoWars** · [`289ba406e56fbc983b27613005bc12fedfeb6752`](https://github.com/QSOLKCB/CorpoWars/tree/289ba406e56fbc983b27613005bc12fedfeb6752)

| Source | Git blob SHA-1 |
| --- | --- |
| [src/campaign.js](https://github.com/QSOLKCB/CorpoWars/blob/289ba406e56fbc983b27613005bc12fedfeb6752/src/campaign.js) | `c5b687e9903da2153db32b1dcffedb60abfafc00` |
| [NOTICE](https://github.com/QSOLKCB/CorpoWars/blob/289ba406e56fbc983b27613005bc12fedfeb6752/NOTICE) | `fd1ef33aca94d10d1dd1195842ba24d9f89e6f29` |
| [LICENSE](https://github.com/QSOLKCB/CorpoWars/blob/289ba406e56fbc983b27613005bc12fedfeb6752/LICENSE) | `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64` |

**4XGAMES** · [`214827c22daa06b223386990ddd6885d9c22c342`](https://github.com/QSOLKCB/4XGAMES/tree/214827c22daa06b223386990ddd6885d9c22c342)

| Source | Git blob SHA-1 |
| --- | --- |
| [mods/frontier/campaign.txt](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/mods/frontier/campaign.txt) | `d2fb10186c02aa159287dfc5eb1782fe79a47007` |
| [mods/frontier/empires.txt](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/mods/frontier/empires.txt) | `643fa7616f7518059e767a8341e4db4342027aae` |
| [mods/frontier/hulls.txt](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/mods/frontier/hulls.txt) | `16b876fc12d675a034ce791422016a8d80c0cdfe` |
| [mods/frontier/ships.txt](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/mods/frontier/ships.txt) | `c419c80f9fbc60e35e8f1bd6ad32aa795617f69e` |
| [mods/frontier/components.txt](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/mods/frontier/components.txt) | `7fd0ef7e8d48441e5a7f68dfd948e700fcd43f7f` |
| [mods/frontier/buildings.txt](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/mods/frontier/buildings.txt) | `1dda34ab3871d3f1063e2e8540df216b23479b74` |
| [js/content.js](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/js/content.js) | `afb0843a9abeb95afe778438c32933b4d06223f1` |
| [js/core.js](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/js/core.js) | `f5d9b6ba992339b098dc54344e08b29f5630f4ee` |
| [NOTICE](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/NOTICE) | `5d4b25362bb685b0608ff62cb53179afc620b2c6` |
| [LICENSE](https://github.com/QSOLKCB/4XGAMES/blob/214827c22daa06b223386990ddd6885d9c22c342/LICENSE) | `261eeb9e9f8b2b4b0d119366dda99c6fd7d35c64` |

**INVARIANT** · [`47bec78c46485f98d6b247fa60fce4bb32fc8555`](https://github.com/QSOLKCB/INVARIANT/tree/47bec78c46485f98d6b247fa60fce4bb32fc8555)

| Source | Git blob SHA-1 |
| --- | --- |
| [invariants/INV-012.md](https://github.com/QSOLKCB/INVARIANT/blob/47bec78c46485f98d6b247fa60fce4bb32fc8555/invariants/INV-012.md) | `acff4c975fe331634382b036cb9a5bc1197bb6f8` |

</details>
