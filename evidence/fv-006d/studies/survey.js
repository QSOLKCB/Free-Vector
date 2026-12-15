// SPDX-License-Identifier: Apache-2.0
// Run with a clean, pinned v0.6.3 working directory. No game writes.
import assert from 'node:assert/strict';
const load = name => import(process.cwd()+'/src/'+name+'.js');
const {networkFor} = await load('orbital-layout');
const {WORLDS} = await load('worlds');
const {newV3,cargoFree,offers,transact} = await load('career');
const {ALL_HULLS} = await load('fleet');
const {capacity,PRICES} = await load('capital-ledger');
const {COMMODITIES} = await load('network');
const worlds = Object.keys(WORLDS);
const bankClearance = n => Math.min(...n.rocks.flatMap(r=>r.boxes.map(b=>
  Math.max(0,b.min[0]-n.field.pos[0],n.field.pos[0]-b.max[0]))));
const byWorld = {};
const hash = new Bun.CryptoHasher('sha256');
let bodies=0, mineral=0, boxes=0;
for(let i=0;i<1008;i++){
  const world = worlds[i%7], seed=Math.imul(i,2654435761)>>>0, n=networkFor(world,seed);
  const w=byWorld[world]??={name:WORLDS[world].name,field:n.field.name,layouts:0,bandMarginM:Infinity,nearestMineralM:Infinity};
  const marked = n.rocks.filter(r=>r.boxes.some(b=>b.role==='mineral'));
  assert.equal(n.rocks.length,64);
  assert.equal(marked.length,12);
  assert.equal(new Set(n.rocks.map(r=>r.id)).size,64);
  assert(n.rocks.every(r=>r.boxes.length===5&&r.boxes.every(b=>b.site===r.id&&b.role===r.boxes[0].role)));
  w.layouts++;
  w.bandMarginM=Math.min(w.bandMarginM,bankClearance(n));
  w.nearestMineralM=Math.min(w.nearestMineralM,...marked.flatMap(r=>r.boxes.map(b=>Math.max(0,b.min[0]-n.field.pos[0],n.field.pos[0]-b.max[0]))));
  bodies+=n.rocks.length;
  mineral+=marked.length;
  boxes+=n.rocks.reduce((sum,r)=>sum+r.boxes.length,0);
  hash.update(JSON.stringify(n.rocks));
}
const p=newV3(49619), charter=transact(p,{type:'charter'});
assert(charter.ok);
const start={seed:p.seed,credits:p.credits,station:p.station,hull:p.hull,free:cargoFree(p),
  offers:offers(p).map(({kind,reward,qty})=>({kind,reward,qty})),
  marketsBefore:Object.keys(p.markets).length,marketsAfter:Object.keys(charter.player.markets).length,
  creditsAfter:charter.player.credits,legacyOre:COMMODITIES.rawore,
  airframes:Object.entries(ALL_HULLS).map(([id,{name,cargo,price}])=>({id,name,cargo,price})),
  localOnly:{hull:'longhaul',price:PRICES.longhaul,convoyCapacity:capacity({hull:'longhaul',upgrades:[]})}};
console.log(JSON.stringify({format:'free-vector.belt-preflight.v1',
  scope:'Capital Fleet only. Mineral is a visual role. X distances measure existing rock box bounds from the central plane, excluding station structures and wrecks. No deposit or approach qualification.',
  series:'uint32(i * 2654435761), i=0..1007, world index i mod 7',
  bodies,mineral,boxes,rocksSha256:hash.digest('hex'),byWorld,start},null,2));
