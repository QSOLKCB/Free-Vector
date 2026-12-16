// SPDX-License-Identifier: Apache-2.0
// Use six separate immutable checkouts supplied in chronological order.
// Old code reads its prefix and must reject the very next charter entry.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {execFileSync} from 'node:child_process';
import {beforeCharter,generationOneJournal,preEnterpriseJournal,restoreGalactic} from '../src/galactic-log.js';
import {hash} from './command-voyage.js';
const [file,...roots]=process.argv.slice(2);
assert.equal(roots.length,6,'Pilot.json then checkouts 010,011,012,013,014,015');
const raw=await Bun.file(file).text();
const log=await restoreGalactic(raw);
const exports=[await generationOneJournal(log),await preEnterpriseJournal(log),
  await beforeCharter(log,'command','commission'),await beforeCharter(log,'development','developmentCharter'),
  await beforeCharter(log,'regional','regionCharter'),raw];
const rows=[];
for(const [i,folder] of roots.entries()){
  const git=(...a)=>execFileSync('git',a,{cwd:folder,encoding:'utf8'}).trim();
  assert.equal(git('status','--porcelain'),'');
  const reader=await import(resolve(folder,'src/galactic-log.js'));
  const prefix=exports[i];
  const saved=await reader.restoreGalactic(prefix);
  assert.equal(JSON.stringify(saved),prefix);
  const next=exports[i+1];
  if(next)await assert.rejects(reader.restoreGalactic(next));
  rows.push({version:'1.'+i+'.0',head:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),
    sha256:hash(prefix),revision:saved.player.rev,nextEpochRejected:next?true:null});
}
console.log(JSON.stringify({status:'PASS',full:hash(raw),rows},null,2));
