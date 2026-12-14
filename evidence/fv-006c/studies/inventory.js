// Count unique, non-overlapping historical identities in a chartered v3 pilot.
import assert from 'node:assert/strict';
const src=name=>import(process.cwd()+'/src/'+name+'.js');
const {WORLDS,STATIONS}=await src('worlds');
const {newV3,transact}=await src('career');
const {ALL_HULLS}=await src('fleet');
const {stationFor,orbitalSites}=await src('orbit');
const {networkChart}=await src('orbital-layout');
const {SITES}=await src('signals');
const world=Object.keys(WORLDS);
const ports=Object.keys(STATIONS);
const destinations=world.flatMap(w=>[stationFor(w),...networkChart(w).stations].map(s=>s.id));
const lanes=world.flatMap(w=>networkChart(w).lanes.map(l=>l.id));
const signals=[...Object.keys(SITES),...world.flatMap(w=>[...orbitalSites(w),...networkChart(w).sites].map(s=>s.id))];
const hulls=Object.keys(ALL_HULLS);
const aft=transact(newV3(49619),{type:'charter'});
assert(aft.ok);
const markets=Object.keys(aft.player.markets);
const catalogues={world,ports,destinations,physicalPorts:[...ports,...destinations],lanes,signals,hulls,markets};
const counts={};
for(const [key,ids] of Object.entries(catalogues)){
 assert(ids.every(x=>typeof x==='string'&&x.length));
 counts[key]=new Set(ids).size;
 assert.equal(counts[key],ids.length);
}
assert.deepEqual(counts,{world:7,ports:25,destinations:21,physicalPorts:46,lanes:21,signals:118,hulls:14,markets:39});
console.log(JSON.stringify({counts,catalogues},null,2));
