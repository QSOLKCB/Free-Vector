// SPDX-License-Identifier: Apache-2.0
// Local, deterministic conversion of a canonical v1 export. Does not read
// browser storage or modify its input. Refuse an existing destination.
import {readFileSync,writeFileSync} from 'node:fs';
import {restoreFleet,sourceJournal} from '../src/fleet-log.js';
import {restoreLog} from '../src/pilot-log.js';

const [, ,from,to,...extra]=Bun.argv;
if(!from||!to||extra.length)throw Error('Usage: bun scripts/migrate-pilot.js original.json new.json');
const bytes=readFileSync(from);
const raw=bytes.toString('utf8');
const prior=restoreLog(raw);
const payload=JSON.stringify(await restoreFleet(raw));
const saved=await restoreFleet(payload);
if(!bytes.equals(Buffer.from(sourceJournal(saved)))||saved.entries.length!==prior.entries.length||
    saved.player.credits!==prior.player.credits)throw Error('Round trip failed');
writeFileSync(to,payload,{flag:'wx',mode:0o600});
console.log(JSON.stringify({...saved.migration,exportSha256:new Bun.CryptoHasher('sha256').update(payload).digest('hex')}));
