# Field study · 15 December 2026, Adelaide

## Where the pilot has a choice

The community field manual for Elite Dangerous describes separate decisions about [where to extract and how fast to cut](https://edfieldmanual.com/wiki/Laser_Mining), then [what to keep in a limited set of bins](https://edfieldmanual.com/wiki/Refinery). A useful question for a Free-Vector pilot is whether the next minute is better spent surveying, filling the hold, or flying to a different buyer. Make the estimated yield and the available hold visible before committing energy. A better scanner can narrow uncertainty. Letting a scan increase the initial reserve would break the proposed finite boundary.

[Egosoft's description of X4](https://store.steampowered.com/app/392160/X4_Foundations/) connects station production to a trading network with independently active factions. A small pilot-scale counterpart could let a pilot choose a sale at the current berth, a paid transformation with a known wait, or a longer delivery to a buyer with a limited budget. Limit any claim about autonomous traffic to what its accounts can substantiate. Existing visual traffic has no consignment on which to settle these transfers. Both references inform gameplay only. No proprietary art, ship design, text or source was used.

## What the existing game can support

The [baseline census](survey.json) inspected the Capital Fleet runtime at 5d49b5a3ee13584a3e6307265ea16c21460c0c9e. Two independent invocations emitted identical JSON. Its 1,008 layouts span seven worlds and the established orbital survey seed sequence. They contain 64,512 compound bodies and 322,560 boxes. Each belt has 12 existing mineral-marked bodies across three strata. There is no extractable account behind these labels in v0.6.3. The closest rock face along the lateral axis lies 626.5 m from its belt's central plane in this sample. The closest mineral face is 628.5 m away. These are bounds for rock boxes alone. A wreck, a station, terrain, or the other boxes of the same rock can still block a ray or an approach.

At seed 49619 the opening Kestrel 07 has 2,500 CR and 14 free spaces. The network charter adds 14 markets for no fee. The courier job pays 1,880 CR with four occupied spaces. The opening survey pays 2,150 CR. A full load needs about 135 CR per free space to match the courier's gross reward or 154 CR to match the survey's. That arithmetic ignores travel, equipment, processing time and route difficulty. It gives a starting comparison for unpackaged design work, with no income per hour claim.

Keep the historical Raw Ore commodity and its 60 CR reference price separate from new assay lots. Atlas (40 slots), Nomad (32) and Titan Hauler (92) can already carry different volumes. Longhaul's 168-unit convoy capacity belongs to a separate local activity. Reinterpreting those units as general-purpose interplanetary cargo would evade berth, conservation and ownership rules. A specialist should repay its price by changing the pilot's time, access or handling trade-off.

## Three failures worth testing first

1. [A three-unit pickup with one slot](pickup.json) loses two units in both donor observations. An atomic single-unit fragment or a retained remainder keeps every unit accounted for.
2. A failed write after a flight must leave the previous pilot and reserve intact. Replaying the docking receipt after successful publication must leave the new pilot and reserve unchanged.
3. A balanced debit and credit can name the wrong commodity, recipe, station or pilot. Independent tests need to compare each affected identity and each unchanged account. A correct total alone misses that error.

The first case is observed in donor simulations. The latter two are proposed tests for a later implementation. None of the above counts towards FV-006D's production qualification.

See [offline games](offline.md), [geometry](geometry.md) and [accounting](accounts.md) for source identities, licences, adaptation choices and rejected assumptions.
