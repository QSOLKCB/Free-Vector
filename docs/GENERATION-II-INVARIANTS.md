# Generation II invariant audit

Compared both catalogues in [QSOLKCB/INVARIANT](https://github.com/QSOLKCB/INVARIANT/tree/eeaffa40ff2243c8350b72304ec45f6e3d502802) at commit `eeaffa40ff2243c8350b72304ec45f6e3d502802`, tree `75714e3566b85a49fdf26d57e7172024df664985`. The associations below describe the test design and its limits. There is no new formal proof or catalogue admission.

| Question | Reference and application | Evidence and boundary |
|---|---|---|
| Can two ships claim a captain or one ship have two controllers? | Unique serial and assignment are game-specific constraints. INV-017 counts fighter complements only. | command-histories and Grand Voyage check ownership, deployment exclusions and officers. Keep the historical carrier tests separately. |
| Can a shipment exist twice? | INV-012 gives an exact two-endpoint transfer with a disjoint transit account. | Count reserved, transit, delivered, cache and destroyed quantities once. The carrier and the empty shelf claim are references. Check operator failure, withdrawal and salvage. |
| Can construction or production duplicate a commodity? | INV-012 applies per material with declared sources and sinks. | Count hold, stock, input bins, in-progress parts, output, use, consumption and losses by material. Four iron to two steel is a recipe. A raw sum of unlike units would misstate conservation. |
| Does payment balance? | INV-012 applies to each integer credit transfer. | Grand Voyage extends the independent jump oracle to enterprise, carrier balances, escrow and regional funds. The two jump endowments are explicitly separated. This oracle is scoped to the itinerary. |
| Can a replay pay twice? | INV-015 concerns single hits. Settlement idempotence needs its own transaction test. | Retry every voyage ticket, reject expired offers and forged standing, interrupt writes, replay from the last valid save and exercise the last reserved exit. |
| Can viewing change the outcome? | INV-010 separates evidence streams. INV-013 to INV-016 cover specific input, spatial and event representations. | Compare atlas reads with no reads, then local traffic observations on and off. Compare trajectory and settlement digests separately. Retain gate, moving frame and controller tests. |
| Is earlier history preserved? | INV-006 motivates prefix checks. INV-007 and INV-008 separate review freshness and test identity. | Replay each exact prefix, validate with the original reader, and bind each detached run to head, parent, tree and package. Labels alone are insufficient. |
| Is advancement bounded? | No catalogue entry proves a frame-time bound for this game. | Check the fixed 120 Hz step, finite roster, plot, tender, journal and packet limits. Compare exact archives on the same reference trace. A timing sample cannot prove a worst case. |

INV-001 through INV-005 concern different algebraic or reuse problems. INV-009 informs explicit selection. INV-011 cannot establish a frame rate from a logical tick rate. See the [earlier audit](GENERATION-I-INVARIANTS.md) for the retained arguments and counterexamples.
