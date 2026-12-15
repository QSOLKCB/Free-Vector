// SPDX-License-Identifier: Apache-2.0
// Run with Bun from the exact PR #18 merge. Read-only audit of existing saves.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root=process.cwd();
const js=n=>import(pathToFileURL(root+'/src/'+n+'.js').href);
const {restoreGalactic,sourceJournal}=await js('galactic-log');
const {restoreFleet,sourceJournal:legacySource}=await js('fleet-log');
const {restoreLog}=await js('pilot-log');
const sha=s=>new Bun.CryptoHasher("sha256").update(s).digest("hex");
const v2=(await Bun.file('tests/fixtures/shipyard-v2.json').text()).trim();
const fleet=await restoreFleet(v2),v1=legacySource(fleet);
assert.equal(JSON.stringify(restoreLog(v1)),v1);
const inputs=[['legacy-prefix',v1],['tests/fixtures/shipyard-v2.json',v2]];
for(const path of Array.from(new Bun.Glob('evidence/**/*.json').scanSync({cwd:root})).sort()){
  const file=Bun.file(path),begin=await file.slice(0,90).text();
  if(!begin.includes('fv.independent.v'))continue;
  const raw=await file.text();
  if(JSON.parse(raw)?.format?.startsWith('fv.independent.v'))inputs.push([path,raw]);
}
const rows=[],versions={},locations={},seen=new Set();
for(const [name,raw] of inputs){
  const doc=JSON.parse(raw),log=await restoreGalactic(raw);
  const canonical=JSON.stringify(log);
  if(doc.format==='fv.independent.v3')assert.equal(canonical,raw);
  else assert.equal(sourceJournal(log),raw);
  assert.equal(JSON.stringify(await restoreGalactic(canonical)),canonical);
  assert.deepEqual(log.entries,doc.entries);
  assert.equal(log.id,doc.id);
  const {rev,credits,hp,station,world,jump}=log.player;
  assert.deepEqual({rev,credits,hp},{rev:doc.player.rev,credits:doc.player.credits,hp:doc.player.hp});
  const location=jump?.system??'reach';
  rows.push({name,format:doc.format,rev,credits,station,world,location,source:sha(raw),restored:sha(canonical)});
  seen.add(sha(raw));
  versions[doc.format]=(versions[doc.format]??0)+1;
  locations[location]=(locations[location]??0)+1;
}
console.log(JSON.stringify({status:'PASS',observations:rows.length,distinct:seen.size,versions,locations,rows},null,2));
