# Industrial accounting references

[Source record](accounts.json) identifies both pinned Apache-2.0 repositories. Their main refs matched these revisions at inspection. Every listed Git blob was read at its pinned commit and its SHA-1 object ID recomputed independently. SHA-256 covers the unmodified file contents. No donor source is needed by the game.

## VOIDWARD · QSOLKCB/4XGAMES

[At 214827c](https://github.com/QSOLKCB/4XGAMES/tree/214827c22daa06b223386990ddd6885d9c22c342) the Emberwake buildings table distinguishes cost, work, output and production. The content loader checks each column independently. In js/core.js, lines 144–157 separate ongoing income from processing capacity. Lines 195–218 bound the local queue, check authority, pay on admission and refund unused work. Lines 658–664 consume finite work before retiring a finished order. Line 742 checks queued cost and work against the catalogue. tests/core.test.mjs exercises prepayment, completion and proportional refund.

The useful ideas are separate admission and completion, a facility-specific queue limit, integer work and revalidation from a versioned catalogue. Use local station IDs, the captain's money and a separate recipe per product here. The empire-wide mineral balance, passive mine income, wallet clipping, unconditional turn production and project refunds cannot establish what happened at a particular nonrenewable deposit. Importing them would lose material identity or create unaccounted supply. No campaign rules, saves or assets are shared.

## QSOLKCB/INVARIANT

[At eeaffa4](https://github.com/QSOLKCB/INVARIANT/tree/eeaffa40ff2243c8350b72304ec45f6e3d502802), 30 tests across the seven selected records passed in an isolated temporary copy of the pinned Python sources. They establish reference behavior only. The game requires separate qualification.

| Record | Applicable test | Boundary |
| --- | --- | --- |
| INV-007 | Compare the full reviewed commit ID with the actual candidate head. | A matching archive, tree or abbreviated prefix alone cannot establish review freshness. |
| INV-012 | For each mineral independently, subtract a positive integer from one account and add exactly that to a distinct account. All other accounts remain unchanged. | Conservation alone misses the wrong payee, stale order and incompatible cargo. Track credits separately. |
| INV-013 | Compare normalized tick commands, initial state, assist settings, ordering and other authoritative inputs. | The device can miss a pulse between samples. |
| INV-014 | Keep survey transforms and geometry references tied to one time and shared units. | Round trips alone do not imply identical threshold decisions. Preserve the Vesper counterexample. |
| INV-015 | Treat a pulse and its intended target as one eligibility decision in a serial order. Allocate a distinct pulse key for each subsequent unit. | Deduplicating on deposit alone would prohibit legitimate repeated extraction. The admission set cannot certify visibility or capacity. |
| INV-016 | Use the angular contribution to velocity at an offset from a moving rigid origin when applicable. | Instantaneous frame equivalence gives no continuous moving collision guarantee. Keep carrier station keeping. |
| INV-017 | A finite complement requires exact disjoint sets of serials. Keep any future drone complement distinct from fighters. | Counts alone miss substitution. Cargo on losing a collector requires its own terminal transfer. |

## Existing application boundary

The v3 slot caps a captain at 8,800 receipts and 3,000,000 UTF-8 bytes. In fleet-log.js an additional 24,000 bytes per required return protects access to a final landing. The economic preflight must also preserve switching back to a locally retained airframe when required. The command stream is authoritative. galactic-log.js rebuilds from canonical history, compares each receipt and then requires the entire export to match. The single-slot publication step retains the last checkpoint on a failed write. Web Locks can serialize cooperating tabs. Local replay cannot authenticate an externally fabricated valid play history or guarantee arbitrary concurrent writes.

Extraction and spending are directed transfers under INV-012. A consumed lot leaves its mineral account via a recorded recipe sink. The exact resulting product is a declared source in its own commodity account. Additive material accounting never combines unlike units, counts cumulative throughput as inventory or infers mass conservation. A useful future reference experiment would enumerate bounded transaction histories with recipe vectors and independently test identity substitution, duplicate completion and rollback. That is an application study. This work neither proposes a new theorem nor changes INVARIANT.
