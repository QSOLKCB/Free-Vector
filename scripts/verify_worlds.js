// SPDX-License-Identifier: Apache-2.0
// bun scripts/verify_worlds.js > evidence/fv-006/geography.json
import { world, obstacle } from '../src/expedition.js';
import { installDepths } from '../src/depths.js';
import { createWorld, chunkPositions, SIDE, CHUNK } from '../src/terrain.js';
import { STATIONS, WORLDS } from '../src/worlds.js';
import { rayTest } from './world-corpus.js';

const rounds=144, extent=64000;
const now=()=>performance.now();
const same=(a,b)=>Buffer.from(a.buffer).equals(Buffer.from(b.buffer));
function milliseconds(values){
  const sorted=values.slice().sort((a,b)=>a-b);
  const percentile=p=>+sorted[Math.floor((sorted.length-1)*p)].toFixed(3);
  return {median:percentile(.50),p95:percentile(.95),max:percentile(1)};
}

function cases(def,index){
  const {id,ports}=def, digest=new Bun.CryptoHasher('sha256');
  const build=[],pair=[];
  const counts={worlds:0,seams:0,vertices:0,orders:0,evictions:0,rays:0,hits:0,clear:0,
    directedLanes:0,portalLinks:0,landmarks:0,peakCacheBytes:0,peakSolids:0};
  for(let k=0;k<rounds;k++){
    // Interleave 1,008 different pilot seeds through all seven definitions.
    const seed=(k*7+index)>>>0;
    function check(value,label){if(!value)throw Error(id+' seed '+seed+' · '+label);}
    const started=now();
    const g={...world(seed,extent,id),seed};
    const facilities=installDepths(g);
    build.push(now()-started);
    const t=g.terrain;
    check(t.worldId===id&&t.terrainSeed===((seed^def.seed)>>>0),'identity');
    check(g.sites.length===new Set(g.sites.map(s=>s.id)).size,'duplicate site');
    counts.worlds++;
    counts.landmarks+=g.sites.length;
    counts.peakSolids=Math.max(counts.peakSolids,g.boxes.length);
    for(const p of ports)for(const q of ports)if(p!==q){
      // Retain the historical 2,270 m flight band over Cinder's summits.
      check(obstacle(g,STATIONS[p].pos,STATIONS[q].pos,20)===null,'lane '+p+' → '+q);
      counts.directedLanes++;
    }
    for(const f of Object.values(facilities))for(const p of f.portals){
      for(const point of [p.approach,p.inside]){
        check(obstacle(g,p.pos,point,90)===null,'portal '+p.id);
        counts.portalLinks++;
      }
    }
    // Outlying sectors have no excavations, so we can independently
    // compare the full launch surface to a reverse-order bare atlas.
    const cx=(k*41+index)%99-49,cz=(k%2===0?-45:25)+(k*7+index)%17;
    const dx=(k+index)%2,dz=1-dx;
    const copy=createWorld(seed,extent,id);
    const beforePair=now();
    const first=chunkPositions(t,cx,cz),second=chunkPositions(t,cx+dx,cz+dz);
    pair.push(now()-beforePair);
    check(same(second,chunkPositions(copy,cx+dx,cz+dz))&&
      same(first,chunkPositions(copy,cx,cz)),'order');
    counts.orders++;
    for(let j=0;j<=SIDE;j++){
      const i=3*j*(dx?(SIDE+1):1),m=i+3*SIDE*(dz?(SIDE+1):1);
      for(let axis=0;axis<3;axis++)check(first[m+axis]===second[i+axis],'seam');
      counts.vertices++;
    }
    counts.seams++;
    const alias=cx+(cx<0?32:-32),prior=t.stats().evicted;
    t.knot(alias*SIDE,cz*SIDE);
    check(t.stats().evicted>prior&&same(first,chunkPositions(t,cx,cz)),'eviction');
    counts.evictions++;
    const depth=12+(k*379+index*251)%(CHUNK-24);
    const x=(cx+dx)*CHUNK+dz*depth,z=(cz+dz)*CHUNK+dx*depth;
    const sign=k%4<2?-1:1;
    const start=[x-sign*dx*2,0,z-sign*dz*2];
    start[1]=t.height(start[0],start[2])+(k%3===0?30:1);
    const end=[x+sign*dx*2,start[1]-Math.sqrt((800/120)**2-16),z+sign*dz*2];
    // Independent triangle intersection against actual neighbouring tiles
    // and the sea plane, with a single boost tick across the tile seam.
    const ray=rayTest([first,second],start,end),hit=t.sweep(start,end);
    check(ray===null?hit===null:hit!==null&&Math.abs(hit-ray)<1e-8,'ray '+ray+' vs '+hit);
    counts[hit===null?'clear':'hits']++;
    counts.rays++;
    counts.peakCacheBytes=Math.max(counts.peakCacheBytes,t.stats().cacheBytes);
    check(t.stats().cacheBytes<=4194304,'cache');
    digest.update(first).update(second).update(JSON.stringify(g.sites)).update(JSON.stringify(hit));
  }
  if(!(counts.hits&&counts.clear))throw Error(id+' missing sweep classes');
  // Compare worlds at identical coordinates and pilot seed. Probe the full
  // physical grid at 1 km intervals, including the zero-height sea plane.
  const fixed=createWorld(49619,extent,id),profile=[];
  for(let i=-64;i<64;i++)for(let j=-64;j<64;j++)profile.push(fixed.height(i*1000,j*1000));
  const terrainSha256=new Bun.CryptoHasher('sha256').update(new Float32Array(profile)).digest('hex');
  const seaPct=100*profile.filter(y=>!y).length/profile.length;
  return {generation:def.generation,...counts,atlasAndExcavationMs:milliseconds(build),
    twoTileMs:milliseconds(pair),profile:{seed:49619,stepM:1000,seaPct:+seaPct.toFixed(2),
      meanM:Math.round(profile.reduce((x,y)=>x+y)/profile.length),maxM:Math.round(Math.max(...profile)),terrainSha256},
    tilesSitesContactsSha256:digest.digest('hex')};
}

export function verifyWorlds(){
  const start=now();
  const worlds=Object.values(WORLDS).map(cases);
  if(new Set(worlds.map(w=>w.profile.terrainSha256)).size!==7)throw Error('Matching surface profiles');
  const total=field=>worlds.reduce((n,w)=>n+w[field],0);
  return {status:'PASS',runtime:'Bun '+Bun.version,scope:'CPU terrain and physical solids. No rendering.',
    seedFirst:0,seedLast:total('worlds')-1,cases:total('worlds'),seamVertices:total('vertices'),
    rayComparisons:total('rays'),directedLanes:total('directedLanes'),portalLinks:total('portalLinks'),
    elapsedMs:Math.round(now()-start),maxRssKiB:process.resourceUsage().maxRSS,worlds};
}
if(import.meta.main)console.log(JSON.stringify(verifyWorlds(),null,2));
