# Sovereign Frontiers · regional field guide

At a Reach market, open **Enterprise → Regions**. Joining is optional and independent of Corporate Sovereignty. Meridian must be able to transfer 7,500 cr to the three independent operators. Your pilot pays nothing. Export pre-regions in Logbook to recover the exact earlier journal.

## Read the market

Rivet Mutual runs the Meridian repair berth with Open Keel. Brass Relay operates bonded stores in Lyra with Kiln & Spur. Night Register supports the Passage Office in Veil. Each starts with 2,500 cr, zero inventory and no claim on the pilot. The two remote operators spend 25 cr on local handling per commercial day with a confirmed inbound jump delivery while funded. Rivet buys at most one delivered truss at the receiving works quote, pays the port and consumes it in maintenance when affordable.

Look under Regions or select a system on the Galactic Atlas. Arrivals, losses, standing, funded opportunities and service counts come from the journal. Influence is an estimate. It combines campaign decisions, declared presence and later events. Within two points of the leader a region is contested. The claims drawer quotes faction positions. Neither an estimate nor a claim can transfer title or change an ending.

Each receiving day gives the sponsor one point. A loss adds one Office point and suspends distribution until the next day. A completed patrol or a recorded capital defence with a confirmed escort or kill gives the Office two points and reopens the desk. Construction adds two bond points per module, and a repair adds one. A fulfilled tender adds four sponsor points and two local standing points. Signed scores saturate at ±100. Standing is commercial and distinct from campaign reputation.

## Choose one commitment

| Offer | Eligibility at booking | Completion |
|---|---|---|
| Recovery · 180 cr | A truss sale is in transit to an orbital works with no trusses | The identified buyer receives the entire lot. |
| Protection · 110 cr | A deployed escort covers a threatened packet | Maintain cover until that packet arrives. Recall releases the deposit. |
| Distribution · 60 cr | A crewed transfer travels on a safe lane with the desk open | The destination property receives the lot. |

The offer expires when its quoted revision changes. Accept before the next commercial day. The issuer reserves the full amount. A personal merchant booking and a regional tender cannot overlap. Withdraw before arrival to refund the issuer while leaving the shipment intact. A recall or loss returns the premium. An accepted shipment earns at most one premium in addition to any existing sale proceeds. The ledger retains the latest 24 regional events and the journal retains the original entries.

For peaceful play, cover the delivery or use a safe window. Peaceful removes flight opposition. Scheduled freight risks still apply. An escort protects its one named packet, even outside the camera. No visual casualty changes the ledger.

## Owner route

1. Import Pilot.json from the v1.5.0 review into a clean profile. The Pathfinder carries a truss. Check the Shrike’s assignment in Fleet Command.
2. In Regions reserve the 180 cr recovery tender. Verify 2,320 cr available. Export and reopen.
3. Depart Sawtooth for Meridian on Peaceful. Hold W and left Shift. On arrival inspect the shipment, repair and premium separately. Expect 1,108 cr available and standing +2.
4. Check the facility owner, compare the three influence estimates, and fly back. The premium must remain at 180 cr.
5. Repeat in a fresh profile, withdraw before departing and verify no premium. Export pre-regions to compare the prior career.

Use `bun scripts/region-voyage.js dist/Pilot.json` for the 120 Hz career from the published FV-012 checkpoint. Its historical starting funds include synthetic activity. `bun scripts/region-histories.js` runs 1,000 generated ledger histories, with and without atlas observations. The regression also forks a protected convoy with a recalled escort. Physical controller, GPU and human review remain separate.

The current tender desk covers the existing Reach orbital network. Remote handling follows real interstellar freight. There is no remote procurement menu, territory transfer, forced combat or new landing permission.
