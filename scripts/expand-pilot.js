// SPDX-License-Identifier: Apache-2.0
// Optional offline check before importing an exported captain in the UI.
import {readFileSync,writeFileSync} from 'node:fs';
import {sourceJournal,restoreGalactic} from '../src/galactic-log.js';
import {restoreFleet} from '../src/fleet-log.js';

const [from,to,...extra]=Bun.argv.slice(2);
if(!from||!to||extra.length)throw Error('Usage: bun scripts/expand-pilot.js v1-or-v2.json v3.json');
const bytes=readFileSync(from),raw=bytes.toString('utf8');
const old=await restoreFleet(raw);
const payload=JSON.stringify(await restoreGalactic(raw));
const saved=await restoreGalactic(payload);
if(!bytes.equals(Buffer.from(sourceJournal(saved)))||
   JSON.stringify(saved.entries)!==JSON.stringify(old.entries)||saved.player.credits!==old.player.credits||
   saved.player.world!=='cinder'||old.player.station!==saved.player.station)throw Error('Round trip failed');
writeFileSync(to,payload,{flag:'wx',mode:0o600});
console.log(JSON.stringify({...saved.expansion,exportSha256:new Bun.CryptoHasher('sha256').update(payload).digest('hex')}));
