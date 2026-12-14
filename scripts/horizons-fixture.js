// SPDX-License-Identifier: Apache-2.0
// Reproduce tests/fixtures/shipyard-v2.json in a checkout of the approved
// v0.5.4. Copy this generator into scripts/ there, then run at repository root:
// bun scripts/shipyard-fixture.js | bun scripts/horizons-fixture.js
// The v1 seed log contains seven simulated flights, never personal data.
import {fleetLog} from '../src/fleet-log.js';

const log = fleetLog(null, null);
await log.restore((await Bun.stdin.text()).trim());
for (const [type, id] of [['buyShip', 'peregrine'], ['equip', 'flare'],
                         ['equip', 'fusion'], ['store', 'fusion']]) {
  await log.commit(log.ticket, {type, id});
}
console.log(log.raw);
